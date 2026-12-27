import json
import re
import subprocess
import sys
from io import BytesIO
from zipfile import ZipFile

import pytest

from app.audio import AUDIO_WRITERS
from app.classics import classic_midi
from app.composer import compose_song
from app.effects import EFFECTS, make_effect, write_effect
from app.export import SOUNDS, WRITERS
from app.jingles import JINGLES, make_jingle
from app.listener import arrange, hear
from app.loops import loop_seconds, render_with_intro
from app.midi_reader import read_midi
from app.soundtrack import plan_soundtrack
from demo.browser import (
    arrange_melody,
    convert_midi,
    finish_ogg,
    hear_melody,
    make_classic,
    make_effect_file,
    make_effects_file,
    make_file,
    make_jingle_file,
    make_jingles_file,
    make_song,
    make_soundtrack,
    make_versions,
    make_zip,
)
from demo.build import build

@pytest.mark.parametrize("extension", ["wav", "mid", "zip"])
def test_demo_makes_the_same_files(extension):
    """
    Test that the demo makes the same song as the API and the command line.
    """
    song = json.loads(make_song('{"style": "calm", "seed": 5, "sound": "console"}'))
    assert song["sound"] == "console"
    assert song["seconds"] == pytest.approx(compose_song("calm", seed=5).seconds)

    file = BytesIO()
    WRITERS[f".{extension}"](compose_song("calm", seed=5), file, "console")
    contents = bytes(make_file(song["song_id"], extension))
    if extension == "zip": # which also holds the time
        contents, expected = ZipFile(BytesIO(contents)), ZipFile(file)
        assert contents.namelist() == expected.namelist()
        assert all(contents.read(name) == expected.read(name) for name in expected.namelist())
    else:
        assert contents == file.getvalue()

@pytest.mark.parametrize("params", ['{"sound": "loud"}', '{"mute": ["piano"]}', '{"style": "loud"}', '{"tempo": 1000}', '{"sections": ["solo"]}'])
def test_demo_rejects_wrong_options(params):
    """
    Test that wrong options, such as those of a mistyped link, give a clear error.
    """
    with pytest.raises(ValueError, match="must be"):
        make_song(params)

def test_demo_converts_midi_files():
    """
    Test that the demo turns a MIDI file into the same song as the command line.
    """
    contents = make_classic("minuet")
    song = json.loads(convert_midi(contents, '{"sound": "arcade", "loop": true, "transpose": 5}'))
    file = BytesIO()
    WRITERS[".mid"](read_midi(classic_midi("minuet"), loop=True, transpose=5).song, file, "arcade")
    assert bytes(make_file(song["song_id"], "mid")) == file.getvalue()
    assert (song["key"], song["sound"], song["is_cut"]) == ("C", "arcade", False)
    assert [voice["role"] for voice in song["voices"]] == ["lead", "bass"]

def test_demo_marks_loops():
    """
    Test that the demo adds the loop to an OGG file that the page encodes, as the API does.
    """
    song = json.loads(make_song('{"seed": 2, "sections": ["intro", "theme"], "intro_once": true}'))
    file = BytesIO()
    written = compose_song(seed=2, sections=["intro", "theme"], intro_once=True)
    WRITERS[".ogg"](written, file, "8bit")
    encoded = BytesIO()
    AUDIO_WRITERS[".ogg"](render_with_intro(written, SOUNDS["8bit"].render), encoded)
    assert song["loop"] == list(loop_seconds(written))
    marked = bytes(finish_ogg(song["song_id"], encoded.getvalue()))
    assert b"LOOPSTART=" in marked
    assert len(marked) == len(file.getvalue())
    assert bytes(finish_ogg(json.loads(make_song('{"seed": 2}'))["song_id"], b"same")) == b"same"

def test_demo_listens_to_melodies():
    """
    Test that the demo finds the same notes and options in a recording as the API.
    """
    song = json.loads(make_song('{"style": "calm", "seed": 3, "mute": ["harmony", "bass"]}'))
    recording = bytes(make_file(song["song_id"], "wav"))
    notes = json.loads(hear_melody(recording))
    assert len(notes) == len(hear(recording))
    options = json.loads(arrange_melody(json.dumps({"notes": notes, "tempo": song["tempo"], "bars": 8})))
    assert options == json.loads(json.dumps(arrange(hear(recording), song["tempo"], bars=8)))

def test_demo_mutes_instruments():
    """
    Test that the demo leaves out the muted instruments, but still returns their notes.
    """
    song = json.loads(make_song('{"style": "battle", "sound": "console", "mute": ["bass", "drums"]}'))
    assert {"lead", "bass", "kick"} <= set(song["sections"][0]["tracks"])
    assert ZipFile(BytesIO(make_file(song["song_id"], "zip"))).namelist() == ["lead.wav", "harmony.wav"]

def test_demo_edits_the_melody():
    """
    Test that the demo changes the notes, and returns what the editor of the page needs.
    """
    song = json.loads(make_song('{"key": "C", "seed": 5, "edits": {"theme.1": [[7, 4]]}}'))
    assert (song["lead_scale"][7], song["sections"][0]["lead_bars"][0]) == ("C5", "theme.1")
    assert song["sections"][0]["tracks"]["lead"][0] == {"pitch": "C5", "beats": 4}

def test_demo_makes_versions():
    """
    Test that the demo makes the same versions as the command line, and puts them together.
    """
    versions = json.loads(make_versions('{"style": "calm", "seed": 5, "sound": "console"}'))
    file = BytesIO()
    WRITERS[".mid"](compose_song("battle", melody="calm", seed=5), file, "console")
    assert bytes(make_file(versions["battle"], "mid")) == file.getvalue()

    archive = ZipFile(BytesIO(make_zip(["a.ogg", "b.ogg"], [memoryview(b"one"), memoryview(b"two")])))
    assert (archive.namelist(), archive.read("b.ogg")) == (["a.ogg", "b.ogg"], b"two")

def test_demo_makes_soundtracks():
    """
    Test that the demo chooses the same songs as the command line.
    """
    assert json.loads(make_soundtrack('{"seed": 5, "variations": {"town": 1}}')) == plan_soundtrack(5, variations={"town": 1})

def test_demo_makes_jingles():
    """
    Test that the demo makes the same jingles as the API and the command line.
    """
    file = BytesIO()
    WRITERS[".mid"](make_jingle("item", 5, key="E"), file, "console")
    assert bytes(make_jingle_file("item", '{"seed": 5, "key": "E", "sound": "console"}', "mid")) == file.getvalue()
    assert len(ZipFile(BytesIO(make_jingles_file('{"seed": 5}'))).namelist()) == len(JINGLES)

def test_demo_makes_sound_effects():
    """
    Test that the demo makes the same effects as the API and the command line.
    """
    file = BytesIO()
    write_effect(make_effect("coin", 5, key="E"), file, ".wav")
    assert bytes(make_effect_file("coin", '{"seed": 5, "key": "E"}')) == file.getvalue()
    assert len(ZipFile(BytesIO(make_effects_file('{"seed": 5}'))).namelist()) == len(EFFECTS)

def test_build(tmp_path):
    """
    Test that the site has all its files, and that its Python code needs only numpy.
    """
    site = tmp_path / "site"
    build(site)
    for name in ("index.html", "effects.html", "app.js", "effects.js", "sections.js", "worker.js", "mp3.js", "options.json"):
        assert (site / name).exists()
    assert "/songs" not in (site / "generator.js").read_text() # it does not use the API

    script = (site / "sw.js").read_text() # keeps the files for when there is no connection
    files = json.loads(re.search(r"^const FILES = (.*);$", script, re.M)[1])
    assert {"./", "index.html", "python.zip", "options.json", "icons/icon-192.png"} <= set(files)
    assert "sw.js" not in files and not any(name.startswith("game/") for name in files)
    assert all((site / name).exists() for name in files)
    build(site)
    assert (site / "sw.js").read_text() == script # the same code keeps the same version

    with ZipFile(site / "python.zip") as archive:
        archive.extractall(tmp_path / "python")
    code = """
import sys
sys.path.insert(0, sys.argv[1])
sys.modules.update(dict.fromkeys(["cffi", "fastapi", "pydantic", "scipy", "soundfile"])) # cannot be imported
import mido
from demo.browser import make_effect_file, make_file, make_song
assert mido.__file__.startswith(sys.argv[1])
make_song('{"sound": "modern"}')
assert len(make_file(0, "wav")) > 1_000_000 and len(make_file(0, "mid")) > 1000
assert len(make_effect_file("coin", "{}")) > 1000
"""
    subprocess.run([sys.executable, "-I", "-c", code, tmp_path / "python"], check=True)
