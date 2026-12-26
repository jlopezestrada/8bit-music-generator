import pytest

from app.theory import CADENCES, PROGRESSIONS, SUBSTITUTES, chord_name, chord_tones, is_tense

def test_chord_tones():
    """
    Test the root, third and fifth of chords, including those that pass the octave.
    """
    assert chord_tones("major", 1) == (0, 4, 7)
    assert chord_tones("major", 5) == (7, 11, 14)
    assert chord_tones("minor", 1) == (0, 3, 7)

def test_chord_name():
    """
    Test the chords of the well-known I-V-vi-IV progression and of a minor key.
    """
    assert [chord_name("C", "major", degree) for degree in (1, 5, 6, 4)] == ["C", "G", "Am", "F"]
    assert [chord_name("A", "minor", degree) for degree in (1, 6, 3, 7)] == ["Am", "F", "C", "G"]
    assert chord_name("B", "major", 7) == "A#dim"
    assert chord_name("A", "harmonic_minor", 3) == "Caug"

@pytest.mark.parametrize("mode", PROGRESSIONS)
def test_progressions_avoid_tense_chords(mode):
    """
    Test that no progression uses a diminished or augmented chord, and that each of them has
    another chord of the mode that can take its place.
    """
    for degrees in [*PROGRESSIONS[mode], CADENCES[mode]]:
        assert not any(is_tense(mode, degree) for degree in degrees)
    for degree in range(1, 8):
        assert not is_tense(mode, SUBSTITUTES[degree] if is_tense(mode, degree) else degree)
