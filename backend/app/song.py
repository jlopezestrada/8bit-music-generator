from collections.abc import Iterator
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
    A sound can leave out tracks: the 8-bit sound has no pads or drums.
    """
    name: str
    chords: list[str]
    tracks: dict[str, list[Note]]

    @property
    def beats(self) -> int:
        return len(self.chords) * BEATS_PER_BAR

    def timeline(self, track: str, samples_per_beat: float) -> Iterator[tuple[int, str, int]]:
        """
        List the start, pitch and length of the notes of a track, in samples.

        Args:
            track (str): Name of the track. If the section does not have it, there are no notes.
            samples_per_beat (float): Length of a beat.

        Yields:
            tuple: Start, pitch and length of each note, without the rests.
        """
        beat = 0
        for note in self.tracks.get(track, []):
            if note.pitch is not None:
                yield round(beat * samples_per_beat), note.pitch, round(note.beats * samples_per_beat)
            beat += note.beats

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
    def is_loop(self) -> bool:
        """
        Whether the song is made to start again as soon as it ends.
        """
        return self.sections[-1].name != "ending"

    @property
    def seconds(self) -> float:
        beats = sum(section.beats for section in self.sections)
        return beats * 60 / self.tempo
