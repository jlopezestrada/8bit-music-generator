import pytest
import soundfile

from app.classics import classic_midi
from convert import main

@pytest.fixture
def file(tmp_path):
    path = tmp_path / "my song.mid"
    path.write_bytes(classic_midi("canon"))
    return path

def test_main_saves_the_song(file, tmp_path, capsys):
    """
    Test that a MIDI file is saved as audio, and that its voices are listed.
    """
    output = tmp_path / "canon.ogg"
    main([str(file), "--sound", "computer", "--tempo", "100", "--loop", "--output", str(output)])
    printed = capsys.readouterr().out
    assert "my song.mid in D major, 100 BPM, 50 seconds" in printed
    assert "Melody: 89 notes, played as lead" in printed
    assert soundfile.info(output).duration == pytest.approx(50.4, abs=0.01)

@pytest.mark.parametrize("args, message", [
    (["--roles", "lead"], "one for each of the 4 voices"),
    (["--transpose", "99"], "transpose must be between"),
    (["--output", "song.txt"], "--output must end in"),
])
def test_main_rejects_wrong_options(file, capsys, args, message):
    """
    Test that wrong options end with a clear message.
    """
    with pytest.raises(SystemExit):
        main([str(file), *args])
    assert message in capsys.readouterr().err

def test_main_rejects_other_files(tmp_path, capsys):
    """
    Test that a missing file and one that is not MIDI end with a clear message.
    """
    (tmp_path / "text.mid").write_text("not music")
    for name, message in (("text.mid", "not a MIDI file"), ("missing.mid", "No such file")):
        with pytest.raises(SystemExit):
            main([str(tmp_path / name)])
        assert message in capsys.readouterr().err
