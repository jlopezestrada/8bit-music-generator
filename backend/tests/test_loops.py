import struct
import wave
from io import BytesIO
from zipfile import ZipFile

import numpy as np
import pytest
import soundfile
from mido import MidiFile

from app.composer import compose_song
from app.export import SOUNDS, write_audio, write_midi, write_tracks
from app.loops import loop_points, mark_ogg
from app.song import Song
from app.synth import SAMPLE_RATE

SECTIONS = ["intro", "theme", "episode-1"]

def make(sound: str, extension: str = ".wav", **options) -> tuple[Song, bytes]:
    song = compose_song(**{"style": "battle", "seed": 3, "sections": SECTIONS, "intro_once": True, **options})
    file = BytesIO()
    write_audio(song, file, sound, extension)
    return song, file.getvalue()

def read_loop(contents: bytes) -> tuple[int, int]:
    """
    Get the loop that a WAV file has in its smpl part.
    """
    place = contents.rindex(b"smpl")
    assert struct.unpack_from("<I", contents, 4)[0] == len(contents) - 8
    assert struct.unpack_from("<I", contents, place + 4)[0] == len(contents) - place - 8
    start, last = struct.unpack_from("<2I", contents, place + 8 + 9 * 4 + 2 * 4)
    return start, last + 1

@pytest.mark.parametrize("sound", SOUNDS)
@pytest.mark.parametrize("options", [{}, {"style": "waltz", "tempo": 240}])
def test_intro_plays_once_without_a_gap(sound, options):
    """
    Test that the sound right before the end is the same as right before the point where it
    goes back, so that nobody can hear the jump.
    """
    song, contents = make(sound, **options)
    samples, _ = soundfile.read(BytesIO(contents), always_2d=True)
    start, end = loop_points(song)
    assert len(samples) == end
    assert read_loop(contents) == (start, end)
    assert samples[start - 5000:start] == pytest.approx(samples[end - 5000:end], abs=1e-3)

    # What repeats lasts as long as the sections after the intro.
    beats = sum(section.beats for section in song.sections[1:])
    assert (end - start) / SAMPLE_RATE == pytest.approx(beats * 60 / song.tempo, abs=1e-3)
    assert start > round(song.sections[0].beats * SAMPLE_RATE * 60 / song.tempo)

def test_normal_loops_and_pieces():
    """
    Test that a normal loop repeats from the start and only says so in its WAV file, and
    that a piece with an ending does not repeat.
    """
    loop, contents = make("console", sections=None, intro_once=False)
    with wave.open(BytesIO(contents)) as file:
        length = file.getnframes()
    assert read_loop(contents) == loop_points(loop) == (0, length)

    piece, contents = make("console", sections=[*SECTIONS, "ending"], intro_once=False)
    assert loop_points(piece) is None
    assert b"smpl" not in contents

def test_ogg_says_where_the_loop_starts():
    """
    Test that the OGG file has the comments, and the same sound as without them.
    """
    song, contents = make("handheld", ".ogg")
    start, end = loop_points(song)
    assert f"LOOPSTART={start}".encode() in contents
    assert f"LOOPLENGTH={end - start}".encode() in contents
    samples, _ = soundfile.read(BytesIO(contents))
    assert len(samples) == end

    # Marking it a second time gives another valid file, with more pages if they do not fit.
    again, _ = soundfile.read(BytesIO(mark_ogg(contents, start, end)))
    assert np.array_equal(samples, again)

def test_long_comments_move_the_pages():
    """
    Test that a file whose comments need one more page still plays the same.
    """
    file = BytesIO()
    with soundfile.SoundFile(file, "w", SAMPLE_RATE, 1, format="OGG") as output:
        output.comment = "x" * 61330 # with the setup, nearly a whole page
        output.write(np.sin(np.arange(SAMPLE_RATE) / 20) / 2)
    marked = mark_ogg(file.getvalue(), 0, SAMPLE_RATE)
    assert marked.count(b"OggS") == file.getvalue().count(b"OggS") + 1

    file.seek(0)
    assert np.array_equal(soundfile.read(file)[0], soundfile.read(BytesIO(marked))[0])

def test_midi_and_tracks():
    """
    Test that the MIDI file marks the loop, and that every instrument has the same one.
    """
    song, _ = make("console")
    file = BytesIO()
    write_midi(song, file, "console")
    file.seek(0)
    markers, time = {}, 0
    for message in MidiFile(file=file).tracks[0]:
        time += message.time
        if message.type == "marker":
            markers.setdefault(message.text, time)
    assert markers["loopStart"] == markers["theme"] > 0
    assert markers["loopEnd"] == time

    file = BytesIO()
    write_tracks(song, file, "console")
    with ZipFile(file) as archive:
        loops = {read_loop(archive.read(name)) for name in archive.namelist()}
    assert loops == {loop_points(song)}

@pytest.mark.parametrize("sections", [None, ["intro"], ["theme", "episode-1"], ["intro", "theme", "ending"]])
def test_intro_once_needs_an_intro_and_a_loop(sections):
    """
    Test that other pieces raise a clear ValueError.
    """
    with pytest.raises(ValueError, match="intro_once must be"):
        compose_song(sections=sections, intro_once=True)
