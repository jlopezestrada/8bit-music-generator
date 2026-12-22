"""
Live playback through the sound card.

This is the only module that needs sounddevice and the PortAudio system library,
so import it only where sound is actually played.
"""
import sounddevice as sd

from app.synth import SAMPLE_RATE, generate_wave, render_melody

def play_note(frequency: float, duration: float, volume: float = 0.04):
    """
    Play a note with the given frequency and duration.

    Args:
        frequency (float): Frequency of the note in Hz.
        duration (float): Duration of the note in seconds.
        volume (float): Volume of the note (0.0 to 1.0).
    """
    wave = generate_wave(frequency, duration, volume)
    sd.play(wave, samplerate=SAMPLE_RATE)
    sd.wait()

def play_melody(melody: list, volume: float = 0.04):
    """
    Play a melody with the given melody and volume.

    Args:
        melody (list): List of notes to play.
        volume (float): Volume of the melody (0.0 to 1.0).
    """
    full_wave = render_melody(melody, volume)
    sd.play(full_wave, samplerate=SAMPLE_RATE)
    sd.wait()
