import subprocess
import sys
from pathlib import Path

import numpy as np
import pytest
from scipy.io import wavfile

from app import synth
from app.synth import SAMPLE_RATE, generate_wave, render_melody, save_melody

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

@pytest.mark.parametrize("module", ["api", "main"])
def test_no_sound_card_needed(module):
    """
    Test that the API and the command line do not load the playback library.
    """
    code = f"import sys, {module}; sys.exit('sounddevice' in sys.modules)"
    backend = Path(__file__).parent.parent
    assert subprocess.run([sys.executable, "-c", code], cwd=backend).returncode == 0
