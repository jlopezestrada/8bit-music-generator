import random
import re
from dataclasses import dataclass

from app.notes import SEMITONES, note_name
from app.song import LEAD_START, PARTS, TOP_DEGREE, Note, Section, Song
from app.styles import METERS, STYLES, Style
from app.theory import (
    CADENCES,
    PROGRESSIONS,
    SCALES,
    SUBSTITUTES,
    chord_name,
    chord_tones,
    degree_to_semitones,
    is_tense,
    scale_mode,
    semitones_to_degree,
)

PHRASE_BARS = 4
THEME_BARS = 2 * PHRASE_BARS
MAX_SEED = 2**31 - 1
MIN_TEMPO, MAX_TEMPO = 40, 240 # beats per minute
MIN_SECONDS, MAX_SECONDS = 30, 600

# Bars of each section that a piece can have. Episodes have a number, such as episode-1.
SECTION_BARS = {"intro": PHRASE_BARS, "theme": THEME_BARS, "episode": THEME_BARS, "ending": PHRASE_BARS}
SECTION_NAMES = re.compile(r"intro|theme|episode-[1-9]\d?|ending")

# Bars of a melody that can be changed. theme-2 is the first time that the theme returns.
BAR_NAMES = re.compile(r"(theme(-([2-9]|[1-9]\d))?|episode-[1-9]\d?)\.[1-8]")
SHORTEST_NOTE = 0.125 # beats

MIN_LEVEL, MAX_LEVEL = 10, 200 # percent of the usual volume of an instrument

# Lowest key note of each track, in semitones above C0.
BASS_START = 24 # C2
HARMONY_START = 43 # G3

DRUM_NOTES = {"kick": "C2", "snare": "D2", "hat": "F#2"} # as in the General MIDI drum kit

LEAD_OCTAVES = 2
STEPS = [-3, -2, -1, -1, -1, 0, 1, 1, 1, 2, 3] # moves of the melody in scale steps, mostly small
MAX_DRIFT = 4 # scale steps that a bar can move away from its first note
VARIATION_CHANCE = 0.35

@dataclass
class _Phrase:
    """
    Four bars of music. The lead holds one list of (scale step or None, beats) per bar.
    Once it has names for its bars, the lead has degrees of its mode in place of scale steps.
    """
    degrees: tuple
    lead: list
    names: tuple = ()

def compose_song(
    style: str = "adventure",
    key: str | None = None,
    scale: str | None = None,
    tempo: int | None = None,
    seconds: float | None = None,
    sections: list[str] | None = None,
    seed: int | None = None,
    melody: str | None = None,
    edits: dict[str, list] | None = None,
    chords: list[int] | None = None,
    swing: int | None = None,
    levels: dict[str, int] | None = None,
    intro_once: bool = False,
) -> Song:
    """
    Compose a song. The same arguments and seed always give the same song.

    Args:
        style (str): Name of the style, one of STYLES.
        key (str | None): Key note, such as "C#". Chosen from the seed by default.
        scale (str | None): Name of the scale, one of SCALES. The style's own by default.
        tempo (int | None): Beats per minute. Chosen from the style's range by default.
        seconds (float | None): Approximate length for a full piece with an intro and
            an ending, at least 16 bars long. By default, the song is a 16-bar loop.
        sections (list[str] | None): Sections of a full piece, to choose them instead of
            the length: "intro", "theme", "episode-1" to "episode-99", and "ending", which
            can only be the last one. Without an ending, the piece is a loop.
        seed (int | None): Number that sets every random choice. Random by default.
        melody (str | None): Style that the melody comes from, one of STYLES. The song is
            then a version of the one with that style and the same seed, with another tempo
            and accompaniment. It changes to the scale of its style if there is none given.
            The song has its own melody by default.
        edits (dict[str, list] | None): Bars of the melody to change, such as
            {"theme.3": [(7, 1), (None, 1), (9, 2)]}. Each note is its place in the scale,
            from 0 to 14 where 7 is the key note, or None for a rest, and its beats. Bars
            of three and four beats change into each other if the style needs it. The
            sections of a song name their bars. A change to the theme also applies each
            time that it returns, unless that bar has its own change.
        chords (list[int] | None): Chords of the first four bars of the theme, or of all
            eight, as places in the scale from 1 to 7. The melody keeps its shape and moves
            to fit them. Chosen from the seed by default.
        swing (int | None): Percentage of swing, from 0 to 100, where the first half of each
            beat is twice as long as the second one. The style's own by default.
        levels (dict[str, int] | None): Volume of some instruments, as a percentage of
            their usual one, such as {"bass": 150}.
        intro_once (bool): Whether to play the intro only the first time, and repeat the
            rest. It needs sections with an intro and without an ending.

    Returns:
        Song: The composed song.

    Raises:
        ValueError: If a value is unknown or out of range.
    """
    choices = [("style", style, STYLES), ("key", key, SEMITONES), ("scale", scale, SCALES), ("melody", melody, STYLES)]
    for name, value, allowed in choices:
        if value is not None and value not in allowed:
            raise ValueError(f"{name} must be one of {', '.join(allowed)}")
    if tempo is not None and not MIN_TEMPO <= tempo <= MAX_TEMPO:
        raise ValueError(f"tempo must be between {MIN_TEMPO} and {MAX_TEMPO}")
    if seconds is not None and not MIN_SECONDS <= seconds <= MAX_SECONDS:
        raise ValueError(f"seconds must be between {MIN_SECONDS} and {MAX_SECONDS}")
    if seed is not None and not 0 <= seed <= MAX_SEED:
        raise ValueError(f"seed must be between 0 and {MAX_SEED}")
    if sections is not None:
        if seconds is not None:
            raise ValueError("sections must not be given together with seconds")
        _check_sections(sections)
    _check_edits(edits or {})
    if chords is not None and (len(chords) not in (PHRASE_BARS, THEME_BARS) or not set(chords) <= set(range(1, 8))):
        raise ValueError(f"chords must be {PHRASE_BARS} or {THEME_BARS} numbers from 1 to 7")
    if swing is not None and not 0 <= swing <= 100:
        raise ValueError("swing must be between 0 and 100")
    for name, level in (levels or {}).items():
        if name not in PARTS or not MIN_LEVEL <= level <= MAX_LEVEL:
            raise ValueError(f"levels must be from {MIN_LEVEL} to {MAX_LEVEL} for {', '.join(PARTS)}")

    if intro_once and (not sections or len(sections) < 2 or sections[0] != "intro" or sections[-1] == "ending"):
        raise ValueError("intro_once must be used with sections that start with an intro and have no ending")

    if seed is None:
        seed = random.randint(0, MAX_SEED)
    rng = random.Random(seed)
    preset, source = STYLES[style], STYLES[melody or style]

    # Draw the key and tempo even if they are given, so that changing them keeps the melody.
    default_key = rng.choice(SEMITONES)
    speed = (rng.randint(*source.tempo) - source.tempo[0]) / (source.tempo[1] - source.tempo[0])
    default_tempo = round(preset.tempo[0] + speed * (preset.tempo[1] - preset.tempo[0]))

    new_mode = scale_mode(scale or preset.scale)
    composer = _Composer(rng, source, key or default_key, scale or source.scale, preset, new_mode, edits or {}, chords)
    tempo = tempo or default_tempo
    if seconds is not None:
        sections = _plan_sections(bars=seconds * tempo / 60 / preset.beats_per_bar)
    elif sections is not None:
        bars = sum(SECTION_BARS[name.split("-")[0]] for name in sections)
        length = bars * preset.beats_per_bar * 60 / tempo
        if length > MAX_SECONDS:
            raise ValueError(f"sections must last at most {MAX_SECONDS} seconds, not {length:.0f}")

    parts = composer.piece(sections) if sections else composer.loop()
    for section in parts:
        section.swing = (preset.swing if swing is None else swing) / 100
    return Song(
        style=style,
        key=composer.key,
        scale=composer.scale if composer.mode == new_mode else new_mode,
        tempo=tempo,
        seed=seed,
        sections=parts,
        melody=melody if melody != style else None,
        levels={name: level / 100 for name, level in (levels or {}).items() if level != 100},
        loop_from=1 if intro_once else 0,
    )

def compose_versions(style: str = "adventure", melody: str | None = None, seed: int | None = None, **options) -> dict[str, Song]:
    """
    Compose a version of a song in every style, all with the same melody.

    Args:
        style (str): Style of the song.
        melody (str | None): Style that the melody comes from, if it is another one.
        seed (int | None): Number that sets every random choice. Random by default.
        **options: Other options of compose_song.

    Returns:
        dict: The song of each style, by its name.

    Raises:
        ValueError: If a value is unknown or out of range.
    """
    if seed is None:
        seed = random.randint(0, MAX_SEED)
    return {name: compose_song(name, melody=melody or style, seed=seed, **options) for name in STYLES}

def _check_sections(names: list[str]):
    """
    Raise ValueError if a piece cannot have these sections.
    """
    if not names:
        raise ValueError("sections must have at least one section")
    for name in names:
        if not SECTION_NAMES.fullmatch(name):
            raise ValueError(f"sections must be intro, theme, episode-1 to episode-99 or ending, not {name}")
    if "ending" in names[:-1]:
        raise ValueError("sections must have the ending in the last place")

def _check_edits(edits: dict[str, list]):
    """
    Raise ValueError if a melody cannot have these changes.
    """
    for name, notes in edits.items():
        if not BAR_NAMES.fullmatch(name):
            raise ValueError(f"edits must be for bars such as theme.1 or episode-2.8, not {name}")
        if any(degree is not None and degree not in range(TOP_DEGREE + 1) for degree, _ in notes):
            raise ValueError(f"edits must have notes from 0 to {TOP_DEGREE} in {name}")
        if any(not beats or beats < 0 or beats % SHORTEST_NOTE for _, beats in notes):
            raise ValueError(f"edits must have lengths in steps of {SHORTEST_NOTE} beats in {name}")
        if sum(beats for _, beats in notes) not in METERS:
            raise ValueError(f"edits must have {' or '.join(map(str, METERS))} beats in {name}")

def _fit_meter(bar: list, beats_per_bar: int) -> list:
    """
    Change a bar of four beats into one of three, where its second half goes twice as fast,
    or one of three into one of four, where its first beat lasts twice as long.
    """
    length = sum(beats for _, beats in bar)
    if length == beats_per_bar:
        return bar

    def move(beat: float) -> float:
        if beats_per_bar < length:
            return beat if beat < 2 else 2 + (beat - 2) / 2
        return beat * 2 if beat < 1 else beat + 1

    fitted, start = [], 0
    for step, beats in bar:
        fitted.append((step, move(start + beats) - move(start)))
        start += beats
    return fitted

def _plan_sections(bars: float) -> list[str]:
    """
    Choose the sections of a piece of about the given bars. The theme returns between
    episodes that are new each time.
    """
    around = SECTION_BARS["intro"] + SECTION_BARS["ending"]
    parts = max(1, round((bars - around) / THEME_BARS))
    middle = [f"episode-{part // 2 + 1}" if part % 2 else "theme" for part in range(parts)]
    return ["intro", *middle, "ending"]

class _Composer:
    """
    Writes the sections of one song. The melody follows its own style and scale, and is
    then played with the accompaniment of another style and in another mode, or the same.
    """
    def __init__(
        self, rng: random.Random, style: Style, key: str, scale: str, accompaniment: Style, new_mode: str, edits: dict,
        chords: list[int] | None,
    ):
        self.rng = rng
        self.style = style
        self.key = key
        self.scale = scale
        self.mode = scale_mode(scale)
        self.accompaniment = accompaniment
        self.new_mode = new_mode
        self.edits = edits
        self.chords = chords
        self.beats_per_bar = accompaniment.beats_per_bar
        self.scale_size = len(SCALES[scale])
        self.top_step = LEAD_OCTAVES * self.scale_size

    def loop(self) -> list[Section]:
        """
        Write a 16-bar loop: the theme, a contrasting phrase, and the theme again.
        """
        theme, degrees = self._main_theme()
        episode = self._theme(avoid=degrees)
        opening, closing = self._name_bars("theme", theme)
        contrast, _ = self._name_bars("episode-1", episode)
        return [
            self._section("theme", [opening, closing]),
            self._section("contrast", [contrast]),
            self._section("theme", [closing]),
        ]

    def piece(self, names: list[str]) -> list[Section]:
        """
        Write a piece with the given sections. The theme is slightly varied each time
        that it returns.
        """
        theme, degrees = self._main_theme()

        # Always write the episodes and variations in this order, so that each one stays
        # the same when other sections are added, moved or removed.
        numbers = [int(name.removeprefix("episode-")) for name in names if name.startswith("episode-")]
        episodes, variations = [], [theme]
        for _ in range(max([*numbers, names.count("theme") - 1])):
            episodes.append(self._theme(avoid=degrees))
            variations.append([self._vary(phrase) for phrase in theme])

        episodes = [self._name_bars(f"episode-{i}", episode) for i, episode in enumerate(episodes, start=1)]
        variations = [self._name_bars(f"theme-{i}" if i > 1 else "theme", variation) for i, variation in enumerate(variations, start=1)]
        theme = variations[0]

        sections = []
        themes = iter(variations)
        for name in names:
            if name == "intro":
                sections.append(self._section("intro", [theme[0]], lead=False))
            elif name == "theme":
                sections.append(self._section("theme", next(themes)))
            elif name == "ending":
                sections.append(self._ending(theme[1]))
            else:
                number = int(name.removeprefix("episode-"))
                sections.append(self._section(f"episode {number}", episodes[number - 1]))
        return sections

    def _main_theme(self) -> tuple[tuple[_Phrase, _Phrase], tuple]:
        """
        Write the theme, with the chosen chords if there are any.

        Returns:
            tuple: The two phrases, and the chords that the seed gives them. The episodes
                avoid those, so that they stay the same with other chords.
        """
        before = self.rng.getstate()
        theme = self._theme()
        degrees = theme[0].degrees
        if self.chords:
            self.rng.setstate(before)
            theme = self._theme(chosen=self.chords)
        return theme, degrees

    def _theme(self, avoid: tuple | None = None, chosen: list[int] | None = None) -> tuple[_Phrase, _Phrase]:
        """
        Write two phrases that start alike. The second one comes to rest on the key note.
        The chords to avoid keep other parts of the song different from the main theme.
        """
        degrees = self.rng.choice([chords for chords in PROGRESSIONS[self.mode] if chords != avoid])
        cadence = degrees[:2] + CADENCES[self.mode]
        if chosen:
            degrees = tuple(chosen[:PHRASE_BARS])
            cadence = tuple(chosen[PHRASE_BARS:]) or degrees[:2] + CADENCES[self.mode]
        rhythm, contrast = self.rng.sample(self.style.rhythms, 2)
        shape, contrast_shape = self._shape(rhythm), self._shape(contrast)
        start = self.rng.randint(self.scale_size // 2, self.top_step - self.scale_size // 2)

        # The same idea twice, something new, then a longer note to breathe.
        bars = [
            self._bar(rhythm, shape, start, degrees[0]),
            self._bar(rhythm, shape, start, degrees[1]),
            self._bar(contrast, contrast_shape, start, degrees[2]),
        ]
        ending = self.rng.choice(self.style.endings)
        opening = _Phrase(degrees, [*bars, self._bar(ending, self._shape(ending), start, degrees[3])])

        last_bar = self._bar(ending, self._shape(ending), start, cadence[3], end_on_key=cadence[3] == 1)
        first_bars = bars[:2] if cadence[:2] == degrees[:2] else [
            self._bar(rhythm, shape, start, degree) for degree in cadence[:2]
        ]
        closing = _Phrase(cadence, [
            *first_bars,
            self._bar(contrast, contrast_shape, start, cadence[2]),
            last_bar,
        ])
        return opening, closing

    def _name_bars(self, name: str, phrases: tuple | list) -> list[_Phrase]:
        """
        Name the bars of two phrases, and change those that have an edit.
        """
        named = []
        for phrase in phrases:
            lead, names = [], []
            for bar in phrase.lead:
                number = PHRASE_BARS * len(named) + len(lead) + 1
                names.append(f"{name}.{number}")
                original = [
                    (None if step is None else semitones_to_degree(self.mode, self._semitones(step)), beats)
                    for step, beats in bar
                ]
                follows = f"theme.{number}" if name.startswith("theme") else None
                played = self.edits.get(names[-1]) or self.edits.get(follows) or original
                lead.append(_fit_meter(played, self.beats_per_bar))
            named.append(_Phrase(phrase.degrees, lead, tuple(names)))
        return named

    def _shape(self, rhythm: tuple) -> list[int]:
        """
        Choose how a melody moves, as scale steps away from its first note.
        """
        shape = [0]
        for _ in rhythm[1:]:
            moves = [move for move in STEPS if abs(shape[-1] + move) <= MAX_DRIFT]
            shape.append(shape[-1] + self.rng.choice(moves))
        return shape

    def _bar(self, rhythm: tuple, shape: list, start: int, degree: int, end_on_key: bool = False) -> list:
        """
        Fit a melody shape to a chord. Notes on the strong beats land on the chord.
        """
        chord = {tone % 12 for tone in chord_tones(self.mode, degree)}
        bar = []
        beat = 0
        for beats, move in zip(rhythm, shape):
            if beats < 0:
                bar.append((None, -beats))
            else:
                step = min(max(start + move, 0), self.top_step)
                if beat % 2 == 0:
                    step = self._nearest_step(step, chord)
                bar.append((step, beats))
            beat += abs(beats)

        if end_on_key:
            last = max(i for i, (step, _) in enumerate(bar) if step is not None)
            bar[last] = (self._nearest_step(bar[last][0], {0}), bar[last][1])
        return bar

    def _nearest_step(self, step: int, tones: set) -> int:
        """
        Find the closest scale step whose note is one of the given tones.
        """
        steps = [s for s in range(self.top_step + 1) if self._semitones(s) % 12 in tones]
        return min(steps, key=lambda s: abs(s - step))

    def _semitones(self, step: int) -> int:
        """
        Convert a scale step to semitones above the key note.
        """
        octave, index = divmod(step, self.scale_size)
        return SCALES[self.scale][index] + 12 * octave

    def _vary(self, phrase: _Phrase) -> _Phrase:
        """
        Decorate a phrase by splitting some long notes, so a repeat is not identical.
        """
        lead = []
        for bar in phrase.lead:
            varied = []
            for step, beats in bar:
                if step is not None and beats >= 1 and self.rng.random() < VARIATION_CHANCE:
                    neighbour = step + 1 if step < self.top_step else step - 1
                    varied += [(step, beats / 2), (neighbour, beats / 2)]
                else:
                    varied.append((step, beats))
            lead.append(varied)
        # The very last note stays, so the phrase still ends where it should.
        return _Phrase(phrase.degrees, [*lead[:-1], phrase.lead[-1]])

    def _section(self, name: str, phrases: list | tuple, lead: bool = True) -> Section:
        """
        Turn phrases into a section with its three tracks.
        """
        degrees = self._played_degrees([degree for phrase in phrases for degree in phrase.degrees])
        if lead:
            melody = [self._lead_note(*note) for phrase in phrases for bar in phrase.lead for note in bar]
        else:
            melody = [Note(None, len(degrees) * self.beats_per_bar)]
        return Section(
            name=name,
            chords=[chord_name(self.key, self.new_mode, degree) for degree in degrees],
            tracks={
                "lead": melody,
                "harmony": self._accompany(self.accompaniment.harmony, HARMONY_START, degrees),
                "bass": self._accompany(self.accompaniment.bass, BASS_START, degrees),
                **self._pads(degrees),
                **(self._drums(len(degrees)) if lead else {}),
            },
            lead_bars=[name for phrase in phrases for name in phrase.names] if lead else [],
            beats_per_bar=self.beats_per_bar,
        )

    def _ending(self, phrase: _Phrase) -> Section:
        """
        Repeat a phrase and hold its last chord for the whole bar.
        """
        section = self._section("ending", [phrase])
        *degrees, last = self._played_degrees(phrase.degrees)
        harmony, bass = self.accompaniment.harmony, self.accompaniment.bass
        for track, pattern, start in [("harmony", harmony, HARMONY_START), ("bass", bass, BASS_START)]:
            section.tracks[track] = [
                *self._accompany(pattern, start, degrees),
                *self._accompany([(0, self.beats_per_bar)], start, [last]),
            ]
        for drum, notes in self._drums(len(degrees)).items():
            section.tracks[drum] = [*notes, Note(None, self.beats_per_bar)]
        return section

    def _played_degrees(self, degrees: list | tuple) -> list[int]:
        """
        Get the chords to play. Some become tense in another mode, where a similar one does
        the same job. For example, the seventh one is major in minor but diminished in major.
        """
        if self.new_mode == self.mode:
            return list(degrees)
        return [SUBSTITUTES[degree] if is_tense(self.new_mode, degree) else degree for degree in degrees]

    def _pads(self, degrees: list) -> dict[str, list[Note]]:
        """
        Hold the chord of each bar with three voices, kept close to the key note.
        """
        pads = {}
        for voice in range(3):
            tones = [(chord_tones(self.new_mode, degree)[voice] + 5) % 12 - 5 for degree in degrees]
            pads[f"pad_{voice + 1}"] = [Note(self._pitch(HARMONY_START, tone), self.beats_per_bar) for tone in tones]
        return pads

    def _drums(self, bars: int) -> dict[str, list[Note]]:
        """
        Repeat the drum rhythms of the style, with its fill at the end of each phrase.
        """
        drums, fill = self.accompaniment.drums, self.accompaniment.fill
        return {
            drum: [
                Note(DRUM_NOTES[drum] if beats > 0 else None, abs(beats))
                for bar in range(1, bars + 1)
                for beats in (rhythm if bar % PHRASE_BARS else fill.get(drum, rhythm))
            ]
            for drum, rhythm in drums.items()
        }

    def _accompany(self, pattern: list, start: int, degrees: list) -> list[Note]:
        """
        Play a pattern over the chord of each bar.
        """
        notes = []
        for degree in degrees:
            root, third, fifth = chord_tones(self.new_mode, degree)
            tones = (root, third, fifth, root + 12)
            if root > 6: # keep the chords close together
                tones = tuple(tone - 12 for tone in tones)
            for tone, beats in pattern:
                pitch = None if tone is None else self._pitch(start, tones[tone])
                notes.append(Note(pitch, beats))
        return notes

    def _lead_note(self, degree: int | None, beats: float) -> Note:
        """
        Convert a place in the scale to a note of the melody.
        """
        if degree is None:
            return Note(None, beats)
        return Note(self._pitch(LEAD_START, degree_to_semitones(self.new_mode, degree)), beats)

    def _pitch(self, start: int, semitones: int) -> str:
        """
        Get the note at a distance from the lowest key note of a track.
        """
        key_note = start + (SEMITONES.index(self.key) - start) % 12
        return note_name(key_note + semitones)
