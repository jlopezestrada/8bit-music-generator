"""
Makes songs and sound effects inside a web page. worker.js calls these functions.
"""
import json
from dataclasses import asdict
from io import BytesIO

from app.composer import compose_song
from app.effects import EFFECTS, make_effect, write_effect, write_effects
from app.export import SOUNDS, WRITERS, mute

songs = [] # every (song, sound) made in this visit

def make_song(params: str) -> str:
    """
    Compose a song.

    Args:
        params (str): Options of compose_song, the sound and the instruments to mute, as JSON.

    Returns:
        str: The song with its ID, its sound, its length and all its instruments, as JSON.
    """
    options = json.loads(params)
    sound, muted = options.pop("sound", "8bit"), options.pop("mute", [])
    if sound not in SOUNDS:
        raise ValueError(f"sound must be one of {', '.join(SOUNDS)}")
    song = compose_song(**options)
    songs.append((mute(song, muted, sound), sound))
    return json.dumps({"song_id": len(songs) - 1, "sound": sound, "seconds": song.seconds, **asdict(song)})

def make_file(song_id: int, extension: str) -> memoryview:
    """
    Make a file of a song.

    Args:
        song_id (int): ID of the song, from make_song.
        extension (str): "wav", "mid" or "zip".

    Returns:
        memoryview: Contents of the file.
    """
    song, sound = songs[song_id]
    file = BytesIO()
    WRITERS[f".{extension}"](song, file, sound)
    return file.getbuffer()

def make_effect_file(kind: str, params: str) -> memoryview:
    """
    Make the WAV file of a sound effect.

    Args:
        kind (str): Name of the effect.
        params (str): Other options of make_effect, as JSON.

    Returns:
        memoryview: Contents of the file.
    """
    file = BytesIO()
    write_effect(make_effect(kind, **json.loads(params)), file, ".wav")
    return file.getbuffer()

def make_effects_file(params: str) -> memoryview:
    """
    Make a ZIP with a WAV file of every kind of sound effect.

    Args:
        params (str): Other options of make_effect, as JSON.

    Returns:
        memoryview: Contents of the file.
    """
    file = BytesIO()
    write_effects([make_effect(kind, **json.loads(params)) for kind in EFFECTS], file)
    return file.getbuffer()
