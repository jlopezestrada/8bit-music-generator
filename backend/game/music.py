"""
The music of the game "Chiptail and the Great Quiet".

Every song is composed by app.composer. This module only chooses the style, seed, key, tempo
and sections of each one, adds drum fills, and writes the notes in a compact form that
web/game/js/audio/synth.js plays. Run from the backend folder:

    python -m game.music                       # write web/game/js/data/songs.js
    python -m game.music --table               # measure the melody of every song
    python -m game.music --show meadows        # print the melody of a song
    python -m game.music --search meadows      # find other seeds with a good melody
"""
import argparse
import json
from dataclasses import dataclass, field, replace
from itertools import accumulate
from pathlib import Path

from app.composer import PHRASE_BARS, compose_song
from app.notes import SEMITONES, note_index
from app.song import BEATS_PER_BAR, Note, Section, Song
from app.theory import SCALES, scale_mode

SONGS_FILE = Path(__file__).resolve().parent.parent / "web" / "game" / "js" / "data" / "songs.js"

SHORT = ("theme", "episode-1") # 16 bars
LONG = ("theme", "episode-1", "theme", "episode-2") # 32 bars
WIDE = (*LONG, "intro") # 36 bars. The lead rests in the last four, which is a relief in a long dungeon
CREDITS = ("theme", "episode-3", "theme", "episode-4", "theme", "episode-1")
JINGLE = ("ending",) # four bars that come to rest on a held chord

MAIN = 5849 # the seed of the Grand Song, the main theme of the game
FIELDS = 26595 # the seed of the meadows, which return in the dark
FERMATA = 15146 # the seed of the Silent Opera and its Maestro

@dataclass(frozen=True)
class Tune:
    """
    What to ask the composer for, and how the game plays it.

    The settings in "sound" are read by web/game/js/audio:
        kit: sound of the drums, one of KITS.
        chords: instrument of the harmony, one of pluck, bell, organ or short.
        double: semitones of the second voice of the lead, 12 or -12.
        swing: where the second half of a beat starts, in percent. 50 is straight.
        echo: how late the echo comes, in quarters of a beat.
        space: how large the place sounds, from 0 to 10.
        volume: in percent, so that all songs are about as loud.
    """
    title: str
    style: str
    seed: int
    key: str
    tempo: int
    sections: tuple = LONG
    melody: str | None = None
    scale: str | None = None
    edits: dict | None = None
    bars: tuple | None = None # bars to keep, counted from 1. Only for jingles
    sound: dict = field(default_factory=dict)

    @property
    def is_jingle(self) -> bool:
        return self.bars is not None

# How each style sounds, unless a tune says something else.
SOUNDS = {
    "adventure": {"kit": "pop", "chords": "pluck", "double": 12, "swing": 50, "echo": 3, "space": 2, "volume": 100},
    "battle": {"kit": "hard", "chords": "pluck", "double": -12, "swing": 50, "echo": 3, "space": 1, "volume": 92},
    "calm": {"kit": "soft", "chords": "bell", "double": -12, "swing": 50, "echo": 3, "space": 3, "volume": 100},
    "victory": {"kit": "pop", "chords": "short", "double": 12, "swing": 50, "echo": 3, "space": 2, "volume": 100},
    "ambient": {"kit": "soft", "chords": "bell", "double": -12, "swing": 50, "echo": 6, "space": 6, "volume": 100},
}

TUNES = {
    # The Grand Song, in all its shapes.
    "title": Tune("Chiptail and the Great Quiet", "adventure", MAIN, "D", 116),
    "village": Tune("Prelude", "calm", MAIN, "A#", 88, melody="adventure"),
    "aria": Tune("Aria", "ambient", MAIN, "E", 69, SHORT, melody="adventure", scale="major"),
    "sad": Tune("The Held Note", "ambient", MAIN, "A", 63, SHORT, melody="adventure"),
    "fermata3": Tune("The Last Bar", "battle", MAIN, "D", 164, melody="adventure"),
    "ending": Tune("A Song That Ends Can Start Again", "victory", MAIN, "D", 132, melody="adventure"),
    "credits": Tune("The Grand Song", "adventure", MAIN, "F", 124, CREDITS),

    # The land.
    "festival": Tune("Festival of the Last Night", "victory", 15174, "C", 132),
    "meadows": Tune("Prelude Meadows", "adventure", FIELDS, "C", 108),
    "whisperwood": Tune("Whisperwood", "calm", 10430, "A", 92, scale="minor"),
    "tidewater": Tune("Tidewater Coast", "adventure", 33968, "G", 104, sound={"swing": 60}),
    "mire": Tune("Murkmire", "calm", 4339, "F", 84, melody="ambient", scale="minor_pentatonic"),
    "highlands": Tune("Windmill Highlands", "adventure", 22232, "A", 122),
    "frost": Tune("Frostfell", "calm", 3243, "E", 84, scale="major"),
    "dunes": Tune("Golden Dunes", "adventure", 1398, "F#", 100, scale="minor"),
    "cinder": Tune("Cinder Peaks", "adventure", 10686, "A#", 118, scale="minor"),
    "city": Tune("Cadence", "victory", 17706, "D#", 114, melody="adventure"),
    "dusk": Tune("The Long Dusk", "adventure", FIELDS, "B", 98, scale="minor"),

    # Under a roof.
    "house": Tune("Warm Kitchen", "calm", 4981, "F", 96, SHORT, scale="major"),
    "shop": Tune("Anything for Sale", "victory", 15915, "A", 112, SHORT, sound={"swing": 62}),
    "cave": Tune("Drip, Drop", "ambient", 2728, "B", 68, SHORT),
    "minigame": Tune("Step Right Up", "victory", 19291, "F", 142, SHORT),

    # The dungeons.
    "oak": Tune("Hollow Oak", "adventure", 3561, "E", 104, WIDE, scale="minor"),
    "tide": Tune("The Tide Organ", "adventure", 751, "G", 110, WIDE, scale="minor", sound={"chords": "organ"}),
    "mill": Tune("The Clockwork Mill", "adventure", 6572, "A", 120, WIDE, scale="minor", sound={"kit": "clock"}),
    "cathedral": Tune("The Frost Cathedral", "calm", 3686, "D", 84, scale="minor", sound={"chords": "organ"}),
    "tomb": Tune("The Tomb of Echoes", "calm", 7513, "C#", 88, scale="minor", sound={"kit": "deep"}),
    "forge": Tune("The Ember Forge", "battle", 14649, "B", 138, WIDE),
    "opera": Tune("The Silent Opera", "adventure", FERMATA, "C", 116, WIDE, scale="minor", sound={"kit": "deep"}),
    "manor": Tune("Murk Manor", "calm", 12597, "D#", 104, scale="minor", sound={"swing": 62}),
    "tower": Tune("The Infinite Score", "adventure", 17897, "D", 132, WIDE, scale="minor"),

    # The fights.
    "miniboss": Tune("Something Large", "battle", 8000, "A", 150, SHORT),
    "boss": Tune("Guardian of a Voice", "battle", 8618, "E", 160),
    "fermata1": Tune("First Movement: Andante", "battle", FERMATA, "C", 140, melody="adventure", scale="minor"),
    "fermata2": Tune("Second Movement: Agitato", "battle", 13669, "C#", 152),
    "syncope": Tune("Syncope", "victory", 746, "E", 126, SHORT, scale="minor", sound={"swing": 62}),
    "gameover": Tune("Rest", "calm", 289, "F", 76, ("theme",), scale="minor"),

    # Jingles. The changes to the melody make them climb to the high key note, the 14.
    "j_item": Tune(
        "Something New", "victory", 15174, "C", 160, JINGLE, bars=(3, 4),
        edits={"theme.7": [(9, 0.75), (10, 0.25), (11, 1), (12, 1), (13, 1)], "theme.8": [(14, 4)]},
    ),
    "j_voice": Tune(
        "A Voice Comes Home", "victory", MAIN, "D", 144, JINGLE, melody="adventure", bars=(1, 3, 4),
        edits={"theme.7": [(8, 1), (11, 0.5), (12, 0.5), (11, 1), (13, 1)], "theme.8": [(14, 4)]},
    ),
    "j_secret": Tune(
        "Oh?", "ambient", 1, "E", 112, JINGLE, bars=(4,), scale="major",
        edits={"theme.8": [(7, 0.25), (9, 0.25), (11, 0.25), (14, 0.25), (11, 0.5), (14, 2.5)]},
    ),
    "j_heart": Tune(
        "A Little Warmer", "calm", 2, "G", 138, JINGLE, bars=(3, 4), scale="major",
        edits={"theme.7": [(8, 0.5), (9, 0.5), (10, 1), (11, 1), (13, 1)], "theme.8": [(14, 0.5), (13, 0.5), (14, 3)]},
    ),
    "j_clear": Tune(
        "All Clear", "victory", 15174, "A#", 144, JINGLE, bars=(1, 3, 4),
        edits={"theme.8": [(11, 0.5), (13, 0.5), (14, 3)]},
    ),
    "j_night": Tune("The Light Goes", "adventure", FERMATA, "C", 100, JINGLE, bars=(1, 3, 4), scale="minor"),
    "j_learn": Tune(
        "Now You Know It", "adventure", FIELDS, "F", 150, JINGLE, bars=(3, 4),
        edits={
            "theme.7": [(8, 0.5), (11, 0.5), (9, 0.5), (12, 0.5), (10, 0.5), (13, 0.5), (11, 1)],
            "theme.8": [(14, 4)],
        },
    ),
}

# What each kit plays in the last bar of a section, one character for each quarter of a beat:
# the strength of the hit from 1 to 3, or a dot. A drum that is not here keeps its rhythm.
KITS = {
    "soft": {"snare": "........2.....11"},
    "pop": {"snare": "....2.....2.1223"},
    "hard": {"kick": "2..2..2.2..2..2.", "snare": "....3..2..2.2333"},
    "clock": {"kick": "2...2...2.2.2.2.", "snare": "....2.......2.22"},
    "deep": {"kick": "2.....2.2.....22", "snare": "........2......."},
}
DRUMS = ("kick", "snare", "hat")
OPEN_HAT = 3 # a hat this strong rings
CRASH = 4 # a cymbal, which only the hat track has
LAST_HIT = {"kick": 3, "hat": CRASH} # with the last chord of a jingle

JINGLE_TAIL = 3 # beats of silence after a jingle, where its last note rings

def compose(tune: Tune) -> Song:
    """
    Compose a song of the game.
    """
    return compose_song(
        tune.style, key=tune.key, scale=tune.scale, tempo=tune.tempo,
        sections=list(tune.sections), seed=tune.seed, melody=tune.melody, edits=tune.edits,
    )

# Analysis. Nobody has to hear thousands of songs: these measures find the melodies that are
# easy to sing and to remember, and the list of the best ones is short enough to read.

CHORDS = {"": (0, 4, 7), "m": (0, 3, 7), "dim": (0, 3, 6)}

def lead_notes(section: Section) -> list[tuple[int | None, float]]:
    """
    List the melody of a section as semitones above C0, or None for a rest, and beats.
    """
    return [(None if note.pitch is None else note_index(note.pitch), note.beats) for note in section.tracks["lead"]]

def chord_notes(name: str) -> tuple[int, set[int]]:
    """
    Get the root and the notes of a chord such as "F#m", from 0 for C to 11 for B.
    """
    letter = name[:2] if name[:2] in SEMITONES else name[0]
    root = SEMITONES.index(letter)
    return root, {(root + tone) % 12 for tone in CHORDS[name[len(letter):]]}

def split_bars(notes: list) -> list[list]:
    """
    Split a list of (note, beats) into bars. Only a rest can be longer than a bar.
    """
    bars, beat = [], BEATS_PER_BAR
    for note, beats in notes:
        while beats > 0:
            if beat == BEATS_PER_BAR:
                bars.append([])
                beat = 0
            part = min(beats, BEATS_PER_BAR - beat)
            bars[-1].append((note, part))
            beat += part
            beats -= part
    return bars

def measure(section: Section) -> dict:
    """
    Measure what makes a melody good to hear.
    """
    notes = lead_notes(section)
    pitches = [pitch for pitch, _ in notes if pitch is not None]
    moves = [after - before for before, after in zip(pitches, pitches[1:])]
    turns = [(a > 0) != (b > 0) for a, b in zip(*(lambda real: (real, real[1:]))([move for move in moves if move]))]
    bars = split_bars(notes)
    top = max(pitches)

    longest = run = 1
    for move in moves:
        run = run + 1 if move == 0 else 1
        longest = max(longest, run)

    clash = beat = 0
    for pitch, beats in notes:
        if pitch is not None and beats >= 1.5: # only long notes are heard against the chord
            root, chord = chord_notes(section.chords[int(beat // BEATS_PER_BAR)])
            distance = min(min((pitch - tone) % 12, (tone - pitch) % 12) for tone in chord)
            if distance == 1 or (distance and (pitch - root) % 12 == 6):
                clash += beats
        beat += beats

    return {
        "notes": len(pitches),
        "low": min(pitches),
        "top": top,
        "mean": sum(pitches) / len(pitches),
        "range": top - min(pitches),
        "repeats": moves.count(0) / len(moves), # share of notes that stay on the last one
        "run": longest, # longest row of the same note
        "steps": sum(abs(move) in (1, 2) for move in moves) / len(moves),
        "leaps": sum(abs(move) >= 8 for move in moves),
        "hard": sum(abs(move) in (6, 10, 11) for move in moves), # jumps that are difficult to sing
        "turns": sum(turns) / max(1, len(turns)), # how often the melody changes direction
        "breath": sum(beats for pitch, beats in notes if pitch is None or beats >= 2) / section.beats,
        "climax": any(pitch == top for bar in bars[1:3] for pitch, _ in bar), # the top is in the middle
        "bars": len({tuple(bar) for bar in bars}), # different ones
        "clash": clash,
    }

def faults(section: Section) -> float:
    """
    Judge a melody. Zero is the best, and more than 10 is poor.
    """
    m = measure(section)
    return (
        40 * max(0, m["repeats"] - 0.18)
        + 3 * max(0, m["run"] - 2)
        + 20 * max(0, 0.45 - m["steps"])
        + 1 * m["leaps"]
        + 2.5 * m["hard"]
        + 2 * max(0, 9 - m["range"])
        + 1 * max(0, m["range"] - 17)
        + 10 * abs(m["turns"] - 0.5)
        + 2 * max(0, 5 - m["bars"])
        + (0 if m["climax"] else 1.5)
        + 0.75 * m["clash"]
        + 0.7 * max(0, m["top"] - 76)
    )

def judge(song: Song) -> float:
    """
    Judge a whole song: its theme counts most, and its episodes should not be too much like it.
    """
    parts = {section.name: section for section in reversed(song.sections) if section.lead_bars}
    theme = parts.pop("theme", None)
    if theme is None:
        return faults(next(iter(parts.values())))
    others = [faults(section) for section in parts.values()]
    contrast = max((abs(measure(section)["mean"] - measure(theme)["mean"]) for section in parts.values()), default=3)
    return 1.5 * faults(theme) + sum(others) / max(1, len(others)) + 1.5 * max(0, 3 - contrast)

def sheet(song: Song) -> str:
    """
    Write the melody of a song as text. Notes are places in the scale from 1 to 7, with ' for the
    octave above and , for the one below, followed by - for each half beat more.
    """
    scale = SCALES[scale_mode(song.scale)]
    lines, seen = [f"{song.style} in {song.key} {song.scale}, tempo {song.tempo}, seed {song.seed}"], set()
    middle = note_index(song.lead_scale[7]) if len(song.lead_scale) > 7 else 57
    for section in song.sections:
        if section.name in seen or not section.lead_bars:
            continue
        seen.add(section.name)
        words = []
        for chord, bar in zip(section.chords, split_bars(lead_notes(section))):
            word = []
            for pitch, beats in bar:
                if pitch is None:
                    name = "."
                else:
                    octave, tone = divmod(pitch - middle, 12)
                    name = f"{scale.index(tone) + 1}" + ("'" if octave > 0 else "," if octave < 0 else "")
                word.append(name + "-" * round(2 * beats - 1) + ("~" if beats % 0.5 else ""))
            words.append(f"{chord}: {' '.join(word)}")
        lines.append(f"  {section.name:10} {' | '.join(words[:4])}\n  {'':10} {' | '.join(words[4:])}")
    return "\n".join(lines)

# Data for the game. A track is a list of its different bars and the order in which they play,
# as in the trackers that made the music of the old games. A bar is a flat list of notes and
# lengths. Notes are semitones above C0, or 0 for a rest. Lengths are quarters of a beat.

QUARTERS = 4 # shortest notes in a beat

def drum_bars(track: str, bars: list[list], song: Song, kit: str) -> list[list]:
    """
    Turn the hits of a drum into strengths, and add a fill at the end of each section.
    """
    lasts = {end - 1 for end in accumulate(len(section.chords) for section in song.sections)}
    played = []
    for number, bar in enumerate(bars):
        if all(note is None for note, _ in bar):
            played.append([(0, BEATS_PER_BAR)])
            continue
        if number in lasts and track in KITS[kit]:
            played.append(fill_bar(KITS[kit][track]))
            continue

        beat, hits = 0, []
        for note, beats in bar:
            # In a row of eight hats, those between the beats are the strong ones.
            weak = track == "hat" and beats < 1 and beat % 1 == 0
            hits.append((0 if note is None else 1 if weak else 2, beats))
            beat += beats
        if track == "hat" and kit == "hard" and (number == 0 or number - 1 in lasts):
            hits[0] = (CRASH, hits[0][1])
        if track == "hat" and kit == "pop" and number % PHRASE_BARS == PHRASE_BARS - 1:
            hits[-1] = (OPEN_HAT, hits[-1][1])
        played.append(hits)
    return played

def fill_bar(pattern: str) -> list[tuple[int, float]]:
    """
    Read a bar such as "2...2...2...2.2." as strengths and beats.
    """
    hits = []
    for character in pattern:
        if character != "." or not hits:
            hits.append([0 if character == "." else int(character), 0])
        hits[-1][1] += 1 / QUARTERS
    return [tuple(hit) for hit in hits]

def pack_track(bars: list[list]) -> dict:
    """
    Write the bars of a track without repeating those that are the same.
    """
    different, order = [], []
    for bar in bars:
        flat = [int(number) for note, beats in bar for number in (note or 0, beats * QUARTERS)]
        if flat not in different:
            different.append(flat)
        order.append(different.index(flat))
    return {"bars": different, "order": order}

def pack_song(tune: Tune) -> dict:
    """
    Compose a song and write it as the data that the game reads.
    """
    song = compose(tune)
    sound = {**SOUNDS[tune.style], **tune.sound}
    chords = [chord for section in song.sections for chord in section.chords]
    kept = [number - 1 for number in tune.bars or range(1, len(chords) + 1)]

    tracks = {}
    for track in dict.fromkeys(name for section in song.sections for name in section.tracks):
        bars = []
        for section in song.sections:
            silence = [Note(None, BEATS_PER_BAR)] * len(section.chords)
            notes = [(None if note.pitch is None else note_index(note.pitch), note.beats) for note in section.tracks.get(track, silence)]
            bars += split_bars(notes)
        if track in DRUMS:
            bars = drum_bars(track, bars, song, sound["kit"])
            if tune.is_jingle and track in LAST_HIT:
                bars[-1] = [(LAST_HIT[track], BEATS_PER_BAR)]
        tracks[track] = pack_track([bars[number] for number in kept])

    return {
        "title": tune.title,
        "style": tune.style,
        "key": SEMITONES.index(song.key),
        "mode": scale_mode(song.scale),
        "tempo": song.tempo,
        "bars": len(kept),
        "loop": not tune.is_jingle,
        "tail": JINGLE_TAIL if tune.is_jingle else 0,
        "sections": [] if tune.is_jingle else [[section.name, len(section.chords)] for section in song.sections],
        "chords": " ".join(chords[number] for number in kept),
        "sound": sound,
        "tracks": tracks,
    }

def write_songs() -> str:
    """
    Write every song as a JavaScript module, with a line for each track.
    """
    def line(value) -> str:
        return json.dumps(value, separators=(",", ":"))

    lines = [
        '// The songs of the game. Made by "python -m game.music": change game/music.py, not this file.',
        "// game/music.py explains the format.",
        "export const SONGS = {",
    ]
    for name, tune in TUNES.items():
        song = pack_song(tune)
        tracks = song.pop("tracks")
        lines.append(f'{name}:{line(song)[:-1]},"tracks":{{')
        lines += [f"{track}:{line(data)}," for track, data in tracks.items()]
        lines.append("}},")
    return "\n".join([*lines, "};", ""])

def table() -> str:
    """
    Measure the melody of every song.
    """
    lines = [f"{'song':12} {'key':8} {'tempo':>5} {'secs':>5} {'fault':>5} {'range':>8} {'steps':>5} {'same':>5} {'breath':>6}"]
    for name, tune in TUNES.items():
        song = compose(tune)
        m = measure(next(section for section in song.sections if section.lead_bars))
        lines.append(
            f"{name:12} {song.key + ' ' + scale_mode(song.scale):8} {song.tempo:5} {song.seconds:5.0f} {judge(song):5.1f}"
            f" {m['low']:3} to {m['top']:2} {m['steps']:5.2f} {m['repeats']:5.2f} {m['breath']:6.2f}"
        )
    return "\n".join(lines)

def search(tune: Tune, seeds: range, count: int = 8) -> str:
    """
    Find the seeds with the best melodies for a song.
    """
    songs = [compose(replace(tune, seed=seed)) for seed in seeds]
    best = sorted(songs, key=judge)[:count]
    return "\n".join(f"{judge(song):.1f} {sheet(song)}" for song in best)

def main(arguments: list[str] | None = None):
    parser = argparse.ArgumentParser(description="Compose the songs of the game.")
    parser.add_argument("--table", action="store_true", help="measure the melody of every song")
    parser.add_argument("--show", choices=TUNES, metavar="SONG", help="print the melody of a song")
    parser.add_argument("--search", choices=TUNES, metavar="SONG", help="find other seeds for a song")
    parser.add_argument("--seeds", type=int, default=3000, help="how many seeds to try")
    options = parser.parse_args(arguments)
    if options.table:
        print(table())
    elif options.show:
        print(sheet(compose(TUNES[options.show])))
    elif options.search:
        print(search(TUNES[options.search], range(options.seeds)))
    else:
        SONGS_FILE.parent.mkdir(parents=True, exist_ok=True)
        SONGS_FILE.write_text(write_songs())
        print(f"{len(TUNES)} songs in {SONGS_FILE}")

if __name__ == "__main__":
    main()
