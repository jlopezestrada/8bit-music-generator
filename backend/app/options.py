from app.composer import MAX_SECONDS, MAX_TEMPO, MIN_SECONDS, MIN_TEMPO, SECTION_BARS
from app.export import SOUNDS
from app.notes import SEMITONES
from app.song import PARTS
from app.styles import STYLES
from app.theory import SCALES

def list_options() -> dict:
    """
    List the options of a song, so that a web page can show them.

    Returns:
        dict: The styles, sounds, instruments, keys and scales, the lowest and highest tempo and
            seconds, and the bars of each section.
    """
    return {
        "styles": {name: {"description": style.description, "tempo": style.tempo} for name, style in STYLES.items()},
        "sounds": {name: {"description": sound.description, "tracks": sound.tracks} for name, sound in SOUNDS.items()},
        "instruments": list(PARTS),
        "keys": SEMITONES,
        "scales": list(SCALES),
        "tempo": [MIN_TEMPO, MAX_TEMPO],
        "seconds": [MIN_SECONDS, MAX_SECONDS],
        "sections": SECTION_BARS,
    }
