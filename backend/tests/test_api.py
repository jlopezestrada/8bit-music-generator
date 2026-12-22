import io
import uuid

import pytest
from fastapi.testclient import TestClient
from scipy.io import wavfile

from api import app
from api_models import MAX_LENGTH, MAX_OCTAVE
from app import storage
from app.synth import SAMPLE_RATE

@pytest.fixture
def client(tmp_path, monkeypatch):
    """
    API client that saves its songs in a temporary folder.
    """
    monkeypatch.setattr(storage, "SONGS_DIR", tmp_path)
    return TestClient(app)

def test_generated_song_can_be_downloaded(client):
    """
    Test that the returned URL gives a WAV file as long as the melody.
    """
    song = client.post("/generate", json={"length": 4}).json()
    assert len(song["notes"]) == 4

    response = client.get(song["wav_url"])
    assert response.status_code == 200
    assert response.headers["content-type"] == "audio/wav"

    rate, samples = wavfile.read(io.BytesIO(response.content))
    assert rate == SAMPLE_RATE
    assert len(samples) == SAMPLE_RATE * sum(duration for _, duration in song["notes"])

def test_generate_uses_defaults(client):
    """
    Test that an empty request returns a melody of 50 notes.
    """
    response = client.post("/generate", json={})
    assert response.status_code == 200
    assert len(response.json()["notes"]) == 50

@pytest.mark.parametrize("params", [
    {"length": 0},
    {"length": -5},
    {"length": MAX_LENGTH + 1},
    {"start_octave": -1},
    {"end_octave": MAX_OCTAVE + 1},
    {"start_octave": 5, "end_octave": 3},
])
def test_generate_rejects_invalid_params(client, tmp_path, params):
    """
    Test that invalid parameters return a 422 error and save nothing.
    """
    assert client.post("/generate", json=params).status_code == 422
    assert not list(tmp_path.iterdir())

@pytest.mark.parametrize("params", [
    {"length": 1},
    {"length": 10, "start_octave": 0, "end_octave": 0},
    {"length": 10, "start_octave": MAX_OCTAVE, "end_octave": MAX_OCTAVE},
])
def test_generate_accepts_limits(client, params):
    """
    Test that values right at the limits are accepted.
    """
    assert client.post("/generate", json=params).status_code == 200

def test_download_unknown_song(client):
    """
    Test that a song that does not exist returns 404.
    """
    assert client.get(f"/songs/{uuid.uuid4()}.wav").status_code == 404

def test_download_only_accepts_song_ids(client):
    """
    Test that the download URL cannot be used to read other files.
    """
    assert client.get("/songs/melody.wav").status_code == 422
    assert client.get("/songs/..%2F..%2Fapi.py").status_code == 404
