"""
The console sound: the channels of a NES, with its volume steps and noise drums.

The lead and harmony use the two pulse channels, the bass uses the triangle channel
and the drums use the noise channel. See https://www.nesdev.org/wiki/APU_basics.
"""
from collections.abc import Callable, Iterator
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
SLIDE_SECONDS = 0.08

def render_console(song: Song) -> Iterator[np.ndarray]:
    """
    Render a song with the console sound, one section at a time.

    Args:
        song (Song): Song to render.

    Yields:
        np.ndarray: Mono samples from -1 to 1, with shape (samples, 1).
    """
    samples_per_beat = SAMPLE_RATE * 60 / song.tempo
    volumes = {track: volume * song.level(track) for track, volume in VOLUMES.items()}
    note = cache(play_note) # songs repeat many notes, so each one is made only once
    for section in song.sections:
        mix = mix_tracks(section, volumes, samples_per_beat, note)
        yield np.tanh(mix)[:, np.newaxis] # rounds off loud peaks, so they never distort harshly

def mix_tracks(section: Section, volumes: dict, samples_per_beat: float, note: Callable) -> np.ndarray:
    """
    Mix tracks of a section into a single wave.

    Args:
        section (Section): Section to render.
        volumes (dict): Volume of each track to play.
        samples_per_beat (float): Length of a beat.
        note (Callable): Plays a note, like play_note.

    Returns:
        np.ndarray: Mono samples, which can go beyond -1 and 1.
    """
    mix = np.zeros(round(section.beats * samples_per_beat), dtype=np.float32)
    for track, volume in volumes.items():
        for start, pitch, samples in section.timeline(track, samples_per_beat):
            wave = note(track, pitch, samples)[:len(mix) - start]
            mix[start:start + len(wave)] += volume * wave
    return mix

def play_note(track: str, pitch: str, samples: int, slide_from: str | None = None) -> np.ndarray:
    """
    Play a note of any track.

    Args:
        track (str): Name of the track, one of VOLUMES.
        pitch (str): Note to play. Drums ignore it.
        samples (int): Length of the note.
        slide_from (str | None): Note where the pitch starts, only for the lead.

    Returns:
        np.ndarray: Mono samples from -1 to 1.
    """
    if track == "kick":
        wave = _kick(samples)
    elif track in ("snare", "hat"):
        wave = _noise(samples, period=5 if track == "snare" else 2) * volume_steps(ENVELOPES[track], samples)
    elif track == "bass":
        # The triangle channel has no volume control: it only turns on and off.
        wave = _tone(triangle, note_to_frequency(pitch), samples) * volume_steps((LEVELS,), samples)
    else:
        slide = np.log2(note_to_frequency(slide_from) / note_to_frequency(pitch)) if slide_from else 0
        wave = _tone(pulse(DUTIES[track]), note_to_frequency(pitch), samples, track == "lead", slide)
        wave = wave * volume_steps(ENVELOPES[track], samples)
    return wave.astype(np.float32)

def pulse(duty: float) -> Callable:
    """
    Get the harmonics of a pulse channel that is on for a share of each cycle.
    """
    return lambda numbers: 1j * np.sin(np.pi * numbers * duty) / numbers

def _tone(harmonics: Callable, frequency: float, samples: int, vibrato: bool = False, slide: float = 0) -> np.ndarray:
    """
    Play a steady wave. It can start to move up and down when the note is long, and
    slide into the note from a number of octaves above it, or below if negative.
    """
    time = np.arange(samples) / SAMPLE_RATE
    cycles = frequency * time
    if vibrato:
        cents = VIBRATO_CENTS * (time > VIBRATO_DELAY) * np.sin(2 * np.pi * VIBRATO_HZ * (time - VIBRATO_DELAY))
        cents += 1200 * slide * np.clip(1 - time / SLIDE_SECONDS, 0, 1)
        cycles = np.cumsum(frequency * 2 ** (cents / 1200)) / SAMPLE_RATE
    return play_table(wave_table(harmonics, frequency), cycles)

def triangle(numbers: np.ndarray) -> np.ndarray:
    """
    Get the harmonics of the triangle channel, which moves in 32 visible steps.
    """
    steps = np.concatenate([np.arange(16)[::-1], np.arange(16)])
    return 1j * np.fft.rfft(np.repeat(steps, TABLE_SIZE // 32))[numbers]

def volume_steps(levels: tuple, samples: int) -> np.ndarray:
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
    wave = play_table(wave_table(triangle, 220), np.cumsum(frequency) / SAMPLE_RATE)
    return wave * volume_steps((15, 15, 13, 11, 8, 5, 2, 0), samples)

def _noise(samples: int, period: int) -> np.ndarray:
    """
    Play the noise channel. A lower period gives a brighter noise.
    """
    steps = np.arange(samples) * (CPU_HZ / NOISE_PERIODS[period] / SAMPLE_RATE)
    bits = noise_bits()
    return bits[steps.astype(int) % len(bits)]

@cache
def noise_bits(size: int = 15) -> np.ndarray:
    """
    Get the repeating random pattern that the NES makes with a 15-bit shift register.
    A smaller register repeats sooner, and sounds metallic.
    """
    register = 1
    bits = []
    for _ in range(2**size - 1):
        bits.append(-1 if register & 1 else 1)
        feedback = (register ^ (register >> 1)) & 1
        register = (register >> 1) | (feedback << (size - 1))
    return np.array(bits)
