"""
Mixes a song in stereo, with echo and reverb. The sounds that use it give the instruments.
"""
from collections.abc import Callable, Iterator
from dataclasses import dataclass

import numpy as np

from app.notes import note_to_frequency
from app.song import Section, Song
from app.synth import SAMPLE_RATE

ECHO_BEATS = 0.75
ECHO_VOLUMES = (0.4, 0.2, 0.1)
REVERB_SECONDS = 1.8
REVERB_BLOCK = 2 ** 18 # samples

MASTER_VOLUME = 0.85
DUCKING = 0.35 # how much the kick pushes the ducked instruments down
DUCKING_SECONDS = 0.12

@dataclass(frozen=True)
class Channel:
    """
    An instrument in the mix, with the share of it that goes to the echo and the reverb.
    """
    play: Callable # gives the stereo wave of a note, from its frequency and its length in samples
    echo: float = 0
    reverb: float = 0
    ducked: bool = False

@dataclass(frozen=True)
class Drum:
    wave: np.ndarray # stereo
    volume: float
    reverb: float = 0

def render_in_studio(song: Song, channels: dict[str, Channel], drums: dict[str, Drum]) -> Iterator[np.ndarray]:
    """
    Render a song, one section at a time.

    A full piece rings out for a few seconds after its last note. In a loop, that
    ringing goes to the start instead, so that the repeat has no gap.

    Args:
        song (Song): Song to render.
        channels (dict[str, Channel]): Instrument of each track.
        drums (dict[str, Drum]): Drum of each track.

    Yields:
        np.ndarray: Stereo samples from -1 to 1, with shape (samples, 2).
    """
    studio = _Studio(song, channels, drums)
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
    def __init__(self, song: Song, channels: dict[str, Channel], drums: dict[str, Drum]):
        self.samples_per_beat = SAMPLE_RATE * 60 / song.tempo
        self.level = song.level
        self.echo_delay = round(ECHO_BEATS * self.samples_per_beat)
        # Time for the longest release, the last echo and the reverb to fade out.
        self.tail = SAMPLE_RATE + len(ECHO_VOLUMES) * self.echo_delay + round(REVERB_SECONDS * SAMPLE_RATE)
        self.room = _room()
        self.channels = channels
        self.drums = drums
        self.notes = {} # songs repeat many notes, so each one is made only once

    def render(self, section: Section) -> np.ndarray:
        """
        Mix the tracks of a section, followed by a tail with the ringing of its end.
        """
        length = round(section.beats * self.samples_per_beat)
        mix, echo, reverb = (np.zeros((length + self.tail, 2), dtype=np.float32) for _ in range(3))
        ducking = self._ducking(section, len(mix))

        for track, channel in self.channels.items():
            if track not in section.tracks:
                continue
            sound = np.zeros_like(mix)
            for start, pitch, samples in section.timeline(track, self.samples_per_beat):
                wave = self._note(channel, pitch, samples)
                sound[start:start + len(wave)] += wave
            if channel.ducked:
                sound *= ducking
            sound *= self.level(track)
            mix += sound
            echo += channel.echo * sound
            reverb += channel.reverb * sound

        for track, drum in self.drums.items():
            if track not in section.tracks:
                continue
            sound = np.zeros_like(mix)
            for start, _, _ in section.timeline(track, self.samples_per_beat):
                sound[start:start + len(drum.wave)] += drum.volume * drum.wave
            sound *= self.level(track)
            mix += sound
            reverb += drum.reverb * sound

        for repeat, volume in enumerate(ECHO_VOLUMES, start=1):
            delay = repeat * self.echo_delay
            # Each echo swaps the speakers, so the sound moves from side to side.
            source = echo[:-delay, ::-1] if repeat % 2 else echo[:-delay]
            mix[delay:] += volume * source
            reverb[delay:] += 0.3 * volume * source

        mix += _play_in_room(reverb, self.room)
        return mix

    def _ducking(self, section: Section, length: int) -> np.ndarray:
        """
        Get the volume that makes room for each kick, as shape (samples, 1).
        """
        volume = np.ones(length, dtype=np.float32)
        time = np.arange(round(6 * DUCKING_SECONDS * SAMPLE_RATE)) / SAMPLE_RATE
        dip = 1 - DUCKING * np.exp(-time / DUCKING_SECONDS)
        for start, _, _ in section.timeline("kick", self.samples_per_beat):
            volume[start:start + len(dip)] = dip
        return volume[:, np.newaxis]

    def _note(self, channel: Channel, pitch: str, samples: int) -> np.ndarray:
        """
        Play a note, or reuse it if it was played before.
        """
        key = (channel.play, pitch, samples)
        if key not in self.notes:
            self.notes[key] = channel.play(note_to_frequency(pitch), samples)
        return self.notes[key]

def _room() -> np.ndarray:
    """
    Make the sound of a room, as a spectrum: soft noise that fades out, different for each speaker.
    """
    samples = round(REVERB_SECONDS * SAMPLE_RATE)
    time = np.arange(samples) / SAMPLE_RATE
    noise = np.random.default_rng(1).standard_normal((samples, 2))
    noise = band_pass(noise, 250, 3500)
    noise *= (np.clip(time / 0.03, 0, 1) * np.exp(-time * 6.9 / REVERB_SECONDS))[:, np.newaxis]
    response = noise / np.sqrt((noise ** 2).sum(axis=0))
    return np.fft.rfft(response.astype(np.float32), REVERB_BLOCK, axis=0)

def _play_in_room(wave: np.ndarray, room: np.ndarray) -> np.ndarray:
    """
    Add the reverb of a room to a wave, one block at a time because it is faster.

    Args:
        wave (np.ndarray): Stereo samples.
        room (np.ndarray): Spectrum made by _room.

    Returns:
        np.ndarray: The reverb alone, as long as the wave.
    """
    step = REVERB_BLOCK - round(REVERB_SECONDS * SAMPLE_RATE) # leaves space for the end of the reverb
    reverb = np.zeros((len(wave) + REVERB_BLOCK, 2), dtype=np.float32)
    for start in range(0, len(wave), step):
        spectrum = np.fft.rfft(wave[start:start + step], REVERB_BLOCK, axis=0)
        reverb[start:start + REVERB_BLOCK] += np.fft.irfft(spectrum * room, REVERB_BLOCK, axis=0)
    return reverb[:len(wave)]

def band_pass(wave: np.ndarray, low: float, high: float) -> np.ndarray:
    """
    Keep only the frequencies between two limits, with a second-order Butterworth filter.
    """
    size = 2 * len(wave) # twice the length, so that the end does not ring into the start
    s = 1j * np.tan(np.pi * np.fft.rfftfreq(size))
    low, high = np.tan(np.pi * np.array([low, high]) / SAMPLE_RATE)
    band = (high - low) * s
    centre = s ** 2 + low * high
    response = band ** 2 / (centre ** 2 + np.sqrt(2) * centre * band + band ** 2)
    response = response.reshape(-1, *[1] * (wave.ndim - 1))
    return np.fft.irfft(np.fft.rfft(wave, size, axis=0) * response, size, axis=0)[:len(wave)]
