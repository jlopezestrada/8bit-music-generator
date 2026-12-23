import argparse
from pathlib import Path

from app.audio import AUDIO_WRITERS
from app.effects import EFFECTS, MAX_LENGTH, MAX_PITCH, MIN_LENGTH, MIN_PITCH, make_effect, write_effect
from app.notes import SEMITONES
from app.synth import OUTPUT_DIR

def main(args: list | None = None):
    """
    Make sound effects from the command line options and save them.

    Args:
        args (list | None): Command line arguments. Those of the process by default.
    """
    parser = argparse.ArgumentParser(description="8-bit sound effects for games")
    parser.add_argument("kinds", nargs="*", metavar="kind", help=f"{', '.join(EFFECTS)}. All of them by default")
    parser.add_argument("--seed", type=int, default=0, help="each number gives another variation")
    parser.add_argument("--key", choices=SEMITONES, help="key that the notes fit in, set by the seed by default")
    parser.add_argument("--pitch", type=int, default=0, help=f"semitones to move up or down, from {MIN_PITCH} to {MAX_PITCH}")
    parser.add_argument("--length", type=float, default=1, help=f"times the usual length, from {MIN_LENGTH} to {MAX_LENGTH}")
    parser.add_argument("--format", choices=[extension[1:] for extension in AUDIO_WRITERS], default="wav")
    parser.add_argument("--folder", type=Path, default=OUTPUT_DIR / "effects")
    options = vars(parser.parse_args(args))
    kinds, extension, folder = options.pop("kinds"), options.pop("format"), options.pop("folder")

    try:
        effects = [make_effect(kind, **options) for kind in kinds or EFFECTS]
    except ValueError as error:
        parser.error(str(error))
    folder.mkdir(parents=True, exist_ok=True)
    for effect in effects:
        path = folder / f"{effect.kind}-{effect.seed}.{extension}"
        with path.open("wb") as file:
            write_effect(effect, file, f".{extension}")
        print(f"Saved to {path}")

if __name__ == "__main__":
    main()
