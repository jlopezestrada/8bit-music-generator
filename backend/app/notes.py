A4_FREQ = 440.0
A4_INDEX = 9 + 12 * 4 # index of the A4 in the chromatic scale (12 semitones per scale, 4 octaves, 9th note)

SEMITONES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

def octave_notes_frequency(start_octave: int = 4, end_octave: int = 5) -> list:
    """
    Based on function f = 440 \times 2^{\frac{n}{12}}

    Args:
        start_octave (int): Starting octave.
        end_octave (int): Ending octave.

    Returns:
        dict: Dictionary of note frequencies.
    """
    note_freqs = {}
    for octave in range(start_octave, end_octave + 1):
        for i, note in enumerate(SEMITONES):
            index = i + 12 * octave
            n = index - A4_INDEX
            freq = A4_FREQ * 2 ** (n / 12)
            note_name = f"{note}{octave}"
            note_freqs[note_name] = round(freq, 2)
    return note_freqs 

def note_to_frequency(note_str: str) -> float:
    """
    Convert a note string to its frequency.

    Args:
        note_str (str): Note string.

    Returns:
        float: Frequency of the note.
    """
    _, octave = _parse_note_string(note_str)
    octave_frequencies = octave_notes_frequency(start_octave=octave, end_octave=octave)
    return octave_frequencies[note_str]

def note_name(index: int) -> str:
    """
    Get the name of a note from its position in the chromatic scale.

    Args:
        index (int): Semitones above C0.

    Returns:
        str: Name of the note, such as "A4".
    """
    octave, semitone = divmod(index, 12)
    return f"{SEMITONES[semitone]}{octave}"

def note_index(note_str: str) -> int:
    """
    Get the position of a note in the chromatic scale. The opposite of note_name.

    Args:
        note_str (str): Note string.

    Returns:
        int: Semitones above C0.
    """
    note, octave = _parse_note_string(note_str)
    return SEMITONES.index(note) + 12 * octave

def _parse_note_string(note_str: str) -> tuple:
    """
    Parse a note string to its note and octave.

    Args:
        note_str (str): Note string.

    Returns:
        tuple: Tuple of note and octave.
    """
    for i in [2, 1]:
        note = note_str[:i]
        if note in SEMITONES:
            octave_str = note_str[i:]
            if octave_str.isdigit():
                return note, int(octave_str)
            break
    raise ValueError(f"Invalid note format: {note_str}")
