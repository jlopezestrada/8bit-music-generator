import argparse
from pathlib import Path

from app.composer import compose_song, compose_versions
from app.export import SOUNDS, WRITERS, mute, save_song
from app.notes import SEMITONES
from app.song import PARTS
from app.styles import STYLES
from app.synth import OUTPUT_DIR
from app.theory import SCALES

def main(args: list | None = None):
    """
    Compose a song from the command line options and save it.

    Args:
        args (list | None): Command line arguments. Those of the process by default.
    """
    parser = argparse.ArgumentParser(description="8-Bit Music Generator")
    parser.add_argument("--style", choices=STYLES, default="adventure")
    parser.add_argument("--sound", choices=SOUNDS, default="8bit")
    parser.add_argument("--mute", choices=PARTS, nargs="+", default=[], help="instruments to leave out")
    parser.add_argument("--key", choices=SEMITONES, help="random by default")
    parser.add_argument("--scale", choices=SCALES, help="the style's own by default")
    parser.add_argument("--tempo", type=int, help="beats per minute, set by the style by default")
    parser.add_argument("--seconds", type=int, help="approximate length of a full piece, instead of a short loop")
    parser.add_argument("--sections", nargs="+", metavar="SECTION",
                        help="intro, theme, episode-1, episode-2... and ending, to choose them instead of the length")
    parser.add_argument("--seed", type=int, help="repeat a song by giving the same seed and options")
    parser.add_argument("--melody", choices=STYLES,
                        help="style of another song with the same seed, to make a version of it with the same melody")
    parser.add_argument("--versions", action="store_true", help="save the song in every style, all with the same melody")
    parser.add_argument("--output", type=Path, default=OUTPUT_DIR / "song.wav",
                        help=".wav, .ogg or .mp3 for the song, .mid for its notes, or .zip for a WAV file of each instrument")
    options = vars(parser.parse_args(args))
    output, sound, muted = options.pop("output"), options.pop("sound"), options.pop("mute")
    versions = options.pop("versions")

    if output.suffix not in WRITERS:
        parser.error(f"--output must end in {', '.join(WRITERS)}")
    try:
        if versions:
            songs = {output.with_stem(f"{output.stem}-{style}"): song for style, song in compose_versions(**options).items()}
        else:
            songs = {output: compose_song(**options)}
        songs = {path: mute(song, muted, sound) for path, song in songs.items()}
    except ValueError as error:
        parser.error(str(error))

    for path, song in songs.items():
        save_song(song, path, sound)
        print(f"{song.style} in {song.key} {song.scale}, {song.tempo} BPM, {song.seconds:.0f} seconds, seed {song.seed}")
        print(f"Sound: {sound}")
        for section in song.sections:
            print(f" - {section.name}: {' '.join(section.chords)}")
        print(f"Saved to {path}")

if __name__ == "__main__":
    main()
