import wave
from pathlib import Path

import numpy as np

from app.modern import render_modern
from app.song import Song
from app.synth import SAMPLE_RATE, render_8bit

SOUNDS = {
    "8bit": render_8bit,
    "modern": render_modern,
}

def save_song(song: Song, path: Path, sound: str = "8bit"):
    """
    Save a song to a 16-bit WAV file, one section at a time to use little memory.

    Args:
        song (Song): Song to save.
        path (Path): File to save.
        sound (str): Name of the sound, one of SOUNDS.
    """
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as file:
        for i, samples in enumerate(SOUNDS[sound](song)):
            if i == 0:
                file.setnchannels(samples.shape[1])
                file.setsampwidth(2)
                file.setframerate(SAMPLE_RATE)
            file.writeframes((samples * np.iinfo(np.int16).max).astype("<i2").tobytes())
