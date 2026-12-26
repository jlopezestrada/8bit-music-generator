"""
Soundtracks: all the music of a game. The main theme returns in several places with
another style, and the other places have a melody of their own in the same key.
"""
import random
from dataclasses import dataclass

from app.composer import MAX_SEED
from app.notes import SEMITONES
from app.styles import STYLES

MAX_VARIATION = 999

@dataclass(frozen=True)
class Track:
    """
    The music of a place or a moment. Without an ending, it is a loop.
    """
    title: str
    description: str
    style: str
    sections: tuple
    has_theme: bool # whether it plays the main theme

TRACKS = {
    "title": Track("Title screen", "The main theme, full of wonder", "wonder", ("intro", "theme", "episode-1", "theme"), True),
    "town": Track("Town", "A safe place to rest and talk", "calm", ("theme", "episode-1", "theme"), False),
    "field": Track("Open field", "The main theme, ready for adventure", "adventure", ("theme", "episode-1", "theme", "episode-2"), True),
    "shop": Track("Shop", "Potions, maps and strange hats", "playful", ("theme", "episode-1"), False),
    "dungeon": Track("Dungeon", "Something moves in the dark", "mystery", ("theme", "episode-1", "theme"), False),
    "battle": Track("Battle", "Quick, choose an attack", "battle", ("theme", "episode-1", "theme", "episode-2"), False),
    "boss": Track("Boss", "The last door opens", "boss", ("theme", "episode-1", "theme", "episode-2"), False),
    "goodbye": Track("Goodbye", "The main theme, slow and tender", "sad", ("theme", "episode-1"), True),
    "victory": Track("Victory", "The main theme, bold and proud", "victory", ("theme", "episode-1"), True),
    "credits": Track(
        "Credits", "The main theme, from start to end", "journey",
        ("intro", "theme", "episode-1", "theme", "episode-2", "theme", "ending"), True,
    ),
}

def plan_soundtrack(
    seed: int | None = None, style: str = "adventure", key: str | None = None, variations: dict[str, int] | None = None
) -> dict:
    """
    Choose the songs of a soundtrack. The same options always give the same songs.

    Args:
        seed (int | None): Number that sets every random choice. Random by default.
        style (str): Style that the melody of the main theme comes from, one of STYLES.
        key (str | None): Key of every song, such as "C#". Set by the seed by default.
        variations (dict[str, int] | None): Number of other melodies to skip in some tracks, by
            their name. A track that has one no longer plays the main theme.

    Returns:
        dict: The seed and key, and the options of compose_song for each track, by its name.

    Raises:
        ValueError: If an option is not known or is out of range.
    """
    variations = variations or {}
    if style not in STYLES:
        raise ValueError(f"style must be one of {', '.join(STYLES)}")
    if key is not None and key not in SEMITONES:
        raise ValueError(f"key must be one of {', '.join(SEMITONES)}")
    if seed is not None and not 0 <= seed <= MAX_SEED:
        raise ValueError(f"seed must be between 0 and {MAX_SEED}")
    if unknown := set(variations) - set(TRACKS):
        raise ValueError(f"variations must be for {', '.join(TRACKS)}, not {', '.join(sorted(unknown))}")
    if not all(0 <= number <= MAX_VARIATION for number in variations.values()):
        raise ValueError(f"variations must be between 0 and {MAX_VARIATION}")

    if seed is None:
        seed = random.randint(0, MAX_SEED)
    key = key or random.Random(seed).choice(SEMITONES)
    songs = {}
    for name, track in TRACKS.items():
        variation = variations.get(name, 0)
        has_theme = track.has_theme and not variation
        songs[name] = {
            "style": track.style,
            "melody": style if has_theme else track.style,
            "key": key,
            "sections": list(track.sections),
            "seed": seed if has_theme else random.Random(f"{seed} {name} {variation}").randint(0, MAX_SEED),
        }
    return {"seed": seed, "key": key, "songs": songs}
