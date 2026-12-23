"""
Sound effects for games, made with the channels of the console sound.

An effect is a few channels that play at once. Each one has a pitch and a volume for each
tick, which is how the games of a NES made their effects.
"""
import random
from collections.abc import Callable, Iterable
from dataclasses import dataclass
from io import BytesIO
from typing import BinaryIO
from zipfile import ZipFile

import numpy as np

from app.audio import AUDIO_WRITERS
from app.composer import MAX_SEED
from app.console import CPU_HZ, LEVELS, TICK, noise_bits, pulse, triangle, volume_steps
from app.notes import SEMITONES, note_to_frequency
from app.oscillator import play_table, wave_table
from app.synth import SAMPLE_RATE

PEAK = 0.7 # every effect is as loud as the others at its loudest point
MIN_PITCH, MAX_PITCH = -12, 12 # semitones
MIN_LENGTH, MAX_LENGTH = 0.5, 2 # times the usual length
DUTIES = (0.125, 0.25, 0.5)

@dataclass(frozen=True)
class Channel:
    """
    A channel of an effect. It is a noise if it has no harmonics.
    """
    frequencies: np.ndarray # Hz at each tick. For a noise, how often it changes
    levels: np.ndarray # volume at each tick, from 0 to LEVELS
    harmonics: Callable | None = None

@dataclass(frozen=True)
class Effect:
    kind: str
    key: str
    seed: int
    channels: list[Channel]

def make_effect(kind: str, seed: int = 0, key: str | None = None, pitch: int = 0, length: float = 1) -> Effect:
    """
    Make a sound effect.

    Args:
        kind (str): Name of the effect, one of EFFECTS.
        seed (int): Number that sets every random choice. Each one gives another variation.
        key (str | None): Key that the notes of the effect fit in, such as "C#", both in
            major and minor. Random by default.
        pitch (int): Semitones to move the effect up, or down if negative.
        length (float): How many times longer than usual the effect is.

    Returns:
        Effect: The effect. The same options always give the same one.

    Raises:
        ValueError: If an option is not known or is out of range.
    """
    if kind not in EFFECTS:
        raise ValueError(f"kind must be one of {', '.join(EFFECTS)}")
    if key is not None and key not in SEMITONES:
        raise ValueError(f"key must be one of {', '.join(SEMITONES)}")
    if not 0 <= seed <= MAX_SEED:
        raise ValueError(f"seed must be between 0 and {MAX_SEED}")
    if not MIN_PITCH <= pitch <= MAX_PITCH:
        raise ValueError(f"pitch must be between {MIN_PITCH} and {MAX_PITCH}")
    if not MIN_LENGTH <= length <= MAX_LENGTH:
        raise ValueError(f"length must be between {MIN_LENGTH} and {MAX_LENGTH}")

    rng = random.Random(f"{kind} {seed}")
    random_key = rng.choice(SEMITONES)
    key = key or random_key
    octave = 5 if SEMITONES.index(key) < 6 else 4 # keeps every key in the same range
    channels = []
    for channel in EFFECTS[kind].make(rng, note_to_frequency(f"{key}{octave}")):
        ticks = (np.arange(round(len(channel.levels) * length)) / length).astype(int)
        frequencies = channel.frequencies[ticks] * 2 ** (pitch / 12)
        channels.append(Channel(frequencies, channel.levels[ticks], channel.harmonics))
    return Effect(kind, key, seed, channels)

def render_effect(effect: Effect) -> np.ndarray:
    """
    Play an effect.

    Args:
        effect (Effect): Effect to play.

    Returns:
        np.ndarray: Mono samples from -1 to 1, with shape (samples, 1).
    """
    mix = np.zeros(TICK * max(len(channel.levels) for channel in effect.channels), dtype=np.float32)
    for channel in effect.channels:
        samples = TICK * len(channel.levels)
        cycles = np.cumsum(np.repeat(channel.frequencies, TICK)) / SAMPLE_RATE
        if channel.harmonics is None:
            wave = noise_bits()[cycles.astype(int) % len(noise_bits())]
        else: # each tick has its own table, because low notes hold more harmonics
            wave = np.concatenate([
                play_table(wave_table(channel.harmonics, frequency), piece)
                for frequency, piece in zip(channel.frequencies, np.split(cycles, len(channel.levels)))
            ])
        mix[:samples] += wave * volume_steps(channel.levels, samples)
    return (mix * PEAK / np.abs(mix).max())[:, np.newaxis]

def write_effect(effect: Effect, file: BinaryIO, extension: str):
    """
    Write an effect as audio.

    Args:
        effect (Effect): Effect to write.
        file (BinaryIO): Open file to write to.
        extension (str): Format of the file, one of AUDIO_WRITERS.
    """
    AUDIO_WRITERS[extension]([render_effect(effect)], file)

def write_effects(effects: Iterable[Effect], file: BinaryIO):
    """
    Write a ZIP with a WAV file for each effect, named after its kind.

    Args:
        effects (Iterable[Effect]): Effects to write, each of another kind.
        file (BinaryIO): Open file to write to.
    """
    with ZipFile(file, "w") as archive:
        for effect in effects:
            contents = BytesIO()
            write_effect(effect, contents, ".wav")
            archive.writestr(f"{effect.kind}.wav", contents.getvalue())

# The recipes. Each one takes the random choices and the root note of the key. Notes are
# the root, the fourth, the fifth and their octaves, which fit both major and minor.

def _jump(rng: random.Random, root: float) -> list[Channel]:
    ticks = rng.randint(12, 20)
    bend = rng.uniform(0.6, 1.6)
    rise = np.linspace(0, 1, ticks) ** bend * rng.uniform(10, 22)
    start = root / rng.choice([2, 2, 4])
    return [Channel(start * 2 ** (rise / 12), _fade(ticks, hold=0.4), pulse(rng.choice(DUTIES)))]

def _coin(rng: random.Random, root: float) -> list[Channel]:
    first, second = rng.choice([(7, 12), (7, 12), (0, 7), (0, 12), (12, 19), (5, 12), (7, 19)])
    short, long = rng.randint(3, 6), rng.randint(18, 36)
    frequencies = _notes(root * rng.choice([1, 2]), [(first, short), (second, long)])
    levels = np.concatenate([np.full(short, LEVELS), _fade(long, hold=0.1)])
    return [Channel(frequencies, levels, pulse(rng.choice([0.25, 0.5])))]

def _powerup(rng: random.Random, root: float) -> list[Channel]:
    steps = rng.choice([(0, 7, 12), (0, 5, 7, 12), (0, 7, 12, 19), (0, 7, 5, 12)])
    shifts = rng.choice([(0,), (0, 12), (0, 5), (0, 5, 12)])
    short, long = rng.randint(3, 5), rng.randint(16, 28)
    notes = [step + shift for shift in shifts for step in steps]
    frequencies = _notes(root / 2, [*((note, short) for note in notes), (notes[-1], long)])
    levels = np.concatenate([np.full(short * len(notes), 13), _fade(long, hold=0.2)])
    duty = pulse(rng.choice(DUTIES))

    # The other channel repeats it a moment later and more quietly, like an echo.
    delay = rng.randint(4, 7)
    echo = Channel(np.append(np.full(delay, root), frequencies), np.append(np.zeros(delay), levels // 3), duty)
    return [Channel(frequencies, levels, duty), echo]

def _laser(rng: random.Random, root: float) -> list[Channel]:
    ticks = rng.randint(8, 18)
    shots = rng.choice([1, 1, 1, 2, 3])
    sweep = np.geomspace(root * rng.uniform(2, 5), root * rng.uniform(0.2, 0.6), ticks)
    return [Channel(np.tile(sweep, shots), np.tile(_fade(ticks, hold=0.3), shots), pulse(rng.choice(DUTIES)))]

def _explosion(rng: random.Random, root: float) -> list[Channel]:
    ticks = rng.randint(40, 85)
    noise = np.geomspace(CPU_HZ / rng.uniform(60, 200), CPU_HZ / rng.uniform(1000, 3000), ticks)
    crackle = np.array([rng.randint(0, 4) for _ in range(ticks)])
    levels = np.maximum(_fade(ticks, hold=0.1) - crackle, 0)
    boom = rng.randint(14, 24)
    return [
        Channel(noise, levels),
        Channel(np.geomspace(rng.uniform(140, 220), 40, boom), _fade(boom, hold=0.5), triangle),
    ]

def _hit(rng: random.Random, root: float) -> list[Channel]:
    ticks = rng.randint(7, 13)
    noise = np.geomspace(CPU_HZ / rng.uniform(30, 120), CPU_HZ / rng.uniform(200, 800), ticks)
    tone = np.geomspace(rng.uniform(350, 900), rng.uniform(70, 140), ticks)
    return [Channel(noise, _fade(ticks)), Channel(tone, _fade(ticks, hold=0.3), pulse(rng.choice(DUTIES)))]

def _click(rng: random.Random, root: float) -> list[Channel]:
    notes = rng.choice([(12,), (7,), (19,), (7, 12), (12, 7), (12, 19), (0, 12)])
    short, long = rng.randint(2, 3), rng.randint(3, 8)
    frequencies = _notes(root * rng.choice([1, 2]), [*((note, short) for note in notes), (notes[-1], long)])
    levels = np.concatenate([np.full(short * len(notes), 13), _fade(long, start=rng.randint(6, 10))])
    return [Channel(frequencies, levels, pulse(rng.choice(DUTIES)))]

def _error(rng: random.Random, root: float) -> list[Channel]:
    first, second = rng.choice([(0, 0), (7, 0), (5, 0), (12, 0), (0, -5)])
    short, gap, long = rng.randint(5, 8), rng.randint(1, 3), rng.randint(12, 20)
    frequencies = _notes(root / 4, [(first, short + gap), (second, long)])
    levels = np.concatenate([np.full(short, 13), np.zeros(gap), _fade(long, start=13, hold=0.6)])
    return [Channel(frequencies, levels, pulse(rng.choice([0.25, 0.5])))]

def _notes(root: float, notes: list[tuple[int, int]]) -> np.ndarray:
    """
    Get the frequency at each tick of some notes, given as semitones above the root and ticks.
    """
    semitones, ticks = zip(*notes)
    return root * 2 ** (np.repeat(semitones, ticks) / 12)

def _fade(ticks: int, start: int = LEVELS, hold: float = 0) -> np.ndarray:
    """
    Get volume levels that go down to 1, after staying at the start for a share of the time.
    """
    return np.ceil(start * np.clip(np.linspace(1, 0, ticks, endpoint=False) / (1 - hold), 0, 1)).astype(int)

@dataclass(frozen=True)
class Recipe:
    description: str
    make: Callable

EFFECTS = {
    "jump": Recipe("A quick rise", _jump),
    "coin": Recipe("Two bright notes", _coin),
    "powerup": Recipe("Climbing notes with an echo", _powerup),
    "laser": Recipe("A fast fall, once or in a burst", _laser),
    "explosion": Recipe("Noise that fades into a rumble", _explosion),
    "hit": Recipe("A short, hard knock", _hit),
    "click": Recipe("A tiny blip for menus", _click),
    "error": Recipe("Two low notes that say no", _error),
}
