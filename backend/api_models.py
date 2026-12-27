from typing import Annotated, Literal

from pydantic import BaseModel, Field, model_validator

from app.composer import MAX_LEVEL, MAX_SECONDS, MAX_SEED, MAX_TEMPO, MIN_LEVEL, MIN_SECONDS, MIN_TEMPO
from app.effects import MAX_LENGTH, MAX_PITCH, MIN_LENGTH, MIN_PITCH
from app.export import SOUNDS
from app.listener import BARS
from app.midi_reader import MAX_TRANSPOSE, ROLES
from app.notes import SEMITONES
from app.song import PARTS
from app.soundtrack import MAX_VARIATION, TRACKS
from app.styles import METERS, STYLES
from app.theory import PROGRESSIONS, SCALES

MAX_NOTES = 500 # notes, about 5 minutes of music on average
MAX_OCTAVE = 8 # higher octaves go beyond what a 44.1 kHz file can hold

class MelodyRequest(BaseModel):
    length: int = Field(default=50, ge=1, le=MAX_NOTES)
    start_octave: int = Field(default=3, ge=0, le=MAX_OCTAVE)
    end_octave: int = Field(default=5, ge=0, le=MAX_OCTAVE)

    @model_validator(mode="after")
    def check_octave_order(self):
        """
        Check that the octave range is not reversed.
        """
        if self.start_octave > self.end_octave:
            raise ValueError("start_octave must not be higher than end_octave")
        return self

class MelodyResponse(BaseModel):
    song_id: str
    notes: list
    wav_url: str

class SongRequest(BaseModel):
    style: Literal[*STYLES] = "adventure"
    sound: Literal[*SOUNDS] = Field(default="8bit", description="The same song can be made in every sound")
    mute: list[Literal[*PARTS]] = Field(default=[], description="Instruments to leave out")
    key: Literal[*SEMITONES] | None = Field(default=None, description="Chosen at random by default")
    scale: Literal[*SCALES] | None = Field(default=None, description="The style's own by default")
    tempo: int | None = Field(
        default=None, ge=MIN_TEMPO, le=MAX_TEMPO, description="Beats per minute, set by the style by default"
    )
    seconds: int | None = Field(
        default=None, ge=MIN_SECONDS, le=MAX_SECONDS,
        description="Approximate length of a full piece. By default, the song is a short loop"
    )
    sections: list[str] | None = Field(
        default=None, examples=[["intro", "theme", "episode-1", "theme", "ending"]],
        description="Sections of a full piece, instead of its length. Without an ending, the piece is a loop"
    )
    seed: int | None = Field(
        default=None, ge=0, le=MAX_SEED, description="The same seed and settings always give the same song"
    )
    melody: Literal[*STYLES] | None = Field(
        default=None,
        description="Style of another song with the same seed, to make a version of it with the same melody"
    )
    edits: dict[str, list[tuple[int | None, float]]] | None = Field(
        default=None, examples=[{"theme.3": [[7, 1], [None, 1], [9, 2]]}],
        description="Bars of the melody to change, by the names in lead_bars of the song's JSON file. Each note is "
        "its place in lead_scale, or null for a rest, and its beats"
    )
    chords: list[Annotated[int, Field(ge=1, le=7)]] | None = Field(
        default=None, examples=[[1, 5, 6, 4]],
        description="Chords of the first four bars of the theme, or of all eight, by their place in scale_chords"
    )
    swing: int | None = Field(
        default=None, ge=0, le=100, description="How much longer the first half of each beat is. The style's own by default"
    )
    levels: dict[Literal[*PARTS], Annotated[int, Field(ge=MIN_LEVEL, le=MAX_LEVEL)]] = Field(
        default={}, examples=[{"bass": 150}], description="Volume of some instruments, as a percentage of the usual one"
    )
    intro_once: bool = Field(
        default=False,
        description="Play the intro only once, and repeat the rest. It needs sections that start with an intro and have "
        "no ending. The WAV and OGG files say where the loop starts"
    )

class NoteHeard(BaseModel):
    start: float = Field(ge=0, description="Seconds from the start of the recording")
    end: float = Field(gt=0, description="Seconds from the start of the recording")
    pitch: int = Field(ge=0, le=127, description="Semitones, as in MIDI, where 60 is C4")

class ArrangeRequest(BaseModel):
    notes: list[NoteHeard] = Field(max_length=MAX_NOTES, description="The melody, with one note at a time")
    tempo: int = Field(ge=MIN_TEMPO, le=MAX_TEMPO, description="Beats per minute that the melody follows")
    bars: Literal[*BARS] = Field(default=4, description="Length of the melody, which repeats to fill the theme of a song")
    beats_per_bar: Literal[*METERS] = 4
    key: Literal[*SEMITONES] | None = Field(default=None, description="The one that fits best by default")
    scale: Literal[*PROGRESSIONS] | None = Field(default=None, description="The one that fits best by default")

class Arrangement(BaseModel):
    """
    Options of SongRequest for a song with the melody.
    """
    key: str
    scale: str
    tempo: int
    chords: list[int]
    edits: dict[str, list[tuple[int | None, float]]]

class SectionSummary(BaseModel):
    name: str
    chords: list[str]

class SavedSong(BaseModel):
    """
    What every song has, with the addresses of its files.
    """
    song_id: str
    sound: str
    key: str
    scale: str
    tempo: int
    seconds: float
    loop: tuple[float, float] | None = Field(
        description="Start and end in seconds of the part of the audio that repeats, or null for a piece with an ending. "
        "After an intro, the audio goes on for some bars past the end of the song, so that the echo has no gap"
    )
    sections: list[SectionSummary]
    wav_url: str
    score_url: str
    ogg_url: str
    mp3_url: str
    midi_url: str
    tracks_url: str

class SongResponse(SavedSong):
    mute: list[str]
    style: str
    melody: str | None
    seed: int
    lead_scale: list[str]
    scale_chords: list[str]

class ConvertRequest(BaseModel):
    sound: Literal[*SOUNDS] = "8bit"
    roles: list[Literal[*ROLES]] | None = Field(
        default=None, description="What each voice of the file plays, in order. Chosen from its notes by default"
    )
    transpose: int = Field(default=0, ge=-MAX_TRANSPOSE, le=MAX_TRANSPOSE, description="Semitones up, or down if negative")
    tempo: int | None = Field(default=None, ge=MIN_TEMPO, le=MAX_TEMPO, description="That of the file by default")
    loop: bool = Field(default=False, description="Whether the song repeats without a gap")
    seconds: int = Field(default=MAX_SECONDS, ge=1, le=MAX_SECONDS, description="Longest song. The rest is left out")

class VoiceSummary(BaseModel):
    name: str
    notes: int = Field(description="Number of notes")
    is_drums: bool
    role: str

class ConvertedSong(SavedSong):
    voices: list[VoiceSummary]
    is_cut: bool = Field(description="Whether the file is longer than the song")

class SoundtrackRequest(BaseModel):
    seed: int | None = Field(default=None, ge=0, le=MAX_SEED, description="Random by default")
    style: Literal[*STYLES] = Field(default="adventure", description="Style of the melody of the main theme")
    key: Literal[*SEMITONES] | None = Field(default=None, description="Key of every song. Set by the seed by default")
    variations: dict[Literal[*TRACKS], Annotated[int, Field(ge=0, le=MAX_VARIATION)]] = Field(
        default={}, examples=[{"town": 1}], description="Number of other melodies to skip in some tracks"
    )

class SoundtrackResponse(BaseModel):
    seed: int
    key: str
    songs: dict[str, SongRequest]

class ClipRequest(BaseModel):
    seed: int = Field(default=0, ge=0, le=MAX_SEED, description="Each number gives another variation")
    key: Literal[*SEMITONES] | None = Field(
        default=None, description="Key that the notes fit in, such as the key of a song. Set by the seed by default"
    )
    length: float = Field(default=1, ge=MIN_LENGTH, le=MAX_LENGTH, description="Times the usual length")

class JingleRequest(ClipRequest):
    sound: Literal[*SOUNDS] = Field(default="8bit", description="The same jingle can be made in every sound")

class EffectRequest(ClipRequest):
    pitch: int = Field(default=0, ge=MIN_PITCH, le=MAX_PITCH, description="Semitones up, or down if negative")
