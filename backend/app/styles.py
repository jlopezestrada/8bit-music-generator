from dataclasses import dataclass, field

@dataclass(frozen=True)
class Style:
    """
    The musical character of a song.

    Rhythms list the beats of one bar, where a negative number is a rest.
    Patterns list (chord tone, beats) pairs for one bar. Chord tones are 0 for the
    root, 1 for the third, 2 for the fifth, 3 for the root an octave up, or None
    for a rest. Drums have a rhythm for each of the kick, snare and hat, or none.
    """
    description: str
    scale: str
    tempo: tuple[int, int]
    rhythms: list[tuple]
    endings: list[tuple]
    harmony: list[tuple]
    bass: list[tuple]
    drums: dict[str, tuple] = field(default_factory=dict)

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
}
