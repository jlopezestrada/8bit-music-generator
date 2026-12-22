# 8bit-music-generator
Python-based 8-bit music generator. It composes quick tunes, and longer pieces for games or ambient music.

## Use the web player

With Docker:

```bash
docker build -t 8bit-music-generator backend
docker run -p 8000:8000 8bit-music-generator
```

Or with Python 3.13:

```bash
cd backend
pip install -r requirements.txt
python api.py
```

Open http://127.0.0.1:8000, pick a style and press **Make a song**. You can listen, switch between sounds, repeat a loop without a gap, and download the song in five ways:

- **MP3:** a small file that plays anywhere. Some programs add a short silence when they repeat an MP3.
- **OGG:** a small file that loops without a gap, for games.
- **WAV:** the full quality, in a file 4 to 8 times larger.
- **MIDI:** the notes, to edit them in a music program or see them as sheet music. That program chooses the sound.
- **Separate tracks:** a ZIP with a WAV file for each instrument. They all have the same length, so a game can play them together and bring instruments in and out.

The address of the page always brings back the song on screen.

## Use the command line

```bash
cd backend
pip install -r requirements.txt

python main.py                                  # a quick adventure loop
python main.py --style battle --key E --seed 7  # the same battle loop every time
python main.py --style ambient --seconds 300    # a full piece of about 5 minutes
python main.py --style calm --sound modern      # a softer sound, with pads and drums
python main.py --seed 7 --output song.mp3       # a small file
python main.py --seed 7 --output song.mid       # the notes, as MIDI
python main.py --seed 7 --output song.zip       # a WAV file for each instrument
```

The song is saved to `backend/generated_melodies/song.wav`. Add `--output` to choose another file. Its ending, `.wav`, `.ogg`, `.mp3`, `.mid` or `.zip`, sets what is saved.

| Option | Default | Allowed |
| --- | --- | --- |
| `style` | `adventure` | `adventure`, `battle`, `calm`, `victory`, `ambient` |
| `sound` | `8bit` | `8bit`, `console`, `modern` |
| `key` | random | `C`, `C#`, `D` ... `B` |
| `scale` | set by the style | `major`, `minor`, `major_pentatonic`, `minor_pentatonic` |
| `tempo` | set by the style | 40 to 240 beats per minute |
| `seconds` | a 16-bar loop | 30 to 600, approximate |
| `seed` | random | 0 to 2147483647 |

The same seed and options always give the same song. Changing only the key or the tempo of a loop keeps its melody.

There are three sounds, and any song can be made in all of them:

- `8bit` plays the lead, harmony and bass as plain square waves, in mono.
- `console` imitates the channels of a NES, with thinner pulse waves, a triangle bass and noise drums, in mono.
- `modern` uses softer instruments and adds pads, drums, echo and reverb, in stereo.

## Use the API

The web player and the API run together, as shown above. Create a song with the options in the table, then download it from the URLs in the response:

```bash
curl -X POST http://127.0.0.1:8000/songs \
  -H "Content-Type: application/json" \
  -d '{"style": "ambient", "seconds": 120}'

curl -o song.wav http://127.0.0.1:8000/songs/<song_id>.wav
curl -o song.json http://127.0.0.1:8000/songs/<song_id>.json
```

The JSON file holds every note of the song, also those of instruments that its sound leaves out. Change the ending to `.ogg`, `.mp3`, `.mid` or `.zip` for the other formats, which are made when you ask for them. `GET /options` lists every style, sound, key and scale. `POST /generate` still makes a melody of random notes.

Songs are saved in `backend/generated_melodies/songs`. When they take more than 500 MB, the oldest are deleted.

The interactive documentation is at http://127.0.0.1:8000/docs.

## How a song is made

1. `app/composer.py` writes the song: a key, chords, a theme that returns, and contrasting parts. `app/styles.py` sets the character of each style and `app/theory.py` holds the scales and chords.
2. `app/synth.py`, `app/console.py` or `app/modern.py` plays it, depending on the sound.
3. `app/export.py` saves it as WAV, OGG, MP3 or separate tracks. `app/midi.py` writes the MIDI file.
4. `web/` holds the web player, which uses the API. It is plain HTML, CSS and JavaScript, with nothing to build.

To add a style, add an entry to `STYLES` in `app/styles.py`, and it also appears in the web player. To change the modern instruments, edit `INSTRUMENTS` in `app/modern.py`.

## Play through the speakers

`app/player.py` plays melodies directly. It needs the PortAudio system library (`libportaudio2` on Debian and Ubuntu).

## Run the tests

```bash
cd backend
pip install -r requirements-dev.txt
pytest
ruff check .
```
