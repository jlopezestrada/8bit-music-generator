"""
Loops that have an intro, which plays only once.

The audio of a normal loop starts again from the beginning. With an intro, it goes back to a
later point, and its file says which one: a WAV file in its "smpl" part, and an OGG file in
the LOOPSTART and LOOPLENGTH comments. Many game engines read one or the other.

The echo and the reverb of the last bars have to sound over the start of the part that
repeats, but the first time that part comes after the intro. So the audio goes on for a few
bars after the end, until that echo is over, and repeats from the same place of those bars.
"""
import struct
from collections.abc import Iterable, Iterator
from dataclasses import replace
from math import ceil
from typing import BinaryIO

import numpy as np

from app.song import Song
from app.studio import ECHO_BEATS, ECHO_VOLUMES, REVERB_SECONDS
from app.synth import SAMPLE_RATE

RELEASE_SECONDS = 1 # of the longest note
MIDDLE_C = 60 # the note that samplers give to a file without another one

def loop_points(song: Song) -> tuple[int, int] | None:
    """
    Get the part that repeats in the audio of a song, in samples.

    Args:
        song (Song): Any song.

    Returns:
        tuple | None: The first sample that repeats, and the one after the last. None if
            the song is not a loop.
    """
    if not song.is_loop:
        return None
    lengths = _lengths(song)
    if not song.loop_from:
        return 0, sum(lengths)
    extra = _lengths(_with_more_bars(song))[-1]
    return sum(lengths[:song.loop_from]) + extra, sum(lengths) + extra

def loop_seconds(song: Song) -> tuple[float, float] | None:
    """
    Get the part that repeats in the audio of a song, in seconds.
    """
    points = loop_points(song)
    return points and tuple(round(point / SAMPLE_RATE, 5) for point in points)

def render_with_intro(song: Song, render) -> Iterator[np.ndarray]:
    """
    Render a loop with an intro that plays only once.

    Args:
        song (Song): Song with loop_from.
        render (Callable): One of the sounds, which renders a song.

    Yields:
        np.ndarray: Samples as those of the sound.
    """
    longer = _with_more_bars(song)
    left = sum(_lengths(longer)) # without the ringing after the last bar
    for block in render(longer):
        if left > 0:
            yield block[:left]
        left -= len(block)

def _with_more_bars(song: Song) -> Song:
    """
    Add the first bars of the part that repeats after the end, as many as the longest echo needs.
    """
    first = song.sections[song.loop_from]
    beat = 60 / song.tempo
    seconds = RELEASE_SECONDS + len(ECHO_VOLUMES) * ECHO_BEATS * beat + REVERB_SECONDS
    bars = min(ceil(seconds / (first.beats_per_bar * beat)), len(first.chords))
    return replace(song, loop_from=0, sections=[*song.sections, replace(first.first_bars(bars), name="ending")])

def _lengths(song: Song) -> list[int]:
    return [round(section.beats * SAMPLE_RATE * 60 / song.tempo) for section in song.sections]

def mark_wav(file: BinaryIO, start: int, end: int):
    """
    Say in a WAV file which part of it repeats.

    Args:
        file (BinaryIO): The whole file, open for writing and at its end.
        start (int): First sample that repeats.
        end (int): Sample after the last one.
    """
    period = round(1e9 / SAMPLE_RATE) # nanoseconds
    sampler = struct.pack("<9I", 0, 0, period, MIDDLE_C, 0, 0, 0, 1, 0)
    loop = struct.pack("<6I", 0, 0, start, end - 1, 0, 0) # forward, and without end
    file.write(b"smpl" + struct.pack("<I", len(sampler + loop)) + sampler + loop)
    size = file.tell()
    file.seek(4)
    file.write(struct.pack("<I", size - 8))
    file.seek(size)

def mark_ogg(contents: bytes, start: int, end: int) -> bytes:
    """
    Say in an OGG file which part of it repeats.

    Args:
        contents (bytes): Contents of an OGG Vorbis file.
        start (int): First sample that repeats.
        end (int): Sample after the last one.

    Returns:
        bytes: Contents of the file with the comments.
    """
    # The file starts with three packets: its format, its comments and its setup. The first
    # one has its own page, and so has the first sound after the other two.
    pages = _read_pages(contents)
    first = next(pages)
    packets, packet, after = [], b"", 0
    while len(packets) < 2:
        page = next(pages)
        place = page.body
        for size in page.sizes:
            packet += contents[place:place + size]
            place += size
            if size < 255: # a shorter piece ends the packet
                packets.append(packet)
                packet = b""
        after = page.end
        last = page.number

    comments, setup = packets
    header = b"\x03vorbis"
    maker = len(header) + 4 + struct.unpack_from("<I", comments, len(header))[0]
    count = struct.unpack_from("<I", comments, maker)[0]
    added = [f"LOOPSTART={start}".encode(), f"LOOPLENGTH={end - start}".encode()]
    comments = b"".join([
        comments[:maker], struct.pack("<I", count + len(added)),
        comments[maker + 4:-1], *(struct.pack("<I", len(comment)) + comment for comment in added), comments[-1:],
    ])

    result = [contents[:first.end], *_write_pages([comments, setup], first.stream)]
    moved = len(result) - 1 - last # pages more than before
    if not moved:
        return b"".join([*result, contents[after:]])
    for page in pages:
        result.append(_with_checksum(
            contents[page.start:page.start + 18] + struct.pack("<I", page.number + moved) + bytes(4)
            + contents[page.start + 26:page.end]
        ))
    return b"".join(result)

class _Page:
    """
    A piece of an OGG file: a header, the sizes of the pieces of its packets, and those pieces.
    """
    def __init__(self, contents: bytes, start: int):
        self.start = start
        self.stream, self.number = struct.unpack_from("<II", contents, start + 14)
        self.body = start + 27 + contents[start + 26]
        self.sizes = contents[start + 27:self.body]
        self.end = self.body + sum(self.sizes)

def _read_pages(contents: bytes) -> Iterator[_Page]:
    start = 0
    while contents[start:start + 4] == b"OggS":
        page = _Page(contents, start)
        yield page
        start = page.end

def _write_pages(packets: Iterable[bytes], stream: int) -> list[bytes]:
    """
    Write packets in pages, from the second page of a file.
    """
    sizes, body = [], b""
    for packet in packets:
        sizes += [255] * (len(packet) // 255) + [len(packet) % 255]
        body += packet
    pages, place, continues = [], 0, False
    for number, first in enumerate(range(0, len(sizes), 255), start=1):
        part = bytes(sizes[first:first + 255])
        header = b"OggS" + struct.pack("<BBqIII", 0, continues, 0, stream, number, 0) + bytes([len(part)])
        pages.append(_with_checksum(header + part + body[place:place + sum(part)]))
        place += sum(part)
        continues = part[-1] == 255
    return pages

def _with_checksum(page: bytes) -> bytes:
    checksum = 0
    for byte in page:
        checksum = (checksum << 8 & 0xffffffff) ^ CHECKSUMS[checksum >> 24 ^ byte]
    return page[:22] + struct.pack("<I", checksum) + page[26:]

def _checksum_of(byte: int) -> int:
    value = byte << 24
    for _ in range(8):
        value = (value << 1 ^ 0x04c11db7) & 0xffffffff if value >> 31 else value << 1
    return value

CHECKSUMS = [_checksum_of(byte) for byte in range(256)]
