import numpy as np
import pytest
from scipy.io import wavfile

from app.composer import compose_song
from app.export import save_song
from app.synth import SAMPLE_RATE

@pytest.mark.parametrize("sound, channels", [("8bit", 1), ("modern", 2)])
def test_save_song(tmp_path, sound, channels):
    """
    Test that a loop is saved as a 16-bit file as long as its sections.
    """
    song = compose_song("victory", seed=3)
    save_song(song, tmp_path / "output" / "song.wav", sound)

    rate, samples = wavfile.read(tmp_path / "output" / "song.wav")
    assert rate == SAMPLE_RATE
    assert samples.dtype == np.int16
    assert samples.reshape(len(samples), -1).shape[1] == channels
    assert len(samples) / rate == pytest.approx(song.seconds, abs=0.01)
    assert np.abs(samples).max() > 5000
