import argparse
from pathlib import Path

from app.export import SOUNDS, WRITERS, save_song
from app.midi_reader import ROLES, read_midi
from app.synth import OUTPUT_DIR

def main(args: list | None = None):
    """
    Turn a MIDI file into a song from the command line options, and save it.

    Args:
        args (list | None): Command line arguments. Those of the process by default.
    """
    parser = argparse.ArgumentParser(description="Plays any MIDI file with the sounds of the generator")
    parser.add_argument("file", type=Path, help="MIDI file to read")
    parser.add_argument("--sound", choices=SOUNDS, default="8bit")
    parser.add_argument("--roles", choices=ROLES, nargs="+",
                        help="what each voice of the file plays, in order. By default, it is chosen from its notes")
    parser.add_argument("--transpose", type=int, default=0, help="semitones up, or down if negative")
    parser.add_argument("--tempo", type=int, help="beats per minute, those of the file by default")
    parser.add_argument("--loop", action="store_true", help="make a song that repeats without a gap")
    parser.add_argument("--output", type=Path,
                        help=".wav, .ogg or .mp3 for the song, .mid for its notes, or .zip for a WAV file of each instrument")
    options = vars(parser.parse_args(args))
    file, sound, output = options.pop("file"), options.pop("sound"), options.pop("output")
    output = output or OUTPUT_DIR / f"{file.stem}.wav"

    if output.suffix not in WRITERS:
        parser.error(f"--output must end in {', '.join(WRITERS)}")
    try:
        converted = read_midi(file.read_bytes(), **options)
    except (OSError, ValueError) as error:
        parser.error(str(error))

    song = converted.song
    save_song(song, output, sound)
    print(f"{file.name} in {song.key} {song.scale}, {song.tempo} BPM, {song.seconds:.0f} seconds")
    for voice in converted.voices:
        print(f" - {voice.name}: {len(voice.notes)} notes, played as {voice.role}")
    if converted.is_cut:
        print("The file is longer than that, so its end is left out")
    print(f"Saved to {output}")

if __name__ == "__main__":
    main()
