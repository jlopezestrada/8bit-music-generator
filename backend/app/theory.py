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

def degree_to_semitones(mode: str, degree: int) -> int:
    """
    Get the distance of a note of a seven-note scale from the key note.

    Args:
        mode (str): "major" or "minor".
        degree (int): Place in the scale, where 0 is the key note and 7 is an octave above it.

    Returns:
        int: Semitones above the key note.
    """
    octave, index = divmod(degree, len(SCALES[mode]))
    return SCALES[mode][index] + 12 * octave

def semitones_to_degree(mode: str, semitones: int) -> int:
    """
    Get the place of a note in a seven-note scale. The opposite of degree_to_semitones.
    """
    octave, tone = divmod(semitones, 12)
    return SCALES[mode].index(tone) + len(SCALES[mode]) * octave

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
