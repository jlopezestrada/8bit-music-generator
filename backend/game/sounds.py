"""
The sound effects of the game "Chiptail and the Great Quiet".

Some come from app.effects as they are. The others are recipes of the same kind: a few channels
that play at once, each with a pitch and a volume for each tick, a sixtieth of a second. Run
from the backend folder:

    python -m game.sounds            # write web/game/js/data/sounds.js
    python -m game.sounds --listen   # save every effect as WAV in generated_melodies/game
"""
import argparse
import json
import random
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from app.console import CPU_HZ, LEVELS, pulse, triangle
from app.effects import Channel, Effect, make_effect, render_effect, write_effect
from app.notes import note_index
from app.synth import OUTPUT_DIR, SAMPLE_RATE

SOUNDS_FILE = Path(__file__).resolve().parent.parent / "web" / "game" / "js" / "data" / "sounds.js"

C0 = 440 * 2 ** (-57 / 12) # Hz

def sine(numbers: np.ndarray) -> np.ndarray:
    """
    Get the harmonics of a pure tone, for bells, glass and birds.
    """
    return (numbers == 1).astype(float)

# The place of each wave in this list is its number in the data, as in WAVES of synth.js.
WAVES = {"noise": None, "pulse12": pulse(0.125), "pulse25": pulse(0.25), "pulse50": pulse(0.5), "triangle": triangle, "sine": sine}

@dataclass(frozen=True)
class Sound:
    """
    An effect as the game plays it.

    The notes of a sound with a tune are written in C, and the game moves them to the key of the
    song that plays. "key" is for roots, fourths and fifths, which fit any song. "scale" is for
    the notes C, D, E, G and A.
    """
    channels: list[Channel]
    loud: float # how loud it is, in decibels. The music is at about -18
    tune: str | None = None
    vary: int = 0 # cents that the pitch changes each time, so that repeats do not tire

# Bricks. Pitches are in Hz, one for each tick. Levels go from 0 to 15.

def wave(name: str, pitches, levels) -> Channel:
    """
    Make a channel. A single pitch or level lasts as long as the other list.
    """
    ticks = max(np.size(pitches), np.size(levels))
    pitches = np.broadcast_to(np.asarray(pitches, dtype=float), ticks) if np.size(pitches) == 1 else np.asarray(pitches, dtype=float)
    levels = np.full(ticks, levels) if np.size(levels) == 1 else np.asarray(levels)
    ticks = min(len(pitches), len(levels))
    return Channel(pitches[:ticks], np.clip(np.round(levels[:ticks]), 0, LEVELS).astype(int), WAVES[name])

def noise(periods, levels) -> Channel:
    """
    Make a noise channel. A low period, such as 8, is bright, and a high one, such as 1000, rumbles.
    """
    return wave("noise", CPU_HZ / np.asarray(periods, dtype=float), levels)

def fade(ticks: int, start: float = LEVELS, hold: float = 0) -> np.ndarray:
    """
    Get levels that go down to 1, after staying at the start for a share of the time.
    """
    return np.ceil(start * np.clip(np.linspace(1, 0, ticks, endpoint=False) / (1 - hold), 0, 1))

def ring(ticks: int, start: float = LEVELS, half: float = 10) -> np.ndarray:
    """
    Get levels that halve every few ticks, like a bell or a string.
    """
    return start * 0.5 ** (np.arange(ticks) / half)

def swell(ticks: int, top: float = LEVELS, peak: float = 0.4) -> np.ndarray:
    """
    Get levels that go up and down again.
    """
    return np.interp(np.arange(ticks), [0, peak * (ticks - 1), ticks - 1], [1, top, 1])

def slide(start: float, end: float, ticks: int, bend: float = 1) -> np.ndarray:
    """
    Get a pitch that moves from one frequency to another.
    """
    return start * (end / start) ** (np.linspace(0, 1, ticks) ** bend)

def path(points: list[tuple[int, float]]) -> np.ndarray:
    """
    Get a pitch that goes through some points, each a tick and a frequency.
    """
    ticks, pitches = zip(*points)
    return 2 ** np.interp(np.arange(ticks[-1] + 1), ticks, np.log2(pitches))

def shake(pitches, semitones: float, hz: float) -> np.ndarray:
    """
    Make a pitch tremble.
    """
    pitches = np.asarray(pitches, dtype=float)
    return pitches * 2 ** (semitones / 12 * np.sin(2 * np.pi * hz * np.arange(len(pitches)) / 60))

def pitch(name: str) -> float:
    """
    Get the frequency of a note such as "C5".
    """
    return C0 * 2 ** (note_index(name) / 12)

def tune(notes: str, ticks: int, last: int | None = None) -> np.ndarray:
    """
    Play notes such as "C5 G5 C6" one after another. The last one can be longer.
    """
    pitches = [pitch(name) for name in notes.split()]
    return np.repeat(pitches, [ticks] * (len(pitches) - 1) + [last or ticks])

def steps(notes: str, ticks: int, last: int, start: float = 13, half: float = 8) -> np.ndarray:
    """
    Get the levels for tune: each note starts loud, and the last one rings.
    """
    each = np.maximum(start - np.arange(ticks), 4)
    return np.concatenate([*[each] * (len(notes.split()) - 1), ring(last, start, half)])

def melody(name: str, notes: str, ticks: int, last: int, start: float = 13, half: float = 8) -> Channel:
    """
    Play a quick run of notes that ends in one that rings.
    """
    return wave(name, tune(notes, ticks, last), steps(notes, ticks, last, start, half))

def later(ticks: int, channel: Channel, share: float = 1) -> Channel:
    """
    Play a channel after some ticks, maybe more quietly. This makes echoes.
    """
    return Channel(
        np.concatenate([np.full(ticks, channel.frequencies[0]), channel.frequencies]),
        np.concatenate([np.zeros(ticks, dtype=int), np.round(channel.levels * share).astype(int)]),
        channel.harmonics,
    )

def echoed(channel: Channel, ticks: int, share: float = 0.35) -> list[Channel]:
    return [channel, later(ticks, channel, share)]

def grain(ticks: int, seed: int, low: float, high: float) -> np.ndarray:
    """
    Get levels that jump at random, for things that crackle, roll or grind.
    """
    rng = random.Random(seed)
    return np.array([rng.uniform(low, high) for _ in range(ticks)])

def made(kind: str, seed: int, pitch: int = 0, length: float = 1) -> list[Channel]:
    """
    Take an effect of the generator, in C.
    """
    return make_effect(kind, seed, "C", pitch, length).channels

def bell(note: str, ticks: int, half: float, start: float = LEVELS, partials=((1, 1, 1), (2.76, 0.5, 0.45), (5.4, 0.28, 0.2))) -> list[Channel]:
    """
    Strike metal: pure tones that do not belong to one note, and the high ones fade first.
    Partials are times the pitch, share of the volume and share of the length.
    """
    return [
        wave("sine", np.full(max(2, round(ticks * long)), pitch(note) * times), ring(max(2, round(ticks * long)), start * share, half * long))
        for times, share, long in partials
    ]

CHURCH = ((0.5, 0.5, 1.2), (1, 1, 1), (1.19, 0.45, 0.8), (1.5, 0.35, 0.6), (2, 0.6, 0.5), (2.6, 0.3, 0.3), (4.1, 0.2, 0.15))

def whoosh(low: float, high: float, ticks: int, top: float = 11, peak: float = 0.35) -> Channel:
    """
    Cut the air: a noise that gets brighter and darker again.
    """
    return noise(path([(0, low), (round(peak * ticks), high), (ticks - 1, low * 1.3)]), swell(ticks, top, peak))

def chirps(name: str, calls: list[tuple], gap: int, start: float = 12) -> Channel:
    """
    Call like a bird. Each call is a list of frequencies that the voice passes through in 3 ticks each.
    """
    pitches, levels = [], []
    for call in calls:
        voice = path([(3 * i, hz) for i, hz in enumerate(call)])
        pitches += [voice, np.full(gap, voice[-1])]
        levels += [np.minimum(swell(len(voice), start * 1.5, 0.4), start), np.zeros(gap)]
    return wave(name, np.concatenate(pitches), np.concatenate(levels))

def flutter(levels: np.ndarray, on: int, off: int, low: float = 0.3) -> np.ndarray:
    """
    Switch a volume between high and low many times a second.
    """
    turn = np.arange(len(levels)) % (on + off) < on
    return np.where(turn, levels, levels * low)

def fork_note(note: str) -> list[Channel]:
    """
    Strike the Tuning Fork for a melody: a clear tone that rings, with a soft edge at its start.
    """
    ticks = 36
    return [
        wave("sine", shake(np.full(ticks, pitch(note)), 0.12, 5.5), ring(ticks, 15, 13)),
        wave("pulse25", pitch(note), ring(ticks, 7, 7)),
        wave("sine", pitch(note) * 4, ring(10, 4, 3)),
    ]

# The sounds. The Tuning Fork rings, so everything that it does has a clear note in it.

def make_sounds() -> dict[str, Sound]:
    """
    Make every sound of the game.
    """
    return {
        # Words and menus
        "text": Sound([wave("pulse25", pitch("C5"), [11, 7, 3])], -31, vary=90),
        "menu_move": Sound(made("click", 19, 0, 0.7), -25, "key"),
        "menu_ok": Sound(made("click", 13, 0, 1.4), -22, "key"),
        "menu_back": Sound(made("click", 22, 0, 1.2), -24, "key"),
        "error": Sound(made("error", 2), -22, "key"),
        "page": Sound([noise(np.concatenate([slide(60, 24, 7), slide(40, 18, 9)]), np.concatenate([swell(7, 8, 0.5), swell(9, 12, 0.3)]))], -29),

        # The fork
        "swing": Sound([whoosh(270, 95, 9), wave("sine", pitch("C6"), ring(16, 5, 5))], -21, "key", 25),
        "swing2": Sound([whoosh(230, 78, 9), wave("sine", pitch("G6"), ring(16, 5, 5))], -21, "key", 25),
        "swing3": Sound([whoosh(300, 62, 13, 13), wave("sine", pitch("C7"), ring(24, 7, 7)), wave("sine", pitch("G6"), ring(24, 4, 7))], -20, "key", 25),
        "spin": Sound([
            noise(np.tile(path([(0, 250), (4, 85), (8, 250)]), 3), np.concatenate([flutter(np.full(18, 11), 5, 4, 0.5), fade(9, 9)])),
            melody("sine", "C6 G6 C7 G6 C7 G7", 4, 22, 8, 6),
        ], -19, "key"),
        "charge": Sound([
            wave("pulse12", tune("C4 G4 C5 G4 C5 G5 C5 G5 C6 G5 C6 G6 C6 G6 C7 G6 C7 G6 C7", 3, 12), np.interp(np.arange(66), [0, 45, 65], [3, 11, 2])),
            wave("sine", slide(pitch("C5"), pitch("C6"), 66), np.interp(np.arange(66), [0, 50, 65], [2, 9, 1])),
        ], -26, "key"),
        "hit": Sound([*made("hit", 7), wave("sine", pitch("C6"), ring(12, 4, 4))], -17, "key", 60),
        "hit_beat": Sound([
            *made("hit", 7, 0, 1.2),
            *echoed(melody("pulse25", "C6 G6 C7", 2, 20, 11, 5), 5, 0.4),
            wave("sine", pitch("G6"), ring(26, 7, 7)),
        ], -14.5, "key"),
        "play_a": Sound(fork_note("C5"), -20, "scale"),
        "play_down": Sound(fork_note("D5"), -20, "scale"),
        "play_right": Sound(fork_note("E5"), -20, "scale"),
        "play_left": Sound(fork_note("G5"), -20, "scale"),
        "play_up": Sound(fork_note("A5"), -20, "scale"),

        # Chip
        "hurt": Sound([wave("pulse50", slide(620, 150, 14, 0.7), fade(14, 13, 0.3)), noise(slide(90, 400, 10), fade(10, 9))], -18, vary=30),
        "low_life": Sound([wave("pulse25", tune("A5 E5", 5, 8), [9, 7, 5, 2, 0, 9, 7, 5, 4, 3, 2, 1, 1])], -29),
        "roll": Sound([noise(path([(0, 700), (6, 300), (14, 900)]), swell(15, 11, 0.4))], -25, vary=80),
        "lift": Sound(made("jump", 15, 0, 0.8), -24, vary=30),
        "throw": Sound([whoosh(300, 130, 10, 10), wave("pulse12", path([(0, 380), (4, 640), (10, 300)]), fade(11, 6))], -23, vary=40),
        "swim": Sound([noise(path([(0, 900), (8, 420), (18, 1000)]), swell(19, 9, 0.4)), later(6, wave("sine", slide(260, 420, 7), fade(7, 5)))], -28, vary=120),
        "fall": Sound([wave("pulse25", shake(slide(1100, 130, 40, 1.3), 0.4, 9), fade(40, 11, 0.4))], -21),
        "land": Sound([wave("triangle", slide(150, 55, 8), fade(8, 15, 0.2)), noise(420, fade(5, 8))], -23, vary=60),
        "free": Sound(echoed(melody("pulse25", "C5 E5 G5 A5 C6 E6 G6", 2, 14, 12, 5), 5), -19, "scale"),

        # Finding things
        "note1": Sound(made("coin", 5, 0, 0.6), -22, "key"),
        "note5": Sound([melody("pulse25", "C6 G6 C7", 3, 18, 12, 5)], -21, "key"),
        "note20": Sound(echoed(melody("pulse25", "C6 F6 G6 C7 G7", 3, 24, 13, 6), 7), -20, "key"),
        "heart": Sound([melody("pulse50", "G5 C6 E6", 4, 18, 11, 6), melody("sine", "G6 C7 E7", 4, 18, 6, 5)], -21, "scale"),
        "key": Sound([*echoed(melody("pulse12", "C7 G6 C7 G7", 3, 22, 12, 6), 8), wave("sine", pitch("C7") * 2.76, ring(18, 4, 4))], -21, "key"),
        "chest": Sound([
            wave("pulse50", np.concatenate([slide(95, 150, 14), tune("C5", 8)]), np.concatenate([flutter(np.full(14, 9), 2, 2, 0.2), np.zeros(8)])),
            noise(300, np.concatenate([flutter(np.full(14, 6), 1, 3, 0), [11, 6, 3, 1]])),
            later(18, melody("pulse25", "C5 G5 C6 G6 C7", 3, 22, 12, 7)),
        ], -19, "key"),
        "secret": Sound(echoed(melody("pulse25", "C5 G5 D5 A5 E5 C6 G6", 4, 26, 12, 8), 8, 0.4), -20, "scale"),
        "star": Sound([*made("powerup", 1, 12, 0.7), later(3, melody("sine", "C6 G6 C7 G7", 3, 18, 7, 6))], -22, "key"),

        # The land
        "break": Sound([
            noise(grain(20, 5, 14, 60), fade(20, 15) * grain(20, 6, 0.4, 1)),
            later(2, wave("pulse12", grain(12, 7, 900, 2600), fade(12, 7))),
            wave("triangle", slide(240, 90, 6), fade(6, 12)),
        ], -19, vary=120),
        "cut": Sound([noise(np.concatenate([slide(44, 16, 5), slide(30, 12, 6)]), np.concatenate([fade(5, 11), fade(6, 9)]))], -25, vary=200),
        "door_open": Sound([
            noise(slide(900, 420, 24), np.append(flutter(np.full(22, 10), 2, 1, 0.5), [5, 2])),
            wave("triangle", slide(60, 110, 24), fade(24, 13, 0.7)),
        ], -21),
        "door_shut": Sound([
            noise(np.concatenate([slide(420, 800, 12), slide(300, 1500, 10)]), np.concatenate([flutter(np.full(12, 8), 2, 1, 0.5), fade(10, 15)])),
            wave("triangle", np.concatenate([slide(110, 70, 12), slide(130, 45, 10)]), np.concatenate([np.full(12, 9), fade(10, 15, 0.2)])),
        ], -19),
        "unlock": Sound([
            noise([30, 60, 60, 60, 60, 24, 50, 50], [13, 5, 1, 0, 0, 14, 6, 2]),
            wave("pulse50", [420, 420, 420, 420, 420, 640, 640, 640], [10, 5, 1, 0, 0, 12, 6, 2]),
            later(9, melody("pulse12", "G6 C7", 3, 14, 12, 5)),
        ], -21, "key"),
        "switch": Sound([*bell("C6", 30, 7), noise(20, [12, 5, 1]), later(4, wave("pulse12", pitch("G6"), ring(16, 6, 4)))], -20, "key"),
        "plate": Sound([wave("triangle", slide(190, 80, 7), fade(7, 15)), noise(254, [12, 6, 2]), later(6, wave("pulse50", 220, [9, 4, 1]))], -22),
        "push": Sound([noise(np.tile([900, 760, 1016, 640], 6)[:22], grain(22, 9, 5, 11) * np.linspace(1, 0.4, 22)), wave("triangle", shake(np.full(20, 62), 2, 14), fade(20, 9, 0.5))], -25, vary=100),
        "gear": Sound([noise([32, 90, 90, 90, 90, 90, 60, 150, 150], [12, 5, 1, 0, 0, 0, 10, 4, 1]), wave("pulse50", [300, 300, 300, 300, 300, 300, 210, 210, 210], [9, 4, 1, 0, 0, 0, 9, 4, 1])], -26, vary=30),
        "wind": Sound([noise(path([(0, 1200), (30, 480), (55, 760), (75, 400), (110, 1300)]), swell(111, 9, 0.6))], -29, vary=150),
        "rumble": Sound([noise(grain(56, 11, 1200, 3400), swell(56, 12, 0.3) * grain(56, 12, 0.6, 1)), wave("triangle", shake(np.full(56, 46), 2, 11), swell(56, 13, 0.3))], -22),
        "quake": Sound([noise(grain(96, 13, 700, 3000), swell(96, 15, 0.25) * grain(96, 14, 0.5, 1)), wave("triangle", shake(np.full(96, 42), 3, 13), swell(96, 15, 0.25))], -17),
        "thunder": Sound([
            noise(np.concatenate([slide(12, 200, 10), slide(400, 2600, 100)]), np.concatenate([fade(10, 15, 0.5), ring(100, 14, 30) * grain(100, 15, 0.35, 1)])),
            wave("triangle", slide(120, 36, 80, 0.5), fade(80, 14, 0.2)),
        ], -16),
        "water_level": Sound([
            wave("pulse50", shake(slide(90, 230, 84), 1.2, 7), swell(84, 7, 0.6)),
            noise(path([(0, 760), (50, 300), (83, 600)]), swell(84, 11, 0.6)),
            wave("sine", shake(slide(300, 700, 84), 5, 5.5), flutter(swell(84, 8, 0.7), 4, 7, 0)),
        ], -22),
        "splash": Sound([
            noise(path([(0, 130), (5, 48), (26, 420)]), ring(27, 14, 7)),
            later(6, wave("sine", np.concatenate([slide(500, 900, 5), slide(700, 1300, 5), slide(600, 1000, 6)]), np.concatenate([fade(5, 8), fade(5, 6), fade(6, 5)]))),
        ], -21, vary=80),
        "bell": Sound(bell("C4", 120, 26, LEVELS, CHURCH), -18, "key"),
        "warp": Sound([
            *echoed(wave("pulse25", tune("C5 G5 C6 D6 G6 C6 G6 C7 D7 G6 C7 G7", 5, 24), swell(79, 11, 0.6)), 7, 0.4),
            wave("sine", shake(slide(pitch("C5"), pitch("C7"), 79), 0.6, 8), swell(79, 9, 0.7)),
            noise(slide(200, 14, 79), swell(79, 5, 0.75)),
        ], -20, "key"),

        # Animals
        "cricket": Sound([wave("sine", 4300, np.tile([12, 5, 11, 4, 12, 5, 10, 3, 0, 0, 0, 0, 0], 2))], -27, vary=100),
        "bird": Sound([chirps("sine", [(2400, 3300, 2700), (2500, 3500, 2800), (3300, 2600, 3400, 2500)], 4)], -29, vary=200),
        "gull": Sound([chirps("pulse12", [(1000, 1550, 1500, 1050), (1050, 1650, 1550, 1000), (1000, 1450, 1000)], 4)], -26, vary=150),
        "squeak": Sound([chirps("pulse25", [(1500, 2300), (1700, 2500, 2100)], 2)], -25, vary=150),
        "croak": Sound([wave("pulse50", np.concatenate([slide(95, 130, 11), np.full(4, 95), slide(100, 160, 14)]), np.concatenate([flutter(np.full(11, 12), 1, 1, 0.2), np.zeros(4), flutter(np.full(14, 13), 1, 1, 0.2)]))], -22, vary=150),

        # The tools
        "cymbal": Sound([
            noise(np.tile([10, 14, 20, 14], 9), flutter(ring(36, 11, 14), 2, 2, 0.45)),
            wave("pulse12", pitch("C6") * 1.47, flutter(ring(36, 6, 14), 2, 2, 0.4)),
            wave("pulse12", pitch("C6") * 2.09, flutter(ring(36, 5, 12), 2, 2, 0.4)),
        ], -22, vary=20),
        "cymbal_hit": Sound([*bell("G6", 26, 6, 11), noise(slide(8, 30, 14), fade(14, 13))], -19, "key", 25),
        "drum_tick": Sound([wave("triangle", slide(330, 150, 9), fade(9, 15, 0.2)), noise(120, [9, 4, 1])], -21),
        "boom": Sound([*made("explosion", 3, 0, 1.0), wave("triangle", slide(170, 34, 34, 0.6), fade(34, 15, 0.4))], -13),
        "hook": Sound([wave("pulse12", shake(slide(pitch("C4"), pitch("C6"), 18, 0.8), 0.5, 20), fade(18, 12, 0.5)), whoosh(100, 40, 12, 7)], -21, "key"),
        "hook_hit": Sound([wave("pulse25", shake(np.full(20, pitch("C5")), 0.25, 14), ring(20, 14, 5)), wave("pulse12", pitch("G5"), ring(20, 7, 5)), noise(60, [11, 4, 1])], -20, "key"),
        "chime": Sound([
            *[later(4 * i, wave("sine", pitch(note), ring(44, 13 - i, 9))) for i, note in enumerate(["G7", "C7", "G6", "C6"])],
            wave("sine", pitch("C7") * 2.76, ring(20, 3, 5)),
            noise(slide(8, 24, 40), swell(40, 5, 0.3)),
        ], -20, "key"),
        "freeze": Sound([
            noise(grain(26, 16, 8, 22), swell(26, 11, 0.6) * grain(26, 17, 0.4, 1)),
            wave("sine", np.repeat(slide(900, 3600, 9), 3)[:26], flutter(fade(26, 11, 0.5), 2, 1, 0.3)),
        ], -22, vary=40),
        "ice_break": Sound([
            noise(grain(24, 18, 8, 34), ring(24, 15, 8) * grain(24, 19, 0.4, 1)),
            wave("sine", np.repeat([2900, 2100, 3400, 1700, 2500, 1400], 4), np.tile([12, 7, 3, 1], 6) * np.repeat(np.linspace(1, 0.4, 6), 4)),
        ], -19, vary=80),
        "mirror": Sound([
            wave("sine", shake(slide(pitch("C5"), pitch("C6"), 20), 0.7, 10), swell(20, 12, 0.7)),
            later(14, wave("pulse12", shake(slide(pitch("C6"), pitch("C5"), 26), 0.7, 10), fade(26, 6))),
            later(4, wave("sine", pitch("G6"), swell(34, 5, 0.3))),
        ], -21, "key"),
        "swap": Sound([
            wave("pulse12", slide(pitch("C4"), pitch("C6"), 16), swell(16, 11, 0.5)),
            wave("pulse12", slide(pitch("C6"), pitch("C4"), 16), swell(16, 11, 0.5)),
            later(14, wave("sine", pitch("G6"), ring(16, 9, 5))),
        ], -20, "key"),
        "horn": Sound([
            wave("pulse25", shake(np.concatenate([slide(pitch("G3"), pitch("C4"), 5), np.full(39, pitch("C4"))]), 0.15, 6), swell(44, 13, 0.25)),
            wave("pulse25", np.concatenate([slide(pitch("C4"), pitch("G4"), 5), np.full(39, pitch("G4"))]), swell(44, 11, 0.3)),
            wave("pulse25", np.concatenate([slide(pitch("G4"), pitch("C5"), 5), np.full(39, pitch("C5"))]), swell(44, 10, 0.35)),
            noise(slide(80, 340, 40), swell(40, 8, 0.3)),
        ], -17, "key"),
        "fire": Sound([noise(path([(0, 420), (5, 150), (26, 950)]), ring(27, 14, 9) * grain(27, 20, 0.6, 1)), wave("triangle", slide(150, 60, 14), fade(14, 9))], -22, vary=80),
        "burn": Sound([noise(grain(40, 21, 60, 340), np.where(grain(40, 22, 0, 1) > 0.55, grain(40, 23, 5, 13), 2) * np.linspace(1, 0.5, 40))], -27, vary=100),

        # Enemies
        "shoot": Sound(made("laser", 13, -5), -22, vary=60),
        "bounce": Sound(made("jump", 5), -24, vary=80),
        "charge_enemy": Sound([wave("pulse50", slide(70, 210, 30), flutter(np.linspace(5, 13, 30), 2, 2, 0.35)), noise(slide(700, 300, 30), np.linspace(1, 7, 30))], -21, vary=40),
        "teleport": Sound([wave("pulse12", np.repeat(slide(400, 2600, 10), 2) * np.tile([1, 1.5], 10), swell(20, 11, 0.5)), noise(slide(90, 20, 18), swell(18, 6, 0.5))], -22, vary=40),
        "stun": Sound([wave("sine", np.tile(tune("G6 E6 C6 E6", 3), 3), np.repeat(np.linspace(11, 3, 12), 3))], -23, "scale"),
        "sleep": Sound([wave("triangle", np.concatenate([slide(260, 330, 14), slide(300, 170, 26)]), np.concatenate([swell(14, 10, 0.8), fade(26, 11, 0.2)]))], -26, vary=60),
        "laugh": Sound([wave("pulse25", np.concatenate([slide(hz, hz * 0.8, 6) for hz in (520, 490, 462, 430, 400, 350)]), np.tile([13, 12, 9, 5, 1, 0], 6))], -21, vary=60),

        # Bosses
        "boss_hit": Sound([*made("hit", 12, -5, 1.6), wave("triangle", slide(190, 50, 20), fade(20, 15, 0.3)), wave("sine", pitch("C6"), ring(16, 5, 5))], -14, "key", 40),
        "boss_roar": Sound([
            wave("pulse50", path([(0, 60), (12, 105), (40, 88), (70, 48)]) * grain(71, 24, 0.94, 1.06), flutter(swell(71, 14, 0.25), 1, 1, 0.6)),
            wave("pulse25", path([(0, 90), (12, 158), (40, 130), (70, 71)]) * grain(71, 25, 0.93, 1.07), swell(71, 10, 0.25)),
            noise(path([(0, 760), (14, 300), (70, 1100)]), swell(71, 12, 0.25) * grain(71, 26, 0.6, 1)),
        ], -15),
        "boss_free": Sound([
            noise(slide(40, 1500, 34), fade(34, 11)),
            later(10, melody("pulse25", "C4 G4 C5 E5 G5 C6 E6 G6 C7", 4, 46, 13, 13)),
            later(16, melody("pulse12", "C4 G4 C5 E5 G5 C6 E6 G6 C7", 4, 46, 6, 13)),
            later(42, wave("sine", pitch("E6"), ring(48, 8, 14))),
            later(42, wave("sine", pitch("G6"), ring(48, 8, 14))),
        ], -16, "scale"),

        # Games and the beat
        "count": Sound(made("click", 10), -21, "key"),
        "go": Sound([wave("pulse50", pitch("C6"), fade(30, 13, 0.4)), wave("pulse25", pitch("G6"), fade(30, 6, 0.4))], -19, "key"),
        "perfect": Sound([melody("pulse25", "G6 C7 G7", 2, 18, 12, 5), wave("sine", pitch("C7"), ring(22, 8, 6))], -20, "key"),
        "good": Sound([melody("pulse25", "C6 G6", 2, 12, 11, 4)], -22, "key"),
        "miss": Sound([wave("pulse50", slide(170, 110, 10), fade(10, 10, 0.4))], -25),

        # Steps are heard thousands of times
        "step_grass": Sound([noise([130, 90, 115, 150], [7, 10, 5, 2])], -37, vary=250),
        "step_sand": Sound([noise([200, 140, 160, 200, 240], [5, 9, 7, 4, 1])], -37, vary=250),
        "step_snow": Sound([noise([300, 190, 420, 250, 400], [10, 5, 9, 5, 2])], -36, vary=200),
        "step_wood": Sound([wave("triangle", [230, 160, 120, 100], [13, 9, 4, 1]), noise(200, [7, 2])], -36, vary=150),
        "step_water": Sound([noise([60, 40, 60, 90, 120, 150], [6, 9, 6, 4, 2, 1]), wave("sine", slide(380, 620, 6), [0, 4, 7, 5, 3, 1])], -34, vary=250),
        "step_stone": Sound([noise([26, 60, 90], [11, 4, 1]), wave("triangle", [300, 200, 150], [9, 4, 1])], -37, vary=200),
    }

# Data for the game. A sound has its volume in percent, and its channels: the number of the wave,
# the pitch of each tick in cents as a distance from the one before (the first one from C0), and
# the levels as one hexadecimal digit for each tick.

WINDOW = round(0.12 * SAMPLE_RATE) # the ear needs about this long to feel how loud a sound is
MAX_VOLUME = 140 # percent. An effect peaks at 0.7, so this is just below the limit

def loudness(samples: np.ndarray) -> float:
    """
    Measure the loudest moment of a sound in decibels, as the ear hears it: with less weight on
    low and very high tones. This is the A curve of sound level meters.
    """
    samples = np.pad(samples, (0, max(0, WINDOW - len(samples))))
    spectrum = np.fft.rfft(samples)
    f = np.fft.rfftfreq(len(samples), 1 / SAMPLE_RATE) ** 2
    curve = 12194**2 * f**2 / ((f + 20.6**2) * np.sqrt((f + 107.7**2) * (f + 737.9**2)) * (f + 12194**2)) * 1.2589
    power = np.cumsum(np.concatenate([[0], np.fft.irfft(spectrum * curve, len(samples)) ** 2]))
    hop = WINDOW // 6
    return 10 * np.log10(max(power[start + WINDOW] - power[start] for start in range(0, len(samples) - WINDOW + 1, hop)) / WINDOW)

def pack_channel(channel: Channel) -> list:
    """
    Write a channel as numbers.
    """
    number = next(i for i, harmonics in enumerate(WAVES.values()) if _same(harmonics, channel.harmonics))
    cents = np.round(1200 * np.log2(channel.frequencies / C0)).astype(int)
    return [number, np.diff(cents, prepend=0).tolist(), "".join(f"{int(level):x}" for level in channel.levels)]

def _same(one: Callable | None, other: Callable | None) -> bool:
    """
    Compare two waves. app.effects makes a new function for each pulse, so this compares results.
    """
    if one is None or other is None:
        return one is other
    numbers = np.arange(1, 9)
    return np.allclose(one(numbers), other(numbers))

def unpack(channels: list) -> Effect:
    """
    Read an effect from its numbers, to play it with app.effects.
    """
    return Effect("game", "C", 0, [
        Channel(
            C0 * 2 ** (np.cumsum(cents) / 1200),
            np.array([int(level, 16) for level in levels]),
            list(WAVES.values())[number],
        )
        for number, cents, levels in channels
    ])

def pack_sound(sound: Sound) -> dict:
    """
    Write a sound as the data that the game reads, with the volume that makes it as loud as it asks.
    """
    channels = [pack_channel(channel) for channel in sound.channels]
    measured = loudness(render_effect(unpack(channels))[:, 0])
    volume = round(100 * 10 ** ((sound.loud - measured) / 20))
    data = {"volume": max(1, min(MAX_VOLUME, volume))}
    if sound.tune:
        data["tune"] = sound.tune
    if sound.vary:
        data["vary"] = sound.vary
    return {**data, "channels": channels}

def write_sounds() -> str:
    """
    Write every sound as a JavaScript module, one on each line.
    """
    return "\n".join([
        '// The sound effects of the game. Made by "python -m game.sounds": change game/sounds.py, not this file.',
        "// game/sounds.py explains the format.",
        "export const SOUNDS = {",
        *(f"{name}:{json.dumps(pack_sound(sound), separators=(',', ':'))}," for name, sound in make_sounds().items()),
        "};",
        "",
    ])

def main(arguments: list[str] | None = None):
    parser = argparse.ArgumentParser(description="Make the sound effects of the game.")
    parser.add_argument("--listen", action="store_true", help="save every effect as WAV")
    options = parser.parse_args(arguments)
    if options.listen:
        folder = OUTPUT_DIR / "game"
        folder.mkdir(parents=True, exist_ok=True)
        for name, sound in make_sounds().items():
            with open(folder / f"{name}.wav", "wb") as file:
                write_effect(unpack(pack_sound(sound)["channels"]), file, ".wav")
        print(f"WAV files in {folder}")
        return
    SOUNDS_FILE.parent.mkdir(parents=True, exist_ok=True)
    SOUNDS_FILE.write_text(write_sounds())
    print(f"{len(make_sounds())} sounds in {SOUNDS_FILE}")

if __name__ == "__main__":
    main()
