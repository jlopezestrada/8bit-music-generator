import importlib
import sys
from unittest.mock import MagicMock

import numpy as np
import pytest

from app.synth import SAMPLE_RATE, render_melody

@pytest.fixture
def player(monkeypatch):
    """
    Load the player with a fake sound card, so no audio hardware is needed.
    """
    monkeypatch.setitem(sys.modules, "sounddevice", MagicMock())
    monkeypatch.delitem(sys.modules, "app.player", raising=False)
    yield importlib.import_module("app.player")
    sys.modules.pop("app.player", None)

def test_play_melody(player):
    """
    Test that the whole melody is sent to the sound card.
    """
    melody = [("A4", 0.25), ("C5", 0.25)]
    player.play_melody(melody)

    (wave,), options = player.sd.play.call_args
    assert np.array_equal(wave, render_melody(melody))
    assert options == {"samplerate": SAMPLE_RATE}
    player.sd.wait.assert_called_once()

def test_play_note(player):
    """
    Test that a single note is sent to the sound card.
    """
    player.play_note(440.0, 0.25)

    (wave,), _ = player.sd.play.call_args
    assert len(wave) == int(SAMPLE_RATE * 0.25)
    player.sd.wait.assert_called_once()
