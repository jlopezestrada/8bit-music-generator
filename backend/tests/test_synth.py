import subprocess
import sys
from pathlib import Path

import numpy as np
import pytest
from scipy.io import wavfile

from app import synth
from app.composer import compose_song
from app.song import Note, Section
from app.synth import (
    SAMPLE_RATE, TRACK_VOLUMES, generate_wave, render_8bit, render_melody, render_section, save_melody
)

def test_generate_wave_length_and_volume():
    """
    Test that a wave lasts the requested time and stays within its volume.
    """
    wave = generate_wave(440.0, 0.5, volume=0.1)
    assert len(wave) == SAMPLE_RATE // 2
    assert np.abs(wave).max() == pytest.approx(0.1)

def test_generate_wave_frequency():
    """
    Test that the strongest frequency of the wave is the requested one.
    """
    wave = generate_wave(440.0, 1.0)
    assert np.abs(np.fft.rfft(wave)).argmax() == 440

def test_generate_wave_silence():
    """
    Test that a frequency of 0 returns silence.
    """
    wave = generate_wave(0, 0.25)
    assert len(wave) == SAMPLE_RATE // 4
    assert not wave.any()

def test_render_melody_joins_notes():
    """
    Test that a melody lasts as long as all of its notes together.
    """
    wave = render_melody([("A4", 0.5), ("C5", 0.25)])
    assert len(wave) == int(SAMPLE_RATE * 0.75)

def test_save_melody(tmp_path, monkeypatch):
    """
    Test that a melody is saved in the output folder as a readable WAV file.
    """
    monkeypatch.setattr(synth, "OUTPUT_DIR", tmp_path / "output")
    path = save_melody([("A4", 0.5)], filename="test.wav")

    assert path == tmp_path / "output" / "test.wav"
    rate, samples = wavfile.read(path)
    assert rate == SAMPLE_RATE
    assert len(samples) == SAMPLE_RATE // 2

def test_render_section_plays_every_track():
    """
    Test that the notes of all tracks sound together, at the right pitch.
    """
    section = Section("test", ["Am"], {
        "lead": [Note("A5", 4)],
        "bass": [Note(None, 2), Note("A2", 2)],
    })
    mix = render_section(section, tempo=120)
    assert len(mix) == 2 * SAMPLE_RATE

    first, second = np.abs(np.fft.rfft(mix.reshape(2, -1), axis=1)) / SAMPLE_RATE
    assert first.argmax() == 880
    assert first[110] < 0.001
    assert second[110] > 0.05
    assert second[880] > 0.05

def test_render_section_separates_repeated_notes():
    """
    Test that the sound fades out between two equal notes.
    """
    section = Section("test", ["Am"], {"lead": [Note("A4", 2), Note("A4", 2)]})
    mix = np.abs(render_section(section, tempo=120))
    assert mix[SAMPLE_RATE - 50:SAMPLE_RATE + 1].max() < 0.1 * mix.max()

def test_track_volumes_cannot_distort():
    """
    Test that all tracks at their loudest stay within the range of the file.
    """
    assert sum(TRACK_VOLUMES.values()) <= 1

def test_8bit_sound_only_plays_its_own_tracks():
    """
    Test that pads and drums do not change the pure 8-bit sound.
    """
    song = compose_song("battle", seed=7)
    assert "kick" in song.sections[0].tracks
    with_extras = list(render_8bit(song))

    for section in song.sections:
        section.tracks = {track: section.tracks[track] for track in TRACK_VOLUMES}
    for expected, samples in zip(with_extras, render_8bit(song), strict=True):
        assert np.array_equal(expected, samples)

@pytest.mark.parametrize("module", ["api", "main"])
def test_no_sound_card_needed(module):
    """
    Test that the API and the command line do not load the playback library.
    """
    code = f"import sys, {module}; sys.exit('sounddevice' in sys.modules)"
    backend = Path(__file__).parent.parent
    assert subprocess.run([sys.executable, "-c", code], cwd=backend).returncode == 0
