// Makes songs, jingles and sound effects inside the browser, in place of web/generator.js, which asks the API.

export const headerLink = { text: "Source code", href: "https://github.com/jlopezestrada/8bit-music-generator" };
export const slowText = "Still working. The first time takes longer, and so do long pieces…";

navigator.serviceWorker?.register("sw.js").catch(() => {}); // without it, the demo only needs a connection

const worker = new Worker("worker.js", { type: "module" });
const waiting = new Map(); // the calls without an answer yet, by their number
let calls = 0;

worker.addEventListener("message", ({ data }) => {
  const { resolve, reject } = waiting.get(data.id);
  waiting.delete(data.id);
  if (data.error) reject(new Error(data.error));
  else resolve(data.result);
});

export async function getOptions() {
  try {
    return await (await fetch("options.json")).json();
  } catch {
    throw new Error("The page could not be loaded in full. Check your connection, then reload it.");
  }
}

export async function makeSong(params) {
  const song = await call("makeSong", params);
  return { song, audio: await makeFile(song, "wav") };
}

export function hearMelody(file) {
  return call("hearMelody", file);
}

export function arrangeMelody(params) {
  return call("arrangeMelody", params);
}

export async function convertMidi(file, options) {
  const song = await call("convertMidi", file, options);
  return { song, audio: await makeFile(song, "wav") };
}

export function getClassic(name) {
  return call("getClassic", name);
}

export function makeFile(song, extension) {
  return call("makeFile", song.song_id, extension);
}

export function makeVersions(params) {
  return call("makeVersions", params);
}

export function makeSoundtrack(params) {
  return call("makeSoundtrack", params);
}

export function makeJingle(kind, options, extension) {
  return call("makeJingle", kind, options, extension);
}

export function makeJingles(options) {
  return call("makeJingles", options);
}

export function makeEffect(kind, options, extension) {
  return call("makeEffect", kind, options, extension);
}

export function makeEffects(options) {
  return call("makeEffects", options);
}

function call(name, ...args) {
  return new Promise((resolve, reject) => {
    waiting.set(++calls, { resolve, reject });
    worker.postMessage({ id: calls, name, args });
  });
}
