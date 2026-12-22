from dataclasses import dataclass

@dataclass(frozen=True)
class Style:
    """
    The musical character of a song.

    Rhythms list the beats of one bar, where a negative number is a rest.
    Patterns list (chord tone, beats) pairs for one bar. Chord tones are 0 for the
    root, 1 for the third, 2 for the fifth, 3 for the root an octave up, or None
    for a rest.
    """
    scale: str
    tempo: tuple[int, int]
    rhythms: list[tuple]
    endings: list[tuple]
    harmony: list[tuple]
    bass: list[tuple]

STYLES = {
    "adventure": Style(
        scale="major",
        tempo=(112, 138),
        rhythms=[(1, 0.5, 0.5, 1, 1), (1.5, 0.5, 1, 1), (0.5, 0.5, 1, 0.5, 0.5, 1), (1, 1, 0.5, 0.5, 1)],
        endings=[(1, 1, 2), (0.5, 0.5, 3), (3, -1)],
        harmony=[(0, 0.5), (1, 0.5), (2, 0.5), (1, 0.5)] * 2,
        bass=[(0, 1), (2, 1)] * 2,
    ),
    "battle": Style(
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
    ),
    "calm": Style(
        scale="major_pentatonic",
        tempo=(76, 96),
        rhythms=[(2, 1, 1), (1, 1, 2), (1.5, 0.5, 2), (1, 2, 1)],
        endings=[(3, -1), (4,), (1, 3)],
        harmony=[(0, 1), (1, 1), (2, 1), (1, 1)],
        bass=[(0, 2), (2, 2)],
    ),
    "victory": Style(
        scale="major",
        tempo=(132, 152),
        rhythms=[(0.75, 0.25, 1, 1, 1), (0.5, 0.5, 0.5, 0.5, 2), (1.5, 0.5, 1.5, 0.5), (1, 0.75, 0.25, 2)],
        endings=[(0.75, 0.25, 3), (1, 1, 2), (0.5, 0.5, 2, -1)],
        harmony=[(None, 0.5), (1, 0.5), (None, 0.5), (2, 0.5)] * 2,
        bass=[(0, 1), (0, 0.5), (0, 0.5), (2, 1), (0, 1)],
    ),
    "ambient": Style(
        scale="minor_pentatonic",
        tempo=(56, 72),
        rhythms=[(3, -1), (2, 2), (-1, 3), (4,), (-2, 1, 1)],
        endings=[(4,), (3, -1)],
        harmony=[(0, 1), (2, 1), (3, 1), (2, 1)],
        bass=[(0, 4)],
    ),
}
