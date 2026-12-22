import { Player } from "./player.js";
import { Roll } from "./roll.js";

const MAX_SEED = 2 ** 31 - 1;
const BEATS_PER_BAR = 4;
const PARAMS = ["style", "sound", "seconds", "key", "scale", "tempo", "seed"];
const NUMBERS = ["seconds", "tempo", "seed"];
const INSTRUMENTS = [
  { name: "Lead", color: "--lead", tracks: ["lead"] },
  { name: "Harmony", color: "--harmony", tracks: ["harmony"] },
  { name: "Bass", color: "--bass", tracks: ["bass"] },
  { name: "Pads", color: "--pads", tracks: ["pad_1", "pad_2", "pad_3"] },
  { name: "Drums", color: "--drums", tracks: ["kick", "snare", "hat"] },
];

const $ = (id) => document.getElementById(id);
const player = new Player();
const roll = new Roll($("roll"), INSTRUMENTS);

let options;
let current; // the song on screen: { params, song, sections }
let latestRequest = 0;
let drawnTime;

start();

async function start() {
  try {
    options = await request("/options");
  } catch (error) {
    showError(error);
    return;
  }
  buildForm();
  $("form").addEventListener("submit", makeSong);
  $("play").addEventListener("click", togglePlay);
  $("seek").addEventListener("input", () => player.seek(Number($("seek").value)));
  $("loop").addEventListener("change", () => player.setLoop($("loop").checked));
  $("share").addEventListener("click", copyLink);
  for (const button of $("downloads").children) button.addEventListener("click", () => download(button));
  window.addEventListener("hashchange", openLink);
  window.addEventListener("resize", drawFrame);
  if (location.hash.length > 1) openLink();
  requestAnimationFrame(update);
}

// The options

function buildForm() {
  const styles = Object.entries(options.styles).map(([name, style]) =>
    choice("style", name, title(name), `${style.description}, ${style.tempo.join("–")} BPM`));
  $("styles").append(...styles);

  const sounds = Object.entries(options.sounds).map(([name, sound]) =>
    choice("sound", name, soundTitle(name), sound.description));
  $("sounds").append(...sounds);

  document.querySelector("[name=style]").checked = true;
  document.querySelector("[name=sound]").checked = true;

  $("key").append(...options.keys.map((key) => new Option(key, key)));
  $("scale").append(...options.scales.map((scale) => new Option(title(words(scale)), scale)));
  [$("tempo").min, $("tempo").max] = options.tempo;
  [$("seconds").min, $("seconds").max] = options.seconds;

  $("form").addEventListener("input", showLength);
  $("form").addEventListener("change", (event) => {
    // Another style or scale makes another melody.
    if (event.target.name === "style" || event.target.id === "scale") $("keep").checked = false;
    if (event.target.name === "sound" && current) openSong({ ...current.params, sound: event.target.value });
  });
  showLength();
}

function choice(name, value, label, details) {
  const input = Object.assign(document.createElement("input"), { type: "radio", name, value });
  const text = document.createElement("span");
  text.append(
    Object.assign(document.createElement("b"), { textContent: label }),
    Object.assign(document.createElement("small"), { textContent: details }),
  );
  const element = Object.assign(document.createElement("label"), { className: "choice" });
  element.append(input, text);
  return element;
}

function showLength() {
  $("seconds-field").hidden = selected("length") === "loop";
  $("seconds-text").value = clock(Number($("seconds").value)) + " minutes";
}

function readForm() {
  return {
    style: selected("style"),
    sound: selected("sound"),
    seconds: selected("length") === "full" ? $("seconds").value : "",
    key: $("key").value,
    scale: $("scale").value,
    tempo: $("tempo").value,
  };
}

function fillForm(params) {
  select("style", params.style);
  select("sound", params.sound);
  select("length", params.seconds ? "full" : "loop");
  if (params.seconds) $("seconds").value = params.seconds;
  for (const name of ["key", "scale", "tempo"]) $(name).value = params[name] ?? "";
  showLength();
}

// Making songs. The address always holds the options and the seed of the song on
// screen, so links, the back button and the list of songs can all bring it back.

function makeSong(event) {
  event.preventDefault();
  const seed = $("keep").checked ? current.params.seed : Math.floor(Math.random() * (MAX_SEED + 1));
  openSong({ ...readForm(), seed });
}

function openSong(params) {
  const link = linkTo(params);
  if (location.hash === link) openLink();
  else location.hash = link;
}

function linkTo(params) {
  const given = PARAMS.filter((name) => (params[name] ?? "") !== "").map((name) => [name, params[name]]);
  return "#" + new URLSearchParams(given);
}

async function openLink() {
  const params = Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
  if (!Object.keys(params).length) return;
  const body = Object.fromEntries(PARAMS.filter((name) => name in params).map((name) =>
    [name, NUMBERS.includes(name) ? Number(params[name]) : params[name]]));

  const id = ++latestRequest;
  const sameSong = current && linkTo({ ...current.params, sound: "" }) === linkTo({ ...params, sound: "" });
  const wasPlaying = player.playing;
  $("make").disabled = true;
  showStatus("Making your song…");
  try {
    const song = await request("/songs", { method: "POST", body });
    const [score, audio] = await Promise.all([request(song.score_url), requestFile(song.wav_url)]);
    if (id !== latestRequest) return;

    const position = sameSong ? player.time : 0;
    await player.load(audio, { isLoop: !params.seconds, loop: $("loop").checked });
    if (id !== latestRequest) return;
    player.seek(position);
    showSong({ ...params, seed: song.seed }, song, score);
    if (!sameSong && $("screen").getBoundingClientRect().top < 0) $("screen").scrollIntoView();
    if (wasPlaying || !sameSong) await player.play();
    showStatus("");
  } catch (error) {
    if (id === latestRequest) showError(error);
  } finally {
    if (id === latestRequest) $("make").disabled = false;
  }
}

function showSong(params, song, score) {
  let beat = 0;
  const sections = score.sections.map((section) => {
    const start = beat;
    beat += section.chords.length * BEATS_PER_BAR;
    return { ...section, start, end: beat };
  });
  current = { params, song, sections, beats: beat };
  fillForm({ ...params, style: song.style, sound: song.sound });

  const name = `${title(song.style)} in ${song.key} ${words(song.scale)}`;
  $("song-title").textContent = name;
  $("song-details").textContent =
    `${soundTitle(song.sound)} sound, ${song.tempo} BPM, ${clock(song.seconds)}, seed ${song.seed}`;
  document.title = `${name} – 8-bit music generator`;
  $("seek").max = player.duration;
  $("roll").hidden = $("player").hidden = false;
  $("keep-field").hidden = false;

  $("sections").replaceChildren(...sections.map((section) => {
    const element = document.createElement("div");
    element.textContent = element.title = section.name;
    element.style.flexGrow = section.chords.length;
    element.addEventListener("click", () => player.seek(section.start * 60 / song.tempo));
    return element;
  }));

  const tracks = options.sounds[song.sound].tracks.filter((track) => sections.some((section) => track in section.tracks));
  const played = INSTRUMENTS.filter((instrument) => instrument.tracks.some((track) => tracks.includes(track)));
  $("legend").replaceChildren(...played.map((instrument) => {
    const element = Object.assign(document.createElement("li"), { textContent: instrument.name });
    element.style.setProperty("--color", `var(${instrument.color})`);
    return element;
  }));
  roll.load(sections, tracks);
  drawFrame();
  addRecent(name, song);
}

function addRecent(name, song) {
  const link = linkTo(current.params);
  const list = $("recent-list");
  if ([...list.querySelectorAll("a")].some((other) => other.hash === link)) return;
  const element = document.createElement("li");
  const anchor = document.createElement("a");
  anchor.href = link;
  anchor.textContent = `${name}, ${soundTitle(song.sound)} sound, ${clock(song.seconds)}, seed ${song.seed}`;
  element.append(anchor);
  list.prepend(element);
  $("recent").hidden = list.children.length < 2;
}

// Playing

async function togglePlay() {
  if (player.playing) player.pause();
  else await player.play();
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(location.href);
    $("share").textContent = "Copied";
  } catch {
    $("share").textContent = "Copy it from the address bar";
  }
  setTimeout(() => { $("share").textContent = "Copy link"; }, 2500);
}

// Most files are made on request, which takes a while for a long piece.
async function download(button) {
  const { song } = current;
  const details = button.querySelector("small");
  const text = details.textContent;
  details.textContent = "Preparing…";
  button.disabled = true;
  try {
    const file = await requestFile(`/songs/${song.song_id}.${button.value}`);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = `${song.style}-${song.seed}-${song.sound}.${button.value}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    showStatus("");
  } catch (error) {
    showError(error);
  } finally {
    details.textContent = text;
    button.disabled = false;
  }
}

function update() {
  if (current) {
    $("play").textContent = player.playing ? "Pause" : "Play";
    $("time").value = `${clock(player.time)} / ${clock(player.duration)}`;
    if (document.activeElement !== $("seek") || player.playing) $("seek").value = player.time;
    if (player.time !== drawnTime) drawFrame();
  }
  requestAnimationFrame(update);
}

function drawFrame() {
  if (!current) return;
  drawnTime = player.time;
  const beat = Math.min(player.time * current.song.tempo / 60, current.beats);
  const playing = current.sections.findIndex((section) => beat < section.end);
  const index = playing < 0 ? current.sections.length - 1 : playing; // the last chord can ring on
  [...$("sections").children].forEach((element, i) => element.classList.toggle("current", i === index));
  roll.draw(beat, index, !current.params.seconds);
}

// Helpers

async function request(url, { method = "GET", body } = {}) {
  const response = await send(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body && JSON.stringify(body),
  });
  return response.json();
}

async function requestFile(url) {
  return (await send(url)).blob();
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
    const problem = detail[0];
    throw new Error(`The ${problem.loc.at(-1)} is not valid. ${problem.msg}.`);
  }
  if (response.status === 404) throw new Error("The generator has deleted this song. Reload the page to make it again.");
  if (!response.ok) throw new Error("The generator could not make this file. Try again.");
  return response;
}

function showStatus(text) {
  $("status").classList.remove("error");
  $("status").textContent = text;
}

function showError(error) {
  $("status").classList.add("error");
  $("status").textContent = error.message;
  $("status").scrollIntoView({ block: "nearest" });
}

function selected(name) {
  return document.querySelector(`[name=${name}]:checked`).value;
}

function select(name, value) {
  const input = [...document.querySelectorAll(`[name=${name}]`)].find((element) => element.value === value);
  if (input) input.checked = true;
}

function words(name) {
  return name.replaceAll("_", " ");
}

function title(text) {
  return text[0].toUpperCase() + text.slice(1);
}

function soundTitle(name) {
  return name === "8bit" ? "8-bit" : title(name);
}

function clock(seconds) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
