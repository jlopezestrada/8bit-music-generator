"""
MIDI files: the notes of a song, without its sound, to edit it in other music software.
"""
from dataclasses import dataclass

from mido import Message, MetaMessage, MidiFile, MidiTrack, bpm2tempo

from app.notes import note_index
from app.song import Song
from app.theory import is_minor, scale_mode

TICKS_PER_BEAT = 480
C0 = 12 # number of the note C0 in MIDI

@dataclass(frozen=True)
class Voice:
    """
    How other software plays an instrument at first. Programs are those of General MIDI.
    """
    channel: int
    program: int
    velocity: int

VOICES = {
    "lead": Voice(channel=0, program=80, velocity=100), # square lead
    "harmony": Voice(channel=1, program=81, velocity=70), # saw lead
    "bass": Voice(channel=2, program=38, velocity=90), # synth bass
    "pads": Voice(channel=3, program=89, velocity=55), # warm pad
    "drums": Voice(channel=9, program=0, velocity=85), # channel 9 is always a drum kit
}

# MIDI has no name for these major keys, so they use the flat with the same sound.
FLAT_KEYS = {"D#": "Eb", "G#": "Ab", "A#": "Bb"}

def song_to_midi(song: Song) -> MidiFile:
    """
    Write a song as MIDI, with one track per instrument and a marker for each section.

    Args:
        song (Song): Song to write.

    Returns:
        MidiFile: The MIDI file, not saved yet.
    """
    file = MidiFile(ticks_per_beat=TICKS_PER_BEAT)
    file.tracks.append(_song_track(song))
    for name, part in song.parts().items():
        file.tracks.append(_part_track(name, part, song.levels.get(name, 1)))
    return file

def _song_track(song: Song) -> MidiTrack:
    """
    Write the track with the tempo, key and sections, which has no notes.
    """
    if is_minor(scale_mode(song.scale)):
        key = song.key + "m"
    else:
        key = FLAT_KEYS.get(song.key, song.key)

    events = [
        (0, MetaMessage("set_tempo", tempo=bpm2tempo(song.tempo))),
        (0, time_signature(song.sections[0].beats_per_bar)),
        (0, MetaMessage("key_signature", key=key)),
    ]
    start = 0
    for section in song.sections:
        events.append((start, MetaMessage("marker", text=section.name)))
        start += round(section.beats * TICKS_PER_BEAT)
        if song.loop_from and section is song.sections[song.loop_from - 1]: # as some game engines look for it
            events.append((start, MetaMessage("marker", text="loopStart")))
    if song.loop_from:
        events.append((start, MetaMessage("marker", text="loopEnd")))
    return _track(f"{song.style} {song.seed}", events, length=start)

def time_signature(beats: float) -> MetaMessage:
    """
    Write the beats of each bar, such as 4/4, or 7/8 for three beats and a half.
    """
    denominator = 4
    while beats % 1 and denominator < 64:
        beats, denominator = beats * 2, denominator * 2
    return MetaMessage("time_signature", numerator=round(beats), denominator=denominator)

def _part_track(name: str, part: Song, level: float) -> MidiTrack:
    """
    Write the notes of one instrument, with its volume.
    """
    voice = VOICES[name]
    velocity = min(127, max(1, round(voice.velocity * level)))
    events = [(0, Message("program_change", channel=voice.channel, program=voice.program))]
    start = 0
    for section in part.sections:
        for track in section.tracks:
            for offset, pitch, ticks in section.timeline(track, TICKS_PER_BEAT):
                note = {"channel": voice.channel, "note": note_index(pitch) + C0}
                events.append((start + offset, Message("note_on", velocity=velocity, **note)))
                events.append((start + offset + ticks, Message("note_off", **note)))
        start += round(section.beats * TICKS_PER_BEAT)

    # A note must stop before the next one starts, or the next one would be cut.
    events.sort(key=lambda event: (event[0], event[1].type == "note_on"))
    return _track(name, events, length=start)

def _track(name: str, events: list, length: int) -> MidiTrack:
    """
    Make a track from (tick, message) pairs in order. It ends with the last bar, so that loops repeat on time.
    """
    track = MidiTrack([MetaMessage("track_name", name=name)])
    now = 0
    for tick, message in [*events, (length, MetaMessage("end_of_track"))]:
        track.append(message.copy(time=tick - now))
        now = tick
    return track
