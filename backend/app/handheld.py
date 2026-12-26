"""
The handheld sound: the channels of a portable console from the nineties.

The lead and harmony use pulse channels that change their shape as they start, the bass
plays a short recorded wave with 16 levels, and the noise has a second, metallic mode for
the hi-hat. Each channel leans to one side. See https://gbdev.io/pandocs/Audio.html.
"""
from collections.abc import Iterator
from functools import cache

import numpy as np

from app.console import LEVELS, TICK, mix_tracks, noise_bits, pulse, volume_steps
from app.notes import note_to_frequency
from app.oscillator import TABLE_SIZE, play_table, wave_table
from app.song import Song
from app.synth import SAMPLE_RATE

VOLUMES = {"lead": 0.24, "harmony": 0.25, "bass": 0.3, "kick": 0.34, "snare": 0.2, "hat": 0.1}

# Volume of each track in the left and right speakers.
SIDES = {
    "lead": (1, 0.8), "harmony": (0.45, 1), "bass": (0.9, 0.9), "kick": (0.9, 0.9), "snare": (1, 0.7), "hat": (0.4, 1),
}

# Share of each cycle that a pulse is on, first for a moment and then for the rest of the note.
DUTIES = {"lead": (0.75, 0.5), "harmony": (0.5, 0.125)}
FIRST_TICKS = 2

ENVELOPES = {
    "lead": (13, 15, 15, 14, 13, 13, 12, 11, 11, 10, 9, 9, 8),
    "harmony": (14, 12, 10, 8, 7, 6, 5, 4, 3, 3, 2),
    "bass": (15, 15, 15, 15, 15, 15, 15, 15, 7),
    "snare": (15, 12, 9, 7, 5, 4, 3, 2, 1, 0),
    "hat": (10, 5, 2, 0),
}

# The wave of the bass, as 32 levels from 0 to 15.
BASS_WAVE = (8, 11, 13, 14, 15, 15, 15, 14, 13, 12, 11, 11, 10, 10, 9, 8, 7, 6, 5, 5, 4, 4, 3, 2, 1, 0, 0, 0, 1, 2, 4, 6)

NOISE_CLOCK = 524288 # Hz

VIBRATO_HZ = 7
VIBRATO_CENTS = 18
VIBRATO_DELAY = 0.3 # seconds before a long note starts to move

def render_handheld(song: Song) -> Iterator[np.ndarray]:
    """
    Render a song with the handheld sound, one section at a time.

    Args:
        song (Song): Song to render.

    Yields:
        np.ndarray: Stereo samples from -1 to 1, with shape (samples, 2).
    """
    samples_per_beat = SAMPLE_RATE * 60 / song.tempo
    note = cache(_play_note) # songs repeat many notes, so each one is made only once
    for section in song.sections:
        mix = sum(
            np.outer(mix_tracks(section, {track: volume * song.level(track)}, samples_per_beat, note), SIDES[track])
            for track, volume in VOLUMES.items()
        )
        yield np.tanh(mix) # rounds off loud peaks, so they never distort harshly

def _play_note(track: str, pitch: str, samples: int) -> np.ndarray:
    """
    Play a note of any track. Drums ignore the pitch.
    """
    if track == "kick":
        return _kick(samples)
    if track == "snare":
        return _noise(noise_bits(), NOISE_CLOCK / 40, samples) * volume_steps(ENVELOPES[track], samples)
    if track == "hat":
        return _noise(noise_bits(7), NOISE_CLOCK / 16, samples) * volume_steps(ENVELOPES[track], samples)

    frequency = note_to_frequency(pitch)
    time = np.arange(samples) / SAMPLE_RATE
    cents = np.zeros(samples)
    if track == "lead":
        cents = VIBRATO_CENTS * (time > VIBRATO_DELAY) * np.sin(2 * np.pi * VIBRATO_HZ * (time - VIBRATO_DELAY))
    cycles = np.cumsum(frequency * 2 ** (cents / 1200)) / SAMPLE_RATE
    if track == "bass":
        wave = play_table(wave_table(_recorded, frequency), cycles)
    else:
        first, rest = DUTIES[track]
        change = FIRST_TICKS * TICK
        wave = np.concatenate([
            play_table(wave_table(pulse(first), frequency), cycles[:change]),
            play_table(wave_table(pulse(rest), frequency), cycles[change:]),
        ])
    return wave * volume_steps(ENVELOPES[track], samples)

def _recorded(numbers: np.ndarray) -> np.ndarray:
    """
    Get the harmonics of the wave of the bass, which moves in 32 visible steps.
    """
    return 1j * np.fft.rfft(np.repeat(BASS_WAVE, TABLE_SIZE // len(BASS_WAVE)))[numbers]

def _noise(bits: np.ndarray, frequency: float, samples: int) -> np.ndarray:
    """
    Play a pattern of noise that changes a number of times per second.
    """
    return bits[(np.arange(samples) * frequency / SAMPLE_RATE).astype(int) % len(bits)]

def _kick(samples: int) -> np.ndarray:
    """
    Make a bass drum from a square pulse that falls, as games did with the first channel.
    """
    ticks = np.arange(samples) // TICK
    frequency = 190 * 0.72 ** np.minimum(ticks, 7)
    wave = play_table(wave_table(pulse(0.5), 190), np.cumsum(frequency) / SAMPLE_RATE)
    return wave * volume_steps((LEVELS, 15, 12, 9, 6, 3, 1, 0), samples)
