import json

import pytest

from app.composer import compose_song
from app.effects import EFFECTS
from app.jingles import JINGLES
from app.soundtrack import TRACKS, plan_soundtrack
from soundtrack import main

def _songs(**options):
    return {name: compose_song(**song) for name, song in plan_soundtrack(**options)["songs"].items()}

def _opening(song):
    """
    Get the first notes of the theme, as places in the scale of the song.
    """
    theme = next(section for section in song.sections if section.name == "theme")
    return [(note.pitch and song.lead_scale.index(note.pitch), note.beats) for note in theme.tracks["lead"]][:8]

def test_songs_belong_together():
    """
    Test that all the songs share a key, and that some of them share the main theme.
    """
    songs = _songs(seed=7, style="battle")
    assert {song.key for song in songs.values()} == {plan_soundtrack(seed=7)["key"]}
    theme = _opening(compose_song("battle", seed=7))
    for name, song in songs.items():
        assert (_opening(song) == theme) == TRACKS[name].has_theme
        assert song.is_loop == (name != "credits")

def test_seed_repeats_the_soundtrack():
    """
    Test that a seed always gives the same soundtrack, and that a random one can be repeated.
    """
    plan = plan_soundtrack(key="C#")
    assert plan == plan_soundtrack(plan["seed"], key="C#")
    assert plan_soundtrack(1)["songs"] != plan_soundtrack(2)["songs"]

def test_variations_change_only_their_track():
    """
    Test that a track can get another melody, also when it had the main theme.
    """
    songs = plan_soundtrack(7)["songs"]
    others = plan_soundtrack(7, variations={"town": 1, "title": 2, "boss": 0})["songs"]
    assert [name for name in songs if songs[name] != others[name]] == ["title", "town"]
    assert others["title"]["melody"] == others["title"]["style"]
    assert others["town"] != plan_soundtrack(7, variations={"town": 2})["songs"]["town"]

@pytest.mark.parametrize("options", [
    {"seed": -1}, {"key": "H"}, {"style": "loud"}, {"variations": {"moon": 1}}, {"variations": {"town": -1}},
])
def test_wrong_options(options):
    """
    Test that an unknown or impossible option raises a clear ValueError.
    """
    with pytest.raises(ValueError, match=f"{next(iter(options))} must be"):
        plan_soundtrack(**options)

def test_main_saves_a_soundtrack(tmp_path, capsys):
    """
    Test that the command line saves the music, jingles and effects, and a list of the music.
    """
    main(["--seed", "7", "--format", "wav", "--folder", str(tmp_path)])
    assert "Soundtrack in F, seed 7" in capsys.readouterr().out
    assert {path.stem for path in (tmp_path / "music").iterdir()} == set(TRACKS)
    assert {path.stem for path in (tmp_path / "jingles").iterdir()} == set(JINGLES)
    assert {path.stem for path in (tmp_path / "effects").iterdir()} == set(EFFECTS)

    music = json.loads((tmp_path / "music.json").read_text())
    assert [track["file"] for track in music if not track["loop"]] == ["music/credits.wav"]
    assert all((tmp_path / track["file"]).is_file() for track in music)
