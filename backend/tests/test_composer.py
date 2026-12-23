import pytest

from app.composer import SECTION_BARS, compose_song
from app.notes import SEMITONES, note_name, note_to_frequency
from app.styles import STYLES
from app.theory import SCALES, scale_mode

SEEDS = range(20)

def _pitches(song, track):
    return [note.pitch for section in song.sections for note in section.tracks[track] if note.pitch]

def _semitones(pitches):
    """
    Convert note names to semitones above C0.
    """
    index = {note_name(i): i for i in range(120)}
    return [index[pitch] for pitch in pitches]

@pytest.mark.parametrize("style", STYLES)
@pytest.mark.parametrize("seconds", [None, 90])
def test_tracks_fill_their_section(style, seconds):
    """
    Test that every track lasts exactly as long as its section.
    """
    for seed in SEEDS:
        for section in compose_song(style, seconds=seconds, seed=seed).sections:
            for notes in section.tracks.values():
                assert sum(note.beats for note in notes) == section.beats

@pytest.mark.parametrize("style", STYLES)
@pytest.mark.parametrize("scale", SCALES)
def test_song_stays_in_key(style, scale):
    """
    Test that the lead only uses the scale, and the other tracks only its mode.
    """
    for seed in SEEDS:
        song = compose_song(style, scale=scale, seconds=60, seed=seed)
        key = SEMITONES.index(song.key)
        for track in ("lead", "harmony", "bass", "pad_1", "pad_2", "pad_3"):
            allowed = SCALES[scale if track == "lead" else scale_mode(scale)]
            assert {(note - key) % 12 for note in _semitones(_pitches(song, track))} <= set(allowed)

@pytest.mark.parametrize("style", STYLES)
def test_melody_moves_in_small_steps(style):
    """
    Test that most moves of the melody are small and few exceed an octave.
    """
    leaps = []
    for seed in SEEDS:
        notes = _semitones(_pitches(compose_song(style, seed=seed), "lead"))
        leaps += [abs(b - a) for a, b in zip(notes, notes[1:])]
    assert sum(leap <= 4 for leap in leaps) / len(leaps) > 0.5
    assert sum(leap > 12 for leap in leaps) / len(leaps) < 0.02

def test_loop_repeats_its_theme():
    """
    Test that a loop has 16 bars, brings its theme back and ends on the key note.
    """
    for seed in SEEDS:
        song = compose_song("adventure", seed=seed)
        theme, contrast, reprise = song.sections
        assert [len(section.chords) for section in song.sections] == [8, 4, 4]
        assert theme.chords[-4:] == reprise.chords
        assert theme.tracks["lead"][-len(reprise.tracks["lead"]):] == reprise.tracks["lead"]
        assert contrast.chords != theme.chords[:4]
        assert _pitches(song, "lead")[-1].rstrip("0123456789") == song.key

def test_full_piece_has_distinct_sections():
    """
    Test that a long piece returns to its theme between different episodes.
    """
    song = compose_song("ambient", seconds=300, seed=1)
    names = [section.name for section in song.sections]
    assert names[:4] == ["intro", "theme", "episode 1", "theme"]
    assert names[-1] == "ending"

    episodes = [section.tracks["lead"] for section in song.sections if section.name.startswith("episode")]
    assert len(episodes) >= 3
    assert all(a != b for i, a in enumerate(episodes) for b in episodes[i + 1:])

@pytest.mark.parametrize("style", STYLES)
@pytest.mark.parametrize("seconds", [120, 600])
def test_full_piece_length(style, seconds):
    """
    Test that a piece is within half a section of the requested length.
    """
    song = compose_song(style, seconds=seconds, seed=1)
    half_section = 4 * 4 * 60 / song.tempo
    assert abs(song.seconds - seconds) <= half_section

def test_chosen_sections():
    """
    Test that a piece has the chosen sections, and that the usual ones make the usual piece.
    """
    song = compose_song("battle", sections=["episode-2", "theme", "intro", "theme"], seed=5)
    assert [section.name for section in song.sections] == ["episode 2", "theme", "intro", "theme"]
    assert [len(section.chords) for section in song.sections] == [SECTION_BARS[kind] for kind in ("episode", "theme", "intro", "theme")]
    assert song.is_loop

    piece = compose_song("battle", seconds=60, seed=5)
    names = [section.name.replace(" ", "-") for section in piece.sections]
    assert compose_song("battle", sections=names, seed=5) == piece
    assert not piece.is_loop

def test_sections_keep_their_music():
    """
    Test that a section sounds the same when others are added, moved or removed.
    """
    whole = compose_song("calm", sections=["intro", "theme", "episode-1", "theme", "episode-2", "ending"], seed=5)
    intro, theme, first, varied, second, ending = whole.sections
    other = compose_song("calm", sections=["episode-2", "theme", "episode-3", "episode-1", "theme", "episode-2"], seed=5)
    assert other.sections == [second, theme, other.sections[2], first, varied, second]
    assert compose_song("calm", sections=["ending"], seed=5).sections == [ending]
    assert compose_song("calm", seed=5).sections[0].tracks["lead"] == theme.tracks["lead"]

@pytest.mark.parametrize("sections", [
    [], ["solo"], ["episode"], ["episode-0"], ["Theme"], ["ending", "theme"], ["ending", "ending"], ["theme"] * 100,
])
def test_wrong_sections(sections):
    """
    Test that sections that cannot make a piece raise a clear ValueError.
    """
    with pytest.raises(ValueError, match="sections must"):
        compose_song(sections=sections, seed=1)

def test_drums_follow_the_song():
    """
    Test that drums wait for the theme and stop on the last chord, and that ambient has none.
    """
    song = compose_song("adventure", seconds=60, seed=1)
    assert "kick" not in song.sections[0].tracks
    assert "kick" in song.sections[1].tracks
    assert song.sections[-1].tracks["kick"][-1].pitch is None
    assert not any("kick" in section.tracks for section in compose_song("ambient", seed=1).sections)

def test_seed_repeats_the_song():
    """
    Test that a seed always gives the same song, and other seeds give others.
    """
    assert compose_song("battle", seconds=60, seed=5) == compose_song("battle", seconds=60, seed=5)
    assert compose_song("battle", seed=5) != compose_song("battle", seed=6)

    song = compose_song("battle")
    assert compose_song("battle", seed=song.seed) == song

def test_tempo_keeps_the_melody():
    """
    Test that changing the tempo does not change the notes.
    """
    song = compose_song("calm", seed=5)
    faster = compose_song("calm", seed=5, tempo=200)
    assert faster.tempo == 200
    assert faster.sections == song.sections

def test_key_transposes_the_melody():
    """
    Test that changing the key moves every note by the same distance.
    """
    low = _semitones(_pitches(compose_song("calm", seed=5, key="A"), "lead"))
    high = _semitones(_pitches(compose_song("calm", seed=5, key="C"), "lead"))
    assert {b - a for a, b in zip(low, high, strict=True)} == {3}

def test_notes_can_be_played():
    """
    Test that every note of a song has a frequency.
    """
    song = compose_song("victory", seconds=60, seed=1)
    for track in ("lead", "harmony", "bass"):
        assert all(note_to_frequency(pitch) > 0 for pitch in _pitches(song, track))

@pytest.mark.parametrize("options", [
    {"tempo": 0}, {"tempo": 500}, {"seconds": 5}, {"seconds": 5000}, {"seed": -1}, {"seed": 2 ** 31},
    {"style": "loud"}, {"key": "H"}, {"scale": "loud"}, {"sections": ["theme"], "seconds": 60},
])
def test_wrong_options(options):
    """
    Test that an unknown or impossible option raises a clear ValueError.
    """
    with pytest.raises(ValueError, match=f"{next(iter(options))} must"):
        compose_song(**options)
