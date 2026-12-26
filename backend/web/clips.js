// A page that makes short sounds of several kinds, such as the jingles or the sound effects.

import { getOptions, slowText } from "./generator.js";
import { $, addRecent, copyLink, download, randomSeed, showError, showHeaderLink, showStatus, title } from "./page.js";
import { Player } from "./player.js";

const WAV_HEADER = 44; // bytes
const BAR = 5; // pixels of each bar of the drawing, with the space after it
const player = new Player();

let page;
let fields; // the elements of the page that change every sound: sound, key, pitch or length
let defaults; // their values at the start
let current; // the sound on screen: { kind, options, samples }
let latestRequest = 0;

// Starts the page. Its description has:
// - group: the name of the kinds in the options, also used for the names of files
// - names: titles of the kinds that are not just their name
// - make(kind, options, extension) and makeAll(options), which make the files
export async function startClips(description) {
  page = description;
  showHeaderLink();
  let options;
  try {
    options = await getOptions();
  } catch (error) {
    showError(error);
    return;
  }

  $("kinds").append(...Object.entries(options[page.group]).map(([kind, { description }]) => {
    const button = Object.assign(document.createElement("button"), { type: "button", value: kind });
    button.append(
      Object.assign(document.createElement("b"), { textContent: nameOf(kind) }),
      Object.assign(document.createElement("small"), { textContent: description }),
    );
    button.addEventListener("click", () => openClip(kind, randomSeed()));
    return button;
  }));
  fields = ["sound", "key", "pitch", "length"].map($).filter(Boolean);
  $("key").append(...options.keys.map((key) => new Option(key, key)));
  $("sound")?.append(...Object.keys(options.sounds).map((sound) => new Option(soundTitle(sound), sound)));
  for (const { id } of fields.filter(({ type }) => type === "range")) [$(id).min, $(id).max] = options[id];
  defaults = readFields();
  showSliders();

  $("form").addEventListener("input", showSliders);
  $("form").addEventListener("change", () => current && openClip(current.kind, current.options.seed));
  $("form").addEventListener("submit", (event) => event.preventDefault());
  $("play").addEventListener("click", play);
  $("share").addEventListener("click", copyLink);
  for (const button of $("downloads").children) button.addEventListener("click", () => downloadClip(button));
  window.addEventListener("hashchange", openLink);
  window.addEventListener("resize", draw);
  openLink();
}

function nameOf(kind) {
  return page.names[kind] ?? title(kind);
}

function soundTitle(sound) {
  return sound === "8bit" ? "8-bit" : title(sound);
}

function readFields() {
  return Object.fromEntries(fields.map(({ id, value }) => [id, value]));
}

function showSliders() {
  if ($("pitch")) $("pitch-text").value = semitones(Number($("pitch").value)) || "normal";
  $("length-text").value = Number($("length").value) === 1 ? "normal" : `${$("length").value} times`;
}

function semitones(pitch) {
  if (!pitch) return "";
  return `${pitch > 0 ? "+" : "−"}${Math.abs(pitch)} semitone${Math.abs(pitch) === 1 ? "" : "s"}`;
}

// The address always holds the kind and options of the sound on screen, so links and the
// back button can bring it back.

function openClip(kind, seed) {
  const link = "#" + new URLSearchParams({ kind, seed, ...readFields() });
  if (location.hash === link) play();
  else location.hash = link;
}

async function openLink() {
  const { kind, seed = "0", ...given } = Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
  for (const field of fields) field.value = given[field.id] ?? defaults[field.id];
  showSliders();
  if (!kind) return; // a link that only has the key or the sound of a song

  const options = { seed: Number(seed) };
  for (const { id, type } of fields) {
    const value = given[id] ?? defaults[id];
    if (value !== "") options[id] = type === "range" ? Number(value) : value;
  }
  const id = ++latestRequest;
  const slow = setTimeout(() => id === latestRequest && showStatus(slowText), 1000);
  try {
    const file = await page.make(kind, options, "wav");
    const samples = new Int16Array(await file.arrayBuffer(), WAV_HEADER);
    if (id !== latestRequest) return;
    await player.load(file, { gapless: true, loop: false });
    if (id !== latestRequest) return;
    current = { kind, options, samples };
    showClip();
    showStatus("");
    await play();
  } catch (error) {
    if (id === latestRequest) showError(error);
  } finally {
    clearTimeout(slow);
  }
}

function showClip() {
  const { kind, options } = current;
  const details = [
    options.sound && `${soundTitle(options.sound)} sound`,
    `${player.duration.toFixed(2)} seconds`,
    options.key && `key of ${options.key}`,
    semitones(options.pitch),
    `seed ${options.seed}`,
  ].filter(Boolean).join(", ");
  $("clip-title").textContent = nameOf(kind);
  $("clip-details").textContent = details;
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

function downloadClip(button) {
  const { kind, options } = current;
  const name = [options.seed, options.sound].filter(Boolean).join("-");
  if (button.value === "zip") download(button, `${page.group}-${name}.zip`, () => page.makeAll(options));
  else download(button, `${kind}-${name}.${button.value}`, () => page.make(kind, options, button.value));
}

// Draws how loud the sound is over time.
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
