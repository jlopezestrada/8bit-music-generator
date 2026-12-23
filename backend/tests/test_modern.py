import numpy as np
import pytest

from app.composer import compose_song
from app.modern import INSTRUMENTS, render_modern
from app.styles import STYLES
from app.synth import SAMPLE_RATE, render_8bit

def _render(song, render=render_modern):
    return np.concatenate(list(render(song)))

def _treble_share(samples):
    """
    Get the share of the sound above 5 kHz, where raw square waves sound harsh.
    """
    power = np.abs(np.fft.rfft(samples.mean(axis=1))) ** 2
    frequencies = np.fft.rfftfreq(len(samples), 1 / SAMPLE_RATE)
    return power[frequencies > 5000].sum() / power.sum()

@pytest.mark.parametrize("style", STYLES)
def test_modern_instruments_are_softer(style):
    """
    Test that the instruments have much less treble than in the 8-bit sound. Drums are
    left out because the 8-bit sound has none.
    """
    song = compose_song(style, tempo=200, seed=4)
    for section in song.sections:
        section.tracks = {track: section.tracks[track] for track in INSTRUMENTS}
    assert _treble_share(_render(song)) < 0.1 * _treble_share(_render(song, render_8bit))

@pytest.mark.parametrize("style", STYLES)
def test_modern_sound_never_clips(style):
    """
    Test that every style is loud enough and stays within the range of the file.
    """
    samples = _render(compose_song(style, tempo=200, seed=4))
    assert 0.1 < np.abs(samples).max() < 1

def test_modern_sound_is_stereo():
    """
    Test that the two speakers do not play exactly the same.
    """
    left, right = _render(compose_song("calm", tempo=200, seed=4)).T
    assert np.corrcoef(left, right)[0, 1] < 0.99

def test_modern_sound_is_repeatable():
    """
    Test that the noise of the drums and the reverb is always the same.
    """
    song = compose_song("battle", tempo=200, seed=4)
    assert np.array_equal(_render(song), _render(song))

@pytest.mark.parametrize("sections", [None, ["theme", "episode-1"]])
def test_loop_starts_with_the_ringing_of_its_end(sections):
    """
    Test that a loop keeps its exact length and has no jump where it repeats.
    """
    song = compose_song("adventure", sections=sections, seed=4)
    samples = _render(song)
    assert len(samples) / SAMPLE_RATE == pytest.approx(song.seconds, abs=0.01)

    steps = np.abs(np.diff(np.concatenate([samples, samples[:1000]]), axis=0))
    assert steps[len(samples) - 1].max() <= steps.max() / 2

def test_full_piece_rings_out():
    """
    Test that a full piece ends in silence, after its last note.
    """
    song = compose_song("ambient", tempo=120, seconds=30, seed=4)
    samples = _render(song)
    assert len(samples) / SAMPLE_RATE > song.seconds + 1
    assert np.abs(samples[-1000:]).max() < 0.001

def test_every_melodic_track_has_an_instrument():
    """
    Test that no track of a song is forgotten in the modern sound.
    """
    tracks = set(compose_song("battle", seed=1).sections[0].tracks)
    assert tracks == {*INSTRUMENTS, "kick", "snare", "hat"}
