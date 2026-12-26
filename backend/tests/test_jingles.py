import pytest

from app.export import SOUNDS
from app.jingles import JINGLES, make_jingle
from app.notes import SEMITONES, note_index
from jingles import main

SEEDS = range(50)

@pytest.mark.parametrize("kind", JINGLES)
def test_jingles_are_short_and_complete(kind):
    """
    Test that every track lasts as long as the jingle, which takes a few seconds and stays
    in a comfortable range in every key.
    """
    for seed in SEEDS:
        song = make_jingle(kind, seed)
        assert 1.5 < song.seconds < 8
        assert not song.is_loop
        (section,) = song.sections
        for notes in section.tracks.values():
            assert sum(note.beats for note in notes) == section.beats
        for track in ("lead", "harmony"):
            pitches = [note_index(note.pitch) for note in section.tracks[track] if note.pitch]
            assert note_index("B2") <= min(pitches) and max(pitches) <= note_index("D7")

@pytest.mark.parametrize("kind", JINGLES)
def test_seed_repeats_the_jingle(kind):
    """
    Test that a seed always gives the same jingle, and that others give many more.
    """
    assert make_jingle(kind, 3) == make_jingle(kind, 3)
    leads = {str(make_jingle(kind, seed, key="C").sections[0].tracks["lead"]) for seed in SEEDS}
    assert len(leads) > len(SEEDS) / 2

@pytest.mark.parametrize("kind", ["fanfare", "levelup", "item", "start", "rest", "gameover"])
def test_jingles_end_on_the_key(kind):
    """
    Test that the last chord is the one of the key, so that a jingle fits a song.
    """
    for seed in SEEDS:
        song = make_jingle(kind, seed, key="D")
        assert song.sections[0].chords[-1] in ("D", "Dm")
        notes = [note.pitch for note in song.sections[0].tracks["bass"] if note.pitch]
        assert SEMITONES[note_index(notes[-1]) % 12] == "D"

def test_length():
    """
    Test that a jingle can last twice as long, with the same notes.
    """
    usual, longer = make_jingle("item", 1), make_jingle("item", 1, length=2)
    assert longer.seconds == pytest.approx(2 * usual.seconds, rel=0.01)
    assert longer.sections == usual.sections

@pytest.mark.parametrize("sound", SOUNDS)
def test_every_sound_plays_jingles(sound):
    """
    Test that a jingle is as loud as a song in every sound, without distortion.
    """
    for kind in JINGLES:
        peak = max(abs(block).max() for block in SOUNDS[sound].render(make_jingle(kind, 1)))
        assert 0.3 < peak < 1

@pytest.mark.parametrize("options", [{"kind": "boing"}, {"seed": -1}, {"key": "H"}, {"length": 0}, {"length": 3}])
def test_wrong_options(options):
    """
    Test that an unknown or impossible option raises a clear ValueError.
    """
    with pytest.raises(ValueError, match=f"{next(iter(options))} must be"):
        make_jingle(**{"kind": "item", **options})

def test_main_saves_jingles(tmp_path):
    """
    Test that the command line saves the chosen jingles, or all of them.
    """
    main(["item", "rest", "--seed", "5", "--sound", "console", "--format", "ogg", "--folder", str(tmp_path)])
    assert {path.name for path in tmp_path.iterdir()} == {"item-5.ogg", "rest-5.ogg"}

    main(["--format", "mid", "--folder", str(tmp_path / "all")])
    assert len(list((tmp_path / "all").iterdir())) == len(JINGLES)

    with pytest.raises(SystemExit):
        main(["boing", "--folder", str(tmp_path / "wrong")])
    assert not (tmp_path / "wrong").exists()
