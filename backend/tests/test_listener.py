import wave
from io import BytesIO

import numpy as np
import pytest

from app.composer import compose_song
from app.export import mute, write_audio
from app.listener import HeardNote, arrange, hear
from app.notes import SEMITONES, note_index
from app.song import LEAD_START, TOP_DEGREE
from app.styles import STYLES
from app.theory import SCALES, degree_to_semitones
from listen import main

RATE = 22050
C4 = 60

# The start of some famous melodies, as semitones above the key note and beats.
ODE = [(4, 1), (4, 1), (5, 1), (7, 1), (7, 1), (5, 1), (4, 1), (2, 1), (0, 1), (0, 1), (2, 1), (4, 1), (4, 1.5), (2, .5), (2, 2)]
TWINKLE = [(0, 1), (0, 1), (7, 1), (7, 1), (9, 1), (9, 1), (7, 2), (5, 1), (5, 1), (4, 1), (4, 1), (2, 1), (2, 1), (0, 2)]
MARY = [(4, 1), (2, 1), (0, 1), (2, 1), (4, 1), (4, 1), (4, 2), (2, 1), (2, 1), (2, 2), (4, 1), (7, 1), (7, 2)]
TETROMINO = [
    (7, 1), (2, .5), (3, .5), (5, 1), (3, .5), (2, .5), (0, 1), (0, .5), (3, .5), (7, 1), (5, .5), (3, .5),
    (2, 1.5), (3, .5), (5, 1), (7, 1), (3, 1), (0, 1), (0, 2),
]
MELODIES = [(ODE, "major"), (TWINKLE, "major"), (MARY, "major"), (TETROMINO, "minor")]

def place(melody: list, tempo: float, base: int = C4, late: float = 0) -> list[HeardNote]:
    """
    Get the notes of a melody in seconds.
    """
    notes, beat = [], 0
    for pitch, beats in melody:
        notes.append(HeardNote(late + beat * 60 / tempo, late + (beat + beats) * 60 / tempo, base + pitch))
        beat += beats
    return notes

def sing(notes: list[HeardNote], detune: float = 0, noise: float = 0.01, volume: float = 0.4) -> bytes:
    """
    Record something like a voice, which slides into each note and trembles.
    """
    rng = np.random.default_rng(1)
    samples = np.zeros(round((notes[-1].end + 0.3) * RATE))
    for note in notes:
        time = np.arange(round((note.end - note.start - 0.06) * RATE)) / RATE
        pitch = note.pitch + detune + 0.2 * np.sin(35 * time) * np.minimum(1, 4 * time) - 0.8 * np.exp(-40 * time)
        cycles = 2 * np.pi * np.cumsum(440 * 2 ** ((pitch - 69) / 12)) / RATE
        voice = sum(np.sin(i * cycles) * loud for i, loud in enumerate((0.6, 1, 0.5, 0.35, 0.1), start=1))
        start = round(note.start * RATE)
        samples[start:start + len(time)] += voice * np.clip(np.minimum(time / 0.04, (time[-1] - time) / 0.05), 0, 1)
    samples = volume * samples / np.abs(samples).max() + noise * volume * rng.normal(size=len(samples))
    return to_wav(samples)

def to_wav(samples: np.ndarray, channels: int = 1, width: int = 2) -> bytes:
    file = BytesIO()
    with wave.open(file, "wb") as output:
        output.setparams((channels, width, RATE, 0, "NONE", ""))
        output.writeframes((samples * 32767).astype("<i2").tobytes())
    return file.getvalue()

def pitches_of(result: dict, bars: int) -> list[tuple]:
    """
    Get the notes that an arrangement plays, as semitones above C0 and beats.
    """
    base = LEAD_START + (SEMITONES.index(result["key"]) - LEAD_START) % 12
    return [
        (None if degree is None else base + degree_to_semitones(result["scale"], degree), beats)
        for bar in range(bars) for degree, beats in result["edits"][f"theme.{bar + 1}"]
    ]

@pytest.mark.parametrize("melody, scale", MELODIES)
@pytest.mark.parametrize("detune, volume, base", [(0, 0.4, C4), (0.4, 0.1, 48), (-0.3, 0.9, 55)])
def test_hums_become_songs(melody, scale, detune, volume, base):
    """
    Test that a voice that is a bit late and out of tune gives every note of the melody.
    """
    notes = place(melody, tempo=110, base=base, late=0.13)
    heard = hear(sing(notes, detune, volume=volume))
    assert [note.pitch for note in heard] == [note.pitch for note in notes]
    assert [note.start for note in heard] == pytest.approx([note.start for note in notes], abs=0.05)

    result = arrange(heard, tempo=110)
    assert (result["key"], result["scale"]) == (SEMITONES[base % 12], scale)
    played = pitches_of(result, 4)
    assert [beats for _, beats in played] == [beats for _, beats in melody]
    assert len({pitch - semitones for (pitch, _), (semitones, _) in zip(played, melody)}) == 1

def test_hears_the_sounds_of_the_generator():
    """
    Test that it finds the notes of the melody of a song that plays alone.
    """
    for seed in range(4):
        song = compose_song("calm", seed=seed)
        file = BytesIO()
        write_audio(mute(song, ["harmony", "bass"], "8bit"), file, "8bit")
        heard = hear(file.getvalue())
        lead = [note for section in song.sections for note in section.tracks["lead"] if note.pitch]
        assert [note.pitch - 12 for note in heard] == [note_index(note.pitch) for note in lead]

def test_finds_the_key_of_its_own_melodies():
    """
    Test that the key of most themes in the usual scales is found.
    """
    found = []
    for style in STYLES:
        for seed in range(10):
            song = compose_song(style, seed=seed, scale="major" if seed % 2 else "minor")
            section = song.sections[0]
            melody = [(None if note.pitch is None else note_index(note.pitch), note.beats) for note in section.tracks["lead"]]
            notes, beat = [], 0
            for pitch, beats in melody:
                if pitch is not None:
                    notes.append(HeardNote(beat / 2, (beat + beats) / 2, pitch))
                beat += beats
            found.append(arrange(notes, 120, bars=8, beats_per_bar=section.beats_per_bar)["key"] == song.key)
    assert np.mean(found) > 0.9

@pytest.mark.parametrize("bars, beats_per_bar", [(1, 4), (2, 4), (4, 4), (8, 4), (4, 3)])
def test_arrangement_makes_a_song(bars, beats_per_bar):
    """
    Test that a melody of any length fills the theme, with chords that start at home.
    """
    result = arrange(place(TWINKLE, 120), 120, bars=bars, beats_per_bar=beats_per_bar)
    assert list(result["edits"]) == [f"theme.{bar}" for bar in range(1, 9)]
    assert all(sum(beats for _, beats in bar) == beats_per_bar for bar in result["edits"].values())
    assert result["edits"]["theme.1"] == result["edits"][f"theme.{bars % 8 + 1}"]
    assert result["chords"][0] == 1

    song = compose_song("waltz" if beats_per_bar == 3 else "adventure", seed=1, **result)
    lead = [(None if note.pitch is None else note_index(note.pitch), note.beats) for note in song.sections[0].tracks["lead"]]
    assert lead == pitches_of(result, 8)

def test_chosen_key_and_wide_melodies():
    """
    Test that a key and scale can be chosen, and that notes that are too high or low
    move by octaves.
    """
    melody = [(-24, 1), (0, 1), (7, 1), (48, 1)]
    result = arrange(place(melody, 100), 100, bars=1, key="A", scale="dorian")
    assert (result["key"], result["scale"]) == ("A", "dorian")
    degrees = [degree for degree, _ in result["edits"]["theme.1"]]
    assert all(0 <= degree <= TOP_DEGREE for degree in degrees)
    assert all((9 + SCALES["dorian"][degree % 7]) % 12 == semitones % 12 for degree, (semitones, _) in zip(degrees, melody))

def test_silences_and_long_notes():
    """
    Test that a short breath belongs to the note before it, a longer one is a silence, and
    a note that goes on in the next bar plays again there.
    """
    beat = 0.5 # seconds
    notes = [HeardNote(0, 0.7 * beat, C4), HeardNote(beat, 1.9 * beat, C4 + 4), HeardNote(3 * beat, 6 * beat, C4 + 7)]
    bars = list(arrange(notes, 120, bars=2, key="C", scale="major")["edits"].values())
    assert [beats for _, beats in bars[0]] == [1, 1, 1, 1]
    assert bars[0][2][0] is None
    assert bars[1] == [(bars[0][3][0], 2), (None, 2)]

@pytest.mark.parametrize("options", [
    {"tempo": 20}, {"bars": 3}, {"beats_per_bar": 5}, {"key": "H"}, {"scale": "major_pentatonic"},
])
def test_wrong_options(options):
    """
    Test that an impossible option raises a clear ValueError.
    """
    with pytest.raises(ValueError, match=f"{next(iter(options))} must be"):
        arrange(place(ODE, 100), **{"tempo": 100, **options})

def test_recordings_without_a_melody():
    """
    Test that a recording that is not valid, too long or without notes says so.
    """
    noise = np.random.default_rng(1).normal(size=3 * RATE) * 0.1
    for recording, message in [
        (b"not a sound", "not a WAV file"),
        (to_wav(noise)[:30], "not a WAV file"),
        (to_wav(noise, width=1), "16 bits"),
        (to_wav(np.zeros(91 * RATE)), "at most 90 seconds"),
        (to_wav(np.zeros(2 * RATE)), "no clear notes"),
        (to_wav(np.zeros(0)), "no clear notes"),
        (to_wav(noise), "no clear notes"),
    ]:
        with pytest.raises(ValueError, match=message):
            hear(recording)
    with pytest.raises(ValueError, match="no notes"):
        arrange([], 120)
    with pytest.raises(ValueError, match="no notes"):
        arrange([HeardNote(100, 101, C4)], 120)

def test_stereo_recording():
    """
    Test that a recording with two channels gives the same notes.
    """
    notes = place(TWINKLE, 120)
    with wave.open(BytesIO(sing(notes))) as file:
        samples = np.frombuffer(file.readframes(file.getnframes()), "<i2") / 32767
    assert [note.pitch for note in hear(to_wav(np.repeat(samples, 2), channels=2))] == [note.pitch for note in notes]

def test_main_makes_a_song(tmp_path, capsys):
    """
    Test that the command line turns a recording into a song, and explains a wrong file.
    """
    (tmp_path / "hum.wav").write_bytes(sing(place(TWINKLE, 120)))
    output = tmp_path / "song.mid"
    main([str(tmp_path / "hum.wav"), "--tempo", "120", "--style", "calm", "--seed", "4", "--output", str(output)])
    assert "14 notes in C major" in capsys.readouterr().out
    assert output.exists()

    for wrong in (["missing.wav"], [str(output)], [str(tmp_path / "hum.wav"), "--output", "song.txt"]):
        with pytest.raises(SystemExit):
            main([*wrong, "--tempo", "120"])
