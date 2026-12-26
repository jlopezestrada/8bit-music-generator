"""
The arcade sound: the console sound with tricks that games used to make it fuller.

The lead slides into its long notes and has an echo, and the chords are played as fast
arpeggios. The echo and the chords take two more pulse channels, which some cartridges
added to the console. See https://www.nesdev.org/wiki/MMC5_audio.
"""
from collections.abc import Callable, Iterator
from functools import cache

import numpy as np

from app.console import TICK, VOLUMES, mix_tracks, play_note, pulse, volume_steps
from app.notes import note_to_frequency
from app.oscillator import play_table, wave_table
from app.song import PARTS, Section, Song
from app.synth import SAMPLE_RATE

CHORD = PARTS["pads"]
TRACKS = (*VOLUMES, *CHORD)

SLIDE_BEATS = 1.5 # shortest note that the lead slides into

ECHO_BEATS = 0.75
ECHO_VOLUME = 0.35

CHORD_VOLUME = 0.2
CHORD_DUTY = 0.5
CHORD_BEATS = 2 # beats before the chord is played again
CHORD_ENVELOPE = (10, 10, 9, 9, 8, 8, 7, 7, 6, 6, 5, 5, 5, 4, 4, 4, 3)
ARPEGGIO_TICKS = 2 # how long each note of the chord plays, too short to hear it alone

def render_arcade(song: Song) -> Iterator[np.ndarray]:
    """
    Render a song with the arcade sound, one section at a time.

    Args:
        song (Song): Song to render.

    Yields:
        np.ndarray: Mono samples from -1 to 1, with shape (samples, 1).
    """
    samples_per_beat = SAMPLE_RATE * 60 / song.tempo
    echo_delay = round(ECHO_BEATS * samples_per_beat)
    note, chord = cache(play_note), cache(_chord) # songs repeat many notes, so each one is made only once
    others = {track: volume * song.level(track) for track, volume in VOLUMES.items() if track != "lead"}
    lead_volume, chord_volume = VOLUMES["lead"] * song.level("lead"), CHORD_VOLUME * song.level(CHORD[0])

    # The echo of a section ends in the next one, and that of a loop goes back to its start.
    lead = np.zeros(echo_delay)
    if song.is_loop:
        lead = _lead(song.sections[-1], samples_per_beat, note, lead_volume)

    for section in song.sections:
        previous, lead = lead, _lead(section, samples_per_beat, note, lead_volume)
        mix = lead + mix_tracks(section, others, samples_per_beat, note)
        mix += ECHO_VOLUME * np.concatenate([previous[-echo_delay:], lead[:-echo_delay]])

        voices = [section.timeline(track, samples_per_beat) for track in CHORD]
        for notes in zip(*voices):
            start, _, samples = notes[0]
            wave = chord(tuple(pitch for _, pitch, _ in notes), samples, round(CHORD_BEATS * samples_per_beat))
            mix[start:start + samples] += chord_volume * wave[:len(mix) - start]
        yield np.tanh(mix)[:, np.newaxis] # rounds off loud peaks, so they never distort harshly

def _lead(section: Section, samples_per_beat: float, note: Callable, volume: float) -> np.ndarray:
    """
    Play the lead of a section, sliding into each long note from the note right before it.
    """
    mix = np.zeros(round(section.beats * samples_per_beat))
    last_pitch, last_end = None, 0
    for start, pitch, samples in section.timeline("lead", samples_per_beat):
        follows = start - last_end <= 1 # rounding can leave a sample between them
        slides = follows and samples >= SLIDE_BEATS * samples_per_beat - 1
        wave = note("lead", pitch, samples, last_pitch if slides else None)[:len(mix) - start]
        mix[start:start + len(wave)] = volume * wave
        last_pitch, last_end = pitch, start + samples
    return mix

def _chord(pitches: tuple, samples: int, repeat: int) -> np.ndarray:
    """
    Play a chord on a single channel, by changing its note many times a second.

    Args:
        pitches (tuple): Notes of the chord.
        samples (int): Length of the chord.
        repeat (int): Samples before the chord is played again.
    """
    frequencies = np.array([note_to_frequency(pitch) for pitch in pitches])
    turns = np.arange(samples) // (ARPEGGIO_TICKS * TICK) % len(frequencies)
    cycles = np.cumsum(frequencies[turns]) / SAMPLE_RATE
    wave = play_table(wave_table(pulse(CHORD_DUTY), frequencies.max()), cycles)
    for start in range(0, samples, repeat):
        part = wave[start:start + repeat]
        part *= volume_steps(CHORD_ENVELOPE, len(part))
    return wave
