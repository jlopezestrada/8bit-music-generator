"""
Famous melodies that belong to everybody, as MIDI files, to try the sounds without a file.

Each voice is written as notes and their beats. "C4+E4:2 G4" is a chord of two beats, and
then a note that lasts as long. R is a rest, and each bar ends with "|".
"""
from collections.abc import Iterator
from dataclasses import dataclass
from io import BytesIO

from mido import Message, MetaMessage, MidiFile, MidiTrack, bpm2tempo

from app.midi import C0, TICKS_PER_BEAT, time_signature
from app.notes import note_index

DRUMS = {"K": 36, "S": 38, "H": 42} # kick, snare and hi-hat, as in the General MIDI drum kit

@dataclass(frozen=True)
class Classic:
    title: str
    author: str
    tempo: int
    beats_per_bar: float
    voices: dict[str, str]

ODE = """
F#5:1 F#5 G5 A5 | A5 G5 F#5 E5 | D5 D5 E5 F#5 | F#5:1.5 E5:.5 E5:2 |
F#5:1 F#5 G5 A5 | A5 G5 F#5 E5 | D5 D5 E5 F#5 | E5:1.5 D5:.5 D5:2 |
E5:1 E5 F#5 D5 | E5 F#5:.5 G5 F#5:1 D5 | E5 F#5:.5 G5 F#5:1 E5 | D5 E5 A4:2 |
F#5:1 F#5 G5 A5 | A5 G5 F#5 E5 | D5 D5 E5 F#5 | E5:1.5 D5:.5 D5:2 |
"""
ODE_CHORDS = """
A3+D4+F#4:4 | A3+C#4+G4 | A3+D4+F#4 | A3+D4+F#4:2 A3+C#4+E4 |
A3+D4+F#4:4 | A3+C#4+G4 | A3+D4+F#4 | A3+C#4+G4:2 A3+D4+F#4 |
A3+C#4+G4:2 A3+D4+F#4 | A3+C#4+G4 A3+D4+F#4 | A3+C#4+G4 A3+D4+F#4 | B3+D4+F#4:1 G#3+B3+E4 A3+C#4+E4:2 |
A3+D4+F#4:4 | A3+C#4+G4 | A3+D4+F#4 | A3+C#4+G4:2 A3+D4+F#4 |
"""
ODE_BASS = """
D3:1 A2 D3 A2 | A2 E3 A2 E3 | D3 A2 D3 A2 | D3 D3 A2 A2 |
D3 A2 D3 A2 | A2 E3 A2 E3 | D3 A2 D3 A2 | A2 A2 D3:2 |
A2:1 A2 D3 D3 | A2 A2 D3 D3 | A2 A2 D3 D3 | B2 E3 A2:2 |
D3:1 A2 D3 A2 | A2 E3 A2 E3 | D3 A2 D3 A2 | A2 A2 D3:2 |
"""

ELISE = """
E5:.25 D#5 E5 B4 D5 C5 | A4:.5 R:.25 C4 E4 A4 | B4:.5 R:.25 E4 G#4 B4 | C5:.5 R:.25 E4 E5 D#5 |
E5 D#5 E5 B4 D5 C5 | A4:.5 R:.25 C4 E4 A4 | B4:.5 R:.25 E4 C5 B4 |
"""
ELISE_BASS = """
R:1.5 | A2:.25 E3 A3 R:.75 | E2:.25 E3 G#3 R:.75 | A2:.25 E3 A3 R:.75 |
R:1.5 | A2:.25 E3 A3 R:.75 | E2:.25 E3 G#3 R:.75 |
"""

MINUET = """
D5:1 G4:.5 A4 B4 C5 | D5:1 G4 G4 | E5 C5:.5 D5 E5 F#5 | G5:1 G4 G4 |
C5 D5:.5 C5 B4 A4 | B4:1 C5:.5 B4 A4 G4 |
"""
MINUET_END = """
B5:1 G5:.5 A5 B5 G5 | A5:1 D5:.5 E5 F#5 D5 | G5:1 E5:.5 F#5 G5 D5 | C#5:1 B4:.5 C#5 A4:1 |
A4:.5 B4 C#5 D5 E5 F#5 | G5:1 F#5 E5 | F#5 A4 C#5 | D5:3 |
D5:1 G4:.5 F#4 G4:1 | E5 G4:.5 F#4 G4:1 | D5 C5 B4 | A4:.5 G4 F#4 G4 A4:1 |
D4:.5 E4 F#4 G4 A4 B4 | C5:1 B4 A4 | B4:.5 D5 G4:1 F#4 | G4:3 |
"""
MINUET_BASS = """
G3:2 A3:1 | B3:3 | C4 | B3 | A3 | G3 | D4:1 B3 G3 | D4 D3:.5 C4 B3 A3 |
B3:2 A3:1 | G3 B3 G3 | C4:3 | B3:1 C4:.5 B3 A3 G3 | A3:2 F#3:1 | G3:2 B3:1 | C4 D4 D3 | G3:2 G2:1 |
G3:3 | F#3 | E3:1 G3 E3 | A3:2 A2:1 | A3:3 | B3:1 D4 C#4 | D4 F#3 A3 | D4 D3 C4 |
B3:3 | C4 | B3:1 A3 G3 | D4:2 R:1 | D3:2 F#3:1 | E3 G3 F#3 | G3 B2 D3 | G3 D3 G2 |
"""

KING_LOW = """
B3:.5 C#4 D4 E4 F#4 D4 F#4:1 | F4:.5 C#4 F4:1 E4:.5 C4 E4:1 | B3:.5 C#4 D4 E4 F#4 D4 F#4 B4 | A4 F#4 D4 F#4 A4:2 |
"""
KING_MIDDLE = """
F#4:.5 G#4 A#4 B4 C#5 A#4 C#5:1 | D5:.5 A#4 D5:1 C#5:.5 A#4 C#5:1 |
F#4:.5 G#4 A#4 B4 C#5 A#4 C#5:1 | D5:.5 A#4 D5:1 C#5:2 |
"""
KING_HIGH = """
B4:.5 C#5 D5 E5 F#5 D5 F#5:1 | F5:.5 C#5 F5:1 E5:.5 C5 E5:1 | B4:.5 C#5 D5 E5 F#5 D5 F#5 B5 | A5 F#5 D5 F#5 A5:2 |
"""
KING_CHORDS = """
R:1 D4+F#4 R D4+F#4 | R C#4+F4 R C4+E4 | R D4+F#4 R D4+F#4 | R D4+F#4 R D4+F#4 |
"""
KING_MIDDLE_CHORDS = """
R:1 A#3+C#4 R A#3+C#4 | R A#3+D4 R A#3+C#4 | R A#3+C#4 R A#3+C#4 | R A#3+D4 R A#3+C#4 |
"""

CANON_BASS = "D3:2 A2 | B2 F#2 | G2 D2 | G2 A2 |"
CANON_CHORDS = "A3+D4+F#4:2 A3+C#4+E4 | B3+D4+F#4 A3+C#4+F#4 | B3+D4+G4 A3+D4+F#4 | B3+D4+G4 A3+C#4+E4 |"
CANON_HIGH = "F#5:2 E5 | D5 C#5 | B4 A4 | B4 C#5 |"
CANON_LOW = "D5:2 C#5 | B4 A4 | G4 F#4 | G4 E4 |"
CANON = f"""
{CANON_HIGH}
D5:1 F#5 A5 G5 | F#5 D5 F#5 E5 | D5 B4 D5 A5 | G5 B5 A5 G5 |
A5:.5 F#5:.25 G5 A5:.5 F#5:.25 G5 A5 A4 B4 C#5 D5 E5 F#5 G5 |
F#5:.5 D5:.25 E5 F#5:.5 F#4:.25 G4 A4 B4 A4 G4 A4 F#4 G4 A4 |
G4:.5 B4:.25 A4 G4:.5 F#4:.25 E4 F#4 E4 D4 E4 F#4 G4 A4 B4 |
G4:.5 B4:.25 A4 B4:.5 C#5:.25 D5 A4 B4 C#5 D5 E5 F#5 G5 A5 |
{CANON_HIGH} D5:4 |
"""

GREENSLEEVES = """
C5:1 D5:.5 E5:.75 F#5:.25 E5:.5 | D5:1 B4:.5 G4:.75 A4:.25 B4:.5 | C5:1 A4:.5 A4:.75 G#4:.25 A4:.5 | B4:1 G#4:.5 E4:1 A4:.5 |
C5:1 D5:.5 E5:.75 F#5:.25 E5:.5 | D5:1 B4:.5 G4:.75 A4:.25 B4:.5 | C5:.75 B4:.25 A4:.5 G#4:.75 F#4:.25 G#4:.5 | A4:3 |
G5:1.5 G5:.75 F#5:.25 E5:.5 | D5:1 B4:.5 G4:.75 A4:.25 B4:.5 | C5:1 A4:.5 A4:.75 G#4:.25 A4:.5 | B4:1 G#4:.5 E4:1.5 |
G5:1.5 G5:.75 F#5:.25 E5:.5 | D5:1 B4:.5 G4:.75 A4:.25 B4:.5 | C5:.75 B4:.25 A4:.5 G#4:.75 F#4:.25 G#4:.5 | A4:3 |
"""
GREEN_AM, GREEN_G, GREEN_E, GREEN_C = (
    f"{low}:.5 {middle} {high} {low} {middle} {high} |"
    for low, middle, high in (("A3", "C4", "E4"), ("G3", "B3", "D4"), ("G#3", "B3", "E4"), ("G3", "C4", "E4"))
)
GREEN_CADENCE = f"A3:.5 C4 E4 G#3 B3 E4 | {GREEN_AM}"

TURK = """
C5:.5 R D5:.25 C5 B4 C5 | E5:.5 R F5:.25 E5 D#5 E5 | B5 A5 G#5 A5 B5 A5 G#5 A5 |
"""
TURK_START = f"R:1 B4:.25 A4 G#4 A4 | {TURK}"
TURK_MIDDLE = """
G5:.5 G5 A5:.25 G5 F5 E5 | D5:1 E5:.5 F5 | G5 G5 A5:.25 G5 F5 E5 | D5:1 C5:.5 D5 |
E5 E5 F5:.25 E5 D5 C5 | B4:1 C5:.5 D5 | E5 E5 F5:.25 E5 D5 C5 | B4:1 B4:.25 A4 G#4 A4 |
"""
TURK_CHORDS = "R:.5 C4+E4 C4+E4 C4+E4 |"

CLASSICS = {
    "ode-to-joy": Classic("Ode to Joy", "Beethoven, 1824", 132, 4, {
        "Melody": ODE * 2,
        "Chords": ODE_CHORDS * 2,
        "Bass": ODE_BASS * 2,
        "Drums": "R:4 |" * 16 + "K:1 H S H |" * 15 + "K:1 S S S:.5 S |",
    }),
    "fur-elise": Classic("Für Elise", "Beethoven, 1810", 72, 1.5, {
        "Melody": f"R:1 E5:.25 D#5 | {ELISE} A4:1 E5:.25 D#5 | {ELISE} A4:.5 R:.25 B4 C5 D5 |"
        "E5:.75 G4:.25 F5 E5 | D5:.75 F4:.25 E5 D5 | C5:.75 E4:.25 D5 C5 | B4:.5 R:.25 E4 E5 R |"
        f"R E5 E6 R D#5 E5 | R D#5 E5 D#5 E5 D#5 | {ELISE} A4:1.5 |",
        "Bass": f"R:1.5 | {ELISE_BASS} A2:.25 E3 A3 R:.75 | {ELISE_BASS} A2:.25 E3 A3 R:.75 |"
        "C3:.25 G3 C4 R:.75 | G2:.25 G3 B3 R:.75 | A2:.25 E3 A3 R:.75 | E2:.25 E3 R:1 |"
        f"R:1.5 | R | {ELISE_BASS} A2:.25 E3 A3 A2:.75 |",
    }),
    "minuet": Classic("Minuet in G", "Petzold, 1725", 126, 3, {
        "Melody": f"{MINUET} F#4:1 G4:.5 A4 B4 G4 | A4:3 | {MINUET} A4:1 B4:.5 A4 G4 F#4 | G4:3 | {MINUET_END}",
        "Bass": MINUET_BASS,
    }),
    "mountain-king": Classic("In the Hall of the Mountain King", "Grieg, 1875", 144, 4, {
        "Melody": KING_LOW * 2 + KING_MIDDLE * 2 + KING_HIGH * 2 + "B5:1 R R:2 |",
        "Chords": "R:4 |" * 4 + KING_CHORDS + KING_MIDDLE_CHORDS * 2 + KING_CHORDS * 2 + "D4+F#4:1 R R:2 |",
        "Bass": "B2:1 F#2 B2 F#2 |" * 8 + "F#2:1 C#3 F#2 C#3 |" * 8 + "B2:.5 B2 F#2 F#2 B2 B2 F#2 F#2 |" * 8 + "B2:1 R R:2 |",
        "Drums": "R:4 |" * 8 + "K:1 H K H |" * 8 + "K:.5 H S H K H S H |" * 8 + "K:1 R R:2 |",
    }),
    "canon": Classic("Canon in D", "Pachelbel, about 1690", 92, 4, {
        "Melody": "R:4 |" * 4 + CANON,
        "Harmony": "R:4 |" * 8 + CANON_LOW * 3 + "A4:4 |",
        "Chords": CANON_CHORDS * 5 + "A3+D4+F#4:4 |",
        "Bass": CANON_BASS * 5 + "D2:4 |",
    }),
    "greensleeves": Classic("Greensleeves", "English song, about 1580", 96, 3, {
        "Melody": f"R:2.5 A4:.5 | {GREENSLEEVES}",
        "Harmony": f"R:3 | {GREEN_AM} {GREEN_G} {GREEN_AM} {GREEN_E} {GREEN_AM} {GREEN_G} {GREEN_CADENCE}"
        f"{GREEN_C} {GREEN_G} {GREEN_AM} {GREEN_E} {GREEN_C} {GREEN_G} {GREEN_CADENCE}",
        "Bass": "R:3 | A2:1.5 E3 | G2 D3 | A2 E3 | E2 E3 | A2 E3 | G2 D3 | A2 E2 | A2:3 |"
        "C3:1.5 G2 | G2 D3 | A2 E3 | E2 E3 | C3 G2 | G2 D3 | A2 E2 | A2:3 |",
    }),
    "turkish-march": Classic("Turkish March", "Mozart, 1784", 126, 2, {
        "Melody": f"{TURK_START} C6:1 A5:.5 C6 | B5 A5 G5 A5 | B5 A5 G5 A5 | B5 A5 G5 F#5 | E5:1 E5:.5 F5 |"
        f"{TURK_MIDDLE} {TURK} C6:1 A5:.5 B5 | C6 B5 A5 G#5 | A5 E5 F5 D5 | C5:1 B4:.75 A4:.25 | A4:2 |",
        "Chords": f"R:2 | {TURK_CHORDS * 4} {'R:.5 B3+E4 B3+E4 B3+E4 |' * 2} R B3+E4 R A3+D#4 | G3+B3+E4:1 R |"
        f"{'R:.5 E4+G4 R E4+G4 | F4+G4:1 R |' * 2} {'R:.5 C4+E4 R C4+E4 | B3+E4:1 R |' * 2}"
        f"{TURK_CHORDS * 3} R A3+C4 A3+C4 A3+C4 | R A3+E4 R G#3+D4 | R A3+C4 R A3+D4 | R A3+C4 R G#3+D4 | A3+C4+E4:2 |",
        "Bass": "R:2 | A2:1 E3 | A2 E3 | A2 E3 | A2 E3 | E2 B2 | E2 B2 | E2 B2 | E2 R |"
        "C3 E3 | G2 R | C3 E3 | G2 R | A2 C3 | E2 R | A2 C3 | E2 R |"
        "A2 E3 | A2 E3 | A2 E3 | F2 C3 | E2 E3 | A2 D3 | E2 E2 | A2:2 |",
    }),
}

def classic_midi(name: str) -> bytes:
    """
    Write a famous melody as a MIDI file.

    Args:
        name (str): One of CLASSICS.

    Returns:
        bytes: Contents of the file.
    """
    classic = CLASSICS[name]
    file = MidiFile(ticks_per_beat=TICKS_PER_BEAT)
    file.tracks.append(MidiTrack([
        MetaMessage("track_name", name=classic.title),
        MetaMessage("set_tempo", tempo=bpm2tempo(classic.tempo)),
        time_signature(classic.beats_per_bar),
    ]))
    for channel, (voice, text) in enumerate(classic.voices.items()):
        track = MidiTrack([MetaMessage("track_name", name=voice)])
        rest = 0
        for numbers, beats in read_notes(text):
            ticks = round(beats * TICKS_PER_BEAT)
            if not numbers:
                rest += ticks
                continue
            options = {"channel": 9 if voice == "Drums" else channel}
            for kind, wait in (("note_on", rest), ("note_off", ticks)):
                for i, number in enumerate(numbers):
                    track.append(Message(kind, note=number, time=0 if i else wait, **options))
            rest = 0
        file.tracks.append(track)
    contents = BytesIO()
    file.save(file=contents)
    return contents.getvalue()

def read_notes(text: str) -> Iterator[tuple[list[int], float]]:
    """
    Read the notes of a voice.

    Yields:
        tuple: MIDI numbers of the notes that play together, none for a rest, and their beats.
    """
    beats = 1
    for word in text.replace("|", " ").split():
        names, _, length = word.partition(":")
        beats = float(length or beats)
        yield [DRUMS.get(name) or note_index(name) + C0 for name in names.split("+") if name != "R"], beats
