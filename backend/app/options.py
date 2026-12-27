from app.classics import CLASSICS
from app.composer import MAX_LEVEL, MAX_SECONDS, MAX_TEMPO, MIN_LEVEL, MIN_SECONDS, MIN_TEMPO, SECTION_BARS
from app.effects import EFFECTS, MAX_LENGTH, MAX_PITCH, MIN_LENGTH, MIN_PITCH
from app.export import SOUNDS
from app.jingles import JINGLES
from app.listener import BARS
from app.midi_reader import MAX_TRANSPOSE, ROLES
from app.notes import SEMITONES
from app.song import PARTS
from app.soundtrack import TRACKS
from app.styles import STYLES
from app.theory import PROGRESSIONS, SCALES

def list_options() -> dict:
    """
    List the options of songs, jingles, sound effects and MIDI files, so that a web page can show them.

    Returns:
        dict: The styles, sounds, instruments, keys and scales, the lowest and highest tempo,
            seconds and volume, the bars of each section, the tracks of a soundtrack, the kinds of jingle and
            of sound effect, the lowest and highest pitch and length that those can have, the
            famous melodies, the roles and semitones that the voices of a MIDI file can have, and
            the bars and scales that the melody of a user can have.
    """
    return {
        "styles": {
            name: {"description": style.description, "tempo": style.tempo, "beats_per_bar": style.beats_per_bar}
            for name, style in STYLES.items()
        },
        "sounds": {name: {"description": sound.description, "tracks": sound.tracks} for name, sound in SOUNDS.items()},
        "instruments": list(PARTS),
        "keys": SEMITONES,
        "scales": list(SCALES),
        "tempo": [MIN_TEMPO, MAX_TEMPO],
        "seconds": [MIN_SECONDS, MAX_SECONDS],
        "levels": [MIN_LEVEL, MAX_LEVEL],
        "sections": SECTION_BARS,
        "soundtrack": {
            name: {"title": track.title, "description": track.description, "has_theme": track.has_theme}
            for name, track in TRACKS.items()
        },
        "jingles": {name: {"description": jingle.description} for name, jingle in JINGLES.items()},
        "effects": {name: {"description": effect.description} for name, effect in EFFECTS.items()},
        "pitch": [MIN_PITCH, MAX_PITCH],
        "length": [MIN_LENGTH, MAX_LENGTH],
        "classics": {name: {"title": classic.title, "author": classic.author} for name, classic in CLASSICS.items()},
        "roles": list(ROLES),
        "transpose": [-MAX_TRANSPOSE, MAX_TRANSPOSE],
        "melody_bars": list(BARS),
        "melody_scales": list(PROGRESSIONS),
    }
