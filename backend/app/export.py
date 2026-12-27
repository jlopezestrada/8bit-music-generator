import shutil
import sys
from collections.abc import Callable, Collection, Iterable, Iterator
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from functools import partial
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryFile
from typing import BinaryIO
from zipfile import ZipFile

from app.arcade import TRACKS as ARCADE_TRACKS
from app.arcade import render_arcade
from app.audio import AUDIO_WRITERS
from app.computer import TRACKS as COMPUTER_TRACKS
from app.computer import render_computer
from app.console import VOLUMES as CONSOLE_TRACKS
from app.console import render_console
from app.handheld import VOLUMES as HANDHELD_TRACKS
from app.handheld import render_handheld
from app.loops import loop_points, mark_ogg, mark_wav, render_with_intro
from app.midi import song_to_midi
from app.modern import CHANNELS as MODERN_TRACKS
from app.modern import render_modern
from app.sixteen import render_16bit
from app.song import PARTS, Song
from app.synth import TRACK_VOLUMES, render_8bit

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
    "handheld": Sound("Portable console, in stereo", tuple(HANDHELD_TRACKS), render_handheld),
    "computer": Sound("Home computer with moving filters", COMPUTER_TRACKS, render_computer),
    "arcade": Sound("Console with echo, slides and fast chords", ARCADE_TRACKS, render_arcade),
    "16bit": Sound("Bells, brass and recorded drums", (*MODERN_TRACKS, *PARTS["drums"]), render_16bit),
    "modern": Sound("Soft instruments, pads and reverb", (*MODERN_TRACKS, *PARTS["drums"]), render_modern),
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

def write_audio(song: Song, file: BinaryIO, sound: str, extension: str = ".wav"):
    """
    Write a song as audio. The file of a loop says which part repeats, if its format can.

    Args:
        song (Song): Song to write.
        file (BinaryIO): Open file to write to.
        sound (str): Name of the sound, one of SOUNDS.
        extension (str): Format of the file, one of AUDIO_WRITERS.
    """
    render = SOUNDS[sound].render
    blocks = render_with_intro(song, render) if song.loop_from else render(song)
    points = loop_points(song)
    if extension == ".ogg" and song.loop_from:
        contents = BytesIO()
        AUDIO_WRITERS[extension](blocks, contents)
        file.write(mark_ogg(contents.getvalue(), *points))
        return
    AUDIO_WRITERS[extension](blocks, file)
    if extension == ".wav" and points:
        mark_wav(file, *points)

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
    parts = song.only(SOUNDS[sound].tracks).parts()
    write_songs(parts, file, sound, ".wav")

def write_songs(songs: dict[str, Song], file: BinaryIO, sound: str, extension: str = ".ogg"):
    """
    Write a ZIP with an audio file for each song.

    Args:
        songs (dict[str, Song]): Songs to write, by the name of their file.
        file (BinaryIO): Open file to write to.
        sound (str): Name of the sound, one of SOUNDS.
        extension (str): Format of the files, one of AUDIO_WRITERS.
    """
    def render(song: Song) -> BinaryIO:
        audio = TemporaryFile()
        write_audio(song, audio, sound, extension)
        audio.seek(0)
        return audio

    with ZipFile(file, "w") as archive:
        for name, audio in zip(songs, _map_in_parallel(render, songs.values())):
            with audio, archive.open(f"{name}{extension}", "w") as entry:
                shutil.copyfileobj(audio, entry)

def _map_in_parallel(function: Callable, items: Iterable) -> Iterator:
    """
    Call a function on each item, all at once where possible.
    """
    if sys.platform == "emscripten": # the web demo, which cannot start threads
        return map(function, items)
    with ThreadPoolExecutor() as pool:
        return pool.map(function, items)

WRITERS = {
    **{extension: partial(write_audio, extension=extension) for extension in AUDIO_WRITERS},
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
