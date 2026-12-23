"""
Makes songs inside a web page. worker.js calls these functions.
"""
import json
from dataclasses import asdict
from io import BytesIO

from app.composer import compose_song
from app.export import SOUNDS, WRITERS

songs = [] # every (song, sound) made in this visit

def make_song(params: str) -> str:
    """
    Compose a song.

    Args:
        params (str): Options of compose_song and the sound, as JSON.

    Returns:
        str: The song with its ID, its sound and its length, as JSON.
    """
    options = json.loads(params)
    sound = options.pop("sound", "8bit")
    if sound not in SOUNDS:
        raise ValueError(f"sound must be one of {', '.join(SOUNDS)}")
    song = compose_song(**options)
    songs.append((song, sound))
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
