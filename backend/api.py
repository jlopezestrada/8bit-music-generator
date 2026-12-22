from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from api_models import MelodyRequest, MelodyResponse
from app.generator import generate_melody
from app.storage import delete_old_songs, song_path
from app.synth import save_melody
import uvicorn
import uuid

app = FastAPI()

@app.post("/generate", response_model=MelodyResponse)
def generate_song(params: MelodyRequest):
    """
    Generate a song with the given parameters.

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

@app.get("/songs/{song_id}.wav", response_class=FileResponse)
def download_song(song_id: uuid.UUID):
    """
    Download the WAV file of a generated song.

    Args:
        song_id (uuid.UUID): ID of the song returned by /generate.

    Returns:
        FileResponse: The WAV file.
    """
    path = song_path(song_id)
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Song not found")
    return FileResponse(path, media_type="audio/wav")

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8000)
