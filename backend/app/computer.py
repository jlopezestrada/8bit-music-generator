"""
The computer sound: a home computer from the eighties, with a chip that has a filter.

The lead is a pulse whose width never stops moving, the bass is a saw that goes through a
filter that closes, and the chords are played as thin, fast arpeggios.
See https://www.c64-wiki.com/wiki/SID.
"""
from collections.abc import Iterator
from functools import cache

import numpy as np

from app.console import TICK, mix_tracks, noise_bits, pulse
from app.notes import note_to_frequency
from app.oscillator import TABLE_SIZE, play_table, wave_table
from app.song import PARTS, Section, Song
from app.synth import SAMPLE_RATE

VOLUMES = {"lead": 0.3, "harmony": 0.2, "bass": 0.3, "kick": 0.38, "snare": 0.2, "hat": 0.07}
CHORD = PARTS["pads"]
TRACKS = (*VOLUMES, *CHORD)
CHORD_VOLUME = 0.1

# Attack, decay, share that stays and release of each instrument, in seconds.
ENVELOPES = {
    "lead": (0.008, 0.35, 0.65, 0.05),
    "harmony": (0.002, 0.16, 0.25, 0.03),
    "bass": (0.002, 0.3, 0.6, 0.02),
    "chord": (0.002, 0.5, 0.35, 0.03),
    "snare": (0.001, 0.06, 0, 0.02),
    "hat": (0.001, 0.02, 0, 0.01),
}

LEAD_WIDTH, LEAD_SWEEP, LEAD_SWEEP_HZ = 0.35, 0.22, 0.9 # share of each cycle, and how it moves
HARMONY_WIDTH = 0.2
CHORD_WIDTH = 0.12
ARPEGGIO_TICKS = 1 # one note of the chord per tick: the buzz that these computers are known for

FILTER_OPEN, FILTER_CLOSED = 2600, 260 # Hz
FILTER_SECONDS = 0.16
RESONANCE = 3.5

VIBRATO_HZ = 6
VIBRATO_CENTS = 16
VIBRATO_DELAY = 0.22 # seconds before a long note starts to move

def render_computer(song: Song) -> Iterator[np.ndarray]:
    """
    Render a song with the computer sound, one section at a time.

    Args:
        song (Song): Song to render.

    Yields:
        np.ndarray: Mono samples from -1 to 1, with shape (samples, 1).
    """
    samples_per_beat = SAMPLE_RATE * 60 / song.tempo
    volumes = {track: volume * song.level(track) for track, volume in VOLUMES.items()}
    chord_volume = CHORD_VOLUME * song.level(CHORD[0])
    note, chord = cache(_play_note), cache(_chord) # songs repeat many notes, so each one is made only once
    for section in song.sections:
        mix = mix_tracks(section, volumes, samples_per_beat, note)
        for start, pitches, samples in _chords(section, samples_per_beat):
            mix[start:start + samples] += chord_volume * chord(pitches, samples)[:len(mix) - start]
        yield np.tanh(mix)[:, np.newaxis] # rounds off loud peaks, so they never distort harshly

def _chords(section: Section, samples_per_beat: float) -> Iterator[tuple[int, tuple, int]]:
    """
    List the start, notes and length of the chords of a section, in samples.
    """
    for notes in zip(*(section.timeline(track, samples_per_beat) for track in CHORD)):
        start, _, samples = notes[0]
        yield start, tuple(pitch for _, pitch, _ in notes), samples

def _play_note(track: str, pitch: str, samples: int) -> np.ndarray:
    """
    Play a note of any track. Drums ignore the pitch.
    """
    if track == "kick":
        return _kick(samples)
    if track in ("snare", "hat"):
        wave = _noise(18000 if track == "snare" else 40000, samples)
        if track == "snare": # it starts with a short tone
            tone = _moving_pulse(330 * np.arange(samples) / SAMPLE_RATE, 330, 0.5)
            wave = np.where(np.arange(samples) < TICK, tone, wave)
        return wave * _envelope(track, samples)

    frequency = note_to_frequency(pitch)
    time = np.arange(samples) / SAMPLE_RATE
    if track == "bass":
        return _filtered_saw(frequency, samples) * _envelope(track, samples)
    cents = np.zeros(samples)
    width = HARMONY_WIDTH
    if track == "lead":
        cents = VIBRATO_CENTS * (time > VIBRATO_DELAY) * np.sin(2 * np.pi * VIBRATO_HZ * (time - VIBRATO_DELAY))
        width = LEAD_WIDTH + LEAD_SWEEP * np.sin(2 * np.pi * LEAD_SWEEP_HZ * time)
    cycles = np.cumsum(frequency * 2 ** (cents / 1200)) / SAMPLE_RATE
    return _moving_pulse(cycles, frequency, width) * _envelope(track, samples)

def _moving_pulse(cycles: np.ndarray, frequency: float, width: float | np.ndarray) -> np.ndarray:
    """
    Play a pulse whose width can change at every sample. It is the difference between two
    saws, the second one a little later.
    """
    saw = wave_table(lambda numbers: 1 / numbers, frequency)
    return 0.5 * (play_table(saw, cycles) - play_table(saw, cycles + width))

def _filtered_saw(frequency: float, samples: int) -> np.ndarray:
    """
    Play a saw through a filter that closes quickly, and stresses the harmonics at its edge.
    """
    numbers = np.arange(1, min(TABLE_SIZE // 2, int(SAMPLE_RATE / 2 / frequency)))
    ticks = np.arange(samples // TICK + 2)[:, np.newaxis]
    edge = FILTER_CLOSED + (FILTER_OPEN - FILTER_CLOSED) * np.exp(-ticks * TICK / SAMPLE_RATE / FILTER_SECONDS)
    ratio = numbers * frequency / edge
    spectra = np.zeros((len(ticks), TABLE_SIZE // 2 + 1), dtype=complex)
    spectra[:, numbers] = -1j / numbers / (1 - ratio ** 2 + 1j * ratio / RESONANCE)
    tables = np.fft.irfft(spectra, axis=1) * TABLE_SIZE / 4

    # Each tick has its own wave, and the sound moves smoothly from one to the next.
    position = frequency * np.arange(samples) / SAMPLE_RATE % 1 * TABLE_SIZE
    place = np.arange(samples) / TICK
    tick, point = place.astype(int), position.astype(int)
    now, later = (
        tables[row, point] * (1 - position % 1) + tables[row, (point + 1) % TABLE_SIZE] * (position % 1)
        for row in (tick, tick + 1)
    )
    return now + (later - now) * (place % 1)

def _chord(pitches: tuple, samples: int) -> np.ndarray:
    """
    Play a chord on a single channel, by changing its note at every tick.
    """
    frequencies = np.array([note_to_frequency(pitch) for pitch in pitches])
    turns = np.arange(samples) // (ARPEGGIO_TICKS * TICK) % len(frequencies)
    cycles = np.cumsum(frequencies[turns]) / SAMPLE_RATE
    return play_table(wave_table(pulse(CHORD_WIDTH), frequencies.max()), cycles) * _envelope("chord", samples)

def _kick(samples: int) -> np.ndarray:
    """
    Make a bass drum: a click of noise, and a triangle that falls.
    """
    time = np.arange(samples) / SAMPLE_RATE
    cycles = np.cumsum(48 + 260 * np.exp(-time / 0.025)) / SAMPLE_RATE
    wave = 2 * np.abs(2 * (cycles % 1) - 1) - 1
    click = _noise(18000, samples)
    volume = np.exp(-time / 0.09) * np.clip(time / 0.001, 0, 1) * np.clip((time[-1] - time) * 60, 0, 1)
    return np.where(time < 0.008, 0.6 * click, wave) * volume

def _noise(frequency: float, samples: int) -> np.ndarray:
    """
    Play random steps, a number of times per second.
    """
    bits = noise_bits()
    return bits[(np.arange(samples) * frequency / SAMPLE_RATE).astype(int) % len(bits)]

def _envelope(name: str, samples: int) -> np.ndarray:
    """
    Get the volume of a note over time.
    """
    attack, decay, sustain, release = ENVELOPES[name]
    time = np.arange(samples) / SAMPLE_RATE
    volume = sustain + (1 - sustain) * np.exp(-time / decay)
    volume *= np.clip(time / attack, 0, 1)
    return volume * np.clip((samples / SAMPLE_RATE - time) / min(release, samples / SAMPLE_RATE / 4), 0, 1)
