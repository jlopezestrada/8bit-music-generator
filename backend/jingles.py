import argparse
from pathlib import Path

from app.effects import MAX_LENGTH, MIN_LENGTH
from app.export import SOUNDS, WRITERS, save_song
from app.jingles import JINGLES, make_jingle
from app.notes import SEMITONES
from app.synth import OUTPUT_DIR

def main(args: list | None = None):
    """
    Make jingles from the command line options and save them.

    Args:
        args (list | None): Command line arguments. Those of the process by default.
    """
    parser = argparse.ArgumentParser(description="Tunes of a few seconds for the moments of a game")
    parser.add_argument("kinds", nargs="*", metavar="kind", help=f"{', '.join(JINGLES)}. All of them by default")
    parser.add_argument("--sound", choices=SOUNDS, default="8bit")
    parser.add_argument("--seed", type=int, default=0, help="each number gives another variation")
    parser.add_argument("--key", choices=SEMITONES, help="key note, to match a song, set by the seed by default")
    parser.add_argument("--length", type=float, default=1, help=f"times the usual length, from {MIN_LENGTH} to {MAX_LENGTH}")
    parser.add_argument("--format", choices=[extension[1:] for extension in WRITERS], default="wav")
    parser.add_argument("--folder", type=Path, default=OUTPUT_DIR / "jingles")
    options = vars(parser.parse_args(args))
    kinds, sound, extension, folder = (options.pop(name) for name in ("kinds", "sound", "format", "folder"))

    try:
        jingles = [make_jingle(kind, **options) for kind in kinds or JINGLES]
    except ValueError as error:
        parser.error(str(error))
    for jingle in jingles:
        path = folder / f"{jingle.style}-{jingle.seed}.{extension}"
        save_song(jingle, path, sound)
        print(f"Saved to {path}")

if __name__ == "__main__":
    main()
