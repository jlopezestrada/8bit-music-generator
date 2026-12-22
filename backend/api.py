from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from api_models import MelodyRequest, MelodyResponse, SectionSummary, SongRequest, SongResponse
from app.composer import MAX_SECONDS, MAX_TEMPO, MIN_SECONDS, MIN_TEMPO, compose_song
from app.export import SOUNDS, save_song
from app.generator import generate_melody
from app.notes import SEMITONES
from app.storage import delete_old_songs, score_path, song_path
from app.styles import STYLES
from app.synth import save_melody
from app.theory import SCALES
from dataclasses import asdict
from pathlib import Path
import json
import uvicorn
import uuid

WEB_DIR = Path(__file__).parent / "web"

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
def list_options():
    """
    List the options of POST /songs, so that a web page can show them.

    Returns:
        dict: The styles, sounds, keys and scales, and the lowest and highest tempo and seconds.
    """
    return {
        "styles": {name: {"description": style.description, "tempo": style.tempo} for name, style in STYLES.items()},
        "sounds": {name: {"description": sound.description, "tracks": sound.tracks} for name, sound in SOUNDS.items()},
        "keys": SEMITONES,
        "scales": list(SCALES),
        "tempo": [MIN_TEMPO, MAX_TEMPO],
        "seconds": [MIN_SECONDS, MAX_SECONDS],
    }

@app.post("/songs", response_model=SongResponse)
def create_song(params: SongRequest):
    """
    Compose a song, in a pure 8-bit or a modern sound.

    Args:
        params (SongRequest): Style and options of the song.

    Returns:
        SongResponse: The settings and chords of the song, and the URLs of its files.
    """
    song = compose_song(**params.model_dump(exclude={"sound"}))
    song_id = uuid.uuid4()

    save_song(song, song_path(song_id), params.sound)
    score_path(song_id).write_text(json.dumps(asdict(song)))
    delete_old_songs()

    return SongResponse(
        song_id=str(song_id),
        sound=params.sound,
        style=song.style,
        key=song.key,
        scale=song.scale,
        tempo=song.tempo,
        seed=song.seed,
        seconds=round(song.seconds, 2),
        sections=[SectionSummary(name=section.name, chords=section.chords) for section in song.sections],
        wav_url=f"/songs/{song_id}.wav",
        score_url=f"/songs/{song_id}.json"
    )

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
