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

def _heal(rng: random.Random, root: float) -> list[Channel]:
    steps = rng.choice([(0, 7, 12), (0, 5, 12), (7, 12, 19), (0, 12, 19)])
    short, long = rng.randint(5, 7), rng.randint(24, 36)
    frequencies = _notes(root, [*((note, short) for note in steps), (steps[-1] + 5 * rng.randint(0, 1), long)])
    swell = np.concatenate([np.arange(6, LEVELS), _fade(len(frequencies) - LEVELS + 6, hold=0.2)])
    shine = root * 2 ** (np.array([24, 31])[np.arange(len(frequencies)) // 3 % 2] / 12) # two high notes in turn
    return [Channel(frequencies, swell, triangle), Channel(shine, swell // 4, pulse(0.125))]

def _teleport(rng: random.Random, root: float) -> list[Channel]:
    ticks = rng.randint(44, 70)
    speed, depth = rng.uniform(0.7, 1.4), rng.uniform(4, 9)
    direction = rng.choice([1, 1, -1])
    time = np.arange(ticks)
    semitones = direction * np.linspace(-12, 18, ticks) + depth * np.sin(time * speed * np.linspace(0.6, 1.6, ticks))
    levels = np.minimum(_fade(ticks, hold=0.5), 5 + time)
    return [
        Channel(root * 2 ** (semitones / 12), levels, pulse(rng.choice(DUTIES))),
        Channel(root * 2 ** ((semitones + 12) / 12), levels // 3, triangle),
    ]

def _door(rng: random.Random, root: float) -> list[Channel]:
    ticks = rng.randint(26, 44)
    creak = np.linspace(rng.uniform(60, 90), rng.uniform(110, 190), ticks) + 6 * np.sin(np.arange(ticks) * rng.uniform(0.5, 1.3))
    slam = rng.randint(9, 14)
    wait = np.zeros(ticks)
    # The creak is a few short pulls that end in a slam.
    pulls = np.arange(ticks) % rng.randint(4, 7) < 3
    return [
        Channel(np.append(creak, np.geomspace(150, 50, slam)), np.append(8 * pulls, _fade(slam, hold=0.3)), pulse(0.125)),
        Channel(np.full(ticks + slam, CPU_HZ / rng.uniform(400, 1000)), np.append(wait, _fade(slam))),
    ]

def _step(rng: random.Random, root: float) -> list[Channel]:
    ticks, gap = rng.randint(3, 5), rng.randint(12, 17)
    ground = CPU_HZ / rng.uniform(150, 900) # from sand to stone
    noise = np.concatenate([np.full(ticks + gap, ground), np.full(ticks, ground * rng.uniform(0.75, 0.9))])
    first = np.append(_fade(ticks, start=rng.randint(11, LEVELS)), np.zeros(gap))
    levels = np.append(first, _fade(ticks, start=rng.randint(8, 11)))
    knock = np.where(np.arange(len(levels)) < ticks + gap, rng.uniform(90, 130), rng.uniform(75, 90))
    return [Channel(noise, levels), Channel(knock, levels, triangle)]

def _talk(rng: random.Random, root: float) -> list[Channel]:
    syllables = rng.randint(4, 8)
    voice = root / rng.choice([1, 2, 2, 4])
    pitches = [rng.choice([0, 0, 2, 3, 5, 7]) for _ in range(syllables)]
    pitches[-1] = rng.choice([0, 7]) # it falls to say something, and rises to ask it
    ticks = [rng.randint(3, 5) for _ in range(syllables)]
    semitones = [np.linspace(pitch + 1, pitch, length + 2) for pitch, length in zip(pitches, ticks)]
    levels = [np.append(_fade(length, start=13, hold=0.6), [0, 0]) for length in ticks]
    return [Channel(voice * 2 ** (np.concatenate(semitones) / 12), np.concatenate(levels), pulse(rng.choice(DUTIES)))]

def _splash(rng: random.Random, root: float) -> list[Channel]:
    ticks = rng.randint(30, 48)
    noise = np.geomspace(CPU_HZ / rng.uniform(25, 60), CPU_HZ / rng.uniform(250, 500), ticks)
    drops = rng.randint(3, 5)
    bubbles, bubble_levels = [], []
    for _ in range(drops):
        length = rng.randint(3, 5)
        start = rng.uniform(300, 900)
        bubbles.append(np.geomspace(start, start * rng.uniform(1.6, 2.4), length + 3))
        bubble_levels.append(np.append(_fade(length, start=12), np.zeros(3)))
    wait = rng.randint(8, 12)
    return [
        Channel(noise, _fade(ticks, hold=0.05)),
        Channel(np.append(np.full(wait, 300), np.concatenate(bubbles)), np.append(np.zeros(wait), np.concatenate(bubble_levels)), triangle),
    ]

def _alarm(rng: random.Random, root: float) -> list[Channel]:
    low, high = rng.choice([(0, 7), (0, 5), (7, 12), (0, 12)])
    ticks, times = rng.randint(6, 13), rng.randint(3, 4)
    if rng.random() < 0.5: # two notes in turn
        semitones = np.tile(np.repeat([high, low], ticks), times)
    else: # one that rises like a siren
        semitones = np.tile(np.linspace(low, high, 2 * ticks), times)
    levels = np.full(len(semitones), 13)
    levels[-6:] = [11, 9, 7, 5, 3, 1]
    return [Channel(root * rng.choice([0.5, 1]) * 2 ** (semitones / 12), levels, pulse(rng.choice([0.25, 0.5])))]

def _swing(rng: random.Random, root: float) -> list[Channel]:
    ticks = rng.randint(9, 15)
    peak = rng.uniform(0.3, 0.6)
    time = np.linspace(0, 1, ticks)
    shape = np.where(time < peak, time / peak, (1 - time) / (1 - peak))
    fast, slow = CPU_HZ / rng.uniform(20, 50), CPU_HZ / rng.uniform(150, 350)
    return [Channel(slow * (fast / slow) ** shape, np.maximum(1, np.round(LEVELS * shape)))]

def _charge(rng: random.Random, root: float) -> list[Channel]:
    ticks, hold = rng.randint(45, 70), rng.randint(12, 20)
    rise = np.append(np.linspace(0, 1, ticks) ** rng.uniform(1, 2), np.ones(hold)) * rng.choice([19, 24])
    # It trembles faster and faster, until it stays at the top.
    tremble = np.sin(np.cumsum(np.linspace(0.3, 2.2, ticks + hold))) > 0
    levels = np.append(np.linspace(4, LEVELS, ticks).round(), _fade(hold, hold=0.5))
    return [
        Channel(root / 2 * 2 ** ((rise + 12 * tremble) / 12), levels, pulse(rng.choice([0.125, 0.25]))),
        Channel(root / 2 * 2 ** (rise / 12), levels // 2, triangle),
    ]

def _bounce(rng: random.Random, root: float) -> list[Channel]:
    times = rng.randint(2, 5)
    length, level = rng.randint(12, 17), LEVELS
    top = root * rng.choice([0.5, 1])
    frequencies, levels = [], []
    for i in range(times): # each one is shorter and softer
        ticks = max(4, round(length * 0.72 ** i))
        curve = np.sin(np.linspace(0.15, np.pi * 0.6, ticks))
        frequencies.append(top * (0.45 + 0.55 * curve))
        levels.append(_fade(ticks, start=round(level * 0.8 ** i), hold=0.3))
    return [Channel(np.concatenate(frequencies), np.concatenate(levels), rng.choice([triangle, pulse(0.5), pulse(0.25)]))]

def _freeze(rng: random.Random, root: float) -> list[Channel]:
    count, ticks = rng.randint(7, 11), rng.randint(3, 4)
    steps = sorted((rng.choice([0, 5, 7, 12, 17, 19, 24]) for _ in range(count)), reverse=True)
    frequencies = _notes(root * 2, [*((step, ticks) for step in steps), (steps[-1], rng.randint(14, 22))])
    levels = _fade(len(frequencies), start=13)
    levels[np.arange(len(levels)) % ticks == ticks - 1] //= 2 # each note sounds like a small piece of ice
    frost = np.geomspace(CPU_HZ / 12, CPU_HZ / rng.uniform(40, 80), len(frequencies))
    return [Channel(frequencies, levels, pulse(rng.choice([0.125, 0.5]))), Channel(frost, levels // 3)]

def _fire(rng: random.Random, root: float) -> list[Channel]:
    ticks = rng.randint(40, 65)
    flicker = np.array([rng.uniform(0.6, 1.5) for _ in range(ticks)])
    roar = np.concatenate([np.geomspace(CPU_HZ / 600, CPU_HZ / 150, 8), np.geomspace(CPU_HZ / 150, CPU_HZ / rng.uniform(500, 900), ticks - 8)])
    crackle = np.array([rng.randint(0, 6) for _ in range(ticks)])
    levels = np.maximum(np.append(np.linspace(5, LEVELS, 8).round(), _fade(ticks - 8, hold=0.3)) - crackle, 1)
    return [Channel(roar * flicker, levels), Channel(np.geomspace(110, 45, ticks), levels // 2, triangle)]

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
    "heal": Recipe("A soft rise that shines", _heal),
    "charge": Recipe("Power that builds up", _charge),
    "teleport": Recipe("A wobble that disappears", _teleport),
    "freeze": Recipe("Falling pieces of ice", _freeze),
    "fire": Recipe("A burst of flames", _fire),
    "swing": Recipe("A sword through the air", _swing),
    "bounce": Recipe("A ball that loses strength", _bounce),
    "splash": Recipe("Water and a few bubbles", _splash),
    "step": Recipe("Two steps on the ground", _step),
    "door": Recipe("A creak and a slam", _door),
    "talk": Recipe("A small voice for dialogues", _talk),
    "alarm": Recipe("A siren that repeats", _alarm),
}
