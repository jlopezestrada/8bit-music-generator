// Makes songs inside the browser, in place of web/generator.js, which asks the API.

export const headerLink = { text: "Source code", href: "https://github.com/jlopezestrada/8bit-music-generator" };
export const slowText = "Still making your song. The first one takes longer, and so do long pieces…";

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

export function makeFile(song, extension) {
  return call("makeFile", song.song_id, extension);
}

function call(name, ...args) {
  return new Promise((resolve, reject) => {
    waiting.set(++calls, { resolve, reject });
    worker.postMessage({ id: calls, name, args });
  });
}
