import io
from zipfile import ZipFile

import numpy as np
import pytest
import soundfile
from mido import MidiFile
from scipy.io import wavfile

from app.composer import compose_song
from app.export import SOUNDS, mute, save_song
from app.synth import SAMPLE_RATE

@pytest.mark.parametrize("sound, channels", [
    ("8bit", 1), ("console", 1), ("handheld", 2), ("computer", 1), ("arcade", 1), ("16bit", 2), ("modern", 2),
])
def test_save_song(tmp_path, sound, channels):
    """
    Test that a loop is saved as a 16-bit file as long as its sections.
    """
    song = compose_song("victory", seed=3)
    save_song(song, tmp_path / "output" / "song.wav", sound)

    rate, samples = wavfile.read(tmp_path / "output" / "song.wav")
    assert rate == SAMPLE_RATE
    assert samples.dtype == np.int16
    assert samples.reshape(len(samples), -1).shape[1] == channels
    assert len(samples) / rate == pytest.approx(song.seconds, abs=0.01)
    assert np.abs(samples).max() > 5000

@pytest.mark.parametrize("sound", ["8bit", "modern"])
@pytest.mark.parametrize("extension, audio_format", [("ogg", "OGG"), ("mp3", "MP3")])
def test_compressed_song_sounds_like_the_wav(tmp_path, sound, extension, audio_format):
    """
    Test that a compressed song is much smaller, but keeps the exact length and nearly the same sound.
    """
    song = compose_song("victory", seed=3)
    small, large = tmp_path / f"song.{extension}", tmp_path / "song.wav"
    save_song(song, small, sound)
    save_song(song, large, sound)
    assert soundfile.info(small).format == audio_format
    assert small.stat().st_size < large.stat().st_size / 3

    heard, _ = soundfile.read(small)
    original, _ = soundfile.read(large)
    assert heard.shape == original.shape # any extra silence would be heard in a loop
    assert (heard - original).std() < 0.15 * original.std()

@pytest.mark.parametrize("seconds", [None, 60])
@pytest.mark.parametrize("sound, parts", [
    ("8bit", ["lead", "harmony", "bass"]),
    ("console", ["lead", "harmony", "bass", "drums"]),
    ("handheld", ["lead", "harmony", "bass", "drums"]),
    ("computer", ["lead", "harmony", "bass", "pads", "drums"]),
    ("arcade", ["lead", "harmony", "bass", "pads", "drums"]),
    ("16bit", ["lead", "harmony", "bass", "pads", "drums"]),
    ("modern", ["lead", "harmony", "bass", "pads", "drums"]),
])
def test_separate_tracks_add_up_to_the_song(tmp_path, sound, parts, seconds):
    """
    Test that the instruments, played together, sound like the whole song.
    """
    song = compose_song("victory", seconds=seconds, seed=3)
    save_song(song, tmp_path / "song.wav", sound)
    save_song(song, tmp_path / "song.zip", sound)

    with ZipFile(tmp_path / "song.zip") as archive:
        assert archive.namelist() == [f"{part}.wav" for part in parts]
        tracks = [wavfile.read(io.BytesIO(archive.read(name)))[1] for name in archive.namelist()]
    whole = wavfile.read(tmp_path / "song.wav")[1].astype(float)
    assert {track.shape for track in tracks} == {whole.shape}
    assert all(np.abs(track).max() > 500 for track in tracks)

    # They are not identical, because the whole song rounds off its loud peaks.
    difference = np.sum(tracks, axis=0, dtype=float) - whole
    assert difference.std() < 0.25 * whole.std()

def test_midi_has_the_instruments_of_the_sound(tmp_path):
    """
    Test that the MIDI file only has the instruments that are heard in the song.
    """
    save_song(compose_song("victory", seed=3), tmp_path / "song.mid", "8bit")
    assert [track.name for track in MidiFile(tmp_path / "song.mid").tracks[1:]] == ["lead", "harmony", "bass"]

def test_sounds_only_list_real_tracks():
    """
    Test that every track that a sound plays exists in a song with drums.
    """
    tracks = compose_song("battle", seed=1).sections[0].tracks
    for sound in SOUNDS.values():
        assert set(sound.tracks) <= set(tracks)

def test_muted_instruments_are_not_heard(tmp_path):
    """
    Test that muting leaves the other instruments as they were.
    """
    song = compose_song("victory", seed=3)
    save_song(song, tmp_path / "all.zip", "console")
    save_song(mute(song, ["lead", "drums"], "console"), tmp_path / "muted.zip", "console")
    with ZipFile(tmp_path / "all.zip") as everything, ZipFile(tmp_path / "muted.zip") as muted:
        assert muted.namelist() == ["harmony.wav", "bass.wav"]
        assert all(muted.read(name) == everything.read(name) for name in muted.namelist())

@pytest.mark.parametrize("instruments, style, sound", [
    (["piano"], "victory", "modern"),
    (["lead", "harmony", "bass"], "victory", "8bit"), # which has no pads or drums
    (["lead", "harmony", "bass"], "ambient", "console"), # a style without drums
])
def test_mute_leaves_something_to_play(instruments, style, sound):
    """
    Test that a silent song or an unknown instrument gives a clear error.
    """
    with pytest.raises(ValueError, match="mute must"):
        mute(compose_song(style, seed=3), instruments, sound)
