import io
from fractions import Fraction

import pytest
from mido import MidiFile

from app.composer import compose_song
from app.midi import TICKS_PER_BEAT, song_to_midi
from app.notes import SEMITONES, note_index
from app.song import PARTS

def _save_and_read(song) -> MidiFile:
    file = io.BytesIO()
    song_to_midi(song).save(file=file)
    file.seek(0)
    return MidiFile(file=file)

def _notes(track) -> list:
    """
    List the start, number and length of each note, in beats. Fails if two notes with the same pitch overlap.
    """
    notes, playing = [], {}
    now = 0
    for message in track:
        now += message.time
        if message.type == "note_on":
            assert message.note not in playing
            playing[message.note] = now
        elif message.type == "note_off":
            start = playing.pop(message.note)
            notes.append((Fraction(start, TICKS_PER_BEAT), message.note, Fraction(now - start, TICKS_PER_BEAT)))
    assert not playing
    return sorted(notes)

@pytest.mark.parametrize("style", ["battle", "ambient"])
@pytest.mark.parametrize("seconds", [None, 60])
def test_midi_has_every_note(style, seconds):
    """
    Test that each instrument plays the notes of the song, on time.
    """
    song = compose_song(style, seconds=seconds, seed=7)
    tracks = {track.name: track for track in _save_and_read(song).tracks[1:]}
    assert set(tracks) == set(PARTS) - ({"drums"} if style == "ambient" else set())

    for name, track in tracks.items():
        expected = []
        for part in PARTS[name]:
            beat = 0
            for section in song.sections:
                now = beat
                for note in section.tracks.get(part, []):
                    if note.pitch is not None:
                        expected.append((now, note_index(note.pitch) + 12, note.beats))
                    now += note.beats
                beat += section.beats
        assert _notes(track) == sorted(expected)

def test_midi_lasts_as_long_as_the_song():
    """
    Test that every track ends with the last bar, so that a loop repeats on time.
    """
    song = compose_song("victory", tempo=120, seed=3)
    file = _save_and_read(song)
    beats = sum(section.beats for section in song.sections)
    assert {sum(message.time for message in track) for track in file.tracks} == {beats * TICKS_PER_BEAT}
    assert file.length == pytest.approx(song.seconds)

def test_midi_uses_standard_note_numbers():
    """
    Test the note that MIDI and this project number differently, and the drum channel.
    """
    assert note_index("A4") + 12 == 69
    file = _save_and_read(compose_song("battle", seed=1))
    drums = next(track for track in file.tracks if track.name == "drums")
    hits = [message for message in drums if message.type == "note_on"]
    assert {message.channel for message in hits} == {9}
    assert {message.note for message in hits} == {36, 38, 42} # kick, snare and closed hi-hat

def test_midi_marks_sections():
    """
    Test that the sections can be found by name.
    """
    song = compose_song("calm", seconds=60, seed=2)
    markers = [message.text for message in _save_and_read(song).tracks[0] if message.type == "marker"]
    assert markers == [section.name for section in song.sections]

@pytest.mark.parametrize("key", SEMITONES)
@pytest.mark.parametrize("scale", ["major", "minor_pentatonic"])
def test_midi_accepts_every_key(key, scale):
    """
    Test that every key has a signature in MIDI, with the same sound.
    """
    messages = _save_and_read(compose_song(key=key, scale=scale, seed=1)).tracks[0]
    signature = next(message.key for message in messages if message.type == "key_signature")
    assert signature.endswith("m") == (scale == "minor_pentatonic")

    name = signature.removesuffix("m")
    index = SEMITONES.index(name[0]) + name.count("#") - name.count("b")
    assert SEMITONES[index] == key
