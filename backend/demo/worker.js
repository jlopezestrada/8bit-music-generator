// Runs the generator with Pyodide, a version of Python for web pages. It works in the
// background, so that the page never freezes.

import { firstFrame } from "./mp3.js";

const CDN = "https://cdn.jsdelivr.net/";
const PYODIDE = `${CDN}pyodide/v314.0.8/full/pyodide.mjs`;
const ENCODERS = `${CDN}npm/wasm-media-encoders@0.7.0`;
const ENCODER_FILES = ["dist/esnext/index.mjs", "wasm/mp3.wasm", "wasm/ogg.wasm"].map((name) => `${ENCODERS}/${name}`);
const TYPES = { wav: "audio/wav", mp3: "audio/mpeg", ogg: "audio/ogg", mid: "audio/midi", zip: "application/zip" };
const QUALITY = {
  mp3: 2, // from 0, the best, to 9
  ogg: 7, // from -1 to 10, the best
};
const WAV_HEADER = 44; // bytes
const BLOCK = 44100; // samples encoded at a time

const actions = {
  makeSong, hearMelody, arrangeMelody, convertMidi, getClassic, makeFile, makeVersions, makeSoundtrack, makeJingle, makeJingles, makeEffect, makeEffects,
};
const generator = start();
generator.catch(() => {}); // each call below reports the problem
let lastWav = {}; // to not make it again for the MP3 and OGG files

self.addEventListener("message", async ({ data: { id, name, args } }) => {
  try {
    self.postMessage({ id, result: await actions[name](await downloaded(generator), ...args) });
  } catch (error) {
    self.postMessage({ id, error: error.message });
  }
});

async function start() {
  const { loadPyodide } = await import(PYODIDE);
  const [python, code] = await Promise.all([loadPyodide({ packages: ["numpy"] }), fetch("python.zip")]);
  python.unpackArchive(await code.arrayBuffer(), "zip");
  keepLibraries();
  return { browser: python.pyimport("demo.browser"), toPy: python.toPy };
}

// Keeps the libraries where sw.js looks for them, because sw.js does not see the downloads of
// the first visit. The browser still has those, so only the encoders are downloaded here.
async function keepLibraries() {
  try {
    const cache = await caches.open("libraries");
    const used = performance.getEntriesByType("resource").map(({ name }) => name);
    for (const address of new Set([...used, ...ENCODER_FILES])) {
      if (address.startsWith(CDN) && !await cache.match(address)) await cache.add(address);
    }
  } catch { /* the demo works, but only with a connection */ }
}

async function downloaded(promise) {
  try {
    return await promise;
  } catch {
    throw new Error("Part of the generator could not be downloaded. Check your connection, then reload the page.");
  }
}

function makeSong({ browser }, params) {
  return JSON.parse(run(() => browser.make_song(JSON.stringify(params))));
}

async function hearMelody({ browser, toPy }, file) {
  const contents = toPy(new Uint8Array(await file.arrayBuffer()));
  return JSON.parse(run(() => browser.hear_melody(contents)));
}

function arrangeMelody({ browser }, params) {
  return JSON.parse(run(() => browser.arrange_melody(JSON.stringify(params))));
}

async function convertMidi({ browser, toPy }, file, options) {
  const contents = toPy(new Uint8Array(await file.arrayBuffer()));
  return JSON.parse(run(() => browser.convert_midi(contents, JSON.stringify(options))));
}

function getClassic({ browser }, name) {
  return toBlob(run(() => browser.make_classic(name)), "mid");
}

async function makeFile({ browser, toPy }, songId, extension) {
  if (extension in QUALITY) {
    const file = await encode(readFile(browser, songId, "wav"), extension);
    if (extension !== "ogg") return file;
    const contents = toPy(new Uint8Array(await file.arrayBuffer()));
    return toBlob(run(() => browser.finish_ogg(songId, contents)), extension);
  }
  return readFile(browser, songId, extension);
}

function readFile(browser, songId, extension) {
  if (extension === "wav" && lastWav.songId === songId) return lastWav.file;
  const file = toBlob(run(() => browser.make_file(songId, extension)), extension);
  if (extension === "wav") lastWav = { songId, file };
  return file;
}

// Makes one version at a time, because the sound of all of them could need too much memory.
async function makeVersions(generator, params) {
  const { browser, toPy } = generator;
  const versions = JSON.parse(run(() => browser.make_versions(JSON.stringify(params))));
  const names = Object.keys(versions).map((style) => `${style}.ogg`);
  const files = [];
  for (const songId of Object.values(versions)) {
    const file = await makeFile(generator, songId, "ogg");
    files.push(new Uint8Array(await file.arrayBuffer()));
  }
  return toBlob(run(() => browser.make_zip(toPy(names), toPy(files))), "zip");
}

function makeSoundtrack({ browser }, params) {
  return JSON.parse(run(() => browser.make_soundtrack(JSON.stringify(params))));
}

async function makeJingle({ browser }, kind, options, extension) {
  const source = extension in QUALITY ? "wav" : extension;
  const file = toBlob(run(() => browser.make_jingle_file(kind, JSON.stringify(options), source)), source);
  return extension in QUALITY ? encode(file, extension) : file;
}

function makeJingles({ browser }, options) {
  return toBlob(run(() => browser.make_jingles_file(JSON.stringify(options))), "zip");
}

async function makeEffect({ browser }, kind, options, extension) {
  const file = toBlob(run(() => browser.make_effect_file(kind, JSON.stringify(options))), "wav");
  return extension in QUALITY ? encode(file, extension) : file;
}

function makeEffects({ browser }, options) {
  return toBlob(run(() => browser.make_effects_file(JSON.stringify(options))), "zip");
}

function toBlob(contents, extension) {
  const view = contents.getBuffer();
  const file = new Blob([view.data], { type: TYPES[extension] });
  view.release();
  contents.destroy();
  return file;
}

// Python errors end with a line such as "ValueError: tempo must be between 40 and 240".
function run(action) {
  try {
    return action();
  } catch (error) {
    const reason = error.message.trim().split("\n").at(-1).replace(/^\w+: /, "");
    throw new Error(`The generator could not make this: ${reason}.`);
  }
}

async function encode(wav, extension) {
  const { createEncoder } = await downloaded(import(`${ENCODERS}/dist/esnext/index.mjs`));
  const encoder = await downloaded(createEncoder(TYPES[extension], `${ENCODERS}/wasm/${extension}.wasm`));

  const data = await wav.arrayBuffer();
  const header = new DataView(data);
  const channels = header.getUint16(22, true);
  const samples = new Int16Array(data, WAV_HEADER, header.getUint32(WAV_HEADER - 4, true) / 2); // a loop has more after them
  encoder.configure({ sampleRate: header.getUint32(24, true), channels, vbrQuality: QUALITY[extension] });

  const encoded = [];
  for (let start = 0; start < samples.length; start += BLOCK * channels) {
    const block = samples.subarray(start, start + BLOCK * channels);
    const separate = Array.from({ length: channels }, (_, channel) =>
      Float32Array.from({ length: block.length / channels }, (_, i) => block[i * channels + channel] / 32768));
    encoded.push(encoder.encode(separate).slice());
  }
  encoded.push(encoder.finalize().slice());
  const file = new Blob(encoded, { type: TYPES[extension] });
  if (extension !== "mp3") return file;
  const start = firstFrame(new Uint8Array(await file.arrayBuffer()), samples.length / channels);
  return new Blob([start, file], { type: TYPES[extension] });
}
