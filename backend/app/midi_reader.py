"""
Turns the notes of any MIDI file into a song, so that the sounds of the app can play it.

A MIDI file can have any number of instruments that play many notes at once. A song has a
lead, a harmony and a bass with one note at a time, chords of three notes, and drums. Each
voice of the file takes one of those parts, and the notes that do not fit go to the chords.
"""
from bisect import bisect_right
from collections import Counter
from collections.abc import Iterable, Iterator
from dataclasses import dataclass, replace
from io import BytesIO
from math import ceil

import numpy as np
from mido import MidiFile, tempo2bpm

from app.composer import DRUM_NOTES, MAX_SECONDS, MAX_TEMPO, MIN_TEMPO
from app.midi import C0
from app.notes import SEMITONES, note_name
from app.song import PARTS, Note, Section, Song

MAX_BYTES = 1_000_000
MAX_TRANSPOSE = 24 # semitones

# What a voice can play. "all" is for a piano, whose notes become the melody, the chords and the bass.
ROLES = ("lead", "harmony", "bass", "pads", "drums", "all", "none")

UNIT = 96 # parts of a beat. Every time is a whole number of them
TOGETHER = 6 # notes that start this close are played at once
LEGATO = 24 # longest time that a note can go on after the next one starts, without holding it back
SHORTEST = 12 # length that short notes get if there is room
DRUM_LENGTH = 48
ARPEGGIO = 24 # length of each note of a chord that is played one note at a time

MIDDLE_C = 48 # semitones above C0
LOWEST = {"lead": 24, "harmony": 24, "bass": 12, "pads": 36}
HIGHEST = 96

SECTION_BARS = (8, 16) # shortest and longest section, when the file does not name its own
LONGEST_NAMED = 64 # bars. A file with longer sections is split in the other way
MAX_NAME = 24 # letters

DRUM_CHANNEL = 9
KICKS = {35, 36, 41, 43, 45} # numbers of the General MIDI drum kit
SNARES = {37, 38, 39, 40, 47, 48, 50}

# Words in the name of a voice that tell what it plays.
HINTS = {
    "lead": ("lead", "melod", "vocal", "voice", "solo", "sing"),
    "bass": ("bass",),
    "pads": ("pad", "chord", "string", "rhythm"),
    "harmony": ("harm", "counter", "arp"),
}
FAMILIES = (
    "Piano", "Bells", "Organ", "Guitar", "Bass", "Strings", "Ensemble", "Brass",
    "Reed", "Pipe", "Synth lead", "Synth pad", "Synth effect", "World", "Percussion", "Effect",
)

# How well each note fits a major and a minor key, from the experiments of Krumhansl and Kessler.
KEY_PROFILES = {
    "major": (6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88),
    "minor": (6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17),
}
FIRST_SHARE, LAST_SHARE = 0.1, 0.2 # extra weight of the first and last bass notes, as a share of all

CHORDS = {"": (0, 4, 7), "m": (0, 3, 7), "dim": (0, 3, 6)}

@dataclass(frozen=True)
class Played:
    """
    A note with its place in time, in units, and its semitones above C0.
    """
    start: int
    end: int
    pitch: int

@dataclass(frozen=True)
class Voice:
    """
    An instrument of a MIDI file, with the part that it plays in the song.
    """
    name: str
    notes: list[Played]
    is_drums: bool = False
    role: str = "none"

@dataclass(frozen=True)
class Converted:
    """
    The song made from a MIDI file.
    """
    song: Song
    voices: list[Voice]
    is_cut: bool # whether the file is longer than the song

def read_midi(
    contents: bytes, roles: list[str] | None = None, transpose: int = 0, tempo: int | None = None,
    loop: bool = False, seconds: float = MAX_SECONDS,
) -> Converted:
    """
    Turn a MIDI file into a song.

    Args:
        contents (bytes): Contents of the file.
        roles (list[str] | None): What each voice of the file plays, from ROLES. Chosen from its notes by default.
        transpose (int): Semitones to move the notes up, or down if negative.
        tempo (int | None): Beats per minute. Those of the file by default.
        loop (bool): Whether the song starts again as soon as it ends.
        seconds (float): Longest song. The rest of the file is left out.

    Returns:
        Converted: The song, and the voices of the file with their roles.

    Raises:
        ValueError: If the file cannot be read or has no notes, or if an option is not valid.
    """
    if abs(transpose) > MAX_TRANSPOSE:
        raise ValueError(f"transpose must be between -{MAX_TRANSPOSE} and {MAX_TRANSPOSE}")
    if tempo is not None and not MIN_TEMPO <= tempo <= MAX_TEMPO:
        raise ValueError(f"tempo must be between {MIN_TEMPO} and {MAX_TEMPO}")
    file = _open(contents)
    clock = _Clock(file)
    tempo = tempo or clock.tempo
    voices = _read_voices(file, clock)
    if not voices:
        raise ValueError("the file has no notes")

    # The silence before the first bar with notes is left out, and so is what comes after the limit.
    bar = round(clock.beats_per_bar * UNIT)
    skipped = min(note.start for voice in voices for note in voice.notes) // bar * bar
    limit = max(1, int(seconds * tempo / 60 * UNIT / bar)) * bar # of whole bars
    is_cut = any(note.end - skipped > limit + TOGETHER for voice in voices for note in voice.notes)
    voices = [replace(voice, notes=[
        Played(note.start - skipped, min(note.end - skipped, limit), note.pitch)
        for note in voice.notes if note.start - skipped < limit
    ]) for voice in voices]

    voices = _give_roles(voices, roles)
    tracks = _arrange(voices, transpose)
    if not tracks:
        raise ValueError("roles must leave a voice that plays")

    # A note that goes on a little after the last bar does not add another one.
    bars = max(
        max(note.start // bar + 1, 0 if track in PARTS["drums"] else ceil((note.end - LEGATO) / bar))
        for track, notes in tracks.items() for note in notes
    )
    tracks = {
        track: [replace(note, end=min(note.end, bars * bar)) for note in notes] for track, notes in tracks.items()
    }
    marks = {mark - skipped: name for mark, name in clock.sections if skipped <= mark < skipped + limit}
    sections = _split_sections(tracks, bar, bars, marks, loop)
    key, scale = _find_key(tracks)
    return Converted(Song("midi", key, scale, tempo, 0, sections), voices, is_cut)

def _open(contents: bytes) -> MidiFile:
    if len(contents) > MAX_BYTES:
        raise ValueError(f"the file must not be larger than {MAX_BYTES // 1_000_000} MB")
    try:
        file = MidiFile(file=BytesIO(contents), clip=True)
    except Exception: # mido raises many kinds of error, depending on where the file is broken
        raise ValueError("this file is not a MIDI file, or it is damaged") from None
    if not 0 < file.ticks_per_beat < 2 ** 15: # the others count seconds instead of beats
        raise ValueError("this kind of MIDI file, without beats, cannot be read")
    return file

class _Clock:
    """
    Turns the ticks of a MIDI file into units of a song, which has a single tempo.

    With one tempo in the file, both have the same beats. With several, the notes keep
    their place in time, measured in beats of the tempo that lasts longest.
    """
    def __init__(self, file: MidiFile):
        events, end = [], 0
        for track in file.tracks:
            tick = 0
            for message in track:
                tick += message.time
                events.append((tick, message))
            end = max(end, tick)
        events.sort(key=lambda event: event[0])

        def longest(kind: str, value) -> tuple:
            """
            List the changes of a setting, and get the value that lasts longest.
            """
            changes = {0: None} | {tick: value(message) for tick, message in events if message.type == kind}
            lengths = Counter()
            for start, stop in zip(changes, [*changes, end][1:]):
                lengths[changes[start]] += stop - start
            return changes, lengths.most_common(1)[0][0]

        tempos, tempo = longest("set_tempo", lambda message: message.tempo)
        _, beats_per_bar = longest("time_signature", lambda message: message.numerator * 4 / message.denominator)
        self.beats_per_bar = min(max(beats_per_bar or 4, 1), 16)

        # A song can only have some tempos, so the notes of the others count as half or twice as long.
        tempo = tempo or 500000 # the usual one, 120 beats per minute
        bpm, self.scale = tempo2bpm(tempo), UNIT / file.ticks_per_beat
        while round(bpm) > MAX_TEMPO:
            bpm, self.scale = bpm / 2, self.scale / 2
        while round(bpm) < MIN_TEMPO:
            bpm, self.scale = bpm * 2, self.scale * 2
        self.tempo = round(bpm)

        self.changes = [(0, 0, 1)] # tick, unit and speed from each change of tempo
        if len(set(tempos.values()) - {None}) > 1:
            for tick, change in tempos.items():
                self.changes.append((tick, self._place(tick), (change or 500000) / tempo))

        names = [(self.unit(tick), _clean(message.text)) for tick, message in events if message.type == "marker"]
        self.sections = [(unit, name) for unit, name in names if name]

    def unit(self, tick: int) -> int:
        """
        Get the unit of the song where a tick of the file plays.
        """
        return round(self._place(tick))

    def _place(self, tick: int) -> float:
        start, unit, speed = self.changes[bisect_right(self.changes, tick, key=lambda change: change[0]) - 1]
        return unit + (tick - start) * self.scale * speed

def _clean(text: str) -> str:
    """
    Get a short name from a text of the file, which can have anything.
    """
    return "".join(letter for letter in text if letter.isprintable()).strip()[:MAX_NAME]

def _read_voices(file: MidiFile, clock: _Clock) -> list[Voice]:
    """
    Get the notes of each channel of each track.
    """
    voices = []
    for track in file.tracks:
        name, tick = "", 0
        programs, notes, open_notes = {}, {}, {}
        for message in track:
            tick += message.time
            if message.type == "track_name":
                name = _clean(message.name)
            elif message.type == "program_change":
                programs.setdefault(message.channel, message.program)
            elif message.type in ("note_on", "note_off"):
                key = (message.channel, message.note)
                if key in open_notes: # a note also ends if it starts again
                    start = open_notes.pop(key)
                    notes[message.channel].append((start, tick, message.note))
                if message.type == "note_on" and message.velocity > 0:
                    open_notes[key] = tick
                    notes.setdefault(message.channel, [])
        for (channel, note), start in open_notes.items():
            notes[channel].append((start, tick, note))

        for channel, played in sorted(notes.items()):
            family = "Drums" if channel == DRUM_CHANNEL else FAMILIES[programs.get(channel, 0) // 8]
            voices.append(Voice(
                name=name if name and len(notes) == 1 else family,
                notes=sorted(
                    (Played(clock.unit(start), max(clock.unit(end), clock.unit(start) + 1), note - C0) for start, end, note in played),
                    key=lambda note: (note.start, note.pitch),
                ),
                is_drums=channel == DRUM_CHANNEL,
            ))
    return [voice for voice in voices if voice.notes]

def _give_roles(voices: list[Voice], roles: list[str] | None) -> list[Voice]:
    """
    Choose what each voice plays, or check the choice of the user.
    """
    if roles is None:
        roles = _guess_roles(voices)
    if len(roles) != len(voices):
        raise ValueError(f"roles must have one for each of the {len(voices)} voices of the file")
    for voice, role in zip(voices, roles):
        if role not in ROLES:
            raise ValueError(f"roles must be from {', '.join(ROLES)}, not {role}")
        if role != "none" and (role == "drums") != voice.is_drums:
            raise ValueError("roles can only be drums for the drums of the file, and those can have no other")
    return [replace(voice, role=role) for voice, role in zip(voices, roles)]

def _guess_roles(voices: list[Voice]) -> list[str]:
    """
    Guess what each voice plays: the bass is the lowest one, the lead is high and has one
    note at a time, and those with many notes at once are chords.
    """
    roles = ["drums" if voice.is_drums else "none" for voice in voices]
    left = [i for i, voice in enumerate(voices) if not voice.is_drums and voice.notes]
    if not left:
        return roles

    height = {i: sum(note.pitch for note in voices[i].notes) / len(voices[i].notes) for i in left}
    fullness = {i: len(voices[i].notes) / len(_group(voices[i].notes)) - 1 for i in left} # notes above the first one
    length = max(note.end for i in left for note in voices[i].notes)
    presence = {i: min(1, sum(note.end - note.start for note in voices[i].notes) / length) for i in left}

    def hint(i: int, role: str) -> bool:
        return any(word in voices[i].name.lower() for word in HINTS[role])

    if len(left) == 1:
        pitches = [note.pitch for note in voices[left[0]].notes]
        roles[left[0]] = "all" if fullness[left[0]] > 0.2 or max(pitches) - min(pitches) > 36 else "lead"
        return roles

    lowest = min(left, key=lambda i: height[i] - 24 * hint(i, "bass"))
    if hint(lowest, "bass") or height[lowest] < MIDDLE_C:
        roles[lowest] = "bass"
        left.remove(lowest)
    lead = max(left, key=lambda i: height[i] / 12 - 2 * fullness[i] + 3 * presence[i] + 6 * hint(i, "lead"))
    roles[lead] = "lead"
    left.remove(lead)
    single = [i for i in left if fullness[i] < 0.2 and not hint(i, "pads")]
    second = max(single, key=lambda i: len(voices[i].notes) + 10000 * hint(i, "harmony"), default=None)
    for i in left:
        roles[i] = "harmony" if i == second else "pads"
    return roles

def _arrange(voices: list[Voice], transpose: int) -> dict[str, list[Played]]:
    """
    Turn the voices into the tracks of a song, each one with a single note at a time.
    """
    parts = {role: [] for role in ROLES}
    for voice in voices:
        parts[voice.role].extend(voice.notes)
    for note in parts["all"]:
        parts["lead" if note.pitch >= MIDDLE_C else "bass"].append(note)
    for part in ("lead", "harmony", "bass", "pads"):
        parts[part] = [replace(note, pitch=note.pitch + transpose) for note in parts[part]]

    tracks, chord_notes = {}, parts["pads"]
    for part in ("lead", "harmony", "bass"):
        tracks[part], others = _one_at_a_time(parts[part], lowest=part == "bass")
        chord_notes += others
    chords = _make_chords(chord_notes)
    if not tracks["harmony"]:
        tracks["harmony"] = _arpeggiate(chords)
    for voice, track in enumerate(PARTS["pads"]):
        tracks[track] = [Played(start, end, _fill(pitches)[voice]) for start, end, pitches in chords]

    for part, lowest in LOWEST.items():
        for track in PARTS[part]:
            tracks[track] = [replace(note, pitch=_fit(note.pitch, lowest)) for note in tracks[track]]
    for drum in PARTS["drums"]:
        tracks[drum] = _drum_hits([note for note in parts["drums"] if _drum(note.pitch + C0) == drum])
    return {track: notes for track, notes in tracks.items() if notes}

def _group(notes: Iterable[Played]) -> list[list[Played]]:
    """
    Put together the notes that start at the same time, or nearly.
    """
    groups = []
    for note in sorted(notes, key=lambda note: note.start):
        if groups and note.start - groups[-1][0].start <= TOGETHER:
            groups[-1].append(note)
        else:
            groups.append([note])
    return groups

def _one_at_a_time(notes: list[Played], lowest: bool) -> tuple[list[Played], list[Played]]:
    """
    Follow the highest note of a voice, or the lowest one for a bass.

    Returns:
        tuple: The line, and the notes that are not in it.
    """
    line, others = [], []
    for group in _group(notes):
        group.sort(key=lambda note: note.pitch, reverse=not lowest)
        best = replace(group[0], start=min(note.start for note in group))
        if line:
            last = line[-1]
            is_inner = best.pitch > last.pitch if lowest else best.pitch < last.pitch
            if is_inner and last.end - best.start > LEGATO:
                others += group # it plays under a long note
                continue
            line[-1] = replace(last, end=min(last.end, best.start))
        line.append(best)
        others += group[1:]
    return _lengthen(line), others

def _lengthen(line: list[Played]) -> list[Played]:
    """
    Make very short notes a little longer, if the next one is not too close.
    """
    nexts = [*(note.start for note in line[1:]), float("inf")]
    return [replace(note, end=max(note.end, min(note.start + SHORTEST, after))) for note, after in zip(line, nexts)]

def _make_chords(notes: list[Played]) -> list[tuple[int, int, tuple]]:
    """
    Get the start, end and up to three pitches of each chord. A chord lasts until its
    notes end or another note starts.
    """
    groups = _group(notes)
    chords, held = [], []
    for i, group in enumerate(groups):
        start = group[0].start
        held = [note for note in held if note.end > start + LEGATO] + group
        after = groups[i + 1][0].start if i + 1 < len(groups) else max(note.end for note in held)

        # The notes at the top matter most, and two notes an octave apart count as one.
        pitches = {}
        for note in sorted(held, key=lambda note: -note.pitch):
            if len(pitches) < 3:
                pitches.setdefault(note.pitch % 12, note.pitch)
        end = min(after, max(note.end for note in held if note.pitch in pitches.values()))
        chords.append((start, max(end, min(start + SHORTEST, after)), tuple(sorted(pitches.values()))))
    return chords

def _fill(pitches: tuple) -> tuple:
    """
    Complete a chord with fewer than three notes, with the same ones an octave higher.
    """
    return (*pitches, *(pitch + 12 for pitch in pitches), pitches[0] + 24)[:3]

def _arpeggiate(chords: list[tuple[int, int, tuple]]) -> list[Played]:
    """
    Play the notes of each chord one after another, from the lowest.
    """
    line = []
    for start, end, pitches in chords:
        step = ARPEGGIO if len(pitches) > 1 else end - start
        for turn, at in enumerate(range(start, end, step)):
            line.append(Played(at, min(at + step, end), pitches[turn % len(pitches)]))
    return line

def _fit(pitch: int, lowest: int) -> int:
    """
    Move a note by octaves to where the sounds can play it well.
    """
    while pitch < lowest:
        pitch += 12
    while pitch > HIGHEST:
        pitch -= 12
    return pitch

def _drum(number: int) -> str:
    return "kick" if number in KICKS else "snare" if number in SNARES else "hat"

def _drum_hits(notes: list[Played]) -> list[Played]:
    starts = [group[0].start for group in _group(notes)]
    ends = [min(start + DRUM_LENGTH, after) for start, after in zip(starts, [*starts[1:], float("inf")])]
    return [Played(start, end, 0) for start, end in zip(starts, ends)]

def _split_sections(
    tracks: dict[str, list[Played]], bar: int, bars: int, marks: dict[int, str], loop: bool
) -> list[Section]:
    """
    Split the tracks into sections of whole bars: those that the file names, or else where
    few notes are cut.
    """
    limits = {round(mark / bar): name for mark, name in marks.items() if abs(mark - round(mark / bar) * bar) <= TOGETHER}
    limits = [(start, name) for start, name in sorted(({0: "intro"} | limits).items()) if start < bars]
    ends = [start for start, _ in limits[1:]] + [bars]
    if not marks or any(end - start > LONGEST_NAMED for (start, _), end in zip(limits, ends)):
        starts = _quiet_bars(tracks, bar, bars)
        limits = [(start, f"part {i + 1}") for i, start in enumerate(starts)]
        ends = [*starts[1:], bars]

    # The name of the last section tells whether the song is a loop.
    last = limits[-1][1]
    if not loop:
        limits[-1] = (limits[-1][0], "ending")
    elif last in ("ending", "jingle"):
        limits[-1] = (limits[-1][0], f"part {len(limits)}")

    chords = _name_chords(tracks, bar, bars)
    return [
        Section(
            name=name,
            chords=chords[start:end],
            tracks={track: list(_write(track, notes, start * bar, end * bar)) for track, notes in tracks.items()},
            beats_per_bar=bar / UNIT,
        )
        for (start, name), end in zip(limits, ends)
    ]

def _quiet_bars(tracks: dict[str, list[Played]], bar: int, bars: int) -> list[int]:
    """
    Choose the bars where a section starts, so that few notes go on from the one before.
    """
    held = Counter()
    for notes in tracks.values():
        for note in notes:
            held.update(range(note.start // bar + 1, ceil(note.end / bar)))
    starts, (shortest, longest) = [0], SECTION_BARS
    while bars - starts[-1] > longest:
        options = range(starts[-1] + shortest, starts[-1] + longest + 1)
        starts.append(min(options, key=lambda start: (held[start], start)))
    return starts

def _write(track: str, notes: list[Played], start: int, end: int) -> Iterator[Note]:
    """
    Write the part of a track between two times as notes and rests.
    """
    now = start
    for note in notes:
        first, last = max(note.start, start), min(note.end, end)
        if first >= last:
            continue
        if first > now:
            yield Note(None, (first - now) / UNIT)
        yield Note(DRUM_NOTES.get(track) or note_name(note.pitch), (last - first) / UNIT)
        now = last
    if now < end:
        yield Note(None, (end - now) / UNIT)

def _melodic(tracks: dict[str, list[Played]]) -> list[Played]:
    return [note for track, notes in tracks.items() if track not in PARTS["drums"] for note in notes]

def _find_key(tracks: dict[str, list[Played]]) -> tuple[str, str]:
    """
    Find the key and scale that fit the notes best.
    """
    weights = [0] * 12
    for note in _melodic(tracks):
        weights[note.pitch % 12] += note.end - note.start

    # Songs usually start and end on the key note.
    low = tracks.get("bass") or _melodic(tracks)
    total = sum(weights)
    for note, share in ((low[0], FIRST_SHARE), (low[-1], LAST_SHARE)):
        weights[note.pitch % 12] += share * total

    def fit(option: tuple) -> float:
        key, scale = option
        return np.corrcoef(weights, np.roll(KEY_PROFILES[scale], key))[0, 1]

    key, scale = max(((key, scale) for key in range(12) for scale in KEY_PROFILES), key=fit)
    return SEMITONES[key], scale

def _name_chords(tracks: dict[str, list[Played]], bar: int, bars: int) -> list[str]:
    """
    Name the chord that fits the notes of each bar best, or leave it empty without notes.
    """
    weights = [[0] * 12 for _ in range(bars)]
    lows = [[] for _ in range(bars)]
    for note in _melodic(tracks):
        for index in range(note.start // bar, min(ceil(note.end / bar), bars)):
            length = min(note.end, (index + 1) * bar) - max(note.start, index * bar)
            weights[index][note.pitch % 12] += length
            lows[index].append((note.pitch, length))

    names = []
    for weight, low in zip(weights, lows):
        if not low:
            names.append("")
            continue
        bass = min(pitch for pitch, length in low if length >= max(length for _, length in low) / 4) % 12

        def fit(option: tuple) -> float:
            root, kind = option
            inside = sum(weight[(root + tone) % 12] for tone in CHORDS[kind])
            return inside + 0.3 * weight[root] + 0.25 * sum(weight) * (root == bass) - 0.05 * sum(weight) * (kind == "dim")

        root, kind = max(((root, kind) for root in range(12) for kind in CHORDS), key=fit)
        names.append(SEMITONES[root] + kind)
    return names
