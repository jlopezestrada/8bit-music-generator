import pytest

from app.composer import SECTION_BARS, compose_song, compose_versions
from app.notes import SEMITONES, note_name, note_to_frequency
from app.song import Note
from app.styles import STYLES
from app.theory import SCALES, scale_mode

SEEDS = range(20)

def _pitches(song, track):
    return [note.pitch for section in song.sections for note in section.tracks[track] if note.pitch]

def _lead_bars(song):
    """
    Get the names and notes of every bar of the melody, in order.
    """
    bars = []
    for section in song.sections:
        beat = 0
        for note in section.tracks.get("lead", []) if section.lead_bars else []:
            if beat % section.beats_per_bar == 0:
                bars.append((section.lead_bars[int(beat // section.beats_per_bar)], []))
            bars[-1][1].append(note)
            beat += note.beats
    return bars

def _places(song):
    """
    Get the melody as places in the scale of the song and beats.
    """
    return [
        (note.pitch and song.lead_scale.index(note.pitch), note.beats)
        for section in song.sections for note in section.tracks["lead"]
    ]

def _names(song):
    """
    Get the sections of a song as options of compose_song.
    """
    return [section.name.replace(" ", "-") for section in song.sections]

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
    assert compose_song("battle", sections=_names(piece), seed=5) == piece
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

@pytest.mark.parametrize("style", STYLES)
def test_versions_share_the_melody(style):
    """
    Test that the versions of a song have the same key and the same places of their scale as
    notes, and also the same rhythm if their bars are as long.
    """
    for seed in SEEDS:
        original = compose_song(style, seconds=60, seed=seed)
        for name, version in compose_versions(style, sections=_names(original), seed=seed).items():
            assert (version.style, version.key) == (name, original.key)
            assert scale_mode(version.scale) == scale_mode(STYLES[name].scale)
            assert STYLES[name].tempo[0] <= version.tempo <= STYLES[name].tempo[1]

            if STYLES[name].beats_per_bar == STYLES[style].beats_per_bar:
                assert _places(version) == _places(original)
            else:
                assert [place for place, _ in _places(version)] == [place for place, _ in _places(original)]
                assert version.sections[0].beats / STYLES[name].beats_per_bar == original.sections[0].beats / STYLES[style].beats_per_bar

@pytest.mark.parametrize("melody", STYLES)
@pytest.mark.parametrize("style", STYLES)
def test_versions_fit_their_scale(style, melody):
    """
    Test that every note of a version is in its scale, and that no chord is tense.
    """
    for seed in SEEDS:
        song = compose_song(style, melody=melody, seconds=60, seed=seed)
        allowed = {(SEMITONES.index(song.key) + tone) % 12 for tone in SCALES[scale_mode(song.scale)]}
        for track in ("lead", "harmony", "bass", "pad_1", "pad_2", "pad_3"):
            assert {pitch % 12 for pitch in _semitones(_pitches(song, track))} <= allowed
        assert not any(chord.endswith(("dim", "aug")) for section in song.sections for chord in section.chords)

def test_version_in_its_own_style():
    """
    Test that a version in the style of the melody is the original song, and that a scale
    applies to every version.
    """
    assert compose_song("calm", melody="calm", seed=5) == compose_song("calm", seed=5)
    versions = compose_versions("calm", scale="minor", seed=5)
    assert versions["calm"] == compose_song("calm", scale="minor", seed=5)
    assert {song.scale for song in versions.values()} == {"minor"}
    assert versions["battle"].melody == "calm"

@pytest.mark.parametrize("style", STYLES)
@pytest.mark.parametrize("seconds", [None, 90])
def test_song_describes_its_melody(style, seconds):
    """
    Test that writing the melody again from the names of its bars and from its scale gives
    the same song.
    """
    for seed in SEEDS:
        song = compose_song(style, seconds=seconds, seed=seed)
        edits = {
            name: [(note.pitch and song.lead_scale.index(note.pitch), note.beats) for note in notes]
            for name, notes in _lead_bars(song)
        }
        assert compose_song(style, seconds=seconds, seed=seed, edits=edits) == song

@pytest.mark.parametrize("sections", [None, ["intro", "theme", "episode-1", "theme", "ending"]])
def test_edit_the_theme(sections):
    """
    Test that a change to the theme applies each time that it returns, and changes nothing else.
    """
    options = {"style": "calm", "key": "C", "sections": sections, "seed": 5}
    original = compose_song(**options)
    song = compose_song(**options, edits={"theme.7": [(7, 1), (None, 0.5), (14, 2.5)]})
    changed = [name for name, notes in _lead_bars(song) if notes == [Note("C5", 1), Note(None, 0.5), Note("C6", 2.5)]]
    assert changed == (["theme.7", "theme.7"] if sections is None else ["theme.7", "theme-2.7", "theme.7"])

    for (name, before), (_, after) in zip(_lead_bars(original), _lead_bars(song), strict=True):
        assert name in changed or before == after
    for before, after in zip(original.sections, song.sections, strict=True):
        assert {**before.tracks, "lead": None} == {**after.tracks, "lead": None}

def test_edit_one_return_of_the_theme():
    """
    Test that a bar with its own change does not follow the theme.
    """
    edits = {"theme.1": [(0, 4)], "theme-2.1": [(1, 4)], "episode-1.1": [(2, 4)]}
    song = compose_song(key="C", scale="major", sections=["theme", "episode-1", "theme", "theme"], seed=5, edits=edits)
    first_bars = {name: notes for name, notes in _lead_bars(song) if name.endswith(".1")}
    assert first_bars == {
        "theme.1": [Note("C4", 4)], "episode-1.1": [Note("E4", 4)], "theme-2.1": [Note("D4", 4)], "theme-3.1": [Note("C4", 4)]
    }

def test_edits_apply_to_every_version():
    """
    Test that a change is in the versions of a song too, in their own scale.
    """
    versions = compose_versions("calm", key="C", seed=5, edits={"theme.1": [(9, 4)]})
    for song in versions.values():
        assert _lead_bars(song)[0] == ("theme.1", [Note(song.lead_scale[9], song.sections[0].beats_per_bar)])

@pytest.mark.parametrize("edits", [
    {"intro.1": [(7, 4)]}, {"theme-1.1": [(7, 4)]}, {"theme.9": [(7, 4)]}, {"theme": [(7, 4)]},
    {"theme.1": [(15, 4)]}, {"theme.1": [(-1, 4)]}, {"theme.1": [(7, 2)]}, {"theme.1": []}, {"theme.1": [(7, 0), (7, 4)]},
    {"theme.1": [(7, 3.9), (7, 0.1)]}, {"theme.1": [(7, 5), (7, -1)]}, {"theme.1": [(7, None)]},
])
def test_wrong_edits(edits):
    """
    Test that changes that a melody cannot have raise a clear ValueError.
    """
    with pytest.raises(ValueError, match="edits must"):
        compose_song(seed=1, edits=edits)

def test_bars_of_three_beats():
    """
    Test that a waltz has three beats in each bar of every track, and that the melody of
    another style fits in them: the second half of each of its bars goes twice as fast.
    """
    song = compose_song("waltz", seconds=60, seed=5)
    assert 50 < song.seconds < 70
    for section in song.sections:
        assert section.beats == 3 * len(section.chords)
        assert all(sum(note.beats for note in notes) == section.beats for notes in section.tracks.values())

    edits = {"theme.1": [(7, 1), (8, 0.5), (9, 0.5), (10, 1), (11, 1)]}
    options = {"melody": "adventure", "seed": 5, "edits": edits}
    assert [note.beats for note in compose_song("waltz", **options).sections[0].tracks["lead"][:5]] == [1, 0.5, 0.5, 0.5, 0.5]
    edits = {"theme.1": [(7, 1), (8, 1), (9, 0.5), (10, 0.5)]}
    options = {"melody": "waltz", "seed": 5, "edits": edits}
    assert [note.beats for note in compose_song("adventure", **options).sections[0].tracks["lead"][:4]] == [2, 1, 0.5, 0.5]

def test_styles_have_their_own_swing():
    """
    Test that jazz has swing, unless another one is chosen.
    """
    assert compose_song("jazz", seed=1).sections[0].swing == 1
    assert compose_song("jazz", seed=1, swing=0).sections[0].swing == 0
    assert compose_song("calm", seed=1).sections[0].swing == 0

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
    {"style": "loud"}, {"key": "H"}, {"scale": "loud"}, {"melody": "loud"}, {"sections": ["theme"], "seconds": 60},
])
def test_wrong_options(options):
    """
    Test that an unknown or impossible option raises a clear ValueError.
    """
    with pytest.raises(ValueError, match=f"{next(iter(options))} must"):
        compose_song(**options)
