import random
import re
from dataclasses import dataclass

from app.notes import SEMITONES, note_name
from app.song import BEATS_PER_BAR, Note, Section, Song
from app.styles import STYLES, Style
from app.theory import CADENCES, PROGRESSIONS, SCALES, chord_name, chord_tones, scale_mode

PHRASE_BARS = 4
THEME_BARS = 2 * PHRASE_BARS
MAX_SEED = 2**31 - 1
MIN_TEMPO, MAX_TEMPO = 40, 240 # beats per minute
MIN_SECONDS, MAX_SECONDS = 30, 600

# Bars of each section that a piece can have. Episodes have a number, such as episode-1.
SECTION_BARS = {"intro": PHRASE_BARS, "theme": THEME_BARS, "episode": THEME_BARS, "ending": PHRASE_BARS}
SECTION_NAMES = re.compile(r"intro|theme|episode-[1-9]\d?|ending")

# Lowest key note of each track, in semitones above C0.
BASS_START = 24 # C2
HARMONY_START = 43 # G3
LEAD_START = 45 # A3

DRUM_NOTES = {"kick": "C2", "snare": "D2", "hat": "F#2"} # as in the General MIDI drum kit

LEAD_OCTAVES = 2
STEPS = [-3, -2, -1, -1, -1, 0, 1, 1, 1, 2, 3] # moves of the melody in scale steps, mostly small
MAX_DRIFT = 4 # scale steps that a bar can move away from its first note
VARIATION_CHANCE = 0.35

@dataclass
class _Phrase:
    """
    Four bars of music. The lead holds one list of (scale step or None, beats) per bar.
    """
    degrees: tuple
    lead: list

def compose_song(
    style: str = "adventure",
    key: str | None = None,
    scale: str | None = None,
    tempo: int | None = None,
    seconds: float | None = None,
    sections: list[str] | None = None,
    seed: int | None = None,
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

    Returns:
        Song: The composed song.

    Raises:
        ValueError: If a value is unknown or out of range.
    """
    for name, value, allowed in [("style", style, STYLES), ("key", key, SEMITONES), ("scale", scale, SCALES)]:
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

    if seed is None:
        seed = random.randint(0, MAX_SEED)
    rng = random.Random(seed)
    preset = STYLES[style]

    # Draw the key and tempo even if they are given, so that changing them keeps the melody.
    default_key = rng.choice(SEMITONES)
    default_tempo = rng.randint(*preset.tempo)

    composer = _Composer(rng, preset, key or default_key, scale or preset.scale)
    tempo = tempo or default_tempo
    if seconds is not None:
        sections = _plan_sections(bars=seconds * tempo / 60 / BEATS_PER_BAR)
    elif sections is not None:
        bars = sum(SECTION_BARS[name.split("-")[0]] for name in sections)
        length = bars * BEATS_PER_BAR * 60 / tempo
        if length > MAX_SECONDS:
            raise ValueError(f"sections must last at most {MAX_SECONDS} seconds, not {length:.0f}")

    return Song(
        style=style,
        key=composer.key,
        scale=composer.scale,
        tempo=tempo,
        seed=seed,
        sections=composer.piece(sections) if sections else composer.loop(),
    )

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
    Writes the sections of one song.
    """
    def __init__(self, rng: random.Random, style: Style, key: str, scale: str):
        self.rng = rng
        self.style = style
        self.key = key
        self.scale = scale
        self.mode = scale_mode(scale)
        self.scale_size = len(SCALES[scale])
        self.top_step = LEAD_OCTAVES * self.scale_size

    def loop(self) -> list[Section]:
        """
        Write a 16-bar loop: the theme, a contrasting phrase, and the theme again.
        """
        opening, closing = self._theme()
        contrast, _ = self._theme(avoid=opening.degrees)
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
        theme = self._theme()

        # Always write the episodes and variations in this order, so that each one stays
        # the same when other sections are added, moved or removed.
        numbers = [int(name.removeprefix("episode-")) for name in names if name.startswith("episode-")]
        episodes, variations = [], [theme]
        for _ in range(max([*numbers, names.count("theme") - 1])):
            episodes.append(self._theme(avoid=theme[0].degrees))
            variations.append([self._vary(phrase) for phrase in theme])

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

    def _theme(self, avoid: tuple | None = None) -> tuple[_Phrase, _Phrase]:
        """
        Write two phrases that start alike. The second one comes to rest on the key note.
        The chords to avoid keep other parts of the song different from the main theme.
        """
        degrees = self.rng.choice([chords for chords in PROGRESSIONS[self.mode] if chords != avoid])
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

        cadence = degrees[:2] + CADENCES[self.mode]
        last_bar = self._bar(ending, self._shape(ending), start, cadence[3], end_on_key=True)
        closing = _Phrase(cadence, [
            *bars[:2],
            self._bar(contrast, contrast_shape, start, cadence[2]),
            last_bar,
        ])
        return opening, closing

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
        degrees = [degree for phrase in phrases for degree in phrase.degrees]
        if lead:
            melody = [self._lead_note(*note) for phrase in phrases for bar in phrase.lead for note in bar]
        else:
            melody = [Note(None, len(degrees) * BEATS_PER_BAR)]
        return Section(
            name=name,
            chords=[chord_name(self.key, self.mode, degree) for degree in degrees],
            tracks={
                "lead": melody,
                "harmony": self._accompaniment(self.style.harmony, HARMONY_START, degrees),
                "bass": self._accompaniment(self.style.bass, BASS_START, degrees),
                **self._pads(degrees),
                **(self._drums(len(degrees)) if lead else {}),
            },
        )

    def _ending(self, phrase: _Phrase) -> Section:
        """
        Repeat a phrase and hold its last chord for the whole bar.
        """
        section = self._section("ending", [phrase])
        for track, pattern, start in [("harmony", self.style.harmony, HARMONY_START), ("bass", self.style.bass, BASS_START)]:
            section.tracks[track] = [
                *self._accompaniment(pattern, start, phrase.degrees[:-1]),
                *self._accompaniment([(0, BEATS_PER_BAR)], start, phrase.degrees[-1:]),
            ]
        for drum, notes in self._drums(len(phrase.degrees) - 1).items():
            section.tracks[drum] = [*notes, Note(None, BEATS_PER_BAR)]
        return section

    def _pads(self, degrees: list) -> dict[str, list[Note]]:
        """
        Hold the chord of each bar with three voices, kept close to the key note.
        """
        pads = {}
        for voice in range(3):
            tones = [(chord_tones(self.mode, degree)[voice] + 5) % 12 - 5 for degree in degrees]
            pads[f"pad_{voice + 1}"] = [Note(self._pitch(HARMONY_START, tone), BEATS_PER_BAR) for tone in tones]
        return pads

    def _drums(self, bars: int) -> dict[str, list[Note]]:
        """
        Repeat the drum rhythms of the style.
        """
        return {
            drum: [Note(DRUM_NOTES[drum] if beats > 0 else None, abs(beats)) for beats in rhythm] * bars
            for drum, rhythm in self.style.drums.items()
        }

    def _accompaniment(self, pattern: list, start: int, degrees: list | tuple) -> list[Note]:
        """
        Play a pattern over the chord of each bar.
        """
        notes = []
        for degree in degrees:
            root, third, fifth = chord_tones(self.mode, degree)
            tones = (root, third, fifth, root + 12)
            if root > 6: # keep the chords close together
                tones = tuple(tone - 12 for tone in tones)
            for tone, beats in pattern:
                pitch = None if tone is None else self._pitch(start, tones[tone])
                notes.append(Note(pitch, beats))
        return notes

    def _lead_note(self, step: int | None, beats: float) -> Note:
        """
        Convert a scale step of the melody to a note.
        """
        return Note(None if step is None else self._pitch(LEAD_START, self._semitones(step)), beats)

    def _pitch(self, start: int, semitones: int) -> str:
        """
        Get the note at a distance from the lowest key note of a track.
        """
        key_note = start + (SEMITONES.index(self.key) - start) % 12
        return note_name(key_note + semitones)
