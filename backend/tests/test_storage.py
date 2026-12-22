import os

from app import storage
from app.storage import delete_old_songs

def _add_song(folder, name, size, age):
    path = folder / name
    path.write_bytes(b"0" * size)
    os.utime(path, (1_000_000 - age, 1_000_000 - age))
    return path

def test_delete_old_songs_keeps_newest(tmp_path, monkeypatch):
    """
    Test that only the oldest songs are deleted once the limit is passed.
    """
    monkeypatch.setattr(storage, "SONGS_DIR", tmp_path)
    oldest = _add_song(tmp_path, "a.wav", size=100, age=30)
    middle = _add_song(tmp_path, "b.wav", size=100, age=20)
    newest = _add_song(tmp_path, "c.wav", size=100, age=10)

    score = oldest.with_suffix(".json")
    score.write_text("{}")

    delete_old_songs(max_bytes=200)

    assert not oldest.exists()
    assert not score.exists()
    assert middle.exists()
    assert newest.exists()

def test_delete_old_songs_under_limit(tmp_path, monkeypatch):
    """
    Test that nothing is deleted while the songs fit.
    """
    monkeypatch.setattr(storage, "SONGS_DIR", tmp_path)
    song = _add_song(tmp_path, "a.wav", size=100, age=10)

    delete_old_songs(max_bytes=100)

    assert song.exists()

def test_delete_old_songs_without_folder(tmp_path, monkeypatch):
    """
    Test that a missing songs folder is not an error.
    """
    monkeypatch.setattr(storage, "SONGS_DIR", tmp_path / "missing")
    delete_old_songs()
