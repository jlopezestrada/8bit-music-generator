import pytest

from app.classics import CLASSICS, classic_midi, read_notes
from app.midi_reader import read_midi

@pytest.mark.parametrize("name", CLASSICS)
def test_every_bar_is_complete(name):
    """
    Test that every voice has the same bars, and that the notes of each one add up to its beats.
    """
    classic = CLASSICS[name]
    lengths = []
    for text in classic.voices.values():
        notes = [beats for _, beats in read_notes(text)]
        bars = [bar.split() for bar in text.split("|")[:-1]]
        for i, bar in enumerate(bars):
            played, notes = notes[:len(bar)], notes[len(bar):]
            assert sum(played) == classic.beats_per_bar, f"bar {i + 1}: {' '.join(bar)}"
        lengths.append(len(bars))
    assert len(set(lengths)) == 1

@pytest.mark.parametrize("name, key, scale", [
    ("ode-to-joy", "D", "major"), ("fur-elise", "A", "minor"), ("minuet", "G", "major"), ("mountain-king", "B", "minor"),
    ("canon", "D", "major"), ("greensleeves", "A", "minor"), ("turkish-march", "A", "minor"),
])
def test_classics_are_read(name, key, scale):
    """
    Test that each voice gets the part that its name says, and that the key is the one of the piece.
    """
    converted = read_midi(classic_midi(name))
    parts = {"Melody": "lead", "Harmony": "harmony", "Chords": "pads", "Bass": "bass", "Drums": "drums"}
    assert [voice.role for voice in converted.voices] == [parts[voice.name] for voice in converted.voices]
    song = converted.song
    assert (song.key, song.scale, song.tempo) == (key, scale, CLASSICS[name].tempo)
    assert song.sections[0].beats_per_bar == CLASSICS[name].beats_per_bar
