"""
The modern sound: soft instruments, pads, drums, echo and reverb, in stereo.

To change its character, start with INSTRUMENTS. A lower cutoff makes a track softer.
"""
from collections.abc import Iterator
from dataclasses import dataclass
from functools import partial

import numpy as np

from app.oscillator import play_table, wave_table
from app.song import Song
from app.studio import Channel, Drum, band_pass, render_in_studio
from app.synth import SAMPLE_RATE

VIBRATO_HZ = 5.5
VIBRATO_CENTS = 9
VIBRATO_DELAY = 0.3 # seconds before a long note starts to move

@dataclass(frozen=True)
class Instrument:
    """
    How a track sounds.

    The wave is a square or a saw that loses its harmonics above the cutoff, which
    makes it softer. Two copies, slightly out of tune, spread it over both speakers.
    """
    volume: float
    wave: str
    cutoff: float # Hz
    detune: float # cents
    attack: float # seconds
    decay: float # seconds
    sustain: float # share of the volume that stays after the decay
    release: float # seconds
    vibrato: bool = False
    echo: float = 0
    reverb: float = 0
    ducked: bool = False

_PAD = Instrument(
    volume=0.04, wave="saw", cutoff=800, detune=9, attack=0.35, decay=1, sustain=0.85, release=0.7,
    reverb=0.5, ducked=True,
)

INSTRUMENTS = {
    "lead": Instrument(
        volume=0.15, wave="square", cutoff=2800, detune=4, attack=0.012, decay=0.25, sustain=0.65, release=0.18,
        vibrato=True, echo=0.45, reverb=0.3,
    ),
    "harmony": Instrument(
        volume=0.13, wave="saw", cutoff=2200, detune=6, attack=0.004, decay=0.28, sustain=0.08, release=0.2,
        echo=0.35, reverb=0.35,
    ),
    "bass": Instrument(
        volume=0.13, wave="square", cutoff=260, detune=0, attack=0.008, decay=0.4, sustain=0.6, release=0.06,
        ducked=True,
    ),
    "pad_1": _PAD,
    "pad_2": _PAD,
    "pad_3": _PAD,
}
DRUM_VOLUMES = {"kick": 0.42, "snare": 0.36, "hat": 0.17}
DRUM_REVERB = {"kick": 0, "snare": 0.35, "hat": 0.1}

def render_modern(song: Song) -> Iterator[np.ndarray]:
    """
    Render a song with the modern sound, one section at a time.

    Args:
        song (Song): Song to render.

    Yields:
        np.ndarray: Stereo samples from -1 to 1, with shape (samples, 2).
    """
    waves = {"kick": _kick(), "snare": _snare(), "hat": _hat()}
    drums = {drum: Drum(wave, DRUM_VOLUMES[drum], DRUM_REVERB[drum]) for drum, wave in waves.items()}
    return render_in_studio(song, CHANNELS, drums)

def _play(instrument: Instrument, frequency: float, samples: int) -> np.ndarray:
    """
    Make the stereo wave of a note, including its release.
    """
    release = round(instrument.release * SAMPLE_RATE)
    time = np.arange(samples + release) / SAMPLE_RATE

    cents = np.zeros_like(time)
    if instrument.vibrato:
        depth = np.clip((time - VIBRATO_DELAY) / 0.3, 0, 1)
        cents = VIBRATO_CENTS * depth * np.sin(2 * np.pi * VIBRATO_HZ * time)

    table = _soft_wave(instrument, frequency)
    voices = []
    for detune, phase in [(-instrument.detune, 0), (instrument.detune, 0.25 if instrument.detune else 0)]:
        cycles = phase + np.cumsum(frequency * 2 ** ((cents + detune) / 1200)) / SAMPLE_RATE
        voices.append(play_table(table, cycles))
    low, high = voices

    volume = instrument.sustain + (1 - instrument.sustain) * np.exp(-time / instrument.decay)
    volume *= np.clip(time / instrument.attack, 0, 1)
    volume[samples:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, release))

    stereo = np.stack([0.7 * low + 0.3 * high, 0.3 * low + 0.7 * high], axis=1)
    return (instrument.volume * volume[:, np.newaxis] * stereo).astype(np.float32)

def _soft_wave(instrument: Instrument, frequency: float) -> np.ndarray:
    """
    Make one cycle of the wave of an instrument, with less of each harmonic above its cutoff.
    """
    def harmonics(numbers):
        strengths = 1 / numbers / (1 + (numbers * frequency / instrument.cutoff) ** 2)
        if instrument.wave == "square":
            strengths[numbers % 2 == 0] = 0
        return strengths

    return wave_table(harmonics, frequency)

def _kick() -> np.ndarray:
    """
    Make a soft bass drum: a low tone that drops quickly.
    """
    time = np.arange(round(0.35 * SAMPLE_RATE)) / SAMPLE_RATE
    frequency = 46 + 90 * np.exp(-time / 0.03)
    wave = np.sin(2 * np.pi * np.cumsum(frequency) / SAMPLE_RATE)
    return _drum(wave * np.clip(time / 0.002, 0, 1), decay=0.09)

def _snare() -> np.ndarray:
    """
    Make a soft snare: a short burst of noise over a tone.
    """
    time = np.arange(round(0.35 * SAMPLE_RATE)) / SAMPLE_RATE
    noise = np.random.default_rng(2).standard_normal(len(time))
    noise = band_pass(noise, 900, 6000)
    wave = noise / np.abs(noise).max() + 0.5 * np.sin(2 * np.pi * 185 * time) * np.exp(-time / 0.04)
    return _drum(wave * np.clip(time / 0.002, 0, 1), decay=0.07)

def _hat() -> np.ndarray:
    """
    Make a soft hi-hat: a very short burst of high noise.
    """
    noise = np.random.default_rng(3).standard_normal(round(0.12 * SAMPLE_RATE))
    noise = band_pass(noise, 6000, 12000)
    return _drum(noise / np.abs(noise).max(), decay=0.022)

def _drum(wave: np.ndarray, decay: float) -> np.ndarray:
    """
    Fade out a drum and copy it to both speakers.
    """
    time = np.arange(len(wave)) / SAMPLE_RATE
    wave = wave * np.exp(-time / decay)
    return np.stack([wave, wave], axis=1).astype(np.float32)

CHANNELS = {
    track: Channel(partial(_play, instrument), instrument.echo, instrument.reverb, instrument.ducked)
    for track, instrument in INSTRUMENTS.items()
}
