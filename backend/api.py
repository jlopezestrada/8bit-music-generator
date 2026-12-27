from fastapi import Body, FastAPI, HTTPException, Query
from fastapi.responses import FileResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from api_models import (
    Arrangement,
    ArrangeRequest,
    ConvertedSong,
    ConvertRequest,
    EffectRequest,
    JingleRequest,
    MelodyRequest,
    MelodyResponse,
    NoteHeard,
    SectionSummary,
    SongRequest,
    SongResponse,
    SoundtrackRequest,
    SoundtrackResponse,
    VoiceSummary,
)
from app.classics import CLASSICS, classic_midi
from app.composer import compose_song, compose_versions
from app.effects import EFFECTS, make_effect, write_effect, write_effects
from app.export import WRITERS, mute, save_song, write_songs
from app.generator import generate_melody
from app.jingles import JINGLES, make_jingle
from app.listener import HeardNote, arrange, hear
from app.loops import loop_seconds
from app.midi_reader import read_midi
from app.options import list_options
from app.song import Song
from app.soundtrack import plan_soundtrack
from app.storage import delete_old_songs, score_path, song_path
from app.synth import save_melody
from collections.abc import Iterator
from dataclasses import asdict
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryFile
from typing import Annotated, BinaryIO, Literal
import json
import os
import uvicorn
import uuid

WEB_DIR = Path(__file__).parent / "web"

AUDIO_TYPES = {"wav": "audio/wav", "ogg": "audio/ogg", "mp3": "audio/mpeg"}

# The formats of a song that are made when someone asks for them, and their media types.
EXPORTS = {"ogg": "audio/ogg", "mp3": "audio/mpeg", "mid": "audio/midi", "zip": "application/zip"}

app = FastAPI()

@app.post("/generate", response_model=MelodyResponse)
def generate_song(params: MelodyRequest):
    """
    Generate a melody of random notes. Use POST /songs for a composed song.

    Args:
        params (MelodyRequest): Parameters for the song generation.

    Returns:
        MelodyResponse: Response containing the song ID, notes, and WAV URL.
    """
    melody = generate_melody(
        length=params.length,
        start_octave=params.start_octave,
        end_octave=params.end_octave
    )
    song_id = uuid.uuid4()

    save_melody(melody=melody, filename=song_path(song_id))
    delete_old_songs()

    return MelodyResponse(
        song_id=str(song_id),
        notes=melody,
        wav_url=f"/songs/{song_id}.wav"
    )

@app.get("/options")
def get_options():
    """
    List the options of songs, jingles and sound effects, so that a web page can show them.

    Returns:
        dict: The names, descriptions and limits, as list_options explains.
    """
    return list_options()

@app.post("/songs", response_model=SongResponse)
def create_song(params: SongRequest):
    """
    Compose a song, in a pure 8-bit or a modern sound.

    Args:
        params (SongRequest): Style and options of the song.

    Returns:
        SongResponse: The settings and chords of the song, and the URLs of its files.
    """
    try:
        song = compose_song(**params.model_dump(exclude={"sound", "mute"}))
        played = mute(song, params.mute, params.sound)
    except ValueError as error:
        raise _invalid(error)
    return SongResponse(
        **_save(song, played, params.sound, params.mute),
        mute=params.mute,
        style=song.style,
        melody=song.melody,
        seed=song.seed,
        lead_scale=song.lead_scale,
        scale_chords=song.scale_chords,
    )

@app.post("/convert", response_model=ConvertedSong)
def convert_midi(
    contents: Annotated[bytes, Body(media_type="audio/midi", description="A MIDI file")],
    params: Annotated[ConvertRequest, Query()],
):
    """
    Turn a MIDI file into a song, to play it with any sound.

    Args:
        contents (bytes): Contents of the file.
        params (ConvertRequest): Options of the song.

    Returns:
        ConvertedSong: The song, the URLs of its files, and what each voice of the MIDI file plays in it.
    """
    try:
        converted = read_midi(contents, **params.model_dump(exclude={"sound"}))
        song = mute(converted.song, [], params.sound) # checks that the sound can play it
    except ValueError as error:
        raise _invalid(error)
    return ConvertedSong(
        **_save(song, song, params.sound, []),
        voices=[
            VoiceSummary(name=voice.name, notes=len(voice.notes), is_drums=voice.is_drums, role=voice.role)
            for voice in converted.voices
        ],
        is_cut=converted.is_cut,
    )

@app.post("/listen", response_model=list[NoteHeard])
def listen_to_melody(recording: Annotated[bytes, Body(media_type="audio/wav", description="A 16-bit WAV file with one note at a time")]):
    """
    Find the notes that someone hums, sings or plays in a recording.

    Args:
        recording (bytes): Contents of the file.

    Returns:
        list[NoteHeard]: The notes, for POST /arrange.
    """
    try:
        return [asdict(note) for note in hear(recording)]
    except ValueError as error:
        raise _invalid(error)

@app.post("/arrange", response_model=Arrangement)
def arrange_melody(params: ArrangeRequest):
    """
    Find the key and the chords of a melody, to make a song with it.

    Args:
        params (ArrangeRequest): The melody and its tempo.

    Returns:
        Arrangement: The options that POST /songs needs. Add a style and a sound to them.
    """
    notes = [HeardNote(**note.model_dump()) for note in params.notes]
    try:
        return arrange(notes, **params.model_dump(exclude={"notes"}))
    except ValueError as error:
        raise _invalid(error)

@app.get("/classics/{name}.mid", response_class=Response)
def download_classic(name: Literal[*CLASSICS]):
    """
    Download a famous melody as a MIDI file, to try POST /convert.

    Args:
        name (str): Name of the melody.

    Returns:
        Response: The MIDI file.
    """
    return Response(classic_midi(name), media_type="audio/midi")

def _invalid(error: ValueError) -> HTTPException:
    """
    Describe a mistake in the options in the same way as FastAPI.
    """
    return HTTPException(status_code=422, detail=[{"loc": ["body"], "msg": str(error)}])

def _save(song: Song, played: Song, sound: str, muted: list[str]) -> dict:
    """
    Save the audio and the notes of a song.

    Args:
        song (Song): Song with all its instruments.
        played (Song): The same song without the muted ones.
        sound (str): Name of the sound.
        muted (list[str]): Names of the muted instruments.

    Returns:
        dict: The fields of SavedSong.
    """
    song_id = uuid.uuid4()
    save_song(played, song_path(song_id), sound)
    score_path(song_id).write_text(json.dumps({"sound": sound, "mute": muted, **asdict(song)}))
    delete_old_songs()
    return {
        "song_id": str(song_id),
        "sound": sound,
        "key": song.key,
        "scale": song.scale,
        "tempo": song.tempo,
        "seconds": round(song.seconds, 2),
        "loop": loop_seconds(song),
        "sections": [SectionSummary(name=section.name, chords=section.chords) for section in song.sections],
        "wav_url": f"/songs/{song_id}.wav",
        "score_url": f"/songs/{song_id}.json",
        "ogg_url": f"/songs/{song_id}.ogg",
        "mp3_url": f"/songs/{song_id}.mp3",
        "midi_url": f"/songs/{song_id}.mid",
        "tracks_url": f"/songs/{song_id}.zip",
    }

@app.get("/songs/{song_id}.wav", response_class=FileResponse)
def download_song(song_id: uuid.UUID):
    """
    Download the WAV file of a generated song.

    Args:
        song_id (uuid.UUID): ID of the song.

    Returns:
        FileResponse: The WAV file.
    """
    return _file_response(song_path(song_id), "audio/wav")

@app.get("/songs/{song_id}.json", response_class=FileResponse)
def download_score(song_id: uuid.UUID):
    """
    Download every note of a composed song.

    Args:
        song_id (uuid.UUID): ID of the song returned by POST /songs.

    Returns:
        FileResponse: The JSON file.
    """
    return _file_response(score_path(song_id), "application/json")

@app.get("/songs/{song_id}.{extension}", response_class=StreamingResponse)
def export_song(song_id: uuid.UUID, extension: Literal[*EXPORTS]):
    """
    Download a composed song in another format, made from its saved notes each time.

    Args:
        song_id (uuid.UUID): ID of the song returned by POST /songs.
        extension (str): "ogg" or "mp3" for the song, "mid" for its notes as MIDI, or
            "zip" for a WAV file of each instrument.

    Returns:
        StreamingResponse: The file.
    """
    try:
        score = json.loads(score_path(song_id).read_text())
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Song not found")
    sound, muted = score.pop("sound"), score.pop("mute", []) # older songs do not have it
    song = mute(Song.from_dict(score), muted, sound)

    file = TemporaryFile() # deleted as soon as it is closed
    WRITERS[f".{extension}"](song, file, sound)
    return _stream(file, EXPORTS[extension])

@app.post("/versions.zip", response_class=StreamingResponse)
def download_versions(params: SongRequest):
    """
    Download a ZIP with an OGG file of the same song in every style, for the places and
    moments of a game.

    Args:
        params (SongRequest): Options of the song, as in POST /songs.

    Returns:
        StreamingResponse: The ZIP file.
    """
    try:
        songs = compose_versions(**params.model_dump(exclude={"sound", "mute"}))
        songs = {style: mute(song, params.mute, params.sound) for style, song in songs.items()}
    except ValueError as error:
        raise _invalid(error)
    file = TemporaryFile()
    write_songs(songs, file, params.sound)
    return _stream(file, "application/zip")

@app.post("/soundtrack", response_model=SoundtrackResponse, response_model_exclude_unset=True)
def create_soundtrack(params: SoundtrackRequest):
    """
    Choose the songs of a soundtrack: a main theme that returns in several places of a game,
    and other melodies in the same key.

    Args:
        params (SoundtrackRequest): Options of the soundtrack.

    Returns:
        SoundtrackResponse: The options of each song, to make it with POST /songs.
    """
    return plan_soundtrack(**params.model_dump())

@app.get("/effects.zip", response_class=Response)
def download_effects(params: Annotated[EffectRequest, Query()]):
    """
    Download a ZIP with a WAV file of every kind of sound effect.

    Args:
        params (EffectRequest): Options of the effects.

    Returns:
        Response: The ZIP file.
    """
    file = BytesIO()
    write_effects([make_effect(kind, **params.model_dump()) for kind in EFFECTS], file)
    return Response(file.getvalue(), media_type="application/zip")

@app.get("/effects/{kind}.{extension}", response_class=Response)
def download_effect(kind: Literal[*EFFECTS], extension: Literal[*AUDIO_TYPES], params: Annotated[EffectRequest, Query()]):
    """
    Download a sound effect. The same options always give the same one.

    Args:
        kind (str): Name of the effect.
        extension (str): Format of the file.
        params (EffectRequest): Options of the effect.

    Returns:
        Response: The audio file.
    """
    file = BytesIO()
    write_effect(make_effect(kind, **params.model_dump()), file, f".{extension}")
    return Response(file.getvalue(), media_type=AUDIO_TYPES[extension])

@app.get("/jingles.zip", response_class=StreamingResponse)
def download_jingles(params: Annotated[JingleRequest, Query()]):
    """
    Download a ZIP with a WAV file of every kind of jingle.

    Args:
        params (JingleRequest): Options of the jingles.

    Returns:
        StreamingResponse: The ZIP file.
    """
    options = params.model_dump(exclude={"sound"})
    file = TemporaryFile()
    write_songs({kind: make_jingle(kind, **options) for kind in JINGLES}, file, params.sound, ".wav")
    return _stream(file, "application/zip")

@app.get("/jingles/{kind}.{extension}", response_class=StreamingResponse)
def download_jingle(
    kind: Literal[*JINGLES], extension: Literal[*AUDIO_TYPES, "mid"], params: Annotated[JingleRequest, Query()]
):
    """
    Download a jingle, a tune of a few seconds. The same options always give the same one.

    Args:
        kind (str): Name of the jingle.
        extension (str): Format of the file.
        params (JingleRequest): Options of the jingle.

    Returns:
        StreamingResponse: The file.
    """
    file = TemporaryFile()
    WRITERS[f".{extension}"](make_jingle(kind, **params.model_dump(exclude={"sound"})), file, params.sound)
    return _stream(file, (AUDIO_TYPES | EXPORTS)[extension])

def _stream(file: BinaryIO, media_type: str) -> StreamingResponse:
    """
    Send an open file, and close it at the end.
    """
    size = file.seek(0, os.SEEK_END)
    file.seek(0)
    return StreamingResponse(_read(file), media_type=media_type, headers={"Content-Length": str(size)})

def _read(file: BinaryIO) -> Iterator[bytes]:
    """
    Read a file in blocks of 1 MB, then close it.
    """
    with file:
        while block := file.read(1024 * 1024):
            yield block

def _file_response(path: Path, media_type: str) -> FileResponse:
    """
    Send a file, or a 404 error if it does not exist.

    Args:
        path (Path): Path of the file.
        media_type (str): Type of the file.

    Returns:
        FileResponse: The file.
    """
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Song not found")
    return FileResponse(path, media_type=media_type)

# The web player. It comes last so that it does not hide the endpoints above.
app.mount("/", StaticFiles(directory=WEB_DIR, html=True))

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8000)
