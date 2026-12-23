import numpy as np
import pytest

from app.arcade import ARPEGGIO_TICKS, ECHO_BEATS, ECHO_VOLUME, render_arcade
from app.composer import compose_song
from app.console import TICK, render_console
from app.song import Note, Section, Song
from app.styles import STYLES
from app.synth import SAMPLE_RATE

def _render(song):
    return np.concatenate(list(render_arcade(song)))[:, 0]

def _render_bar(tracks, name="test"):
    """
    Play one bar at 60 beats per minute, so that a beat lasts a second.
    """
    return _render(Song("test", "C", "major", 60, 1, [Section(name, ["C"], tracks)]))

def _frequency(wave, start, seconds):
    """
    Get the strongest frequency of a piece of a wave.
    """
    first = round(start * SAMPLE_RATE)
    piece = wave[first:first + round(seconds * SAMPLE_RATE)]
    return np.abs(np.fft.rfft(piece * np.hanning(len(piece)), SAMPLE_RATE)).argmax()

def _loudness(wave, start, seconds):
    first = round(start * SAMPLE_RATE)
    return wave[first:first + round(seconds * SAMPLE_RATE)].std()

def test_lead_slides_into_long_notes():
    """
    Test that a long note starts between the last note and its own, and then stays in tune.
    """
    wave = _render_bar({"lead": [Note("A3", 2), Note("A4", 2)]}, name="ending")
    assert 230 < _frequency(wave, 2, 0.05) < 420
    assert _frequency(wave, 2.1, 0.15) == pytest.approx(440, abs=3)

@pytest.mark.parametrize("lead", [
    [Note("A3", 1), Note("A4", 1), Note(None, 2)], # short
    [Note("A3", 0.5), Note(None, 0.5), Note("A4", 3)], # after a rest
])
def test_other_notes_do_not_slide(lead):
    """
    Test that short notes and those after a rest start in tune.
    """
    assert _frequency(_render_bar({"lead": lead}, name="ending"), 1, 0.05) == pytest.approx(440, abs=10)

def test_lead_has_an_echo():
    """
    Test that the lead is heard again, more quietly.
    """
    wave = _render_bar({"lead": [Note("A4", 1), Note(None, 3)]})
    assert _loudness(wave, 0.5 + ECHO_BEATS, 0.2) == pytest.approx(ECHO_VOLUME * _loudness(wave, 0.5, 0.2), rel=0.05)
    assert _loudness(wave, 2, 1) < 0.0001

def test_echo_of_a_loop_continues_at_its_start():
    """
    Test that the echo of the last note is not cut when a loop repeats, and that a
    piece with an ending starts without it.
    """
    tracks = {"lead": [Note(None, 3), Note("A4", 1)]}
    assert _frequency(_render_bar(tracks), 0.2, 0.2) == pytest.approx(440, abs=3)
    assert _loudness(_render_bar(tracks, name="ending"), 0, 2) == 0

def test_chords_are_fast_arpeggios():
    """
    Test that the notes of a chord play in turns, each for a moment.
    """
    chord = {"C4": 262, "E4": 330, "G4": 392}
    wave = _render_bar({f"pad_{i + 1}": [Note(pitch, 4)] for i, pitch in enumerate(chord)})
    turn = ARPEGGIO_TICKS * TICK / SAMPLE_RATE
    heard = [_frequency(wave, i * turn, turn) for i in range(6)]
    assert heard == pytest.approx([*chord.values()] * 2, abs=20)

@pytest.mark.parametrize("seconds", [None, 60])
@pytest.mark.parametrize("style", STYLES)
def test_arcade_sound_never_clips(style, seconds):
    """
    Test that every style is loud enough, stays within the range of the file, and lasts
    as long as in the console sound.
    """
    song = compose_song(style, tempo=200, seconds=seconds, seed=4)
    wave = _render(song)
    assert 0.1 < np.abs(wave).max() < 1
    assert len(wave) == sum(len(samples) for samples in render_console(song))
