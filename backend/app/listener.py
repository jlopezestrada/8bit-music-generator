"""
Turns a melody that someone plays or hums into the options of a song that has it.

hear finds the notes in a recording. arrange puts notes in bars, finds their key, and
chooses a chord for each bar.
"""
import wave
from dataclasses import dataclass
from io import BytesIO
from math import ceil

import numpy as np

from app.composer import MAX_TEMPO, MIN_TEMPO, THEME_BARS
from app.notes import SEMITONES
from app.song import TOP_DEGREE
from app.styles import METERS
from app.theory import PROGRESSIONS, SCALES, chord_tones, degree_to_semitones, is_tense

MAX_RECORDING = 90 # seconds
BARS = (1, 2, 4, 8) # lengths that repeat to fill the theme

# Hearing

RATE = 12000 # samples per second are enough to find the pitch
HOP = 120 # samples from one measurement to the next, 10 ms
WINDOW = 480 # samples that are compared, 40 ms
LOWEST, HIGHEST = 65, 1100 # Hz, from the lowest voices to a high whistle
CLEAR = 0.12 # how different two periods of a clear note can be, from 0 to 1
UNCLEAR = 0.35 # the same for something that is not a note any more
QUIET = 0.08 # share of the loudest moments that counts as silence
DIP = 0.55 # share of the volume that ends a note if it goes up again
SAME_NOTE = 0.75 # semitones that the pitch of a note can move
SHORTEST = 7 # measurements of the shortest note
A4 = 69 # as in MIDI

# Arranging

GRID = 0.25 # beats
EARLIEST, LATEST = -0.12, 0.4 # seconds that the notes can come before or after the beat
BREATH = 0.5 # beats between two notes that count as part of the first one
STRONG = 1.5 # how much more the notes on a strong beat count for the chords

# What makes a key more likely, next to how well its chords fit. These numbers find the key
# of most of the famous melodies and of the generator's own ones that they were tested with.
INSIDE_SHARE = 8 # for the notes that are in the scale
USUAL_SCALES = {"major": 0.12, "minor": 0.08, "harmonic_minor": 0.08}
LAST_SHARE = 0.12 # for a melody that ends on the key note
FIRST_SHARE = 0.03 # for one that starts on a note of its chord

@dataclass(frozen=True)
class HeardNote:
    """
    A note of a recording, with its start and end in seconds and its pitch as in MIDI.
    """
    start: float
    end: float
    pitch: int

def hear(recording: bytes) -> list[HeardNote]:
    """
    Find the notes of a voice, or of an instrument that plays one note at a time.

    Args:
        recording (bytes): Contents of a WAV file with samples of 16 bits.

    Returns:
        list[HeardNote]: The notes in order. They are as in tune as they can be with each
            other, because few people sing in tune with a piano.

    Raises:
        ValueError: If the file cannot be read, is too long, or has no notes.
    """
    try:
        with wave.open(BytesIO(recording)) as file:
            channels, width, rate, length = file.getparams()[:4]
            contents = file.readframes(min(length, MAX_RECORDING * rate))
    except (wave.Error, EOFError):
        raise ValueError("this recording is not a WAV file, or it is damaged") from None
    if width != 2:
        raise ValueError("the recording must have samples of 16 bits")
    if length > MAX_RECORDING * rate:
        raise ValueError(f"the recording must last at most {MAX_RECORDING} seconds")

    contents = contents[:len(contents) // (2 * channels) * 2 * channels] # the last sample can be cut
    samples = np.frombuffer(contents, "<i2").reshape(-1, channels).mean(axis=1) / 2 ** 15
    pitches, volumes = _measure(_resample(samples, rate))
    pitches = _smooth(pitches)
    pieces = _split(pitches, volumes)
    if not pieces:
        raise ValueError("there are no clear notes in this recording")

    # How far from a piano the whole melody is, as the average direction around a circle of one semitone.
    centers = np.array([np.median(pitches[start:end]) for start, end in pieces])
    lengths = np.array([end - start for start, end in pieces])
    detune = np.angle(np.sum(lengths * np.exp(2j * np.pi * centers))) / (2 * np.pi)
    return [
        HeardNote(start * HOP / RATE, end * HOP / RATE, round(center - detune))
        for (start, end), center in zip(pieces, centers)
    ]

def _resample(samples: np.ndarray, rate: int) -> np.ndarray:
    """
    Change the samples per second. The high sounds that do not fit are left out.
    """
    count = round(len(samples) * RATE / rate)
    if count < WINDOW:
        return np.zeros(WINDOW)
    return np.fft.irfft(np.fft.rfft(samples)[:count // 2 + 1], count) * count / len(samples)

def _measure(samples: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """
    Get the pitch and the volume at each moment, with the YIN method. The pitch is in
    semitones as in MIDI, or nan where there is no clear note.
    """
    longest = ceil(RATE / LOWEST) + 2
    size = WINDOW + longest
    padded = np.concatenate([np.zeros(size // 2), samples, np.zeros(size)])
    frames = np.lib.stride_tricks.sliding_window_view(padded, size)[:len(samples):HOP]

    # How different the sound is from itself a bit later, for each possible period.
    powers = np.cumsum(np.pad(frames ** 2, ((0, 0), (1, 0))), axis=1)
    energy = powers[:, WINDOW:WINDOW + longest] - powers[:, :longest]
    length = 2 ** ceil(np.log2(size + WINDOW))
    product = np.fft.rfft(frames, length) * np.conj(np.fft.rfft(frames[:, :WINDOW], length))
    different = energy[:, :1] + energy - 2 * np.fft.irfft(product, length)[:, :longest]
    different[:, 0] = 0
    average = np.cumsum(different, axis=1) / np.maximum(np.arange(longest), 1)
    share = np.where(average > 1e-9, different / np.maximum(average, 1e-9), 1)

    volumes = np.sqrt(energy[:, 0] / WINDOW)
    silence = QUIET * np.percentile(volumes, 95)
    pitches = np.full(len(frames), np.nan)
    shortest = int(RATE / HIGHEST)
    for i, row in enumerate(share):
        if volumes[i] <= max(silence, 1e-4):
            continue
        clear = np.flatnonzero(row[shortest:-1] < CLEAR)
        period = shortest + (clear[0] if len(clear) else np.argmin(row[shortest:-1]))
        while period + 2 < longest and row[period + 1] < row[period]:
            period += 1
        if row[period] > UNCLEAR:
            continue
        before, here, after = row[period - 1:period + 2] # the real period is between samples
        bend = before - 2 * here + after
        period += (before - after) / (2 * bend) if bend > 0 else 0
        pitches[i] = A4 + 12 * np.log2(RATE / period / 440)
    return pitches, volumes

def _smooth(pitches: np.ndarray) -> np.ndarray:
    """
    Replace each pitch with the middle one of five, to hide those that are an octave off.
    """
    wide = np.lib.stride_tricks.sliding_window_view(np.pad(pitches, 2, constant_values=np.nan), 5)
    known = np.isfinite(wide).sum(axis=1) >= 3
    smooth = np.full(len(pitches), np.nan)
    smooth[known] = np.nanmedian(wide[known], axis=1)
    return smooth

def _split(pitches: np.ndarray, volumes: np.ndarray) -> list[tuple[int, int]]:
    """
    Find where each note starts and ends, in measurements.
    """
    pieces, start, loudest = [], None, 0
    for i in range(len(pitches) + 1):
        ends = i == len(pitches) or np.isnan(pitches[i])
        if start is not None and not ends:
            loudest = max(loudest, volumes[i])
            moved = abs(pitches[i:i + 4] - np.median(pitches[start:i])) > SAME_NOTE
            again = volumes[i] < DIP * loudest and volumes[i:i + 8].max() > 1.3 * volumes[i]
            ends = i - start >= 3 and (moved.all() or again)
        if ends and start is not None:
            if i - start >= SHORTEST:
                pieces.append((start, i))
            start = None
        if start is None and i < len(pitches) and np.isfinite(pitches[i]):
            start, loudest = i, volumes[i]
    return pieces

def arrange(
    notes: list[HeardNote], tempo: int, bars: int = 4, beats_per_bar: int = 4, key: str | None = None, scale: str | None = None,
) -> dict:
    """
    Turn a melody into the options that compose_song needs to write a song with it.

    Args:
        notes (list[HeardNote]): The melody. It starts at the first beat of the first bar,
            and can come a little late, as everything that is recorded does.
        tempo (int): Beats per minute that the melody follows.
        bars (int): Length of the melody, one of BARS. It repeats to fill the theme.
        beats_per_bar (int): 3 or 4.
        key (str | None): Key, such as "C#". By default, the one that fits best.
        scale (str | None): One of SCALES with seven notes. By default, the one that fits best.

    Returns:
        dict: The key, scale, tempo, chords and edits.

    Raises:
        ValueError: If an option is out of range, or if there are no notes in the bars.
    """
    if not MIN_TEMPO <= tempo <= MAX_TEMPO:
        raise ValueError(f"tempo must be between {MIN_TEMPO} and {MAX_TEMPO}")
    if bars not in BARS:
        raise ValueError(f"bars must be one of {', '.join(map(str, BARS))}")
    if beats_per_bar not in METERS:
        raise ValueError(f"beats_per_bar must be {' or '.join(map(str, METERS))}")
    if key is not None and key not in SEMITONES:
        raise ValueError(f"key must be one of {', '.join(SEMITONES)}")
    if scale is not None and scale not in PROGRESSIONS:
        raise ValueError(f"scale must be one of {', '.join(PROGRESSIONS)}")

    placed = _place_on_grid(notes, tempo, bars * beats_per_bar)
    if not placed:
        raise ValueError("there are no notes in these bars")
    root, mode, chords = _harmonize(placed, bars, beats_per_bar, None if key is None else SEMITONES.index(key), scale)
    melody = _split_in_bars(_to_degrees(placed, root, mode), bars, beats_per_bar)
    return {
        "key": SEMITONES[root],
        "scale": mode,
        "tempo": tempo,
        "chords": [chords[bar % bars] for bar in range(THEME_BARS)],
        "edits": {f"theme.{bar + 1}": melody[bar % bars] for bar in range(THEME_BARS)},
    }

def _place_on_grid(notes: list[HeardNote], tempo: int, length: float) -> list[tuple[float, float, int]]:
    """
    Get the start, end and pitch of the notes in beats, after moving all of them together
    to where they fit the beat best.
    """
    beats = tempo / 60
    starts = np.array([note.start for note in notes]) * beats

    def distance(late: float) -> float:
        moved = starts - late * beats
        far = sum(share * np.abs(moved / step - np.round(moved / step)) * step for step, share in ((0.25, 1), (0.5, 0.5), (1, 0.25)))
        return far.sum() + 0.1 * abs(late) * len(notes)

    late = min(np.arange(EARLIEST, LATEST, 0.01), key=distance) if notes else 0
    by_start = {} # the longest note of those that start together
    for note in notes:
        start = max(0, round((note.start - late) * beats / GRID) * GRID)
        end = (note.end - late) * beats
        if start < length and end - start > by_start.get(start, (0, 0))[0] - start:
            by_start[start] = (end, note.pitch)

    placed = []
    for start, following in zip(sorted(by_start), [*sorted(by_start), length][1:]):
        end, pitch = by_start[start]
        # Most people let go of a note before the next one, but do not mean a silence.
        end = following if following - end <= BREATH else max(start + GRID, round(end / GRID) * GRID)
        placed.append((start, min(end, following), pitch))
    return placed

def _harmonize(
    notes: list[tuple[float, float, int]], bars: int, beats_per_bar: int, root: int | None, scale: str | None,
) -> tuple[int, str, list[int]]:
    """
    Find the key note, as semitones above C, the scale, and a chord for each bar that fit the
    melody best. They go together, because the same notes can belong to several keys, but the
    chords of the right one sound more natural.
    """
    weights = np.zeros((bars, 12)) # how much each note of the piano sounds in each bar
    for start, end, pitch in notes:
        for bar in range(int(start // beats_per_bar), bars):
            length = min(end, (bar + 1) * beats_per_bar) - max(start, bar * beats_per_bar)
            if length > 0:
                weights[bar, pitch % 12] += length * (STRONG if start % 2 == 0 else 1)
    first, last = notes[0][2], notes[-1][2]

    best = None
    for root in range(12) if root is None else [root]:
        for scale_name in PROGRESSIONS if scale is None else [scale]:
            turned = np.roll(weights, -root, axis=1)
            fit, chords = _choose_chords(turned, scale_name)
            tonic = {tone % 12 for tone in chord_tones(scale_name, 1)}
            score = (
                fit
                + INSIDE_SHARE * turned[:, list(SCALES[scale_name])].sum() / turned.sum()
                + USUAL_SCALES.get(scale_name, 0)
                + LAST_SHARE * ((last - root) % 12 == 0)
                + FIRST_SHARE * ((first - root) % 12 in tonic)
            )
            if best is None or score > best[0]:
                best = (score, root, scale_name, chords)
    return best[1:]

def _choose_chords(weights: np.ndarray, mode: str) -> tuple[float, list[int]]:
    """
    Choose a chord for each bar, which has the notes of the bar and follows well from the one before.

    Args:
        weights (np.ndarray): How much each note sounds in each bar, in semitones above the key note.
        mode (str): Name of the seven-note scale.

    Returns:
        tuple: How well the chords fit, up to about 1, and their scale degrees.
    """
    chords = [degree for degree in range(1, 8) if not is_tense(mode, degree)]
    usual = {pair for chords in PROGRESSIONS[mode] for pair in zip(chords, chords[1:])} | {(1, 4), (1, 5), (4, 1), (5, 1)}
    fits = {
        chord: 1.5 * weights[:, [tone % 12 for tone in chord_tones(mode, chord)]].sum(axis=1) - 0.5 * weights.sum(axis=1)
        for chord in chords
    }
    best = {chord: (fits[chord][0] + (3 if chord == 1 else 0), [chord]) for chord in chords} # most melodies start at home
    for bar in range(1, len(weights)):
        best = {
            chord: max((score + fits[chord][bar] + 0.5 * ((path[-1], chord) in usual), [*path, chord]) for score, path in best.values())
            for chord in chords
        }
    ends = {1: 2, 5: 1.2} # and end there, or ready to go back
    score, path = max((score + ends.get(path[-1], 0), path) for score, path in best.values())
    return score / weights.sum(), path

def _to_degrees(notes: list[tuple[float, float, int]], root: int, mode: str) -> list[tuple[float, float, int]]:
    """
    Change pitches into places of the scale, all in the octaves that the melody of a song has.
    """
    places = [degree_to_semitones(mode, degree) for degree in range(TOP_DEGREE + 1)]
    pitches = np.array([pitch for _, _, pitch in notes])
    middle = places[-1] / 2

    def outside(base: int) -> tuple:
        moved = pitches - base
        return np.sum((moved < 0) | (moved > places[-1])), abs(np.mean(moved) - middle)

    base = min(range(root, 128, 12), key=outside)
    degrees = []
    for start, end, pitch in notes:
        height = pitch - base
        height = height % 12 if height < 0 else height
        height = height if height <= places[-1] else places[-1] - 12 + (height - places[-1]) % 12
        # A note between two of the scale goes to the lower one, as a singer who does not reach it.
        degrees.append((start, end, min(range(len(places)), key=lambda degree: abs(places[degree] - height))))
    return degrees

def _split_in_bars(notes: list[tuple[float, float, int]], bars: int, beats_per_bar: int) -> list[list]:
    """
    Write each bar as a list of (degree or None, beats). A note that goes on in the next bar plays again there.
    """
    melody = []
    for bar in range(bars):
        first, last = bar * beats_per_bar, (bar + 1) * beats_per_bar
        written, now = [], first
        for start, end, degree in notes:
            start, end = max(start, first), min(end, last)
            if end <= start:
                continue
            if start > now:
                written.append((None, start - now))
            written.append((degree, end - start))
            now = end
        if now < last:
            written.append((None, last - now))
        melody.append(written)
    return melody
