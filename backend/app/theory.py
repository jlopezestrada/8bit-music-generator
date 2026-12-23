from app.notes import SEMITONES

# Semitones above the key note.
MAJOR = (0, 2, 4, 5, 7, 9, 11)
MINOR = (0, 2, 3, 5, 7, 8, 10)

SCALES = {
    "major": MAJOR,
    "minor": MINOR,
    "major_pentatonic": (0, 2, 4, 7, 9),
    "minor_pentatonic": (0, 3, 5, 7, 10),
}

# Chords as the scale degree they are built on, one per bar. In major, 1 5 6 4 is I-V-vi-IV.
PROGRESSIONS = {
    "major": [(1, 5, 6, 4), (1, 6, 4, 5), (1, 4, 1, 5), (6, 4, 1, 5), (1, 3, 4, 5), (4, 5, 3, 6)],
    "minor": [(1, 6, 3, 7), (1, 7, 6, 7), (1, 4, 7, 3), (1, 6, 4, 5), (6, 7, 1, 1), (1, 3, 7, 4)],
}

# The two chords that bring a phrase back home.
CADENCES = {"major": (5, 1), "minor": (7, 1)}

def scale_mode(scale: str) -> str:
    """
    Get the mode that gives a scale its chords.

    Args:
        scale (str): Name of the scale.

    Returns:
        str: "major" or "minor".
    """
    return scale.split("_")[0]

def change_mode(semitones: int, mode: str, new_mode: str) -> int:
    """
    Move a note to the same place of the scale in another mode, such as from the major
    third to the minor third.

    Args:
        semitones (int): Note of the scale, as semitones above the key note.
        mode (str): Mode that the note is in, "major" or "minor".
        new_mode (str): Mode to move it to.

    Returns:
        int: Semitones above the key note.
    """
    octave, tone = divmod(semitones, 12)
    return SCALES[new_mode][SCALES[mode].index(tone)] + 12 * octave

def chord_tones(mode: str, degree: int) -> tuple:
    """
    Get the root, third and fifth of the chord on a scale degree.

    Args:
        mode (str): "major" or "minor".
        degree (int): Scale degree, from 1 to 7.

    Returns:
        tuple: Semitones above the key note, in rising order.
    """
    scale = SCALES[mode]
    steps = (degree - 1, degree + 1, degree + 3)
    return tuple(scale[step % 7] + 12 * (step // 7) for step in steps)

def chord_name(key: str, mode: str, degree: int) -> str:
    """
    Get the name of the chord on a scale degree, such as "Am".

    Args:
        key (str): Key note.
        mode (str): "major" or "minor".
        degree (int): Scale degree, from 1 to 7.

    Returns:
        str: Name of the chord.
    """
    root, third, fifth = chord_tones(mode, degree)
    quality = {(4, 7): "", (3, 7): "m", (3, 6): "dim"}[(third - root, fifth - root)]
    return SEMITONES[(SEMITONES.index(key) + root) % 12] + quality
