// Asks the API for songs, jingles and sound effects. The public demo replaces this file with one that needs no
// server, so everything that depends on the server is here.

export const headerLink = { text: "API", href: "/docs" };
export const slowText = "Still working. Long pieces take longer…";

export async function getOptions() {
  return (await send("/options")).json();
}

// Makes a song and returns it, with the notes of its sections, and its WAV file.
export async function makeSong(params) {
  return complete(await (await post("/songs", params)).json());
}

async function complete(song) {
  const [score, audio] = await Promise.all([send(song.score_url), makeFile(song, "wav")]);
  return { song: { ...song, sections: (await score.json()).sections }, audio };
}

// Makes a file of a song: wav, mp3, ogg, mid or zip.
export async function makeFile(song, extension) {
  return (await send(`/songs/${song.song_id}.${extension}`)).blob();
}

// Makes a ZIP with an OGG file of the song in every style.
export async function makeVersions(params) {
  return (await post("/versions.zip", params)).blob();
}

// Finds the notes in a WAV file with a melody, and returns their start and end in seconds and their pitch as in MIDI.
export async function hearMelody(file) {
  return (await send("/listen", { method: "POST", headers: { "Content-Type": "audio/wav" }, body: file })).json();
}

// Takes the notes and the tempo of a melody, and returns the options that makeSong takes for a song with it.
export async function arrangeMelody(params) {
  return (await post("/arrange", params)).json();
}

// Turns a MIDI file into a song, and returns the same as makeSong.
export async function convertMidi(file, options) {
  const query = new URLSearchParams(Object.entries(options).flatMap(([name, value]) => [value].flat().map((one) => [name, one])));
  const song = await (await send(`/convert?${query}`, { method: "POST", headers: { "Content-Type": "audio/midi" }, body: file })).json();
  return complete(song);
}

// Gets the MIDI file of a famous melody.
export async function getClassic(name) {
  return (await send(`/classics/${name}.mid`)).blob();
}

// Chooses the songs of a soundtrack, and returns the options that makeSong takes for each one.
export async function makeSoundtrack(params) {
  return (await post("/soundtrack", params)).json();
}

// Makes a jingle as wav, mp3, ogg or mid.
export async function makeJingle(kind, options, extension) {
  return (await send(`/jingles/${kind}.${extension}?${new URLSearchParams(options)}`)).blob();
}

// Makes a ZIP with a WAV file of every kind of jingle.
export async function makeJingles(options) {
  return (await send(`/jingles.zip?${new URLSearchParams(options)}`)).blob();
}

// Makes a sound effect as wav, mp3 or ogg.
export async function makeEffect(kind, options, extension) {
  return (await send(`/effects/${kind}.${extension}?${new URLSearchParams(options)}`)).blob();
}

// Makes a ZIP with a WAV file of every kind of effect.
export async function makeEffects(options) {
  return (await send(`/effects.zip?${new URLSearchParams(options)}`)).blob();
}

function post(url, params) {
  return send(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
}

async function send(url, init) {
  let response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new Error("The generator is not answering. Check that it is running, then try again.");
  }
  if (response.status === 422) {
    const { detail } = await response.json();
    const { loc, msg } = detail[0];
    throw new Error(loc[1] ? `The ${loc[1]} is not valid. ${msg}.` : `The generator could not make this: ${msg}.`);
  }
  if (response.status === 404) throw new Error("The generator has deleted this song. Reload the page to make it again.");
  if (!response.ok) throw new Error("The generator could not make this file. Try again.");
  return response;
}
