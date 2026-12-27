import numpy as np
import pytest

from app.composer import compose_song
from app.console import TICK, noise_bits
from app.export import SOUNDS
from app.song import Note, Section, Song
from app.styles import STYLES
from app.synth import SAMPLE_RATE

NEW_SOUNDS = ["handheld", "computer", "16bit"] # the others have their own tests
DRY_SOUNDS = ["handheld", "computer"] # without echo or reverb

def _render(song, sound):
    return np.concatenate(list(SOUNDS[sound].render(song)))

def _render_note(tracks, pitch, sound):
    """
    Play a single note for one second, in one or more tracks.
    """
    section = Section("test", ["C"], {track: [Note(pitch, 4)] for track in tracks})
    return _render(Song("test", "C", "major", 240, 1, [section]), sound)[:SAMPLE_RATE].mean(axis=1)

@pytest.mark.parametrize("sound", NEW_SOUNDS)
@pytest.mark.parametrize("track", ["lead", "harmony", "bass", "pads"])
def test_instruments_are_in_tune(track, sound):
    """
    Test that nearly all the sound of a note is at its frequency and the multiples of it.
    """
    tracks = ["pad_1", "pad_2", "pad_3"] if track == "pads" else [track]
    if tracks[0] not in SOUNDS[sound].tracks:
        pytest.skip("this sound has no pads")
    power = np.abs(np.fft.rfft(_render_note(tracks, "A3", sound))) ** 2
    lowest = 110 if (track, sound) == ("bass", "16bit") else 220 # this bass adds a lower octave
    distance = np.abs((np.arange(len(power)) + lowest / 2) % lowest - lowest / 2)
    assert power[distance <= 30].sum() > 0.9 * power.sum()
    assert power[lowest - 5:lowest + 6].sum() > 0.1 * power.sum()

@pytest.mark.parametrize("sound", DRY_SOUNDS)
@pytest.mark.parametrize("track", ["lead", "harmony", "bass", "kick", "snare", "hat"])
def test_notes_end_in_silence(track, sound):
    """
    Test that every note stops before the next one, so that repeated notes are separate.
    """
    wave = _render_note([track], "A3", sound)
    assert np.abs(wave).max() > 0.03
    assert np.abs(wave[-TICK // 20:]).max() < 0.02

@pytest.mark.parametrize("sound", NEW_SOUNDS)
@pytest.mark.parametrize("style", STYLES)
def test_sounds_never_clip(style, sound):
    """
    Test that every style is loud enough and stays within the range of the file.
    """
    samples = _render(compose_song(style, tempo=200, seed=4), sound)
    assert 0.1 < np.abs(samples).max() < 1
    assert np.abs(samples.mean(axis=0)).max() < 0.02 # centred around silence

@pytest.mark.parametrize("sound", SOUNDS)
def test_sounds_are_repeatable(sound):
    """
    Test that a song always sounds exactly the same.
    """
    song = compose_song("battle", tempo=200, seed=4)
    assert np.array_equal(_render(song, sound), _render(song, sound))

@pytest.mark.parametrize("sound", SOUNDS)
def test_loops_repeat_without_a_jump(sound):
    """
    Test that a loop keeps its exact length and that nothing clicks where it repeats.
    """
    song = compose_song("journey", seed=4)
    samples = _render(song, sound)
    assert len(samples) / SAMPLE_RATE == pytest.approx(song.seconds, abs=0.01)
    assert np.abs(samples[0] - samples[-1]).max() < 0.1

@pytest.mark.parametrize("sound", ["handheld", "16bit"])
def test_stereo_sounds_use_both_speakers(sound):
    """
    Test that the two speakers do not play exactly the same, and that none is much louder.
    """
    left, right = _render(compose_song("playful", tempo=200, seed=4), sound).T
    assert np.corrcoef(left, right)[0, 1] < 0.99
    assert left.std() / right.std() == pytest.approx(1, abs=0.25)

def test_short_noise_is_metallic():
    """
    Test that a smaller register repeats its noise after 127 steps.
    """
    bits = noise_bits(7)
    assert len(bits) == 127
    assert abs(bits.sum()) == 1
