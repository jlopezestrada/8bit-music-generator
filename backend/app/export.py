import wave
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from app.console import VOLUMES as CONSOLE_TRACKS
from app.console import render_console
from app.modern import DRUM_VOLUMES, INSTRUMENTS, render_modern
from app.song import Song
from app.synth import SAMPLE_RATE, TRACK_VOLUMES, render_8bit

@dataclass(frozen=True)
class Sound:
    """
    A way to play songs, and the tracks that it plays.
    """
    description: str
    tracks: tuple
    render: Callable

SOUNDS = {
    "8bit": Sound("Pure square waves", tuple(TRACK_VOLUMES), render_8bit),
    "console": Sound("Classic console channels with drums", tuple(CONSOLE_TRACKS), render_console),
    "modern": Sound("Soft instruments, pads and reverb", (*INSTRUMENTS, *DRUM_VOLUMES), render_modern),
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
        for i, samples in enumerate(SOUNDS[sound].render(song)):
            if i == 0:
                file.setnchannels(samples.shape[1])
                file.setsampwidth(2)
                file.setframerate(SAMPLE_RATE)
            file.writeframes((samples * np.iinfo(np.int16).max).astype("<i2").tobytes())
