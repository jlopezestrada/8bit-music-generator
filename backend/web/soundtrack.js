import { getOptions, makeEffect, makeFile, makeJingle, makeSong, makeSoundtrack, slowText } from "./generator.js";
import {
  $, addRecent, clipTitle, clock, copyLink, download, randomSeed, showError, showHeaderLink, showStatus, soundTitle, title,
} from "./page.js";
import { Player } from "./player.js";
import { makeZip } from "./zip.js";

const FIELDS = ["style", "sound", "key"];
const player = new Player();
const songs = new Map(); // the songs made for the soundtrack on screen, by the name of their track

let options;
let current; // the soundtrack on screen: { params, seed, key, songs }, with the options of each song
let playing; // the button of the latest sound
let latestRequest = 0;
let latestSound = 0;

start();

async function start() {
  showHeaderLink();
  try {
    options = await getOptions();
  } catch (error) {
    showError(error);
    return;
  }
  $("style").append(...Object.keys(options.styles).map((style) => new Option(title(style), style)));
  $("sound").append(...Object.keys(options.sounds).map((sound) => new Option(soundTitle(sound), sound)));
  $("key").append(...options.keys.map((key) => new Option(key, key)));
  $("tracks").append(...Object.entries(options.soundtrack).map(buildTrack));
  $("jingles").append(...Object.keys(options.jingles).map((kind) =>
    clipButton(kind, () => makeJingle(kind, { ...clipOptions(), sound: $("sound").value }, "wav"))));
  $("effects").append(...Object.keys(options.effects).map((kind) =>
    clipButton(kind, () => makeEffect(kind, clipOptions(), "wav"))));

  $("form").addEventListener("submit", (event) => {
    event.preventDefault();
    open({ ...readForm(), seed: randomSeed() });
  });
  $("form").addEventListener("change", () => current && open({ ...current.params, ...readForm() }));
  $("all").addEventListener("click", downloadAll);
  $("share").addEventListener("click", copyLink);
  window.addEventListener("hashchange", openLink);
  requestAnimationFrame(update);
  openLink();
}

function buildTrack([name, track]) {
  const element = document.createElement("li");
  element.dataset.name = name;
  const play = Object.assign(document.createElement("button"), { type: "button", className: "play" });
  play.setAttribute("aria-label", `Play ${track.title}`);
  play.addEventListener("click", () => toggle(play, async () => (await songOf(name)).audio));
  const text = document.createElement("span");
  text.append(
    Object.assign(document.createElement("b"), { textContent: track.title }),
    Object.assign(document.createElement("small"), { textContent: track.description }),
  );
  const other = Object.assign(document.createElement("button"),
    { type: "button", className: "action", textContent: "Another melody", value: "other" });
  other.addEventListener("click", () => {
    open({ ...current.params, [name]: Number(current.params[name] ?? 0) + 1 });
  });
  const edit = Object.assign(document.createElement("a"), { className: "action", textContent: "Edit" });
  edit.setAttribute("aria-label", `Edit ${track.title}`);
  element.append(play, text, Object.assign(document.createElement("time")), other, edit);
  return element;
}

function clipButton(kind, make) {
  const button = Object.assign(document.createElement("button"),
    { type: "button", className: "action", value: kind, textContent: clipTitle(kind) });
  button.addEventListener("click", () => {
    if (playing === button) player.pause(); // a clip starts again
    toggle(button, make, { loop: false });
  });
  return button;
}

function clipOptions() {
  return { seed: current.seed, key: current.key };
}

function readForm() {
  return Object.fromEntries(FIELDS.map((name) => [name, $(name).value]));
}

// The address always holds the options of the soundtrack, and how many times each track got
// another melody.

function open(params) {
  location.hash = new URLSearchParams(Object.entries(params).filter(([, value]) => value !== ""));
}

async function openLink() {
  const params = Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
  if (!("seed" in params)) return;
  const id = ++latestRequest;
  const changed = Object.keys(options.soundtrack).filter((name) => name in params);
  $("make").disabled = true;
  try {
    const plan = await makeSoundtrack({
      seed: Number(params.seed),
      ...(params.style && { style: params.style }),
      ...(params.key && { key: params.key }),
      variations: Object.fromEntries(changed.map((name) => [name, Number(params[name])])),
    });
    if (id !== latestRequest) return;
    show(params, plan);
    showStatus("");
  } catch (error) {
    if (id === latestRequest) showError(error);
  } finally {
    if (id === latestRequest) $("make").disabled = false;
  }
}

function show(params, plan) {
  const sound = params.sound ?? "8bit";
  for (const name of FIELDS) $(name).value = params[name] ?? { style: "adventure", sound, key: "" }[name];
  for (const { dataset: { name } } of $("tracks").children) {
    // A track that is the same stays, and keeps playing.
    const request = { ...plan.songs[name], sound };
    if (songs.has(name) && JSON.stringify(songs.get(name).request) !== JSON.stringify(request)) songs.delete(name);
    plan.songs[name] = request;
  }
  if (playing && !songs.has(playing.parentElement.dataset.name)) stop();
  current = { params, ...plan };

  const details = [`${soundTitle(sound)} sound`, `main theme from ${title($("style").value)}`, `seed ${plan.seed}`].join(", ");
  $("soundtrack-title").textContent = `Soundtrack in ${plan.key}`;
  $("soundtrack-details").textContent = details;
  $("player").hidden = false;
  for (const element of $("tracks").children) showTrack(element);
  addRecent(new URLSearchParams({ seed: plan.seed, sound, key: plan.key, style: $("style").value }).toString(), location.hash,
    `Soundtrack in ${plan.key}, ${details}`);
}

function showTrack(element) {
  const { name } = element.dataset;
  const { sections, melody, style, ...rest } = current.songs[name];
  const { description, has_theme: hasTheme } = options.soundtrack[name];
  const changed = Number(current.params[name] ?? 0) > 0;
  element.querySelector("small").textContent = hasTheme && changed ? "With a melody of its own" : description;
  element.querySelector("time").textContent = songs.has(name) ? clock(songs.get(name).song.seconds) : "";
  const link = { style, ...(melody !== style && { melody }), ...rest, sections: sections.join(",") };
  element.querySelector("a").href = "index.html#" + new URLSearchParams(link);
}

// Makes the song of a track, unless it is already made.
async function songOf(name) {
  if (!songs.has(name)) {
    const request = current.songs[name];
    const made = await makeSong(request);
    if (current.songs[name] !== request) return { request, ...made }; // it changed while this one was on its way
    songs.set(name, { request, ...made });
    showTrack($("tracks").querySelector(`[data-name=${name}]`));
  }
  return songs.get(name);
}

// Playing one sound at a time

async function toggle(button, make, { loop = true } = {}) {
  if (playing === button && player.playing) {
    player.pause();
    return;
  }
  if (playing === button && loop) {
    await player.play();
    return;
  }
  stop();
  const id = ++latestSound;
  playing = button;
  button.classList.add("loading");
  const slow = setTimeout(() => id === latestSound && showStatus(slowText), 3000);
  try {
    const audio = await make();
    if (id !== latestSound) return;
    await player.load(audio, { gapless: true, loop });
    if (id !== latestSound) return;
    await player.play();
    showStatus("");
  } catch (error) {
    if (id !== latestSound) return;
    playing = undefined;
    showError(error);
  } finally {
    clearTimeout(slow);
    button.classList.remove("loading");
  }
}

function stop() {
  latestSound++;
  player.pause();
  playing = undefined;
}

function update() {
  for (const { firstChild: play } of $("tracks").children) {
    const active = play === playing;
    play.parentElement.classList.toggle("current", active);
    play.textContent = active && player.playing ? "❚❚" : "▶";
  }
  requestAnimationFrame(update);
}

// Downloading

function downloadAll() {
  const { seed, key } = current;
  const sound = $("sound").value;
  const details = $("all").querySelector("small");
  const names = Object.keys(options.soundtrack);
  const jingles = Object.keys(options.jingles);
  const effects = Object.keys(options.effects);

  download($("all"), `soundtrack-${seed}-${sound}.zip`, async () => {
    const files = {};
    const list = [];
    for (const [i, name] of names.entries()) {
      details.textContent = `Preparing song ${i + 1} of ${names.length}…`;
      const { song } = await songOf(name);
      const file = `music/${name}.ogg`;
      files[file] = await makeFile(song, "ogg");
      const loop = song.sections.at(-1).name !== "ending";
      list.push({ file, title: options.soundtrack[name].title, loop, seconds: song.seconds, tempo: song.tempo });
    }
    details.textContent = "Preparing jingles and effects…";
    for (const kind of jingles) files[`jingles/${kind}.ogg`] = await makeJingle(kind, { seed, key, sound }, "ogg");
    for (const kind of effects) files[`effects/${kind}.ogg`] = await makeEffect(kind, { seed, key }, "ogg");
    files["music.json"] = new Blob([JSON.stringify(list, null, 2)]);
    return makeZip(files);
  });
}
