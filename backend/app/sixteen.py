"""
The 16-bit sound: a chip that makes its instruments by bending sine waves with others.

This is called FM synthesis. Each instrument adds pairs of waves, where the second wave of
a pair changes the first one. It gives bells, brass and deep basses that pulse channels
cannot make. The drums are short recordings of low quality.
See https://www.plutiedev.com/ym2612-registers.
"""
from collections.abc import Iterator
from dataclasses import dataclass
from functools import partial

import numpy as np

from app.song import Song
from app.studio import Channel, Drum, render_in_studio
from app.synth import SAMPLE_RATE

HIGHEST = 20000 # Hz. Stronger bends would go beyond what a file can hold
DRUM_HOLD = 4 # samples that each step of a recorded drum lasts, which makes it rough
DRUM_LEVELS = 64

VIBRATO_HZ = 5.8
VIBRATO_CENTS = 10
VIBRATO_DELAY = 0.28 # seconds before a long note starts to move

@dataclass(frozen=True)
class Pair:
    """
    A wave that is heard and another one that bends it.
    """
    level: float
    tone: float # times the frequency of the note
    bender: float # times the frequency of the note
    strength: float # how much it bends at the start
    kept: float # share of the strength that stays
    decay: float # seconds that the strength takes to fall

@dataclass(frozen=True)
class Instrument:
    volume: float
    pairs: tuple
    attack: float # seconds
    decay: float # seconds
    sustain: float # share of the volume that stays after the decay
    release: float # seconds
    side: float = 0 # from -1 for the left speaker to 1 for the right one
    detune: float = 0 # cents between the two speakers
    vibrato: bool = False
    echo: float = 0
    reverb: float = 0

_STRINGS = Instrument(
    volume=0.045, pairs=(Pair(0.7, 1, 1, 1.3, 0.8, 0.6), Pair(0.3, 2, 2, 0.7, 0.6, 0.5)),
    attack=0.22, decay=1, sustain=0.85, release=0.35, detune=10, reverb=0.35,
)

INSTRUMENTS = {
    "lead": Instrument( # brass
        volume=0.17, pairs=(Pair(0.65, 1, 1, 2.6, 0.55, 0.18), Pair(0.35, 1, 3, 1.1, 0.4, 0.12)),
        attack=0.012, decay=0.4, sustain=0.75, release=0.1, detune=5, vibrato=True, echo=0.35, reverb=0.15,
    ),
    "harmony": Instrument( # electric piano
        volume=0.16, pairs=(Pair(0.7, 1, 1, 1.4, 0.3, 0.25), Pair(0.3, 1, 7, 0.9, 0.05, 0.05)),
        attack=0.003, decay=0.35, sustain=0.12, release=0.12, side=0.35, echo=0.25, reverb=0.15,
    ),
    "bass": Instrument(
        volume=0.23, pairs=(Pair(0.7, 1, 1, 3.2, 0.3, 0.12), Pair(0.3, 0.5, 1, 1.6, 0.4, 0.1)),
        attack=0.003, decay=0.35, sustain=0.6, release=0.04,
    ),
    "pad_1": _STRINGS,
    "pad_2": _STRINGS,
    "pad_3": _STRINGS,
}
DRUM_VOLUMES = {"kick": 0.5, "snare": 0.34, "hat": 0.15}
DRUM_REVERB = {"kick": 0, "snare": 0.12, "hat": 0}

def render_16bit(song: Song) -> Iterator[np.ndarray]:
    """
    Render a song with the 16-bit sound, one section at a time.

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

    if instrument.detune:
        left, right = (_bend(instrument, frequency, cents + shift * instrument.detune / 2, time) for shift in (-1, 1))
    else:
        left = right = _bend(instrument, frequency, cents, time)
    stereo = np.stack([left * min(1, 1 - instrument.side), right * min(1, 1 + instrument.side)], axis=1)

    volume = instrument.sustain + (1 - instrument.sustain) * np.exp(-time / instrument.decay)
    volume *= np.clip(time / instrument.attack, 0, 1)
    volume[samples:] *= np.linspace(1, 0, release) ** 2
    return (instrument.volume * volume[:, np.newaxis] * stereo).astype(np.float32)

def _bend(instrument: Instrument, frequency: float, cents: np.ndarray, time: np.ndarray) -> np.ndarray:
    """
    Add the pairs of waves of an instrument.
    """
    angle = 2 * np.pi * np.cumsum(frequency * 2 ** (cents / 1200)) / SAMPLE_RATE
    wave = np.zeros_like(time)
    for pair in instrument.pairs:
        # A strength of n adds about n + 1 harmonics of the bender around the tone.
        room = (HIGHEST / frequency - pair.tone) / pair.bender - 1
        strength = min(pair.strength, max(room, 0)) * (pair.kept + (1 - pair.kept) * np.exp(-time / pair.decay))
        wave += pair.level * np.sin(pair.tone * angle + strength * np.sin(pair.bender * angle))
    return wave

def _kick() -> np.ndarray:
    time = np.arange(round(0.28 * SAMPLE_RATE)) / SAMPLE_RATE
    cycles = np.cumsum(50 + 170 * np.exp(-time / 0.022)) / SAMPLE_RATE
    return _record(np.sin(2 * np.pi * cycles) * np.exp(-time / 0.085))

def _snare() -> np.ndarray:
    time = np.arange(round(0.25 * SAMPLE_RATE)) / SAMPLE_RATE
    noise = np.random.default_rng(4).uniform(-1, 1, len(time))
    tone = np.sin(2 * np.pi * 200 * time) + 0.6 * np.sin(2 * np.pi * 330 * time)
    return _record(0.75 * noise * np.exp(-time / 0.06) + 0.35 * tone * np.exp(-time / 0.045))

def _hat() -> np.ndarray:
    time = np.arange(round(0.09 * SAMPLE_RATE)) / SAMPLE_RATE
    noise = np.random.default_rng(5).uniform(-1, 1, len(time))
    return _record(np.diff(noise, append=0) / 2 * np.exp(-time / 0.02), hold=2)

def _record(wave: np.ndarray, hold: int = DRUM_HOLD) -> np.ndarray:
    """
    Turn a drum into a recording of low quality, and copy it to both speakers.
    """
    rough = np.repeat(wave[::hold], hold)[:len(wave)]
    rough = np.round(rough * DRUM_LEVELS) / DRUM_LEVELS * np.linspace(1, 0, len(wave)) ** 0.25
    return np.stack([rough, rough], axis=1).astype(np.float32)

CHANNELS = {
    track: Channel(partial(_play, instrument), instrument.echo, instrument.reverb)
    for track, instrument in INSTRUMENTS.items()
}
