from pathlib import Path
from uuid import UUID

from app.synth import OUTPUT_DIR

# Songs made through the API live in their own folder, so that the clean-up
# never touches files saved by main.py or by hand.
SONGS_DIR = OUTPUT_DIR / "songs"
MAX_STORAGE_BYTES = 500 * 1024 * 1024

def song_path(song_id: UUID) -> Path:
    """
    Get the path of the WAV file of a song.

    Args:
        song_id (UUID): ID of the song.

    Returns:
        Path: Path of the WAV file, which may not exist.
    """
    return SONGS_DIR / f"{song_id}.wav"

def score_path(song_id: UUID) -> Path:
    """
    Get the path of the JSON file with the notes of a song.

    Args:
        song_id (UUID): ID of the song.

    Returns:
        Path: Path of the JSON file, which may not exist.
    """
    return song_path(song_id).with_suffix(".json")

def delete_old_songs(max_bytes: int = MAX_STORAGE_BYTES):
    """
    Delete the oldest songs, with their notes, until the rest fit in the given size.

    Args:
        max_bytes (int): Maximum total size of the saved songs in bytes.
    """
    songs = []
    for path in SONGS_DIR.glob("*.wav"):
        try:
            stat = path.stat()
        except FileNotFoundError:  # deleted by another request
            continue
        songs.append((stat.st_mtime_ns, stat.st_size, path))

    total = 0
    for _, size, path in sorted(songs, reverse=True):
        total += size
        if total > max_bytes:
            path.unlink(missing_ok=True)
            path.with_suffix(".json").unlink(missing_ok=True)
