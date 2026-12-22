import pytest
from scipy.io import wavfile

from main import main

def test_main_saves_a_song(tmp_path, capsys):
    """
    Test that the command line saves a song and says how to repeat it.
    """
    output = tmp_path / "song.wav"
    main(["--style", "battle", "--key", "E", "--seed", "7", "--output", str(output)])

    assert len(wavfile.read(output)[1]) > 0
    printed = capsys.readouterr().out
    assert "battle in E minor" in printed
    assert "seed 7" in printed

def test_main_rejects_invalid_options(tmp_path):
    """
    Test that an impossible tempo stops with an error and saves nothing.
    """
    output = tmp_path / "song.wav"
    with pytest.raises(SystemExit):
        main(["--tempo", "5", "--output", str(output)])
    assert not output.exists()
