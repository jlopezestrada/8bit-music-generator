import shutil
import sys
import wave
from collections.abc import Callable, Collection, Iterable, Iterator
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from functools import partial
from pathlib import Path
from tempfile import TemporaryFile
from typing import BinaryIO
from zipfile import ZipFile

import numpy as np

from app.arcade import TRACKS as ARCADE_TRACKS
from app.arcade import render_arcade
from app.console import VOLUMES as CONSOLE_TRACKS
from app.console import render_console
from app.midi import song_to_midi
from app.modern import DRUM_VOLUMES, INSTRUMENTS, render_modern
from app.song import PARTS, Song
from app.synth import SAMPLE_RATE, TRACK_VOLUMES, render_8bit

COMPRESSION = 0.2 # from 0 for the best quality to 1 for the smallest file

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
    "arcade": Sound("Console with echo, slides and fast chords", ARCADE_TRACKS, render_arcade),
    "modern": Sound("Soft instruments, pads and reverb", (*INSTRUMENTS, *DRUM_VOLUMES), render_modern),
}

def mute(song: Song, instruments: Collection[str], sound: str) -> Song:
    """
    Copy a song without some of its instruments.

    Args:
        song (Song): Song to copy.
        instruments (Collection[str]): Names of the instruments to leave out, from PARTS.
        sound (str): Name of the sound that will play the song, one of SOUNDS.

    Returns:
        Song: The song with the other instruments.

    Raises:
        ValueError: If an instrument is unknown, or if the sound has nothing left to play.
    """
    if unknown := set(instruments) - set(PARTS):
        raise ValueError(f"mute must be one of {', '.join(PARTS)}, not {', '.join(sorted(unknown))}")
    song = song.only([track for name, tracks in PARTS.items() if name not in instruments for track in tracks])
    if not song.only(SOUNDS[sound].tracks).parts():
        raise ValueError("mute must leave an instrument that plays in this song")
    return song

def write_wav(song: Song, file: BinaryIO, sound: str):
    """
    Write a song as 16-bit WAV, one section at a time to use little memory.

    Args:
        song (Song): Song to write.
        file (BinaryIO): Open file to write to.
        sound (str): Name of the sound, one of SOUNDS.
    """
    with wave.open(file, "wb") as output:
        for i, samples in enumerate(SOUNDS[sound].render(song)):
            if i == 0:
                output.setnchannels(samples.shape[1])
                output.setsampwidth(2)
                output.setframerate(SAMPLE_RATE)
            output.writeframes((samples * np.iinfo(np.int16).max).astype("<i2").tobytes())

def write_compressed(song: Song, file: BinaryIO, sound: str, audio_format: str):
    """
    Write a song in a compressed format, several times smaller than WAV.

    Args:
        song (Song): Song to write.
        file (BinaryIO): Open file to write to.
        sound (str): Name of the sound, one of SOUNDS.
        audio_format (str): "OGG" or "MP3".
    """
    from soundfile import SoundFile # not at the top, because the web demo does not have it

    output = None
    for samples in SOUNDS[sound].render(song):
        if output is None:
            output = SoundFile(
                file, "w", SAMPLE_RATE, samples.shape[1], format=audio_format, compression_level=COMPRESSION
            )
        # The OGG encoder can crash with long blocks, so it gets one second at a time.
        for start in range(0, len(samples), SAMPLE_RATE):
            output.write(samples[start:start + SAMPLE_RATE])
    output.close()

def write_midi(song: Song, file: BinaryIO, sound: str):
    """
    Write the notes that a sound plays as MIDI.

    Args:
        song (Song): Song to write.
        file (BinaryIO): Open file to write to.
        sound (str): Name of the sound, one of SOUNDS.
    """
    song_to_midi(song.only(SOUNDS[sound].tracks)).save(file=file)

def write_tracks(song: Song, file: BinaryIO, sound: str):
    """
    Write a ZIP with a WAV file for each instrument. They all have the same length,
    so they stay together when they play at once.

    Args:
        song (Song): Song to write.
        file (BinaryIO): Open file to write to.
        sound (str): Name of the sound, one of SOUNDS.
    """
    def render(part: Song) -> BinaryIO:
        track = TemporaryFile()
        write_wav(part, track, sound)
        track.seek(0)
        return track

    parts = song.only(SOUNDS[sound].tracks).parts()
    with ZipFile(file, "w") as archive:
        for name, track in zip(parts, _map_in_parallel(render, parts.values())):
            with track, archive.open(f"{name}.wav", "w") as entry:
                shutil.copyfileobj(track, entry)

def _map_in_parallel(function: Callable, items: Iterable) -> Iterator:
    """
    Call a function on each item, all at once where possible.
    """
    if sys.platform == "emscripten": # the web demo, which cannot start threads
        return map(function, items)
    with ThreadPoolExecutor() as pool:
        return pool.map(function, items)

WRITERS = {
    ".wav": write_wav,
    ".ogg": partial(write_compressed, audio_format="OGG"),
    ".mp3": partial(write_compressed, audio_format="MP3"),
    ".mid": write_midi,
    ".zip": write_tracks,
}

def save_song(song: Song, path: Path, sound: str = "8bit"):
    """
    Save a song. The end of the file name chooses what to save: .wav, .ogg or .mp3 for
    the song, .mid for its notes, or .zip for a WAV file of each instrument.

    Args:
        song (Song): Song to save.
        path (Path): File to save, which ends like one of WRITERS.
        sound (str): Name of the sound, one of SOUNDS.
    """
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("wb") as file:
        WRITERS[path.suffix](song, file, sound)
