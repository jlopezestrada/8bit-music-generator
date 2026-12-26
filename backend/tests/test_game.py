import json
import shutil
import subprocess
from pathlib import Path

import pytest

from game.music import SONGS_FILE, TUNES, pack_song, write_songs
from game.sounds import SOUNDS_FILE, write_sounds

BACKEND = Path(__file__).resolve().parent.parent
GAME_TESTS = sorted((BACKEND / "game" / "tests").glob("*.test.mjs"))

def test_songs_file_is_up_to_date():
    """
    Test that the songs of the game are the ones that the composer writes now.
    """
    assert SONGS_FILE.read_text() == write_songs(), "Run python -m game.music"

def test_sounds_file_is_up_to_date():
    """
    Test that the effects of the game are the ones that its script writes now.
    """
    assert SOUNDS_FILE.read_text() == write_sounds(), "Run python -m game.sounds"

def test_songs_are_small():
    """
    Test that every song has notes, and that all of them together load fast.
    """
    for name, tune in TUNES.items():
        assert pack_song(tune)["tracks"], name
    assert len(json.dumps(SONGS_FILE.read_text())) < 200_000

@pytest.mark.parametrize("path", GAME_TESTS, ids=lambda path: path.name)
def test_game(path):
    """
    Run the tests of the game itself, which are written in JavaScript.
    """
    node = shutil.which("node")
    if not node:
        pytest.skip("Node.js is not installed")
    result = subprocess.run([node, "--test", "--test-reporter=dot", path], cwd=BACKEND, capture_output=True, text=True, timeout=600)
    assert result.returncode == 0, result.stdout[-4000:] + result.stderr[-2000:]
