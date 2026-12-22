import wave as wav
from pathlib import Path

import numpy as np
from scipy.io.wavfile import write

from app.notes import note_to_frequency
from app.song import Section, Song

SAMPLE_RATE = 44100
OUTPUT_DIR = Path(__file__).resolve().parent.parent / "generated_melodies"

# The volumes must not add up to more than 1, or the mix would distort.
TRACK_VOLUMES = {"lead": 0.16, "harmony": 0.06, "bass": 0.13}
ATTACK_SECONDS = 0.002
RELEASE_SECONDS = 0.05

def generate_wave(frequency: float, duration: float, volume: float = 0.04) -> np.ndarray:
    """
    Generate a square wave for a given frequency and duration.

    Args:
        frequency (float): Frequency of the wave in Hz.
        duration (float): Duration of the wave in seconds.
        volume (float): Volume of the wave (0.0 to 1.0).

    Returns:
        np.ndarray: Array of wave samples.
    """
    if frequency == 0:
        return np.zeros(int(SAMPLE_RATE * duration), dtype=np.float32)

    t = np.linspace(0, duration, int(SAMPLE_RATE * duration), endpoint=False)
    wave = volume * np.sign(np.sin(2 * np.pi * frequency * t))
    return wave.astype(np.float32)

def render_melody(melody: list, volume: float = 0.04) -> np.ndarray:
    """
    Generate a full wave from a melody.

    Args:
        melody (list): List of notes to generate.
        volume (float): Volume of the melody (0.0 to 1.0).

    Returns:
        np.ndarray: Array of wave samples.
    """
    return np.concatenate([
        generate_wave(note_to_frequency(note), duration, volume) for note, duration in melody
    ])

def save_melody(melody: list, filename: str | Path = "melody.wav", volume: float = 0.04) -> Path:
    """
    Save a melody to a WAV file.

    Args:
        melody (list): List of notes to save.
        filename (str | Path): File to save, relative to OUTPUT_DIR unless absolute.
        volume (float): Volume of the melody (0.0 to 1.0).

    Returns:
        Path: Path of the saved file.
    """
    path = OUTPUT_DIR / filename
    path.parent.mkdir(parents=True, exist_ok=True)
    write(path, SAMPLE_RATE, render_melody(melody, volume))
    return path

def render_section(section: Section, tempo: int) -> np.ndarray:
    """
    Mix the tracks of a section into a single wave.

    Args:
        section (Section): Section to render.
        tempo (int): Beats per minute.

    Returns:
        np.ndarray: Array of wave samples.
    """
    samples_per_beat = SAMPLE_RATE * 60 / tempo
    mix = np.zeros(round(section.beats * samples_per_beat), dtype=np.float32)
    for track, notes in section.tracks.items():
        beat = 0
        for note in notes:
            if note.pitch is not None:
                start = round(beat * samples_per_beat)
                duration = note.beats * 60 / tempo
                wave = generate_wave(note_to_frequency(note.pitch), duration, TRACK_VOLUMES[track])
                wave = _fade(wave)[:len(mix) - start]
                mix[start:start + len(wave)] += wave
            beat += note.beats
    return mix

def save_song(song: Song, path: Path):
    """
    Save a song to a 16-bit WAV file, one section at a time to use little memory.

    Args:
        song (Song): Song to save.
        path (Path): File to save.
    """
    path.parent.mkdir(parents=True, exist_ok=True)
    with wav.open(str(path), "wb") as file:
        file.setnchannels(1)
        file.setsampwidth(2)
        file.setframerate(SAMPLE_RATE)
        for section in song.sections:
            samples = render_section(section, song.tempo) * np.iinfo(np.int16).max
            file.writeframes(samples.astype("<i2").tobytes())

def _fade(wave: np.ndarray) -> np.ndarray:
    """
    Fade a note in and out, which avoids clicks and separates repeated notes.

    Args:
        wave (np.ndarray): Samples of the note.

    Returns:
        np.ndarray: Faded samples.
    """
    attack = int(SAMPLE_RATE * ATTACK_SECONDS)
    release = min(int(SAMPLE_RATE * RELEASE_SECONDS), len(wave) // 3)
    wave[:attack] *= np.linspace(0, 1, attack, dtype=np.float32)
    wave[len(wave) - release:] *= np.linspace(1, 0, release, dtype=np.float32)
    return wave
