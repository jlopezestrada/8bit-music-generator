# 8bit-music-generator
Python-based 8-bit music generator. It composes quick tunes, and longer pieces for games or ambient music, makes sound effects, and plays your MIDI files with the sounds of old consoles.

## Try the demo

The public demo at https://jlopezestrada.github.io/8bit-music-generator/ is the web player with the generator inside, so songs and effects are made in your browser and nothing is sent to a server. The first song downloads about 9 MB of Python from jsDelivr. The demo makes pieces of up to 3 minutes. For longer ones, run the generator on your computer as shown below.

After the first visit, the demo also works without a connection. To have it as an app with its own icon, use **Install** in the address bar of Chrome or Edge, or **Add to Home Screen** in the share menu of an iPhone or iPad.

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

**Your own order** lets you choose the sections of a piece: add, repeat, move or remove the intro, the theme, the episodes and the ending. Each episode has its own melody, which stays the same when you move it. A piece without an ending is a loop, so it can be long background music for a game.

**The same melody in every style** turns a song into versions of itself: a calm one for a town, a tense one for a battle, a bold one for a victory. They share the melody and the key, and have their own tempo, chords and drums, so a whole game sounds connected. Download each one, or all of them together.

**Run**, **Space** and **City**, above the notes, play the song as an animation in pixel art. Everything in them is a note: in Run, for example, the melody is the path of platforms, the harmony the gems and the bass the blocks on the ground. **Video**, under Download, saves one of them with the song as an MP4 file, wide or tall for a phone. Your browser makes the video, so it needs a recent Chrome, Edge, Firefox or Safari.

**Edit the melody** opens an editor under the player. Choose a note with the arrows, or click on it, then make it higher or lower, silence it, split it in two or join it with the next one. You hear each change at once. A change to the theme also applies each time that the theme returns, and to the versions in other styles. A waltz has bars of three beats, so it plays the second half of a longer bar twice as fast. The new notes stay in the scale of the song, and the chords, bass and drums do not change.

**Chords and swing** changes the chord of each bar of the theme. The melody keeps its rhythm and moves to fit them, and the bass and harmony follow. The swing makes the first half of each beat longer, as in jazz. Under the name of each **instrument** there is a slider for its volume.

The buttons under **Instruments** switch each instrument on and off, for example to make a version without drums. The downloads have the instruments that you hear.

The address of the page always brings back the song on screen, with the same instruments and your changes to the melody.

For a game, a loop can have an intro that plays only once. In **Your own order**, start with an intro, remove the ending, and choose **Play the intro only once, and repeat the rest**. The files say where the loop starts, so many game engines repeat them well without any setting: WAV files have it in their `smpl` part, which Godot can read, and OGG files in the `LOOPSTART` and `LOOPLENGTH` comments that RPG Maker uses. MP3 files have no place for it.

**Surprise me** makes a song in any style and sound. **Save** keeps a song in the list of saved songs, which stays in your browser for the next visits.

**Radio** plays new songs one after another, without end, with the animations. Choose the styles and sounds that can play, or a group such as **To relax**, and leave it on while you study or draw. You can save the songs that you like, or open them in the player.

**Your melody** makes a song from a tune that you have in mind. Hum it to the microphone, or play it on the piano of the page with the mouse, your fingers or the letters of your keyboard. You hear a bar of clicks first, to give you the tempo. The generator then finds the key, moves each note to the beat, chooses the chords, and adds the bass, the harmony and the drums of the style that you choose. In the player you can correct any note, and everything else works too: the other styles and sounds, longer pieces and videos. On your computer, the microphone only works at the address `localhost` or `127.0.0.1`.

**Soundtrack** makes all the music of a game at once: ten songs for the title screen, the town, the open field, the shop, the dungeon, the battle, the boss, a goodbye, the victory and the credits. A main theme returns in several of them with another character, and all of them share a key. Listen to each one, ask for **Another melody** where you want it, or press **Edit** to open it in the player. **Get everything** downloads a ZIP with the songs, jingles and sound effects, and a list that says which songs are loops.

**Jingles** are tunes of a few seconds for the moments of a game: a battle won, a level up, an item found, a secret, the start, a night at the inn, a life lost and a game over. They have their own page, where each press makes a new one, in any of the sounds. Choose the key of your song so that they fit together.

**MIDI files** plays any song that you have as MIDI, with any of the sounds. Choose a file, or drop it on the page. Each part of the file becomes the lead, the harmony, the bass, the chords or the drums, and you can change which, along with the pitch and the tempo. It can also repeat without a gap, for a game. There are seven famous melodies to try it, from *Für Elise* to the *Turkish March*. A file can have up to 1 MB and 10 minutes.

**Sound effects** has its own page too, with twenty kinds: jumps, coins, power-ups, lasers, explosions, hits, menu clicks, errors, healing, charges, teleports, ice, fire, swords, bounces, splashes, steps, doors, voices and alarms. Each press makes a new one. You can change its pitch and length, and choose the key of your song so that they fit together. **Whole set** downloads one effect of each kind.

## Play the game

**Chiptail and the Great Quiet** is an 8-bit adventure with music of the generator. A mad last note has frozen the land, and Chip, a squirrel with a tuning fork, sets out to win back its six Voices. Each one is an instrument: bass, drums, harmony, pads, echo and lead. With each Voice, every song of the game gains that instrument.

Start the web player and open http://127.0.0.1:8000/game/. It is plain JavaScript, so it also runs from any web server that serves the folder `backend/web`. The game is being built in chapters.

| | Keyboard | Gamepad |
| --- | --- | --- |
| Walk | Arrows or WASD | Stick or cross |
| Hit, talk, lift | Z or space | A |
| Use the tool | X | X |
| Roll | C or shift | B |
| Change the tool | Q and E | L and R |
| Menu, map | Enter, M | Start, Select |

On a phone, the buttons are on the screen. Hits in time with the music are stronger.

`backend/game/docs/` explains the design, the art and how to add things. The songs of the game are composed by `python -m game.music`, and the sound effects by `python -m game.sounds`.

## Use the command line

```bash
cd backend
pip install -r requirements.txt

python main.py                                  # a quick adventure loop
python main.py --style battle --key E --seed 7  # the same battle loop every time
python main.py --style ambient --seconds 300    # a full piece of about 5 minutes
python main.py --sections theme episode-1 theme episode-2 # a long loop, with the sections that you choose
python main.py --style calm --seed 7 --versions  # the same melody in every style
python main.py --style calm --sound modern      # a softer sound, with pads and drums
python main.py --sound modern --mute drums lead # only the harmony, bass and pads
python main.py --chords 1 5 6 4 --swing 60 --levels bass=150 lead=80
python main.py --seed 7 --output song.mp3       # a small file
python main.py --seed 7 --output song.mid       # the notes, as MIDI
python main.py --seed 7 --output song.zip       # a WAV file for each instrument
```

The song is saved to `backend/generated_melodies/song.wav`. Add `--output` to choose another file. Its ending, `.wav`, `.ogg`, `.mp3`, `.mid` or `.zip`, sets what is saved.

| Option | Default | Allowed |
| --- | --- | --- |
| `style` | `adventure` | `adventure`, `battle`, `calm`, `victory`, `ambient`, `mystery`, `boss`, `sad`, `playful`, `journey`, `wonder`, `dance`, `waltz`, `jazz`, `western`, `island` |
| `sound` | `8bit` | `8bit`, `console`, `handheld`, `computer`, `arcade`, `16bit`, `modern` |
| `mute` | none | instruments to leave out: `lead`, `harmony`, `bass`, `pads`, `drums` |
| `key` | random | `C`, `C#`, `D` ... `B` |
| `scale` | set by the style | `major`, `minor`, `major_pentatonic`, `minor_pentatonic`, `harmonic_minor`, `dorian`, `phrygian`, `lydian`, `mixolydian` |
| `tempo` | set by the style | 40 to 240 beats per minute |
| `seconds` | a 16-bar loop | 30 to 600, approximate |
| `sections` | set by `seconds` | `intro`, `theme`, `episode-1`, `episode-2` ... and `ending`, which can only be the last one. Up to 600 seconds |
| `seed` | random | 0 to 2147483647 |
| `chords` | from the seed | 4 or 8 numbers from 1 to 7: the chords of the theme, by their place in the scale |
| `swing` | set by the style | 0 to 100 percent |
| `levels` | 100 | the volume of some instruments, from 10 to 200 percent, such as `bass=150` |
| `melody` | its own | a style. The song is a version of the one with that style and the same seed |

The same seed and options always give the same song. Changing only the key, the tempo or the sections keeps the melody.

There are seven sounds, and any song can be made in all of them:

- `8bit` plays the lead, harmony and bass as plain square waves, in mono.
- `console` imitates the channels of a NES, with thinner pulse waves, a triangle bass and noise drums, in mono.
- `handheld` imitates a Game Boy: round pulse waves, a bass with a recorded wave, and metallic hi-hats, in stereo.
- `computer` imitates the chip of a Commodore 64: a lead that never stops moving, a bass with a filter that closes, and buzzing chords, in mono.
- `arcade` is the console sound with more channels, like some game cartridges had: the lead slides into long notes and has an echo, and the chords play as fast arpeggios, in mono.
- `16bit` imitates a Mega Drive: brass, electric piano, a slapped bass, strings and recorded drums, with echo, in stereo.
- `modern` uses softer instruments and adds pads, drums, echo and reverb, in stereo.

`effects.py` makes sound effects, and saves them in `backend/generated_melodies/effects`:

```bash
python effects.py                               # one of each kind
python effects.py coin jump --seed 5 --key E    # another variation, to use with a song in E
python effects.py laser --pitch -4 --length 1.5 --format ogg
```

The kinds are `jump`, `coin`, `powerup`, `laser`, `explosion`, `hit`, `click`, `error`, `heal`, `charge`, `teleport`, `freeze`, `fire`, `swing`, `bounce`, `splash`, `step`, `door`, `talk` and `alarm`. The same seed and options always give the same effect.

`jingles.py` makes jingles, and saves them in `backend/generated_melodies/jingles`:

```bash
python jingles.py                                        # one of each kind
python jingles.py item --sound console --seed 5 --key E  # to use with a song in E
python jingles.py fanfare gameover --length 1.5 --format ogg
```

The kinds are `fanfare`, `levelup`, `item`, `secret`, `start`, `rest`, `fail` and `gameover`.

`soundtrack.py` makes all the music of a game, with its jingles and sound effects, and saves it in `backend/generated_melodies/soundtrack`:

```bash
python soundtrack.py --sound console --seed 7
python soundtrack.py --style battle --key E --format mp3 # the main theme has the melody of a battle song
```

`listen.py` makes a song from a WAV file with a melody that you hum or play, which has to start on its first beat:

```bash
python listen.py hum.wav --tempo 100 --style calm --sound modern
python listen.py hum.wav --tempo 100 --bars 8 --key G --seconds 90 --output song.mp3
```

`convert.py` plays a MIDI file with the sounds of the generator, and saves it in `backend/generated_melodies`:

```bash
python convert.py song.mid --sound console
python convert.py song.mid --sound 16bit --transpose 2 --loop --output song.ogg
python convert.py song.mid --roles lead none bass drums # what each part of the file plays, in order
```

It chooses what each part plays and prints it. The roles are `lead`, `harmony`, `bass`, `pads`, `drums`, `all` (for a piano: the melody, chords and bass together) and `none`.

## Use the API

The web player and the API run together, as shown above. Create a song with the options in the table, then download it from the URLs in the response:

```bash
curl -X POST http://127.0.0.1:8000/songs \
  -H "Content-Type: application/json" \
  -d '{"style": "ambient", "seconds": 120}'

curl -o song.wav http://127.0.0.1:8000/songs/<song_id>.wav
curl -o song.json http://127.0.0.1:8000/songs/<song_id>.json
```

The API takes `mute`, `sections` and `chords` as lists, such as `["drums"]`, and `levels` as an object, such as `{"bass": 150}`. The JSON file holds every note of the song, also those of instruments that are muted or that its sound leaves out. Change the ending to `.ogg`, `.mp3`, `.mid` or `.zip` for the other formats, which are made when you ask for them. `GET /options` lists every style, sound, instrument, key, scale and kind of section. `POST /generate` still makes a melody of random notes.

Songs are saved in `backend/generated_melodies/songs`. When they take more than 500 MB, the oldest are deleted.

`edits` changes bars of the melody. The JSON file names each bar in `lead_bars`, and the response lists the notes to choose from in `lead_scale`, from 0 to 14. Each new note is its place in that list, or `null` for a rest, and its beats, in steps of 0.25. A bar has 4 beats:

```json
{"style": "calm", "seed": 7, "edits": {"theme.3": [[7, 1], [null, 1], [9, 2]]}}
```

`POST /versions.zip` takes the same options and returns a ZIP with an OGG file of the song in every style.

`POST /soundtrack` takes a `seed`, a `style`, a `key` and `variations`, such as `{"town": 1}` for another town. It returns the options of each song, to make them with `POST /songs`.

Sound effects and jingles need only one request. They take the same options as `effects.py` and `jingles.py`, and end in `.wav`, `.ogg` or `.mp3`, or in `.mid` for the notes of a jingle:

```bash
curl -o coin.wav "http://127.0.0.1:8000/effects/coin.wav?seed=5&key=E"
curl -o effects.zip "http://127.0.0.1:8000/effects.zip?seed=5" # one of each kind
curl -o item.ogg "http://127.0.0.1:8000/jingles/item.ogg?seed=5&key=E&sound=console"
```

To make a song from a melody, send a 16-bit WAV file to `POST /listen` to get its notes, send those with their tempo to `POST /arrange`, and add a style to its response for `POST /songs`.

Send a MIDI file to `POST /convert` to turn it into a song, with the options of `convert.py` in the address. The response has the same URLs as `POST /songs`:

```bash
curl -X POST "http://127.0.0.1:8000/convert?sound=console&loop=true" \
  -H "Content-Type: audio/midi" --data-binary @song.mid
```

The interactive documentation is at http://127.0.0.1:8000/docs.

## How it works

1. `app/composer.py` writes the song: a key, chords, a theme that returns, and contrasting parts. `app/styles.py` sets the character of each style and `app/theory.py` holds the scales and chords.
2. A module for each sound plays it, such as `app/console.py` or `app/modern.py`. They are listed in `SOUNDS`, in `app/export.py`. `app/studio.py` adds the echo and the reverb of the sounds that have them.
3. `app/export.py` saves it as WAV, OGG, MP3 or separate tracks. `app/midi.py` writes the MIDI file, and `app/midi_reader.py` turns any MIDI file into a song.
4. `app/effects.py` makes the sound effects, with the channels of the console sound.
5. `web/` holds the web player, which uses the API. It is plain HTML, CSS and JavaScript, with nothing to build. Everything it asks the API is in `web/generator.js`. The animations are in `web/scenes.js`: to add one, write a function that draws a song at a beat and add it to `SCENES`, and to `VIEWS` in `web/stage.js`.

To add a style, add an entry to `STYLES` in `app/styles.py`, and it also appears in the web player. To change the modern instruments, edit `INSTRUMENTS` in `app/modern.py`. To add a sound effect, add an entry to `EFFECTS` in `app/effects.py`, or to `JINGLES` in `app/jingles.py` for a jingle.

## Publish the demo

`demo/` turns the web player into the demo. It replaces `web/generator.js` with one that runs `app/` in the browser, using [Pyodide](https://pyodide.org) for Python and [wasm-media-encoders](https://www.npmjs.com/package/wasm-media-encoders) for MP3 and OGG. To try it on your computer:

```bash
cd backend
python -m demo.build
python -m http.server 8001 --directory demo/site
```

Then open http://127.0.0.1:8001.

To publish it, first go to **Settings > Pages** on GitHub and choose **GitHub Actions** as the source. This is needed only once. Then open the **Actions** tab, pick **Publish demo** and press **Run workflow**. The demo changes only when you do this, never by itself.

## Play through the speakers

`app/player.py` plays melodies directly. It needs the PortAudio system library (`libportaudio2` on Debian and Ubuntu).

## Run the tests

```bash
cd backend
pip install -r requirements-dev.txt
pytest
ruff check .
```

The tests of the game are written in JavaScript, and pytest runs them if [Node.js](https://nodejs.org) 22 or newer is installed.
