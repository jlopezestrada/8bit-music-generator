from pydantic import BaseModel, Field, model_validator

MAX_LENGTH = 500 # notes, about 5 minutes of music on average
MAX_OCTAVE = 8 # higher octaves go beyond what a 44.1 kHz file can hold

class MelodyRequest(BaseModel):
    length: int = Field(default=50, ge=1, le=MAX_LENGTH)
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
