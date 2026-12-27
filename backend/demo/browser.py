"""
Makes songs, jingles and sound effects inside a web page. worker.js calls these functions.
"""
import json
from dataclasses import asdict
from io import BytesIO
from zipfile import ZipFile

from app.classics import classic_midi
from app.composer import compose_song, compose_versions
from app.effects import EFFECTS, make_effect, write_effect, write_effects
from app.export import SOUNDS, WRITERS, mute, write_songs
from app.jingles import JINGLES, make_jingle
from app.listener import HeardNote, arrange, hear
from app.loops import loop_points, loop_seconds, mark_ogg
from app.midi_reader import read_midi
from app.song import Song
from app.soundtrack import plan_soundtrack

songs = [] # every (song, sound) made in this visit

def make_song(params: str) -> str:
    """
    Compose a song.

    Args:
        params (str): Options of compose_song, the sound and the instruments to mute, as JSON.

    Returns:
        str: The song with its ID, its sound, its length and all its instruments, as JSON.
    """
    options, sound, muted = _read_options(params)
    song = compose_song(**options)
    return json.dumps({**_describe(song, sound, muted), "lead_scale": song.lead_scale, "scale_chords": song.scale_chords})

def convert_midi(contents: bytes, params: str) -> str:
    """
    Turn a MIDI file into a song.

    Args:
        contents (bytes): Contents of the file.
        params (str): The sound and the options of read_midi, as JSON.

    Returns:
        str: The song as in make_song, and the voices of the file, as JSON.
    """
    options, sound, _ = _read_options(params)
    converted = read_midi(bytes(contents), **options)
    voices = [
        {"name": voice.name, "notes": len(voice.notes), "is_drums": voice.is_drums, "role": voice.role}
        for voice in converted.voices
    ]
    return json.dumps({**_describe(converted.song, sound, []), "voices": voices, "is_cut": converted.is_cut})

def make_classic(name: str) -> memoryview:
    """
    Make the MIDI file of a famous melody.
    """
    return memoryview(classic_midi(name))

def hear_melody(recording: bytes) -> str:
    """
    Find the notes in a WAV file.

    Args:
        recording (bytes): Contents of the file.

    Returns:
        str: The start, end and pitch of each note, as JSON.
    """
    return json.dumps([asdict(note) for note in hear(bytes(recording))])

def arrange_melody(params: str) -> str:
    """
    Find the key and the chords of a melody.

    Args:
        params (str): The notes, as in hear_melody, and the options of arrange, as JSON.

    Returns:
        str: Options of compose_song for a song with the melody, as JSON.
    """
    options = json.loads(params)
    notes = [HeardNote(**note) for note in options.pop("notes")]
    return json.dumps(arrange(notes, **options))

def _describe(song: Song, sound: str, muted: list) -> dict:
    """
    Keep a song, and describe it with its ID, its sound and its length.
    """
    return {"song_id": _add(song, sound, muted), "sound": sound, "seconds": song.seconds, "loop": loop_seconds(song), **asdict(song)}

def make_versions(params: str) -> str:
    """
    Compose a version of a song in every style.

    Args:
        params (str): Options of compose_versions, the sound and the instruments to mute, as JSON.

    Returns:
        str: The ID of each version, by its style, as JSON.
    """
    options, sound, muted = _read_options(params)
    return json.dumps({style: _add(song, sound, muted) for style, song in compose_versions(**options).items()})

def make_soundtrack(params: str) -> str:
    """
    Choose the songs of a soundtrack.

    Args:
        params (str): Options of plan_soundtrack, as JSON.

    Returns:
        str: The options of each song, as JSON.
    """
    return json.dumps(plan_soundtrack(**json.loads(params)))

def _read_options(params: str) -> tuple[dict, str, list]:
    """
    Get the options of a song, its sound and its muted instruments.
    """
    options = json.loads(params)
    sound, muted = options.pop("sound", "8bit"), options.pop("mute", [])
    if sound not in SOUNDS:
        raise ValueError(f"sound must be one of {', '.join(SOUNDS)}")
    return options, sound, muted

def _add(song: Song, sound: str, muted: list) -> int:
    """
    Keep a song without its muted instruments, and return its ID.
    """
    songs.append((mute(song, muted, sound), sound))
    return len(songs) - 1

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

def finish_ogg(song_id: int, contents: bytes) -> memoryview:
    """
    Say in the OGG file of a song, which the page encodes, where its loop starts.

    Args:
        song_id (int): ID of the song, from make_song.
        contents (bytes): Contents of the file.

    Returns:
        memoryview: Contents of the finished file.
    """
    song, _ = songs[song_id]
    contents = bytes(contents)
    return memoryview(mark_ogg(contents, *loop_points(song)) if song.loop_from else contents)

def make_jingle_file(kind: str, params: str, extension: str) -> memoryview:
    """
    Make a file of a jingle.

    Args:
        kind (str): Name of the jingle.
        params (str): The sound and the other options of make_jingle, as JSON.
        extension (str): "wav" or "mid".

    Returns:
        memoryview: Contents of the file.
    """
    options, sound, _ = _read_options(params)
    file = BytesIO()
    WRITERS[f".{extension}"](make_jingle(kind, **options), file, sound)
    return file.getbuffer()

def make_jingles_file(params: str) -> memoryview:
    """
    Make a ZIP with a WAV file of every kind of jingle.

    Args:
        params (str): The sound and the other options of make_jingle, as JSON.

    Returns:
        memoryview: Contents of the file.
    """
    options, sound, _ = _read_options(params)
    file = BytesIO()
    write_songs({kind: make_jingle(kind, **options) for kind in JINGLES}, file, sound, ".wav")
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

def make_zip(names: list[str], contents: list[bytes]) -> memoryview:
    """
    Put files together in a ZIP.

    Args:
        names (list[str]): Name of each file.
        contents (list[bytes]): Contents of each file, in the same order.

    Returns:
        memoryview: Contents of the ZIP file.
    """
    file = BytesIO()
    with ZipFile(file, "w") as archive:
        for name, content in zip(names, contents):
            archive.writestr(name, content)
    return file.getbuffer()
