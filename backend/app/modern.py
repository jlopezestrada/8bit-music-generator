"""
The modern sound: soft instruments, pads, drums, echo and reverb, in stereo.

To change its character, start with INSTRUMENTS. A lower cutoff makes a track softer.
"""
from collections.abc import Iterator
from dataclasses import dataclass

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

from app.notes import note_to_frequency
from app.song import Section, Song
from app.synth import SAMPLE_RATE

TABLE_SIZE = 2048

VIBRATO_HZ = 5.5
VIBRATO_CENTS = 9
VIBRATO_DELAY = 0.3 # seconds before a long note starts to move

ECHO_BEATS = 0.75
ECHO_VOLUMES = (0.4, 0.2, 0.1)
REVERB_SECONDS = 1.8

MASTER_VOLUME = 0.85
DUCKING = 0.35 # how much the kick pushes the pads and bass down
DUCKING_SECONDS = 0.12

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

    A full piece rings out for a few seconds after its last note. In a loop, that
    ringing goes to the start instead, so that the repeat has no gap.

    Args:
        song (Song): Song to render.

    Yields:
        np.ndarray: Stereo samples from -1 to 1, with shape (samples, 2).
    """
    studio = _Studio(song.tempo)
    tail = np.zeros((studio.tail, 2), dtype=np.float32)
    if song.is_loop:
        tail = studio.render(song.sections[-1])[-studio.tail:]

    for section in song.sections:
        mix = studio.render(section)
        mix[:studio.tail] += tail
        tail = mix[-studio.tail:]
        yield _master(mix[:-studio.tail])
    if not song.is_loop:
        yield _master(tail)

def _master(mix: np.ndarray) -> np.ndarray:
    """
    Set the final volume. Loud peaks are rounded off instead of cut, so they never distort harshly.
    """
    return np.tanh(MASTER_VOLUME * mix)

class _Studio:
    """
    Plays and mixes the sections of one song.
    """
    def __init__(self, tempo: int):
        self.samples_per_beat = SAMPLE_RATE * 60 / tempo
        self.echo_delay = round(ECHO_BEATS * self.samples_per_beat)
        # Time for the longest release, the last echo and the reverb to fade out.
        self.tail = SAMPLE_RATE + len(ECHO_VOLUMES) * self.echo_delay + round(REVERB_SECONDS * SAMPLE_RATE)
        self.reverb = _reverb_response()
        self.drums = {"kick": _kick(), "snare": _snare(), "hat": _hat()}
        self.notes = {} # songs repeat many notes, so each one is made only once

    def render(self, section: Section) -> np.ndarray:
        """
        Mix the tracks of a section, followed by a tail with the ringing of its end.
        """
        length = round(section.beats * self.samples_per_beat)
        mix, echo, reverb = (np.zeros((length + self.tail, 2), dtype=np.float32) for _ in range(3))
        ducking = self._ducking(section, len(mix))

        for track, instrument in INSTRUMENTS.items():
            sound = np.zeros_like(mix)
            for start, frequency, samples in self._timeline(section, track):
                wave = self._note(instrument, frequency, samples)
                sound[start:start + len(wave)] += wave
            if instrument.ducked:
                sound *= ducking
            mix += sound
            echo += instrument.echo * sound
            reverb += instrument.reverb * sound

        for drum, wave in self.drums.items():
            sound = np.zeros_like(mix)
            for start, _, _ in self._timeline(section, drum):
                sound[start:start + len(wave)] += DRUM_VOLUMES[drum] * wave
            mix += sound
            reverb += DRUM_REVERB[drum] * sound

        for repeat, volume in enumerate(ECHO_VOLUMES, start=1):
            delay = repeat * self.echo_delay
            # Each echo swaps the speakers, so the sound moves from side to side.
            source = echo[:-delay, ::-1] if repeat % 2 else echo[:-delay]
            mix[delay:] += volume * source
            reverb[delay:] += 0.3 * volume * source

        mix += fftconvolve(reverb, self.reverb, axes=0)[:len(mix)]
        return mix

    def _timeline(self, section: Section, track: str) -> Iterator[tuple[int, float, int]]:
        """
        List the start, frequency and length in samples of the notes of a track.
        """
        beat = 0
        for note in section.tracks.get(track, []):
            if note.pitch is not None:
                start = round(beat * self.samples_per_beat)
                yield start, note_to_frequency(note.pitch), round(note.beats * self.samples_per_beat)
            beat += note.beats

    def _ducking(self, section: Section, length: int) -> np.ndarray:
        """
        Get the volume that makes room for each kick, as shape (samples, 1).
        """
        volume = np.ones(length, dtype=np.float32)
        time = np.arange(round(6 * DUCKING_SECONDS * SAMPLE_RATE)) / SAMPLE_RATE
        dip = 1 - DUCKING * np.exp(-time / DUCKING_SECONDS)
        for start, _, _ in self._timeline(section, "kick"):
            volume[start:start + len(dip)] = dip
        return volume[:, np.newaxis]

    def _note(self, instrument: Instrument, frequency: float, samples: int) -> np.ndarray:
        """
        Play a note, or reuse it if it was played before.
        """
        key = (instrument, frequency, samples)
        if key not in self.notes:
            self.notes[key] = _play(instrument, frequency, samples)
        return self.notes[key]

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

    table = _wave_table(instrument.wave, instrument.cutoff, frequency)
    voices = []
    for detune, phase in [(-instrument.detune, 0), (instrument.detune, 0.25 if instrument.detune else 0)]:
        cycles = phase + np.cumsum(frequency * 2 ** ((cents + detune) / 1200)) / SAMPLE_RATE
        voices.append(np.interp(cycles % 1, np.linspace(0, 1, TABLE_SIZE + 1), table))
    low, high = voices

    volume = instrument.sustain + (1 - instrument.sustain) * np.exp(-time / instrument.decay)
    volume *= np.clip(time / instrument.attack, 0, 1)
    volume[samples:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, release))

    stereo = np.stack([0.7 * low + 0.3 * high, 0.3 * low + 0.7 * high], axis=1)
    return (instrument.volume * volume[:, np.newaxis] * stereo).astype(np.float32)

def _wave_table(wave: str, cutoff: float, frequency: float) -> np.ndarray:
    """
    Make one cycle of a wave from its harmonics. Leaving out those that a digital
    file cannot hold avoids the harsh noise of a raw square wave.
    """
    harmonics = np.arange(1, min(TABLE_SIZE // 2, int(SAMPLE_RATE / 2 / frequency)))
    amplitudes = 1 / harmonics / (1 + (harmonics * frequency / cutoff) ** 2)
    if wave == "square":
        amplitudes[harmonics % 2 == 0] = 0

    spectrum = np.zeros(TABLE_SIZE // 2 + 1, dtype=complex)
    spectrum[harmonics] = -1j * amplitudes
    cycle = np.fft.irfft(spectrum)
    cycle /= np.abs(cycle).max()
    return np.append(cycle, cycle[0])

def _reverb_response() -> np.ndarray:
    """
    Make the sound of a room: soft noise that fades out, different for each speaker.
    """
    samples = round(REVERB_SECONDS * SAMPLE_RATE)
    time = np.arange(samples) / SAMPLE_RATE
    noise = np.random.default_rng(1).standard_normal((samples, 2))
    noise = _filter(noise, "bandpass", (250, 3500))
    noise *= (np.clip(time / 0.03, 0, 1) * np.exp(-time * 6.9 / REVERB_SECONDS))[:, np.newaxis]
    return (noise / np.sqrt((noise ** 2).sum(axis=0))).astype(np.float32)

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
    noise = _filter(noise, "bandpass", (900, 6000))
    wave = noise / np.abs(noise).max() + 0.5 * np.sin(2 * np.pi * 185 * time) * np.exp(-time / 0.04)
    return _drum(wave * np.clip(time / 0.002, 0, 1), decay=0.07)

def _hat() -> np.ndarray:
    """
    Make a soft hi-hat: a very short burst of high noise.
    """
    noise = np.random.default_rng(3).standard_normal(round(0.12 * SAMPLE_RATE))
    noise = _filter(noise, "bandpass", (6000, 12000))
    return _drum(noise / np.abs(noise).max(), decay=0.022)

def _drum(wave: np.ndarray, decay: float) -> np.ndarray:
    """
    Fade out a drum and copy it to both speakers.
    """
    time = np.arange(len(wave)) / SAMPLE_RATE
    wave = wave * np.exp(-time / decay)
    return np.stack([wave, wave], axis=1).astype(np.float32)

def _filter(wave: np.ndarray, kind: str, frequencies: tuple) -> np.ndarray:
    """
    Keep only some frequencies of a wave.
    """
    return sosfilt(butter(2, frequencies, kind, fs=SAMPLE_RATE, output="sos"), wave, axis=0)
