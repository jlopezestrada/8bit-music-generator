import argparse
from pathlib import Path

from app.composer import compose_song
from app.export import SOUNDS, WRITERS, save_song
from app.listener import BARS, arrange, hear
from app.notes import SEMITONES
from app.styles import STYLES
from app.synth import OUTPUT_DIR
from app.theory import PROGRESSIONS

def main(args: list | None = None):
    """
    Turn a recording of a melody into a song from the command line options, and save it.

    Args:
        args (list | None): Command line arguments. Those of the process by default.
    """
    parser = argparse.ArgumentParser(description="Makes a song from a melody that you hum or play")
    parser.add_argument("file", type=Path, help="16-bit WAV file that starts at the first beat of the melody")
    parser.add_argument("--tempo", type=int, required=True, help="beats per minute of the melody")
    parser.add_argument("--bars", type=int, choices=BARS, default=4, help="length of the melody")
    parser.add_argument("--style", choices=STYLES, default="adventure")
    parser.add_argument("--sound", choices=SOUNDS, default="8bit")
    parser.add_argument("--key", choices=SEMITONES, help="the one that fits best by default")
    parser.add_argument("--scale", choices=PROGRESSIONS, help="the one that fits best by default")
    parser.add_argument("--seconds", type=int, help="length of a full piece. By default, the song is a short loop")
    parser.add_argument("--seed", type=int, help="number that sets what the generator adds, random by default")
    parser.add_argument("--output", type=Path,
                        help=".wav, .ogg or .mp3 for the song, .mid for its notes, or .zip for a WAV file of each instrument")
    options = parser.parse_args(args)
    output = options.output or OUTPUT_DIR / f"{options.file.stem}-song.wav"

    if output.suffix not in WRITERS:
        parser.error(f"--output must end in {', '.join(WRITERS)}")
    try:
        notes = hear(options.file.read_bytes())
        melody = arrange(notes, options.tempo, options.bars, STYLES[options.style].beats_per_bar, options.key, options.scale)
        song = compose_song(options.style, seconds=options.seconds, seed=options.seed, **melody)
    except (OSError, ValueError) as error:
        parser.error(str(error))

    save_song(song, output, options.sound)
    print(f"{len(notes)} notes in {song.key} {song.scale}, with {' '.join(song.sections[0].chords)}, seed {song.seed}")
    print(f"Saved to {output}")

if __name__ == "__main__":
    main()
