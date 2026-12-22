"""
The console sound: the channels of a NES, with its volume steps and noise drums.

The lead and harmony use the two pulse channels, the bass uses the triangle channel
and the drums use the noise channel. See https://www.nesdev.org/wiki/APU_basics.
"""
from collections.abc import Iterator
from functools import cache

import numpy as np

from app.notes import note_to_frequency
from app.oscillator import TABLE_SIZE, play_table, wave_table
from app.song import Section, Song
from app.synth import SAMPLE_RATE

TICK = SAMPLE_RATE // 60 # samples between volume changes, as games update the sound 60 times a second
LEVELS = 15 # volume steps above silence

CPU_HZ = 1789773
NOISE_PERIODS = (4, 8, 16, 32, 64, 96, 128, 160, 202, 254, 380, 508, 762, 1016, 2034, 4068)

VOLUMES = {"lead": 0.27, "harmony": 0.3, "bass": 0.16, "kick": 0.36, "snare": 0.17, "hat": 0.08}

# Share of each cycle that a pulse channel is on. Smaller shares sound thinner.
DUTIES = {"lead": 0.25, "harmony": 0.125}

# Volume level at each tick. The last one stays until the note ends.
ENVELOPES = {
    "lead": (15, 15, 14, 13, 12, 12, 11, 11, 10),
    "harmony": (13, 11, 10, 8, 7, 6, 5, 5, 4, 4, 3),
    "snare": (15, 13, 10, 8, 6, 4, 3, 2, 1, 0),
    "hat": (12, 6, 2, 0),
}

VIBRATO_HZ = 6
VIBRATO_CENTS = 14
VIBRATO_DELAY = 0.25 # seconds before a long note starts to move

def render_console(song: Song) -> Iterator[np.ndarray]:
    """
    Render a song with the console sound, one section at a time.

    Args:
        song (Song): Song to render.

    Yields:
        np.ndarray: Mono samples from -1 to 1, with shape (samples, 1).
    """
    samples_per_beat = SAMPLE_RATE * 60 / song.tempo
    note = cache(_note) # songs repeat many notes, so each one is made only once
    for section in song.sections:
        yield _render_section(section, samples_per_beat, note)[:, np.newaxis]

def _render_section(section: Section, samples_per_beat: float, note) -> np.ndarray:
    """
    Mix the channels of a section into a single wave.
    """
    mix = np.zeros(round(section.beats * samples_per_beat), dtype=np.float32)
    for track, volume in VOLUMES.items():
        for start, pitch, samples in section.timeline(track, samples_per_beat):
            wave = note(track, pitch, samples)[:len(mix) - start]
            mix[start:start + len(wave)] += volume * wave
    return np.tanh(mix) # rounds off loud peaks, so they never distort harshly

def _note(track: str, pitch: str, samples: int) -> np.ndarray:
    """
    Play a note of any track.
    """
    if track == "kick":
        wave = _kick(samples)
    elif track in ("snare", "hat"):
        wave = _noise(samples, period=5 if track == "snare" else 2) * _volume(ENVELOPES[track], samples)
    elif track == "bass":
        # The triangle channel has no volume control: it only turns on and off.
        wave = _tone(_triangle, note_to_frequency(pitch), samples) * _volume((LEVELS,), samples)
    else:
        duty = DUTIES[track]
        wave = _tone(lambda n: 1j * np.sin(np.pi * n * duty) / n, note_to_frequency(pitch), samples, track == "lead")
        wave = wave * _volume(ENVELOPES[track], samples)
    return wave.astype(np.float32)

def _tone(harmonics, frequency: float, samples: int, vibrato: bool = False) -> np.ndarray:
    """
    Play a steady wave, or one that starts to move up and down when the note is long.
    """
    time = np.arange(samples) / SAMPLE_RATE
    cycles = frequency * time
    if vibrato:
        cents = VIBRATO_CENTS * (time > VIBRATO_DELAY) * np.sin(2 * np.pi * VIBRATO_HZ * (time - VIBRATO_DELAY))
        cycles = np.cumsum(frequency * 2 ** (cents / 1200)) / SAMPLE_RATE
    return play_table(wave_table(harmonics, frequency), cycles)

def _triangle(numbers: np.ndarray) -> np.ndarray:
    """
    Get the harmonics of the triangle channel, which moves in 32 visible steps.
    """
    steps = np.concatenate([np.arange(16)[::-1], np.arange(16)])
    return 1j * np.fft.rfft(np.repeat(steps, TABLE_SIZE // 32))[numbers]

def _volume(levels: tuple, samples: int) -> np.ndarray:
    """
    Turn volume levels into a volume for each sample. The note is silent in its last
    tick, which separates it from the next one.
    """
    ticks = np.arange(samples) // TICK
    volume = np.array(levels)[np.minimum(ticks, len(levels) - 1)] / LEVELS
    volume[-min(TICK, samples // 4):] = 0

    # Round each step over a millisecond, so that it does not click.
    smooth = SAMPLE_RATE // 1000
    return np.convolve(np.concatenate([np.zeros(smooth - 1), volume]), np.ones(smooth) / smooth, mode="valid")

def _kick(samples: int) -> np.ndarray:
    """
    Make a bass drum from a triangle that drops one step at a time.
    """
    frequencies = np.array([220, 160, 115, 85, 65, 52, 45])
    ticks = np.arange(samples) // TICK
    frequency = frequencies[np.minimum(ticks, len(frequencies) - 1)]
    wave = play_table(wave_table(_triangle, 220), np.cumsum(frequency) / SAMPLE_RATE)
    return wave * _volume((15, 15, 13, 11, 8, 5, 2, 0), samples)

def _noise(samples: int, period: int) -> np.ndarray:
    """
    Play the noise channel. A lower period gives a brighter noise.
    """
    steps = np.arange(samples) * (CPU_HZ / NOISE_PERIODS[period] / SAMPLE_RATE)
    bits = _noise_bits()
    return bits[steps.astype(int) % len(bits)]

@cache
def _noise_bits() -> np.ndarray:
    """
    Get the repeating random pattern that the NES makes with a 15-bit shift register.
    """
    register = 1
    bits = []
    for _ in range(2**15 - 1):
        bits.append(-1 if register & 1 else 1)
        feedback = (register ^ (register >> 1)) & 1
        register = (register >> 1) | (feedback << 14)
    return np.array(bits)
