from io import BytesIO

import numpy as np
import pytest
from mido import Message, MetaMessage, MidiFile, MidiTrack, bpm2tempo

from app.composer import compose_song
from app.export import SOUNDS, write_midi
from app.midi_reader import MAX_BYTES, read_midi
from app.song import PARTS
from app.styles import STYLES

TICKS = 480 # per beat

def _midi(*tracks, settings=(), ticks_per_beat=TICKS):
    """
    Make a MIDI file.

    Args:
        *tracks: The name, channel and notes of each track. A note is its start and length in beats, and its number.
        settings: Beat and message of the tempos, time signatures and markers.
    """
    file = MidiFile(ticks_per_beat=ticks_per_beat)
    file.tracks.append(_track([(beat, message) for beat, message in settings]))
    for name, channel, notes in tracks:
        events = [(0, MetaMessage("track_name", name=name))]
        for start, length, number in notes:
            events.append((start, Message("note_on", channel=channel, note=number, velocity=90)))
            events.append((start + length, Message("note_off", channel=channel, note=number)))
        file.tracks.append(_track(events))
    contents = BytesIO()
    file.save(file=contents)
    return contents.getvalue()

def _track(events):
    track, now = MidiTrack(), 0
    for beat, message in sorted(events, key=lambda event: (event[0], event[1].type == "note_on")):
        tick = round(beat * TICKS)
        track.append(message.copy(time=tick - now))
        now = tick
    return track

def _melody(song, track):
    """
    List the notes of a track, as their pitch and beats.
    """
    return [(note.pitch, note.beats) for section in song.sections for note in section.tracks[track]]

SCALE = [(beat, 1, number) for beat, number in enumerate((60, 62, 64, 65, 67, 69, 71, 72))]

@pytest.mark.parametrize("style", STYLES)
def test_a_song_of_the_app_comes_back(style):
    """
    Test that a song saved as MIDI is read with the same notes, chords, tempo and sections.
    """
    song = compose_song(style, seconds=40, seed=5)
    file = BytesIO()
    write_midi(song, file, "modern")
    converted = read_midi(file.getvalue())

    assert [(voice.name, voice.role) for voice in converted.voices] == [(part, part) for part in song.parts()]
    assert not converted.is_cut
    read = converted.song
    assert (read.tempo, read.seconds, read.is_loop) == (song.tempo, song.seconds, False)
    assert [(section.name, section.chords) for section in read.sections] == [
        (section.name, section.chords) for section in song.sections]
    for track in ("lead", "bass"):
        assert _heard(read, track) == _heard(song, track)

def _heard(song, track):
    return [note for section in song.sections for note in section.timeline(track, 100)]

@pytest.mark.parametrize("sound", SOUNDS)
@pytest.mark.parametrize("loop", [True, False])
def test_every_sound_can_play_a_file(sound, loop):
    """
    Test that the notes of a file, with times that no style uses, sound as long as they should.
    """
    drums = [(beat / 3, 0.02, 36 + beat % 12) for beat in range(48)]
    chords = [(beat * 1.37, 1.9, number) for beat in range(10) for number in (48, 55, 64, 71)]
    settings = [(0, MetaMessage("time_signature", numerator=7, denominator=8))]
    song = read_midi(_midi(("Tune", 0, SCALE), ("Chords", 1, chords), ("Kit", 9, drums), settings=settings), loop=loop).song
    assert song.sections[0].beats_per_bar == 3.5
    assert song.is_loop == loop

    samples = np.concatenate(list(SOUNDS[sound].render(song)))
    assert 0.1 < np.abs(samples).max() < 1
    assert len(samples) / 44100 >= song.seconds - 0.01

def test_a_piano_is_split():
    """
    Test that a single voice with many notes at once becomes a melody, chords and a bass.
    """
    left = [(beat, 2, number) for beat in (0, 2, 4, 6) for number in (36, 52, 55)]
    converted = read_midi(_midi(("", 0, [*SCALE, *left])))
    assert [(voice.name, voice.role) for voice in converted.voices] == [("Piano", "all")]
    assert _melody(converted.song, "lead") == [(pitch, 1) for pitch in ("C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5")]
    assert _melody(converted.song, "bass") == [("C2", 2)] * 4
    assert _melody(converted.song, "pad_1")[0] == ("E3", 2) # of the left hand, above the bass

def test_the_chords_play_one_note_at_a_time_without_a_harmony():
    """
    Test that sounds without pads can also play the chords, as an arpeggio.
    """
    chord = [(0, 1, 60), (0, 1, 64), (0, 1, 67)]
    song = read_midi(_midi(("Chords", 0, chord)), roles=["pads"]).song
    assert [song.sections[0].tracks[f"pad_{voice}"][0].pitch for voice in (1, 2, 3)] == ["C4", "E4", "G4"]
    assert _melody(song, "harmony") == [("C4", 0.25), ("E4", 0.25), ("G4", 0.25), ("C4", 0.25), (None, 3)]

def test_the_lead_follows_the_highest_notes():
    """
    Test that lower notes do not cut a long note, but that a small overlap is not a chord.
    """
    notes = [(0, 1.1, 72), (1, 3, 76), (2, 1, 60)]
    song = read_midi(_midi(("Lead", 0, notes))).song
    assert _melody(song, "lead") == [("C5", 1), ("E5", 3)]

def test_the_notes_keep_their_time_when_the_tempo_changes():
    """
    Test that the notes play when they did in the file, at the tempo that lasts longest.
    """
    settings = [(0, MetaMessage("set_tempo", tempo=bpm2tempo(120))), (6, MetaMessage("set_tempo", tempo=bpm2tempo(60)))]
    song = read_midi(_midi(("Tune", 0, SCALE), settings=settings)).song
    assert song.tempo == 120
    assert [beats for _, beats in _melody(song, "lead")] == [1, 1, 1, 1, 1, 1, 2, 2, 2] # with a rest at the end

@pytest.mark.parametrize("tempo, expected", [(30, 60), (120.4, 120), (300, 150), (900, 225)])
def test_other_tempos_count_as_half_or_double(tempo, expected):
    """
    Test that a tempo that songs cannot have changes the beats and not the speed.
    """
    song = read_midi(_midi(("Tune", 0, SCALE), settings=[(0, MetaMessage("set_tempo", tempo=bpm2tempo(tempo)))])).song
    assert song.tempo == expected
    seconds = sum(beats for pitch, beats in _melody(song, "lead") if pitch) * 60 / song.tempo
    assert seconds == pytest.approx(8 * 60 / tempo, rel=0.01)

def test_options():
    """
    Test that the notes can go up, and that a tempo, a limit and roles can be chosen.
    """
    contents = _midi(("Tune", 0, SCALE), ("Low", 1, [(0, 8, 43)]))
    converted = read_midi(contents, roles=["harmony", "none"], transpose=2, tempo=60, seconds=5)
    assert converted.song.tempo == 60
    assert converted.is_cut
    assert _melody(converted.song, "harmony") == [("D4", 1), ("E4", 1), ("F#4", 1), ("G4", 1)]
    assert set(converted.song.parts()) == {"harmony"}

def test_silence_at_the_start_is_left_out():
    """
    Test that the song starts at the first bar with notes.
    """
    song = read_midi(_midi(("Tune", 0, [(9, 1, 60)]))).song
    assert _melody(song, "lead") == [(None, 1), ("C4", 1), (None, 2)]

def test_short_notes_do_not_add_a_bar():
    """
    Test that the last notes of a loop, which can be made longer, do not make it longer too.
    """
    tune = (0, 0.9, 60), (3.9, 0.15, 62)
    song = read_midi(_midi(("Tune", 0, tune), ("Kit", 9, [(beat / 4, 0.1, 42) for beat in range(16)] + [(3.95, 0.1, 38)])), loop=True).song
    assert song.sections[0].beats == 4

def test_long_files_have_sections():
    """
    Test that a file without names for its sections is split, and that no note is lost.
    """
    notes = [(beat, 1, 60 + beat % 12) for beat in range(200)]
    song = read_midi(_midi(("Tune", 0, notes))).song
    assert len(song.sections) > 3
    assert song.seconds == 100
    assert len(_melody(song, "lead")) == 200

@pytest.mark.parametrize("contents, options, message", [
    (b"", {}, "not a MIDI file"),
    (b"RIFF1234WAVEfmt ", {}, "not a MIDI file"),
    (_midi(("Tune", 0, SCALE))[:60], {}, "not a MIDI file"),
    (b"\0" * (MAX_BYTES + 1), {}, "larger"),
    (_midi(), {}, "no notes"),
    (_midi(("Tune", 0, SCALE)), {"roles": ["lead", "bass"]}, "one for each of the 1 voices"),
    (_midi(("Tune", 0, SCALE)), {"roles": ["drums"]}, "drums"),
    (_midi(("Kit", 9, SCALE)), {"roles": ["lead"]}, "drums"),
    (_midi(("Tune", 0, SCALE)), {"roles": ["piano"]}, "roles must be from"),
    (_midi(("Tune", 0, SCALE)), {"roles": ["none"]}, "leave a voice"),
    (_midi(("Tune", 0, SCALE)), {"transpose": 40}, "transpose"),
    (_midi(("Tune", 0, SCALE)), {"tempo": 10}, "tempo"),
])
def test_wrong_files_and_options(contents, options, message):
    """
    Test that the errors say what is wrong.
    """
    with pytest.raises(ValueError, match=message):
        read_midi(contents, **options)

def test_every_track_is_as_long_as_its_section():
    """
    Test that no track of a messy file falls behind the others.
    """
    random = np.random.default_rng(1)
    tracks = [
        (f"Voice {channel}", channel, [
            (float(start), float(length), int(number))
            for start, length, number in zip(random.uniform(0, 150, 200), random.uniform(0.01, 6, 200), random.integers(0, 110, 200))
        ]) for channel in range(12)
    ]
    song = read_midi(_midi(*tracks)).song
    assert set(song.parts()) == set(PARTS)
    for section in song.sections:
        for notes in section.tracks.values():
            assert sum(note.beats for note in notes) == pytest.approx(section.beats)
            assert all(note.beats > 0 for note in notes)
