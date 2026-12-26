from dataclasses import dataclass, field

@dataclass(frozen=True)
class Style:
    """
    The musical character of a song.

    Rhythms list the beats of one bar, where a negative number is a rest.
    Patterns list (chord tone, beats) pairs for one bar. Chord tones are 0 for the
    root, 1 for the third, 2 for the fifth, 3 for the root an octave up, or None
    for a rest. Drums have a rhythm for each of the kick, snare and hat, or none. The
    fill has the drums that change in the last bar of each phrase. The swing is a
    percentage, as in compose_song.
    """
    description: str
    scale: str
    tempo: tuple[int, int]
    rhythms: list[tuple]
    endings: list[tuple]
    harmony: list[tuple]
    bass: list[tuple]
    drums: dict[str, tuple] = field(default_factory=dict)
    fill: dict[str, tuple] = field(default_factory=dict)
    beats_per_bar: int = 4 # one of METERS
    swing: int = 0

METERS = (3, 4)

STYLES = {
    "adventure": Style(
        description="Bright and lively",
        scale="major",
        tempo=(112, 138),
        rhythms=[(1, 0.5, 0.5, 1, 1), (1.5, 0.5, 1, 1), (0.5, 0.5, 1, 0.5, 0.5, 1), (1, 1, 0.5, 0.5, 1)],
        endings=[(1, 1, 2), (0.5, 0.5, 3), (3, -1)],
        harmony=[(0, 0.5), (1, 0.5), (2, 0.5), (1, 0.5)] * 2,
        bass=[(0, 1), (2, 1)] * 2,
        drums={"kick": (1, -0.5, 0.5, 1, -1), "snare": (-1, 1, -1, 1), "hat": (0.5,) * 8},
    ),
    "battle": Style(
        description="Fast and tense",
        scale="minor",
        tempo=(150, 176),
        rhythms=[
            (0.5, 0.5, 0.5, 0.5, 1, 1),
            (0.75, 0.75, 0.5, 1, 1),
            (0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1),
            (1, 0.5, 0.5, 0.5, 0.5, 1),
        ],
        endings=[(0.5, 0.5, 1, 2), (1, 1, 1.5, -0.5), (0.75, 0.75, 2.5)],
        harmony=[(0, 0.25), (1, 0.25), (2, 0.25), (3, 0.25)] * 4,
        bass=[(0, 0.5), (0, 0.5), (3, 0.5), (0, 0.5)] * 2,
        drums={"kick": (1, 1, 1, 1), "snare": (-1, 1, -1, 1), "hat": (-0.5, 0.5) * 4},
    ),
    "calm": Style(
        description="Slow and gentle",
        scale="major_pentatonic",
        tempo=(76, 96),
        rhythms=[(2, 1, 1), (1, 1, 2), (1.5, 0.5, 2), (1, 2, 1)],
        endings=[(3, -1), (4,), (1, 3)],
        harmony=[(0, 1), (1, 1), (2, 1), (1, 1)],
        bass=[(0, 2), (2, 2)],
        drums={"kick": (1, -1.5, 1, -0.5), "snare": (-2, 2), "hat": (1, 1, 1, 1)},
    ),
    "victory": Style(
        description="Bold and triumphant",
        scale="major",
        tempo=(132, 152),
        rhythms=[(0.75, 0.25, 1, 1, 1), (0.5, 0.5, 0.5, 0.5, 2), (1.5, 0.5, 1.5, 0.5), (1, 0.75, 0.25, 2)],
        endings=[(0.75, 0.25, 3), (1, 1, 2), (0.5, 0.5, 2, -1)],
        harmony=[(None, 0.5), (1, 0.5), (None, 0.5), (2, 0.5)] * 2,
        bass=[(0, 1), (0, 0.5), (0, 0.5), (2, 1), (0, 1)],
        drums={"kick": (1, -1, 1, -1), "snare": (-1, 0.5, 0.5, -1, 0.5, 0.5), "hat": (0.5,) * 8},
    ),
    "ambient": Style(
        description="Sparse and floating",
        scale="minor_pentatonic",
        tempo=(56, 72),
        rhythms=[(3, -1), (2, 2), (-1, 3), (4,), (-2, 1, 1)],
        endings=[(4,), (3, -1)],
        harmony=[(0, 1), (2, 1), (3, 1), (2, 1)],
        bass=[(0, 4)],
    ),
    "mystery": Style(
        description="Dark and full of secrets",
        scale="harmonic_minor",
        tempo=(84, 104),
        rhythms=[(1, 1, -1, 1), (1.5, 0.5, 1, -1), (-0.5, 0.5, 1, 2), (0.5, 0.5, 1, -1, 1), (2, -0.5, 0.5, 1)],
        endings=[(3, -1), (1, 2, -1), (2, -2)],
        harmony=[(0, 0.5), (None, 0.5), (2, 0.5), (None, 0.5), (1, 0.5), (None, 0.5), (2, 0.5), (None, 0.5)],
        bass=[(0, 1.5), (0, 0.5), (2, 1), (None, 1)],
        drums={"kick": (1, -2, 0.5, -0.5), "hat": (-1, 0.5, 0.5, -1, 1)},
        fill={"kick": (1, -1, 0.5, 0.5, 1)},
    ),
    "boss": Style(
        description="Heavy and relentless",
        scale="phrygian",
        tempo=(160, 184),
        rhythms=[
            (0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1),
            (1.5, 0.5, 1.5, 0.5),
            (0.75, 0.75, 0.5, 0.75, 0.75, 0.5),
            (0.5, 0.5, 1, 0.5, 0.5, 1),
            (1, 0.5, 0.5, 2),
        ],
        endings=[(0.75, 0.75, 0.5, 2), (1, 1, 2), (0.5, 0.5, 0.5, 0.5, 2)],
        harmony=[(0, 0.25), (0, 0.25), (2, 0.25), (0, 0.25), (3, 0.25), (0, 0.25), (2, 0.25), (1, 0.25)] * 2,
        bass=[(0, 0.5), (0, 0.25), (0, 0.25), (3, 0.5), (0, 0.5), (0, 0.5), (0, 0.25), (0, 0.25), (2, 0.5), (1, 0.5)],
        drums={"kick": (0.5, 0.5, -0.5, 0.5) * 2, "snare": (-1, 1, -1, 1), "hat": (0.5,) * 8},
        fill={"snare": (-1, 1, *(0.25,) * 8)},
    ),
    "sad": Style(
        description="Slow and tender",
        scale="minor",
        tempo=(62, 78),
        rhythms=[(1.5, 0.5, 2), (2, 1, 1), (1, 1, 1.5, 0.5), (0.5, 0.5, 1, 2)],
        endings=[(4,), (3, -1), (1, 1, 2)],
        harmony=[(0, 0.5), (2, 0.5), (3, 0.5), (2, 0.5), (1, 0.5), (2, 0.5), (3, 0.5), (2, 0.5)],
        bass=[(0, 3), (2, 1)],
    ),
    "playful": Style(
        description="Bouncy and silly",
        scale="mixolydian",
        tempo=(120, 144),
        rhythms=[
            (0.5, -0.5, 0.5, -0.5, 0.5, 0.5, 1),
            (0.5, 0.5, 0.5, -0.5, 1, -1),
            (-0.5, 0.5, 0.5, 0.5, 1, 1),
            (0.75, 0.25, 0.75, 0.25, 1, -1),
            (0.5, 0.5, -0.5, 0.5, 1, 1),
        ],
        endings=[(0.5, 0.5, 1, -2), (1, 1, 1, -1), (0.5, -0.5, 0.5, -0.5, 1, -1)],
        harmony=[(None, 0.5), (2, 0.25), (None, 0.25), (None, 0.5), (1, 0.25), (None, 0.25)] * 2,
        bass=[(0, 0.5), (None, 0.5), (2, 0.5), (None, 0.5)] * 2,
        drums={"kick": (1, -1, 1, -1), "snare": (-1, 0.5, -0.5, -1, 0.5, 0.5), "hat": (-0.5, 0.5) * 4},
        fill={"snare": (0.5, 0.25, 0.25, 0.5, -0.5, 0.5, 0.5, 0.5, -0.5)},
    ),
    "journey": Style(
        description="Wide roads and new lands",
        scale="dorian",
        tempo=(96, 116),
        rhythms=[(1.5, 0.5, 1, 1), (1, 0.5, 0.5, 2), (2, 1.5, 0.5), (1, 1, 1.5, 0.5), (0.5, 0.5, 1, 2)],
        endings=[(3, -1), (1, 3), (0.5, 0.5, 3)],
        harmony=[(0, 0.5), (2, 0.5), (3, 0.5), (2, 0.5)] * 2,
        bass=[(0, 1.5), (0, 0.5), (2, 1.5), (0, 0.5)],
        drums={"kick": (1.5, 0.5, 1, -1), "snare": (-1, 1, -1, 0.5, 0.25, 0.25), "hat": (0.5,) * 8},
        fill={"snare": (-1, 1, 0.5, 0.25, 0.25, 0.5, 0.5)},
    ),
    "wonder": Style(
        description="Magical and shining",
        scale="lydian",
        tempo=(84, 104),
        rhythms=[(0.5, 0.5, 1, 2), (1, 1, 0.5, 0.5, 1), (-0.5, 0.5, 0.5, 0.5, 2), (1.5, 1.5, 1), (2, 0.5, 0.5, 1)],
        endings=[(4,), (1, 3), (0.5, 0.5, 3)],
        harmony=[(0, 0.5), (1, 0.5), (3, 0.5), (2, 0.5)] * 2,
        bass=[(0, 2), (2, 1), (3, 1)],
        drums={"kick": (1, -3), "hat": (-0.5, 0.5) * 4},
    ),
    "dance": Style(
        description="A steady beat to move to",
        scale="minor_pentatonic",
        tempo=(120, 132),
        rhythms=[
            (0.75, 0.75, 0.5, 0.75, 0.75, 0.5),
            (0.5, 0.5, -0.5, 0.5, 1, 1),
            (-0.5, 0.5, -0.5, 0.5, 0.5, 0.5, 1),
            (0.75, 0.75, 1, 0.5, 1),
        ],
        endings=[(0.75, 0.75, 1.5, -1), (1, -1, 2), (0.5, 0.5, 1, 2)],
        harmony=[(None, 0.5), (1, 0.25), (2, 0.25)] * 4,
        bass=[(0, 0.5), (3, 0.5)] * 4,
        drums={"kick": (1, 1, 1, 1), "snare": (-1, 1, -1, 1), "hat": (-0.5, 0.5) * 4},
        fill={"snare": (-1, 1, -0.5, 0.5, 0.25, 0.25, 0.25, 0.25)},
    ),
    "waltz": Style(
        description="An elegant dance in three",
        scale="major",
        tempo=(144, 172),
        rhythms=[(2, 1), (1, 1, 1), (1.5, 0.5, 1), (1, 0.5, 0.5, 1), (2, 0.5, 0.5)],
        endings=[(3,), (2, -1), (1, 2)],
        harmony=[(None, 1), (1, 0.5), (2, 0.5), (1, 0.5), (2, 0.5)],
        bass=[(0, 1), (None, 2)],
        drums={"kick": (1, -2), "hat": (-1, 1, 1)},
        fill={"snare": (-1, 1, 0.5, 0.5)},
        beats_per_bar=3,
    ),
    "jazz": Style(
        description="Relaxed, with swing",
        scale="dorian",
        tempo=(112, 136),
        rhythms=[
            (0.5, 0.5, 0.5, 0.5, 1, -1),
            (1, 0.5, 0.5, -0.5, 0.5, 1),
            (-0.5, 0.5, 1, 0.5, 0.5, 1),
            (1.5, 0.5, -0.5, 0.5, 1),
            (0.5, 0.5, 1, -0.5, 1.5),
        ],
        endings=[(1, 0.5, 1.5, -1), (2.5, -1.5), (0.5, 0.5, 2, -1)],
        harmony=[(2, 0.5), (None, 1), (1, 0.5), (None, 1), (3, 0.5), (None, 0.5)],
        bass=[(0, 1), (1, 1), (2, 1), (3, 1)],
        drums={"kick": (1, -3), "snare": (-1, 1, -1, 1), "hat": (1, 0.5, 0.5, 1, 0.5, 0.5)},
        fill={"snare": (-1, 1, -0.5, 0.5, 0.5, 0.5)},
        swing=100,
    ),
    "western": Style(
        description="Dust, horses and long roads",
        scale="minor",
        tempo=(108, 126),
        rhythms=[(2, 0.5, 0.5, 1), (1.5, 0.5, 2), (0.5, 0.5, 3), (3, 0.5, 0.5), (1, 0.5, 0.5, 2)],
        endings=[(4,), (3, -1), (1, 3)],
        harmony=[(0, 0.5), (2, 0.25), (2, 0.25), (3, 0.5), (2, 0.25), (2, 0.25)] * 2,
        bass=[(0, 1), (2, 1)] * 2,
        drums={"kick": (1, -1, 1, -1), "snare": (-1, 1, -1, 1), "hat": (0.5, 0.25, 0.25) * 4},
        fill={"snare": (0.5, 0.25, 0.25) * 4},
    ),
    "island": Style(
        description="Sunny and easy",
        scale="major",
        tempo=(92, 108),
        rhythms=[(0.5, 1, 0.5, 1, 1), (1, 0.5, 1, 0.5, 1), (0.5, 0.5, 0.5, 1, 0.5, 1), (1.5, 1, 1.5), (1, 1, 0.5, 1.5)],
        endings=[(1, 1, -2), (1.5, 2.5), (0.5, 1, 2.5)],
        harmony=[(None, 0.5), (1, 0.25), (2, 0.25)] * 4,
        bass=[(0, 1.5), (0, 0.5), (None, 0.5), (2, 0.5), (3, 1)],
        drums={"kick": (1.5, 0.5, 1, 1), "snare": (-2, 1, -1), "hat": (0.5,) * 8},
        fill={"snare": (-2, 1, 0.25, 0.25, 0.5)},
    ),
}
