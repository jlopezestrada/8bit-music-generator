import io
import uuid
from zipfile import ZipFile

import pytest
import soundfile
from fastapi.testclient import TestClient
from mido import MidiFile
from scipy.io import wavfile

from api import WEB_DIR, app
from api_models import MAX_NOTES, MAX_OCTAVE
from app import storage
from app.classics import classic_midi
from app.effects import EFFECTS, make_effect, render_effect
from app.jingles import JINGLES, make_jingle
from app.styles import STYLES
from app.synth import SAMPLE_RATE

MIDI = {"Content-Type": "audio/midi"}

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
    {"length": MAX_NOTES + 1},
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

@pytest.mark.parametrize("extension", ["wav", "json", "ogg", "mp3", "mid", "zip"])
def test_download_unknown_song(client, extension):
    """
    Test that a song that does not exist returns 404.
    """
    assert client.get(f"/songs/{uuid.uuid4()}.{extension}").status_code == 404

def test_download_only_accepts_song_ids(client):
    """
    Test that the download URL cannot be used to read other files.
    """
    assert client.get("/songs/melody.wav").status_code == 422
    assert client.get(f"/songs/{uuid.uuid4()}.exe").status_code == 422
    assert client.get("/songs/..%2F..%2Fapi.py").status_code == 404

def test_create_song(client):
    """
    Test that a composed song and its notes can be downloaded.
    """
    params = {"style": "battle", "key": "E", "tempo": 160, "seed": 7}
    song = client.post("/songs", json=params).json()
    assert {name: song[name] for name in params} == params
    assert song["scale"] == "minor"

    rate, samples = wavfile.read(io.BytesIO(client.get(song["wav_url"]).content))
    assert len(samples) / rate == pytest.approx(song["seconds"], abs=0.01)

    score = client.get(song["score_url"])
    assert score.headers["content-type"] == "application/json"
    sections = score.json()["sections"]
    assert [section["chords"] for section in sections] == [section["chords"] for section in song["sections"]]
    assert {"lead", "harmony", "bass"} <= set(sections[0]["tracks"])

def test_create_song_in_the_modern_sound(client):
    """
    Test that the same song can be made in stereo with the modern sound.
    """
    params = {"style": "victory", "seed": 7}
    classic = client.post("/songs", json=params).json()
    modern = client.post("/songs", json={**params, "sound": "modern"}).json()
    assert (classic["sound"], modern["sound"]) == ("8bit", "modern")
    scores = [client.get(song["score_url"]).json() for song in (classic, modern)]
    assert scores[0]["sections"] == scores[1]["sections"]

    _, samples = wavfile.read(io.BytesIO(client.get(modern["wav_url"]).content))
    assert samples.shape[1] == 2

def test_download_other_formats(client, tmp_path):
    """
    Test that a song can be downloaded in every format, and that no copy is kept.
    """
    song = client.post("/songs", json={"style": "battle", "sound": "console", "seed": 7}).json()
    saved = set(tmp_path.iterdir())

    for name in ("ogg", "mp3"):
        audio = client.get(song[f"{name}_url"])
        assert audio.headers["content-type"] == {"ogg": "audio/ogg", "mp3": "audio/mpeg"}[name]
        assert soundfile.info(io.BytesIO(audio.content)).duration == pytest.approx(song["seconds"], abs=0.01)

    midi = client.get(song["midi_url"])
    assert midi.headers["content-type"] == "audio/midi"
    assert MidiFile(file=io.BytesIO(midi.content)).length == pytest.approx(song["seconds"], abs=0.01)

    tracks = client.get(song["tracks_url"])
    assert tracks.headers["content-type"] == "application/zip"
    assert ZipFile(io.BytesIO(tracks.content)).namelist() == ["lead.wav", "harmony.wav", "bass.wav", "drums.wav"]
    assert set(tmp_path.iterdir()) == saved

def test_mute_instruments(client):
    """
    Test that muted instruments are missing from every file, but not from the notes.
    """
    params = {"style": "battle", "sound": "console", "seed": 7}
    whole = client.post("/songs", json=params).json()
    song = client.post("/songs", json={**params, "mute": ["drums", "lead"]}).json()
    assert (whole["mute"], song["mute"]) == ([], ["drums", "lead"])
    assert client.get(song["wav_url"]).content != client.get(whole["wav_url"]).content
    assert ZipFile(io.BytesIO(client.get(song["tracks_url"]).content)).namelist() == ["harmony.wav", "bass.wav"]

    scores = [client.get(either["score_url"]).json() for either in (whole, song)]
    assert scores[0]["sections"] == scores[1]["sections"]

def test_choose_sections(client):
    """
    Test that a piece has the sections of the request, and that a wrong list explains why.
    """
    song = client.post("/songs", json={"sections": ["theme", "episode-1", "theme"], "seed": 7}).json()
    assert [section["name"] for section in song["sections"]] == ["theme", "episode 1", "theme"]

    wrong = client.post("/songs", json={"sections": ["ending", "theme"]})
    assert wrong.status_code == 422
    assert "ending in the last place" in wrong.json()["detail"][0]["msg"]

def test_versions(client):
    """
    Test that a version says where its melody comes from, and that all the versions can be
    downloaded together.
    """
    params = {"style": "calm", "key": "A", "seed": 7}
    song = client.post("/songs", json={**params, "style": "battle", "melody": "calm"}).json()
    assert (song["melody"], song["key"], song["scale"]) == ("calm", "A", "minor")

    with ZipFile(io.BytesIO(client.post("/versions.zip", json=params).content)) as archive:
        assert archive.namelist() == [f"{style}.ogg" for style in STYLES]
        assert len(archive.read("battle.ogg")) == len(client.get(song["ogg_url"]).content)
    assert client.post("/versions.zip", json={"sections": ["ending", "theme"]}).status_code == 422

def test_edit_the_melody(client):
    """
    Test that a changed bar is in the song, and that the response has the notes to choose from.
    """
    params = {"style": "calm", "key": "C", "scale": "major", "seed": 7}
    original = client.post("/songs", json=params).json()
    assert original["lead_scale"][:8] == ["C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5"]

    song = client.post("/songs", json={**params, "edits": {"theme.1": [[0, 1], [None, 3]]}}).json()
    theme = client.get(song["score_url"]).json()["sections"][0]
    assert theme["lead_bars"][0] == "theme.1"
    assert theme["tracks"]["lead"][:2] == [{"pitch": "C4", "beats": 1}, {"pitch": None, "beats": 3}]
    assert client.get(song["wav_url"]).content != client.get(original["wav_url"]).content

def test_create_song_uses_defaults(client):
    """
    Test that an empty request returns a song that its seed can repeat.
    """
    song = client.post("/songs", json={}).json()
    again = client.post("/songs", json={"seed": song["seed"]}).json()
    assert client.get(song["wav_url"]).content == client.get(again["wav_url"]).content

@pytest.mark.parametrize("params", [
    {"style": "polka"},
    {"melody": "polka"},
    {"sound": "piano"},
    {"key": "H"},
    {"scale": "blues"},
    {"tempo": 0},
    {"seconds": 5},
    {"seconds": 3600},
    {"seconds": 60, "sections": ["theme"]},
    {"sections": []},
    {"seed": -1},
    {"mute": ["piano"]},
    {"edits": {"theme.1": [[7, 2]]}},
    {"edits": {"theme.1": [["C4", 4]]}},
    {"mute": ["lead", "harmony", "bass"]}, # nothing left to play
])
def test_create_song_rejects_invalid_params(client, tmp_path, params):
    """
    Test that invalid options return a 422 error and save nothing.
    """
    assert client.post("/songs", json=params).status_code == 422
    assert not list(tmp_path.iterdir())

def test_melody_has_no_score(client):
    """
    Test that asking for the notes file of a random melody returns 404.
    """
    song = client.post("/generate", json={"length": 1}).json()
    assert client.get(f"/songs/{song['song_id']}.json").status_code == 404

def test_options_can_all_be_used(client):
    """
    Test that every style, sound, instrument, key, scale and section in the list makes a song.
    """
    options = client.get("/options").json()
    for instrument in options["instruments"]:
        assert client.post("/songs", json={"mute": [instrument], "seed": 1}).json()["mute"] == [instrument]
    for kind in options["sections"]:
        name = "episode-1" if kind == "episode" else kind
        assert len(client.post("/songs", json={"sections": [name], "seed": 1}).json()["sections"]) == 1
    choices = [("style", options["styles"]), ("sound", options["sounds"]), ("key", options["keys"]), ("scale", options["scales"])]
    for name, values in choices:
        for value in values:
            song = client.post("/songs", json={name: value, "tempo": options["tempo"][1], "seed": 1})
            assert song.json()[name] == value

def test_download_effects(client):
    """
    Test that the API returns the same effect in every format, and a set with all of them.
    """
    expected = render_effect(make_effect("laser", 5, key="E", pitch=2))
    for extension in ("wav", "ogg", "mp3"):
        response = client.get(f"/effects/laser.{extension}?seed=5&key=E&pitch=2")
        samples, _ = soundfile.read(io.BytesIO(response.content))
        assert len(samples) == len(expected)
        if extension == "wav":
            assert samples == pytest.approx(expected[:, 0], abs=0.0001)

    with ZipFile(io.BytesIO(client.get("/effects.zip?seed=5").content)) as archive:
        assert archive.namelist() == [f"{kind}.wav" for kind in EFFECTS]
        assert archive.read("coin.wav") == client.get("/effects/coin.wav?seed=5").content

@pytest.mark.parametrize("url", ["/effects/boing.wav", "/effects/coin.mid", "/effects/coin.wav?pitch=99", "/effects.zip?key=H"])
def test_download_wrong_effects(client, url):
    """
    Test that an unknown effect, format or option returns a 422 error.
    """
    assert client.get(url).status_code == 422

def test_create_soundtrack(client):
    """
    Test that the songs of a soundtrack can be made as they come, and that wrong options fail.
    """
    plan = client.post("/soundtrack", json={"seed": 7, "style": "calm", "variations": {"town": 1}}).json()
    song = client.post("/songs", json={**plan["songs"]["field"], "sound": "console"}).json()
    assert (song["style"], song["melody"], song["key"], song["seed"]) == ("adventure", "calm", plan["key"], 7)
    assert client.post("/soundtrack", json={"variations": {"moon": 1}}).status_code == 422

def test_download_jingles(client):
    """
    Test that the API returns the same jingle in every format, and a set with all of them.
    """
    seconds = make_jingle("item", 5, key="E").seconds
    for extension in ("wav", "ogg", "mp3"):
        response = client.get(f"/jingles/item.{extension}?seed=5&key=E&sound=console")
        assert soundfile.info(io.BytesIO(response.content)).duration == pytest.approx(seconds, abs=0.01)
    notes = MidiFile(file=io.BytesIO(client.get("/jingles/item.mid?seed=5&key=E").content))
    assert notes.length == pytest.approx(seconds, abs=0.01)

    with ZipFile(io.BytesIO(client.get("/jingles.zip?seed=5").content)) as archive:
        assert archive.namelist() == [f"{kind}.wav" for kind in JINGLES]
        assert archive.read("item.wav") == client.get("/jingles/item.wav?seed=5").content

@pytest.mark.parametrize("url", ["/jingles/boing.wav", "/jingles/item.zip", "/jingles/item.wav?sound=loud", "/jingles.zip?length=9"])
def test_download_wrong_jingles(client, url):
    """
    Test that an unknown jingle, format or option returns a 422 error.
    """
    assert client.get(url).status_code == 422

def test_web_player_is_served(client):
    """
    Test that the page and every file it needs can be loaded, without hiding the API.
    """
    page = client.get("/")
    assert page.status_code == 200
    assert "8-bit music generator" in page.text
    for file in WEB_DIR.iterdir():
        assert client.get(f"/{file.name}").status_code == 200
    assert client.get("/docs").status_code == 200

def test_convert_midi(client):
    """
    Test that a MIDI file becomes a song with every file, and that its voices can change.
    """
    contents = client.get("/classics/ode-to-joy.mid").content
    song = client.post("/convert?sound=console&loop=true", content=contents, headers=MIDI).json()
    assert [voice["role"] for voice in song["voices"]] == ["lead", "pads", "bass", "drums"]
    assert (song["key"], song["scale"], song["tempo"], song["is_cut"]) == ("D", "major", 132, False)
    samples, rate = soundfile.read(io.BytesIO(client.get(song["wav_url"]).content))
    assert len(samples) / rate == pytest.approx(song["seconds"], abs=0.01)
    assert MidiFile(file=io.BytesIO(client.get(song["midi_url"]).content)).length == pytest.approx(song["seconds"], abs=0.01)

    options = {"roles": ["none", "none", "lead", "none"], "tempo": 200, "transpose": -2, "seconds": 5}
    score = client.get(client.post("/convert", params=options, content=contents, headers=MIDI).json()["score_url"]).json()
    assert (score["key"], score["tempo"], len(score["sections"][0]["chords"])) == ("C", 200, 4)
    assert set(score["sections"][0]["tracks"]) == {"lead"}

@pytest.mark.parametrize("query, contents, message", [
    ("", b"not music", "this file is not a MIDI file, or it is damaged"),
    ("roles=lead", classic_midi("canon"), "roles must have one for each of the 4 voices of the file"),
    ("roles=none&roles=none&roles=pads&roles=none&sound=loud", classic_midi("canon"), "Input should be"),
    ("tempo=10", classic_midi("canon"), "Input should be"),
])
def test_convert_wrong_midi(client, query, contents, message):
    """
    Test that a wrong file or option returns a 422 error that says why.
    """
    response = client.post(f"/convert?{query}", content=contents, headers=MIDI)
    assert response.status_code == 422
    assert response.json()["detail"][0]["msg"].startswith(message)

def test_melody_becomes_a_song(client):
    """
    Test that a recording gives notes, those give options, and those make a song.
    """
    source = client.post("/songs", json={"style": "calm", "seed": 5, "mute": ["harmony", "bass"], "tempo": 90}).json()
    recording = client.get(source["wav_url"]).content
    notes = client.post("/listen", content=recording, headers={"Content-Type": "audio/wav"}).json()
    assert set(notes[0]) == {"start", "end", "pitch"}

    response = client.post("/arrange", json={"notes": notes, "tempo": 90, "bars": 8, "key": source["key"]})
    song = client.post("/songs", json={"style": "battle", "seed": 1, **response.json()}).json()
    assert (song["key"], song["tempo"]) == (source["key"], 90)

    def melody(url: str) -> list:
        lead = client.get(url).json()["sections"][0]["tracks"]["lead"]
        return [note["pitch"][:-1] for note in lead if note["pitch"]] # it can be in another octave
    assert melody(song["score_url"]) == melody(source["score_url"])

def test_wrong_melodies(client):
    """
    Test that a recording or a melody that cannot be used returns a 422 error that says why.
    """
    note = {"start": 0, "end": 1, "pitch": 60}
    for response, message in [
        (client.post("/listen", content=b"noise", headers={"Content-Type": "audio/wav"}), "this recording is not a WAV file"),
        (client.post("/arrange", json={"notes": [], "tempo": 100}), "there are no notes"),
        (client.post("/arrange", json={"notes": [note], "tempo": 100, "bars": 3}), "Input should be"),
        (client.post("/arrange", json={"notes": [{**note, "pitch": 200}], "tempo": 100}), "Input should be"),
    ]:
        assert response.status_code == 422
        assert response.json()["detail"][0]["msg"].startswith(message)

def test_loop_with_an_intro(client):
    """
    Test that a song says which part of its audio repeats, in the response and in its files.
    """
    song = client.post("/songs", json={"seed": 2, "sections": ["intro", "theme"], "intro_once": True, "tempo": 120}).json()
    start, end = song["loop"]
    assert end - start == pytest.approx(16) # 8 bars
    assert end > song["seconds"] == 24
    assert b"LOOPSTART=%d" % round(start * 44100) in client.get(song["ogg_url"]).content

    assert client.post("/songs", json={"seed": 2, "tempo": 120}).json()["loop"] == [0, 32]
    assert client.post("/songs", json={"seed": 2, "seconds": 40}).json()["loop"] is None
    assert client.post("/songs", json={"seed": 2, "intro_once": True}).status_code == 422
