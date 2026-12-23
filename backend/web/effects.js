import { getOptions, makeEffect, makeEffects, slowText } from "./generator.js";
import { $, addRecent, copyLink, download, randomSeed, showError, showHeaderLink, showStatus, title } from "./page.js";
import { Player } from "./player.js";

const WAV_HEADER = 44; // bytes
const BAR = 5; // pixels of each bar of the drawing, with the space after it
const NAMES = { powerup: "Power-up", click: "Menu click" };
const player = new Player();

let current; // the effect on screen: { kind, options, samples }
let latestRequest = 0;

start();

async function start() {
  showHeaderLink();
  let options;
  try {
    options = await getOptions();
  } catch (error) {
    showError(error);
    return;
  }

  $("kinds").append(...Object.entries(options.effects).map(([kind, { description }]) => {
    const button = Object.assign(document.createElement("button"), { type: "button", value: kind });
    button.append(
      Object.assign(document.createElement("b"), { textContent: nameOf(kind) }),
      Object.assign(document.createElement("small"), { textContent: description }),
    );
    button.addEventListener("click", () => openEffect(kind, randomSeed()));
    return button;
  }));
  $("key").append(...options.keys.map((key) => new Option(key, key)));
  for (const name of ["pitch", "length"]) [$(name).min, $(name).max] = options[name];
  showSliders();

  $("form").addEventListener("input", showSliders);
  $("form").addEventListener("change", () => current && openEffect(current.kind, current.options.seed));
  $("form").addEventListener("submit", (event) => event.preventDefault());
  $("play").addEventListener("click", play);
  $("share").addEventListener("click", copyLink);
  for (const button of $("downloads").children) button.addEventListener("click", () => downloadEffect(button));
  window.addEventListener("hashchange", openLink);
  window.addEventListener("resize", draw);
  openLink();
}

function nameOf(kind) {
  return NAMES[kind] ?? title(kind);
}

function showSliders() {
  $("pitch-text").value = semitones(Number($("pitch").value)) || "normal";
  $("length-text").value = Number($("length").value) === 1 ? "normal" : `${$("length").value} times`;
}

function semitones(pitch) {
  if (!pitch) return "";
  return `${pitch > 0 ? "+" : "−"}${Math.abs(pitch)} semitone${Math.abs(pitch) === 1 ? "" : "s"}`;
}

// The address always holds the kind and options of the effect on screen, so links and the
// back button can bring it back.

function openEffect(kind, seed) {
  const options = { seed, key: $("key").value, pitch: $("pitch").value, length: $("length").value };
  const link = "#" + new URLSearchParams({ kind, ...options });
  if (location.hash === link) play();
  else location.hash = link;
}

async function openLink() {
  const { kind, seed = 0, key = "", pitch = 0, length = 1 } = Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
  $("key").value = key;
  $("pitch").value = pitch;
  $("length").value = length;
  showSliders();
  if (!kind) return; // a link that only has the key of a song

  const options = { seed: Number(seed), ...(key && { key }), pitch: Number(pitch), length: Number(length) };
  const id = ++latestRequest;
  const slow = setTimeout(() => id === latestRequest && showStatus(slowText), 1000);
  try {
    const file = await makeEffect(kind, options, "wav");
    const samples = new Int16Array(await file.arrayBuffer(), WAV_HEADER);
    if (id !== latestRequest) return;
    await player.load(file, { gapless: true, loop: false });
    if (id !== latestRequest) return;
    current = { kind, options, samples };
    showEffect();
    showStatus("");
    await play();
  } catch (error) {
    if (id === latestRequest) showError(error);
  } finally {
    clearTimeout(slow);
  }
}

function showEffect() {
  const { kind, options } = current;
  const details = [
    `${player.duration.toFixed(2)} seconds`,
    options.key && `key of ${options.key}`,
    semitones(options.pitch),
    `seed ${options.seed}`,
  ].filter(Boolean).join(", ");
  $("effect-title").textContent = nameOf(kind);
  $("effect-details").textContent = details;
  $("player").hidden = false;
  for (const button of $("kinds").children) button.setAttribute("aria-pressed", button.value === kind);
  draw();
  addRecent(location.hash, location.hash, `${nameOf(kind)}, ${details}`);
}

async function play() {
  player.pause();
  player.seek(0);
  await player.play();
}

function downloadEffect(button) {
  const { kind, options } = current;
  if (button.value === "zip") download(button, `effects-${options.seed}.zip`, () => makeEffects(options));
  else download(button, `${kind}-${options.seed}.${button.value}`, () => makeEffect(kind, options, button.value));
}

// Draws how loud the effect is over time.
function draw() {
  if (!current) return;
  const { samples } = current;
  const canvas = $("wave");
  const { clientWidth: width, clientHeight: height } = canvas;
  canvas.width = width * devicePixelRatio;
  canvas.height = height * devicePixelRatio;
  const context = canvas.getContext("2d");
  context.scale(devicePixelRatio, devicePixelRatio);
  context.fillStyle = getComputedStyle(canvas).color;

  const bars = Math.floor(width / BAR);
  const loudest = 32768;
  for (let bar = 0; bar < bars; bar++) {
    const part = samples.subarray(bar * samples.length / bars, (bar + 1) * samples.length / bars);
    const loudness = part.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0) / loudest;
    const size = Math.max(2, loudness * height);
    context.fillRect(bar * BAR, (height - size) / 2, BAR - 2, size);
  }
}
