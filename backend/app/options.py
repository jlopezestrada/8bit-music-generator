from app.composer import MAX_SECONDS, MAX_TEMPO, MIN_SECONDS, MIN_TEMPO, SECTION_BARS
from app.effects import EFFECTS, MAX_LENGTH, MAX_PITCH, MIN_LENGTH, MIN_PITCH
from app.export import SOUNDS
from app.jingles import JINGLES
from app.notes import SEMITONES
from app.song import PARTS
from app.soundtrack import TRACKS
from app.styles import STYLES
from app.theory import SCALES

def list_options() -> dict:
    """
    List the options of songs, jingles and sound effects, so that a web page can show them.

    Returns:
        dict: The styles, sounds, instruments, keys and scales, the lowest and highest tempo and
            seconds, the bars of each section, the tracks of a soundtrack, the kinds of jingle and
            of sound effect, and the lowest and highest pitch and length that those can have.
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
        "soundtrack": {
            name: {"title": track.title, "description": track.description, "has_theme": track.has_theme}
            for name, track in TRACKS.items()
        },
        "jingles": {name: {"description": jingle.description} for name, jingle in JINGLES.items()},
        "effects": {name: {"description": effect.description} for name, effect in EFFECTS.items()},
        "pitch": [MIN_PITCH, MAX_PITCH],
        "length": [MIN_LENGTH, MAX_LENGTH],
    }
