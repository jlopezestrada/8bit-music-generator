# 8bit-music-generator
Python-based 8-bit music generator.

## Run the API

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

Generate a song, then download it from the `wav_url` in the response:

```bash
curl -X POST http://127.0.0.1:8000/generate \
  -H "Content-Type: application/json" \
  -d '{"length": 50, "start_octave": 3, "end_octave": 5}'

curl -o song.wav http://127.0.0.1:8000/songs/<song_id>.wav
```

| Parameter | Default | Allowed |
| --- | --- | --- |
| `length` (notes) | 50 | 1 to 500 |
| `start_octave` | 3 | 0 to 8 |
| `end_octave` | 5 | 0 to 8, not below `start_octave` |

Songs are saved in `backend/generated_melodies/songs`. When they take more than 500 MB, the oldest are deleted.

The interactive documentation is at http://127.0.0.1:8000/docs.

## Run from the command line

`python main.py` saves a melody of 25 notes to `backend/generated_melodies/melody.wav`.

Playing a melody through the speakers with `app/player.py` also needs the PortAudio system library (`libportaudio2` on Debian and Ubuntu).

## Run the tests

```bash
cd backend
pip install -r requirements-dev.txt
pytest
ruff check .
```
