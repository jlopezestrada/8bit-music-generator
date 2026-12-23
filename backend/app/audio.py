"""
Writes audio files from blocks of samples, so that long songs use little memory.
"""
import wave
from collections.abc import Iterable
from functools import partial
from typing import BinaryIO

import numpy as np

from app.synth import SAMPLE_RATE

COMPRESSION = 0.2 # from 0 for the best quality to 1 for the smallest file

def _write_wav(blocks: Iterable[np.ndarray], file: BinaryIO):
    """
    Write samples as 16-bit WAV.

    Args:
        blocks (Iterable): Samples from -1 to 1, each with shape (samples, channels).
        file (BinaryIO): Open file to write to.
    """
    with wave.open(file, "wb") as output:
        for i, samples in enumerate(blocks):
            if i == 0:
                output.setnchannels(samples.shape[1])
                output.setsampwidth(2)
                output.setframerate(SAMPLE_RATE)
            output.writeframes((samples * np.iinfo(np.int16).max).astype("<i2").tobytes())

def _write_compressed(blocks: Iterable[np.ndarray], file: BinaryIO, audio_format: str):
    """
    Write samples in a compressed format, several times smaller than WAV.

    Args:
        blocks (Iterable): Samples from -1 to 1, each with shape (samples, channels).
        file (BinaryIO): Open file to write to.
        audio_format (str): "OGG" or "MP3".
    """
    from soundfile import SoundFile # not at the top, because the web demo does not have it

    output = None
    for samples in blocks:
        if output is None:
            output = SoundFile(
                file, "w", SAMPLE_RATE, samples.shape[1], format=audio_format, compression_level=COMPRESSION
            )
        # The OGG encoder can crash with long blocks, so it gets one second at a time.
        for start in range(0, len(samples), SAMPLE_RATE):
            output.write(samples[start:start + SAMPLE_RATE])
    output.close()

AUDIO_WRITERS = {
    ".wav": _write_wav,
    ".ogg": partial(_write_compressed, audio_format="OGG"),
    ".mp3": partial(_write_compressed, audio_format="MP3"),
}
