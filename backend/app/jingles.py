"""
Jingles: tunes of a few seconds for the moments of a game, such as an item found.

A jingle is a short song, so every sound can play it. It is written at a fast tempo, where
a bar lasts about a second and can have its own chord.
"""
import random
from collections.abc import Callable
from dataclasses import dataclass

from app.composer import BASS_START, DRUM_NOTES, HARMONY_START, MAX_SEED
from app.effects import MAX_LENGTH, MIN_LENGTH
from app.notes import SEMITONES, note_name
from app.song import BEATS_PER_BAR, LEAD_START, Note, Section, Song

# Chords as semitones above their root.
MAJOR = (0, 4, 7)
MINOR = (0, 3, 7)
DIMINISHED = (0, 3, 6)
AUGMENTED = (0, 4, 8)
CHORD_NAMES = {MAJOR: "", MINOR: "m", DIMINISHED: "dim", AUGMENTED: "aug"}

SMALLEST_GAP = 3 # semitones between the melody and the harmony below it

# Drum rhythms of one bar, as beats where a negative number is a rest.
ROLL = {"kick": (1, -3), "snare": (0.5,) * 8}
MARCH = {"kick": (1, -1, 1, -1), "snare": (-1, 0.5, 0.5, -1, 0.5, 0.5), "hat": (1,) * 4}
CRASH = {"kick": (1, -3), "snare": (1, -3), "hat": (4,)}
SILENCE = {}

@dataclass(frozen=True)
class Bar:
    """
    A bar of a jingle: a chord as semitones above the key note, and the melody over it as
    (semitones above the key note or None, beats) pairs.
    """
    chord: tuple
    lead: list
    drums: dict
    bass: tuple = (4,) # rhythm of the root of the chord

@dataclass(frozen=True)
class Tune:
    scale: str
    tempo: int
    bars: list[Bar]

def make_jingle(kind: str, seed: int = 0, key: str | None = None, length: float = 1) -> Song:
    """
    Make a jingle.

    Args:
        kind (str): Name of the jingle, one of JINGLES.
        seed (int): Number that sets every random choice. Each one gives another variation.
        key (str | None): Key note, such as "C#", to match a song. Set by the seed by default.
        length (float): How many times longer than usual the jingle is.

    Returns:
        Song: The jingle. The same options always give the same one.

    Raises:
        ValueError: If an option is not known or is out of range.
    """
    if kind not in JINGLES:
        raise ValueError(f"kind must be one of {', '.join(JINGLES)}")
    if key is not None and key not in SEMITONES:
        raise ValueError(f"key must be one of {', '.join(SEMITONES)}")
    if not 0 <= seed <= MAX_SEED:
        raise ValueError(f"seed must be between 0 and {MAX_SEED}")
    if not MIN_LENGTH <= length <= MAX_LENGTH:
        raise ValueError(f"length must be between {MIN_LENGTH} and {MAX_LENGTH}")

    rng = random.Random(f"jingle {kind} {seed}")
    random_key = rng.choice(SEMITONES)
    key = key or random_key
    tune = JINGLES[kind].make(rng)
    return Song(
        style=kind,
        key=key,
        scale=tune.scale,
        tempo=round(tune.tempo / length),
        seed=seed,
        sections=[_section(tune.bars, SEMITONES.index(key))],
    )

def _section(bars: list[Bar], key: int) -> Section:
    """
    Turn the bars into the tracks of a section, in a key.
    """
    tracks = {name: [] for name in ("lead", "harmony", "bass", "pad_1", "pad_2", "pad_3")}
    for bar in bars:
        tracks["lead"] += [_note(LEAD_START, key, tone, beats) for tone, beats in bar.lead]
        tracks["harmony"] += [_note(LEAD_START, key, _below(tone, bar.chord), beats) for tone, beats in bar.lead]
        tracks["bass"] += [_note(BASS_START, key, bar.chord[0] % 12 if beats > 0 else None, abs(beats)) for beats in bar.bass]
        for voice, tone in enumerate(bar.chord, start=1):
            tracks[f"pad_{voice}"].append(_note(HARMONY_START, key, (tone + 5) % 12 - 5, BEATS_PER_BAR))
    for drum, pitch in DRUM_NOTES.items():
        if any(drum in bar.drums for bar in bars):
            rhythms = [bar.drums.get(drum, (-BEATS_PER_BAR,)) for bar in bars]
            tracks[drum] = [Note(pitch if beats > 0 else None, abs(beats)) for rhythm in rhythms for beats in rhythm]

    names = []
    for bar in bars:
        root = bar.chord[0]
        quality = CHORD_NAMES[tuple(tone - root for tone in bar.chord)]
        names.append(SEMITONES[(key + root) % 12] + quality)
    return Section("jingle", names, tracks)

def _note(start: int, key: int, tone: int | None, beats: float) -> Note:
    """
    Get the note at a distance from the first key note at or above the start of a track.
    """
    return Note(None if tone is None else note_name(start + (key - start) % 12 + tone), beats)

def _below(tone: int | None, chord: tuple) -> int | None:
    """
    Get the closest note of a chord that is clearly below a note of the melody.
    """
    if tone is None:
        return None
    return next(other for other in range(tone - SMALLEST_GAP, tone - 24, -1) if _belongs(other, chord))

def _belongs(tone: int, chord: tuple) -> bool:
    return tone % 12 in {other % 12 for other in chord}

def _chord(root: int, quality: tuple = MAJOR) -> tuple:
    return tuple(root + tone for tone in quality)

def _nearest(target: float, chord: tuple) -> int:
    """
    Get the closest note of a chord to a height, in semitones above the key note.
    """
    return min((tone for tone in range(-5, 30) if _belongs(tone, chord)), key=lambda tone: abs(tone - target))

def _climb(chord: tuple, start: float, notes: int, step: int = 1) -> list[int]:
    """
    Get the notes of a chord one after another, going up, or down if the step is negative.
    """
    tones = [tone for tone in range(-12, 37) if _belongs(tone, chord)]
    first = tones.index(_nearest(start, chord))
    return [tones[first + step * i] for i in range(notes)]

def _sing(rng: random.Random, chord: tuple, rhythm: tuple, start: float, end: float) -> list:
    """
    Follow a line from one height to another with notes of a chord.
    """
    notes = []
    for i, beats in enumerate(rhythm):
        height = start + (end - start) * i / max(1, len(rhythm) - 1) + rng.uniform(-1.5, 1.5)
        notes.append((None if beats < 0 else _nearest(height, chord), abs(beats)))
    return notes

# The recipes. Each one takes the random choices.

def _fanfare(rng: random.Random) -> Tune:
    chords = rng.choice([(0, 8, 10, 0), (0, 5, 7, 0), (0, 3, 5, 0), (0, 10, 5, 0), (0, 5, 10, 0)])
    call = rng.choice([(0.5, 0.5, 1, 2), (1, 0.5, 0.5, 2), (0.5, 0.5, 0.5, 0.5, 2), (1, 1, 2), (0.5, -0.5, 0.5, 0.5, 2)])
    answers = rng.sample([(3, 1), (2, 2), (1.5, 0.5, 2), (2, 1, 1), (1.5, 1.5, 1)], 2)
    start = rng.choice([4, 7, 7, 12])
    first = _nearest(start, _chord(chords[0]))
    opening = [(None if beats < 0 else first, abs(beats)) for beats in call[:-1]] # one note that repeats
    opening.append((_climb(_chord(chords[0]), first, 2)[1], call[-1]))
    middle = [
        Bar(_chord(root), _sing(rng, _chord(root), rhythm, start + 3 + 2 * i, start + 5 + 2 * i), MARCH, (2, 2))
        for i, (root, rhythm) in enumerate(zip(chords[1:3], answers))
    ]
    final = [(rng.choice([12, 16, 19]), 4)]
    return Tune("major", rng.randint(196, 236), [
        Bar(_chord(chords[0]), opening, ROLL, (1, 1, 2)), *middle, Bar(_chord(0), final, CRASH, (1, 0.5, 0.5, 2)),
    ])

def _levelup(rng: random.Random) -> Tune:
    root = rng.choice([0, 5, 7, 10])
    rise = _climb(_chord(root), rng.choice([-5, -2, 0]), 8)
    waves = rng.choice([(0, 1, 2, 3, 4, 5, 6, 7), (0, 1, 2, 3, 2, 3, 4, 5), (0, 1, 2, 1, 2, 3, 4, 5), (0, 2, 1, 3, 2, 4, 3, 5)])
    rise = [rise[i] for i in waves]
    top = _nearest(rise[-1], _chord(0))
    ending = rng.choice([[(top, 0.5), (top, 0.5), (top, 3)], [(top, 1), (top, 3)], [(top - 1, 0.5), (top, 3.5)]])
    return Tune("major", rng.randint(200, 236), [
        Bar(_chord(root), [(tone, 0.5) for tone in rise], ROLL, (1, 1, 1, 1)), Bar(_chord(0), ending, CRASH, (1, 3)),
    ])

def _item(rng: random.Random) -> Tune:
    # The same figure on three rising chords, which open into the bright chord of the key.
    figure = rng.choice([(0, 4, 7, 12), (0, 7, 4, 7), (7, 4, 0, 4), (0, 4, 7, 4), (12, 7, 4, 7)])
    rhythm = rng.choice([(1, 1, 1, 1), (0.5, 0.5, 1, 2), (1.5, 0.5, 1, 1), (1, 1, 0.5, 1.5)])
    step = rng.choice([1, 2, 2, 3])
    bars = [
        Bar(_chord(root), [(root + tone, beats) for tone, beats in zip(figure, rhythm)], SILENCE, (2, 2))
        for root in (12 - 3 * step, 12 - 2 * step, 12 - step)
    ]
    top = rng.choice([12, 16, 19])
    bars.append(Bar(_chord(0), rng.choice([[(top, 4)], [(top, 0.5), (top, 0.5), (top, 3)]]), CRASH, (1, 3)))
    return Tune("major", rng.randint(232, 264), bars)

def _secret(rng: random.Random) -> Tune:
    chord = rng.choice([_chord(0, DIMINISHED), _chord(0, AUGMENTED), _chord(1), _chord(6)])
    tones = _climb(chord, rng.choice([5, 8, 12]), 5)
    order = rng.choice([(0, 1, 2, 3, 2, 3, 4, 3), (4, 2, 3, 1, 2, 3, 4, 4), (0, 2, 1, 3, 2, 4, 3, 4), (2, 1, 0, 2, 3, 4, 3, 4)])
    ending = rng.choice([[(tones[4], 1), (None, 3)], [(tones[3], 0.5), (tones[4], 1.5), (None, 2)], [(tones[4], 4)]])
    return Tune("minor", rng.randint(196, 232), [
        Bar(chord, [(tones[i], 0.5) for i in order], SILENCE, (4,)), Bar(chord, ending, SILENCE, (2, -2)),
    ])

def _start(rng: random.Random) -> Tune:
    root = rng.choice([5, 7, 10])
    rhythm = rng.choice([(0.5, 0.5, 1, 1, 1), (1, 0.5, 0.5, 0.5, 0.5, 1), (0.5, 0.5, 0.5, 0.5, 1, 1), (1, 1, 0.5, 0.5, 1)])
    line = _sing(rng, _chord(root), rhythm, rng.choice([2, 5]), rng.choice([12, 14]))
    top = rng.choice([12, 16, 19])
    hits = rng.choice([[(top, 1), (None, 1), (top, 1), (None, 1)], [(top, 0.5), (None, 0.5), (top, 3)], [(top, 1), (top, 3)]])
    return Tune("major", rng.randint(184, 224), [Bar(_chord(root), line, ROLL, (1, 1, 1, 1)), Bar(_chord(0), hits, CRASH, (1, 3))])

def _rest(rng: random.Random) -> Tune:
    chords = rng.choice([(0, 5, 7, 0), (5, 0, 7, 0), (0, 9, 5, 0), (5, 7, 0, 0)])
    rhythm = rng.choice([(2, 1, 1), (1, 1, 2), (1.5, 0.5, 2), (1, 2, 1)])
    start, end = rng.choice([(16, 7), (12, 4), (19, 12), (14, 5)])
    heights = [start + (end - start) * i / 3 for i in range(4)]
    bars = []
    for root, high, low in zip(chords[:3], heights, heights[1:]):
        chord = _chord(root, MINOR if root == 9 else MAJOR)
        bars.append(Bar(chord, _sing(rng, chord, rhythm, high + 2, low), SILENCE, (4,)))
    bars.append(Bar(_chord(0), [(_nearest(end, (0, 12)), 4)], SILENCE, (4,)))
    return Tune("major", rng.randint(140, 168), bars)

def _fail(rng: random.Random) -> Tune:
    chord = rng.choice([_chord(0, MINOR), _chord(0, DIMINISHED), _chord(1), _chord(6)])
    start = rng.choice([12, 15, 18])
    if rng.random() < 0.5:
        step = rng.choice([1, 2])
        fall = [_nearest(start, chord) - step * i for i in range(4)]
    else:
        fall = _climb(chord, start, 4, step=-1)
    rhythm = rng.choice([(1, 1, 1, 1), (0.5, 0.5, 1, 2), (1.5, 0.5, 1.5, 0.5)])
    low = rng.choice([0, 0, -5])
    ending = rng.choice([[(low, 4)], [(low, 1), (None, 1), (low - 1, 2)], [(low, 0.5), (low, 3.5)]])
    return Tune("minor", rng.randint(180, 220), [
        Bar(chord, list(zip(fall, rhythm)), {"kick": (1, -1, 1, -1)}, (2, 2)),
        Bar(_chord(0, MINOR), ending, {"kick": (1, -3), "snare": (1, -3)}, (1, 3)),
    ])

def _gameover(rng: random.Random) -> Tune:
    chords = rng.choice([
        [_chord(0, MINOR), _chord(8), _chord(5, MINOR)],
        [_chord(0, MINOR), _chord(10), _chord(8)],
        [_chord(8), _chord(5, MINOR), _chord(7)],
        [_chord(0, MINOR), _chord(5, MINOR), _chord(1)],
    ])
    rhythms = rng.choices([(1.5, 0.5, 2), (2, 1, 1), (1, 1, 1, 1), (3, 1), (0.5, 0.5, 1, 2)], k=3)
    start = rng.choice([12, 15, 19])
    bars = [
        Bar(chord, _sing(rng, chord, rhythm, start - 4 * i, start - 4 * (i + 1)), {"kick": (1, -3)}, (4,))
        for i, (chord, rhythm) in enumerate(zip(chords, rhythms))
    ]
    final = _chord(0, rng.choice([MINOR, MINOR, MAJOR])) # sometimes with a little hope
    bars.append(Bar(final, [(0, 4)], {"kick": (1, -3), "snare": (1, -3)}, (4,)))
    return Tune("minor", rng.randint(132, 164), bars)

@dataclass(frozen=True)
class Jingle:
    description: str
    make: Callable

JINGLES = {
    "fanfare": Jingle("A battle or a level is won", _fanfare),
    "levelup": Jingle("A character gets stronger", _levelup),
    "item": Jingle("Something special is found", _item),
    "secret": Jingle("A hidden door opens", _secret),
    "start": Jingle("The game or a race begins", _start),
    "rest": Jingle("A night at the inn", _rest),
    "fail": Jingle("A life is lost", _fail),
    "gameover": Jingle("The adventure ends here", _gameover),
}
