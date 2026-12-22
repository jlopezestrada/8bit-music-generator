import numpy as np
import pytest

from app.composer import compose_song
from app.console import TICK, VOLUMES, _noise_bits, render_console
from app.song import Note, Section, Song
from app.styles import STYLES
from app.synth import SAMPLE_RATE

def _render(song):
    return np.concatenate(list(render_console(song)))[:, 0]

def _render_note(track, pitch):
    """
    Play a single note for one second.
    """
    section = Section("test", ["C"], {track: [Note(pitch, 4)]})
    return _render(Song("test", "C", "major", 240, 1, [section]))

@pytest.mark.parametrize("track", ["lead", "harmony", "bass"])
def test_instruments_are_in_tune(track):
    """
    Test that the strongest frequency of each instrument is the requested one.
    """
    spectrum = np.abs(np.fft.rfft(_render_note(track, "A3")))
    assert spectrum.argmax() == pytest.approx(220, abs=1)

@pytest.mark.parametrize("track", VOLUMES)
def test_notes_end_in_silence(track):
    """
    Test that every note stops before the next one, so repeated notes are separate.
    """
    wave = _render_note(track, "A3")
    assert len(wave) == SAMPLE_RATE
    assert np.abs(wave).max() > 0.05
    assert np.abs(wave[-TICK // 2:]).max() < 0.001

@pytest.mark.parametrize("style", STYLES)
def test_console_sound_never_clips(style):
    """
    Test that every style is loud enough and stays within the range of the file.
    """
    assert 0.1 < np.abs(_render(compose_song(style, tempo=200, seed=4))).max() < 1

def test_noise_pattern():
    """
    Test that the noise repeats after 32,767 steps, with one more on than off.
    """
    bits = _noise_bits()
    assert len(bits) == 32767
    assert abs(bits.sum()) == 1
