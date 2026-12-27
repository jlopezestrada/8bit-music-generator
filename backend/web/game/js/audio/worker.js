// Renders music and sound effects away from the main thread, so that the game never stops for it.
// Each message is a job for Renderer in music.js: { id, song, parts, rate } or { id, sound, rate }.

import { finish, mixSteps, renderSound } from "./synth.js";

self.onmessage = ({ data: { id, song, parts, sound, rate } }) => {
  const samples = sound ? renderSound(sound, rate) : finish(mixSteps(song, parts, rate));
  self.postMessage({ id, samples }, [samples.buffer]);
};

self.postMessage({ ready: true });
