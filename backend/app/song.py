from dataclasses import dataclass

BEATS_PER_BAR = 4

@dataclass(frozen=True)
class Note:
    """
    A note of a track. A pitch of None is a rest.
    """
    pitch: str | None
    beats: float

@dataclass
class Section:
    """
    A part of a song, such as its intro or its theme.

    Every track lasts exactly as long as the section. There is one chord per bar.
    """
    name: str
    chords: list[str]
    tracks: dict[str, list[Note]]

    @property
    def beats(self) -> int:
        return len(self.chords) * BEATS_PER_BAR

@dataclass
class Song:
    """
    A song as written music, before it is turned into sound.
    """
    style: str
    key: str
    scale: str
    tempo: int
    seed: int
    sections: list[Section]

    @property
    def seconds(self) -> float:
        beats = sum(section.beats for section in self.sections)
        return beats * 60 / self.tempo
