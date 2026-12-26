import numpy as np
import pytest

from app.composer import compose_song, compose_versions
from app.export import SOUNDS
from app.midi import song_to_midi
from app.song import Note, Section, Song
from app.styles import STYLES
from app.theory import chord_tones, scale_mode

def _rhythm(song):
    return [[(note.pitch is None, note.beats) for note in section.tracks["lead"]] for section in song.sections]

@pytest.mark.parametrize("style", STYLES)
def test_chosen_chords(style):
    """
    Test that the theme plays the chosen chords, and that the rest of the song stays the same.
    """
    chords = [1, 4, 6, 5, 1, 3, 5, 1]
    options = {"style": style, "seconds": 90, "seed": 3}
    song, other = compose_song(**options), compose_song(**options, chords=chords)
    names = [other.scale_chords[degree - 1] for degree in chords]
    for before, after in zip(song.sections, other.sections):
        if after.name == "theme":
            assert after.chords == names
        elif after.name.startswith("episode"):
            assert after == before
    assert other.sections[0].chords == names[:4] # the intro
    assert other.sections[-1].chords == names[4:] # the ending
    assert _rhythm(other) == _rhythm(song)

def test_the_melody_fits_the_chosen_chords():
    """
    Test that the notes on the first beat of each bar belong to its chord.
    """
    chords = [6, 2, 3, 4]
    song = compose_song("adventure", key="C", seed=8, chords=chords)
    theme = song.sections[0]
    assert theme.chords == ["Am", "Dm", "Em", "F", "Am", "Dm", "G", "C"] # with the usual end
    names = "C C# D D# E F F# G G# A A# B".split()
    beat = 0
    for note in theme.tracks["lead"]:
        if beat % 4 == 0 and note.pitch:
            degree = [*chords, 6, 2, 5, 1][int(beat // 4)]
            assert names.index(note.pitch[:-1]) in {tone % 12 for tone in chord_tones(scale_mode(song.scale), degree)}
        beat += note.beats

def test_chords_of_a_seed_are_its_own():
    """
    Test that choosing the chords that a song already has changes nothing.
    """
    song = compose_song("calm", seed=11)
    chords = [song.scale_chords.index(chord) + 1 for chord in song.sections[0].chords]
    assert compose_song("calm", seed=11, chords=chords) == song

def test_swing():
    """
    Test that the second half of each beat comes later, and that nothing else moves.
    """
    notes = [Note("C4", 0.5), Note("D4", 0.5), Note(None, 0.25), Note("E4", 0.25), Note("F4", 1.5), Note("G4", 1)]
    section = Section("test", ["C"], {"lead": notes})
    section.swing = 1
    played = list(section.played("lead"))
    assert [pitch for _, pitch, _ in played] == ["C4", "D4", "E4", "F4", "G4"]
    assert [start for start, _, _ in played] == pytest.approx([0, 2 / 3, 4 / 3, 5 / 3, 3])
    assert [beats for _, _, beats in played] == pytest.approx([2 / 3, 1 / 3, 1 / 3, 4 / 3, 1])

@pytest.mark.parametrize("sound", SOUNDS)
def test_swing_and_levels_in_every_sound(sound):
    """
    Test that a song with swing is as long as without it, and that instruments can be louder or softer.
    """
    options = {"style": "playful", "tempo": 200, "seed": 4}
    song, swung = compose_song(**options), compose_song(**options, swing=60)

    def render(of):
        return np.concatenate(list(SOUNDS[sound].render(of)))

    samples = render(song)
    assert render(swung).shape == samples.shape
    assert not np.array_equal(render(swung), samples)

    loudness = {
        level: render(compose_song(**options, levels={"lead": level}).only(["lead"])).std() for level in (50, 100, 200)
    }
    assert loudness[50] == pytest.approx(loudness[100] / 2, rel=0.1)
    assert 1.5 * loudness[100] < loudness[200] < 2.1 * loudness[100]
    loudest = render(compose_song(**options, levels={part: 200 for part in song.parts()}))
    assert np.abs(loudest).max() < 1

def test_levels_in_midi():
    """
    Test that the volume of an instrument is also in its MIDI notes.
    """
    song = compose_song("battle", seed=1, levels={"bass": 50, "lead": 200, "drums": 100})
    assert song.levels == {"bass": 0.5, "lead": 2}
    velocities = {
        track.name: {message.velocity for message in track if message.type == "note_on"} for track in song_to_midi(song).tracks
    }
    assert (velocities["lead"], velocities["bass"], velocities["drums"]) == ({127}, {45}, {85})

def test_older_songs_can_be_read():
    """
    Test that a song that was saved without swing or volumes still opens.
    """
    section = {"name": "theme", "chords": ["C"], "tracks": {"lead": [{"pitch": "C4", "beats": 4}]}}
    song = Song.from_dict({"style": "calm", "key": "C", "scale": "major", "tempo": 90, "seed": 1, "sections": [section]})
    assert (song.sections[0].swing, song.level("lead"), song.sections[0].beats) == (0, 1, 4)

def test_versions_keep_the_arrangement():
    """
    Test that the versions of a song also have its chords, swing and volumes.
    """
    versions = compose_versions("adventure", seed=2, chords=[1, 4, 5, 1], swing=50, levels={"bass": 120})
    assert {song.sections[0].swing for song in versions.values()} == {0.5}
    assert all(song.levels == {"bass": 1.2} for song in versions.values())
    assert versions["victory"].sections[0].chords[:4] == [versions["victory"].scale_chords[i] for i in (0, 3, 4, 0)]

@pytest.mark.parametrize("options, message", [
    ({"chords": [1, 2, 3]}, "chords must be 4 or 8"), ({"chords": [1, 2, 3, 8]}, "chords must be"), ({"chords": []}, "chords must be"),
    ({"swing": 101}, "swing must be"), ({"levels": {"bass": 5}}, "levels must be"), ({"levels": {"piano": 50}}, "levels must be"),
])
def test_wrong_options(options, message):
    """
    Test that the errors say what is allowed.
    """
    with pytest.raises(ValueError, match=message):
        compose_song(**options)
