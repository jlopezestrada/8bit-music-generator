from zipfile import ZipFile

import pytest
from mido import MidiFile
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

def test_main_saves_other_formats(tmp_path):
    """
    Test that the end of the file name chooses the format.
    """
    main(["--seed", "7", "--output", str(tmp_path / "song.mid")])
    main(["--seed", "7", "--output", str(tmp_path / "song.zip")])
    assert len(MidiFile(tmp_path / "song.mid").tracks) == 4
    assert len(ZipFile(tmp_path / "song.zip").namelist()) == 3

def test_main_mutes_instruments(tmp_path):
    """
    Test that instruments can be left out.
    """
    main(["--sound", "console", "--mute", "lead", "drums", "--output", str(tmp_path / "song.zip")])
    assert ZipFile(tmp_path / "song.zip").namelist() == ["harmony.wav", "bass.wav"]

def test_main_chooses_sections(tmp_path, capsys):
    """
    Test that the sections of a piece can be chosen.
    """
    main(["--sections", "theme", "episode-1", "ending", "--output", str(tmp_path / "song.mid")])
    printed = [line.split(":")[0].strip(" -") for line in capsys.readouterr().out.splitlines() if line.startswith(" - ")]
    assert printed == ["theme", "episode 1", "ending"]

def test_main_saves_versions(tmp_path, capsys):
    """
    Test that a song can be saved in every style.
    """
    main(["--style", "calm", "--seed", "7", "--key", "A", "--versions", "--output", str(tmp_path / "town.mid")])
    assert {path.name for path in tmp_path.iterdir()} == {
        "town-adventure.mid", "town-battle.mid", "town-calm.mid", "town-victory.mid", "town-ambient.mid",
    }
    assert "battle in A minor" in capsys.readouterr().out

@pytest.mark.parametrize("name", ["song.txt", "song"])
def test_main_rejects_unknown_formats(tmp_path, name):
    """
    Test that a format that cannot be made stops with an error and saves nothing.
    """
    with pytest.raises(SystemExit):
        main(["--output", str(tmp_path / name)])
    assert not list(tmp_path.iterdir())

def test_main_rejects_invalid_options(tmp_path):
    """
    Test that an impossible tempo stops with an error and saves nothing.
    """
    output = tmp_path / "song.wav"
    with pytest.raises(SystemExit):
        main(["--tempo", "5", "--output", str(output)])
    assert not output.exists()
