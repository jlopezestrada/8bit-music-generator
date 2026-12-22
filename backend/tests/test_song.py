from dataclasses import asdict

from app.composer import compose_song
from app.song import PARTS, Song

def test_song_from_dict():
    """
    Test that a song survives being saved as a dictionary.
    """
    song = compose_song("adventure", seconds=60, seed=5)
    assert Song.from_dict(asdict(song)) == song

def test_parts_split_every_track():
    """
    Test that each track of a song belongs to exactly one instrument.
    """
    song = compose_song("battle", seed=5)
    parts = song.parts()
    assert list(parts) == list(PARTS)
    split = [name for part in parts.values() for name in part.sections[0].tracks]
    assert sorted(split) == sorted(song.sections[0].tracks)

def test_parts_leave_out_silent_instruments():
    """
    Test that a song without drums has no drum part.
    """
    assert "drums" not in compose_song("ambient", seed=5).parts()
