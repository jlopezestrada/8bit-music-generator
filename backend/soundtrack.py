import argparse
import json
from pathlib import Path

from app.audio import AUDIO_WRITERS
from app.composer import compose_song
from app.effects import EFFECTS, make_effect, write_effect
from app.export import SOUNDS, save_song
from app.jingles import JINGLES, make_jingle
from app.notes import SEMITONES
from app.soundtrack import TRACKS, plan_soundtrack
from app.styles import STYLES
from app.synth import OUTPUT_DIR

def main(args: list | None = None):
    """
    Make all the music, jingles and sound effects of a game from the command line options.

    Args:
        args (list | None): Command line arguments. Those of the process by default.
    """
    parser = argparse.ArgumentParser(description="All the music, jingles and sound effects of a game")
    parser.add_argument("--style", choices=STYLES, default="adventure", help="style of the melody of the main theme")
    parser.add_argument("--sound", choices=SOUNDS, default="8bit")
    parser.add_argument("--key", choices=SEMITONES, help="key of every song, random by default")
    parser.add_argument("--seed", type=int, help="repeat a soundtrack by giving the same seed and options")
    parser.add_argument("--format", choices=[extension[1:] for extension in AUDIO_WRITERS], default="ogg")
    parser.add_argument("--folder", type=Path, default=OUTPUT_DIR / "soundtrack")
    options = vars(parser.parse_args(args))
    sound, extension, folder = (options.pop(name) for name in ("sound", "format", "folder"))

    try:
        plan = plan_soundtrack(**options)
    except ValueError as error:
        parser.error(str(error))
    seed, key = plan["seed"], plan["key"]
    print(f"Soundtrack in {key}, seed {seed}")

    details = []
    for name, song_options in plan["songs"].items():
        song = compose_song(**song_options)
        file = f"music/{name}.{extension}"
        save_song(song, folder / file, sound)
        details.append({"file": file, "title": TRACKS[name].title, "loop": song.is_loop, "seconds": song.seconds, "tempo": song.tempo})
        print(f" - {TRACKS[name].title}: {song.key} {song.scale}, {song.tempo} BPM, {song.seconds:.0f} seconds")
    (folder / "music.json").write_text(json.dumps(details, indent=2))

    for kind in JINGLES:
        save_song(make_jingle(kind, seed, key), folder / f"jingles/{kind}.{extension}", sound)
    (folder / "effects").mkdir(exist_ok=True)
    for kind in EFFECTS:
        with (folder / f"effects/{kind}.{extension}").open("wb") as file:
            write_effect(make_effect(kind, seed, key), file, f".{extension}")
    print(f"Saved to {folder}, with {len(JINGLES)} jingles and {len(EFFECTS)} sound effects")

if __name__ == "__main__":
    main()
