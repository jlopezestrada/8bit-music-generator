from pathlib import Path

import numpy as np
from scipy.io.wavfile import write

from app.notes import note_to_frequency

SAMPLE_RATE = 44100
OUTPUT_DIR = Path(__file__).resolve().parent.parent / "generated_melodies"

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
