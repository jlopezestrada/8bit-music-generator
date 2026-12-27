from collections.abc import Collection, Iterator
from dataclasses import dataclass, field, replace

from app.notes import SEMITONES, note_name
from app.theory import chord_name, degree_to_semitones, scale_mode

BEATS_PER_BAR = 4

LEAD_START = 45 # the lead goes up from the first key note at or above A3, in semitones above C0
TOP_DEGREE = 14 # two octaves above that key note

# The instruments of a song and the tracks that each one plays.
PARTS = {
    "lead": ("lead",),
    "harmony": ("harmony",),
    "bass": ("bass",),
    "pads": ("pad_1", "pad_2", "pad_3"),
    "drums": ("kick", "snare", "hat"),
}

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

    Every track lasts exactly as long as the section. There is one chord per bar, which can
    be empty in a song that was not composed here.
    A sound can leave out tracks: the 8-bit sound has no pads or drums.
    """
    name: str
    chords: list[str]
    tracks: dict[str, list[Note]]
    lead_bars: list[str] = field(default_factory=list) # name of each bar of the lead, to change it
    beats_per_bar: float = BEATS_PER_BAR
    swing: float = 0 # from 0, where the halves of a beat are equal, to 1, where the first one is twice as long

    @property
    def beats(self) -> float:
        return len(self.chords) * self.beats_per_bar

    def first_bars(self, bars: int) -> "Section":
        """
        Copy the section with only its first bars.
        """
        tracks = {}
        for name, notes in self.tracks.items():
            left, tracks[name] = bars * self.beats_per_bar, []
            for note in notes:
                if left > 0:
                    tracks[name].append(Note(note.pitch, min(note.beats, left)))
                left -= note.beats
        return replace(self, chords=self.chords[:bars], tracks=tracks, lead_bars=self.lead_bars[:bars])

    def timeline(self, track: str, samples_per_beat: float) -> Iterator[tuple[int, str, int]]:
        """
        List the start, pitch and length of the notes of a track, in samples.

        Args:
            track (str): Name of the track. If the section does not have it, there are no notes.
            samples_per_beat (float): Length of a beat.

        Yields:
            tuple: Start, pitch and length of each note, without the rests.
        """
        for start, pitch, beats in self.played(track):
            yield round(start * samples_per_beat), pitch, round(beats * samples_per_beat)

    def played(self, track: str) -> Iterator[tuple[float, str, float]]:
        """
        List the start, pitch and length of the notes of a track in beats, with its swing.
        """
        beat = 0
        for note in self.tracks.get(track, []):
            if note.pitch is not None and self.swing:
                start = self._swung(beat)
                yield start, note.pitch, self._swung(beat + note.beats) - start
            elif note.pitch is not None:
                yield beat, note.pitch, note.beats
            beat += note.beats

    def _swung(self, beat: float) -> float:
        """
        Move a time in beats, so that the second half of each beat comes later.
        """
        whole, part = divmod(beat, 1)
        half = 0.5 + self.swing / 6
        return whole + (part * 2 * half if part < 0.5 else half + (part - 0.5) * 2 * (1 - half))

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
    melody: str | None = None # style that the melody comes from, if it is another one
    levels: dict[str, float] = field(default_factory=dict) # volume of the instruments that changed, from PARTS
    loop_from: int = 0 # place of the section where a loop starts again, to play what comes before only once

    @property
    def is_loop(self) -> bool:
        """
        Whether the song is made to start again as soon as it ends.
        """
        return self.sections[-1].name not in ("ending", "jingle")

    @property
    def lead_scale(self) -> list[str]:
        """
        The notes that the lead can play, from the lowest to the highest.
        """
        lowest = LEAD_START + (SEMITONES.index(self.key) - LEAD_START) % 12
        return [note_name(lowest + degree_to_semitones(scale_mode(self.scale), degree)) for degree in range(TOP_DEGREE + 1)]

    @property
    def scale_chords(self) -> list[str]:
        """
        The chord on each note of the scale.
        """
        return [chord_name(self.key, scale_mode(self.scale), degree) for degree in range(1, 8)]

    def level(self, track: str) -> float:
        """
        Get how loud a track is, where 1 is its usual volume.
        """
        return next((self.levels.get(name, 1) for name, tracks in PARTS.items() if track in tracks), 1)

    @property
    def seconds(self) -> float:
        beats = sum(section.beats for section in self.sections)
        return beats * 60 / self.tempo

    def only(self, tracks: Collection[str]) -> "Song":
        """
        Copy the song with only some of its tracks.
        """
        return replace(self, sections=[
            replace(section, tracks={name: section.tracks[name] for name in section.tracks if name in tracks})
            for section in self.sections
        ])

    def parts(self) -> dict[str, "Song"]:
        """
        Split the song into its instruments, leaving out those that never play.
        """
        parts = {name: self.only(tracks) for name, tracks in PARTS.items()}
        return {name: part for name, part in parts.items() if part._has_notes()}

    def _has_notes(self) -> bool:
        return any(
            note.pitch is not None
            for section in self.sections for notes in section.tracks.values() for note in notes
        )

    @classmethod
    def from_dict(cls, data: dict) -> "Song":
        """
        Rebuild a song that dataclasses.asdict turned into a dictionary.
        """
        sections = [
            Section(
                name=section["name"],
                chords=section["chords"],
                tracks={name: [Note(**note) for note in notes] for name, notes in section["tracks"].items()},
                lead_bars=section.get("lead_bars", []), # older songs do not have it
                beats_per_bar=section.get("beats_per_bar", BEATS_PER_BAR),
                swing=section.get("swing", 0),
            )
            for section in data["sections"]
        ]
        return cls(**{**data, "sections": sections})
