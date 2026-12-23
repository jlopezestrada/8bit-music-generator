import { getOptions, headerLink, makeFile, makeSong, slowText } from "./generator.js";
import { Player } from "./player.js";
import { Roll } from "./roll.js";
import { SectionEditor } from "./sections.js";

const MAX_SEED = 2 ** 31 - 1;
const BEATS_PER_BAR = 4;
const MAX_WHOLE = 64; // beats of the longest song that is drawn whole
const MAX_GAPLESS = 300; // seconds of the longest loop that is kept in memory
const PARAMS = ["style", "sound", "mute", "seconds", "sections", "key", "scale", "tempo", "seed"];
const NUMBERS = ["seconds", "tempo", "seed"];
const INSTRUMENTS = [
  { id: "lead", name: "Lead", color: "--lead", tracks: ["lead"] },
  { id: "harmony", name: "Harmony", color: "--harmony", tracks: ["harmony"] },
  { id: "bass", name: "Bass", color: "--bass", tracks: ["bass"] },
  { id: "pads", name: "Pads", color: "--pads", tracks: ["pad_1", "pad_2", "pad_3"] },
  { id: "drums", name: "Drums", color: "--drums", tracks: ["kick", "snare", "hat"] },
];

const $ = (id) => document.getElementById(id);
const player = new Player();
const roll = new Roll($("roll"), INSTRUMENTS);

let options;
let current; // the song on screen: { params, song, sections, beats, instruments }
let wanted; // the options of the latest song asked for, which can still be on its way
let editor;
let edited = false; // whether the sections changed since the last song
let keepOnce = false; // whether to keep the melody only for the next song
let latestRequest = 0;
let drawnTime;

start();

async function start() {
  $("link").textContent = headerLink.text;
  $("link").href = headerLink.href;
  try {
    options = await getOptions();
  } catch (error) {
    showError(error);
    return;
  }
  buildForm();
  $("form").addEventListener("submit", submit);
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

  $("instruments").append(...INSTRUMENTS.map(({ id, name, color }) => {
    const button = Object.assign(document.createElement("button"), { type: "button", className: "action", value: id, textContent: name });
    button.style.setProperty("--color", `var(${color})`);
    button.addEventListener("click", () => toggleInstrument(id));
    return button;
  }));

  document.querySelector("[name=style]").checked = true;
  document.querySelector("[name=sound]").checked = true;

  $("key").append(...options.keys.map((key) => new Option(key, key)));
  $("scale").append(...options.scales.map((scale) => new Option(title(words(scale)), scale)));
  [$("tempo").min, $("tempo").max] = options.tempo;
  [$("seconds").min, $("seconds").max] = options.seconds;

  editor = new SectionEditor($("section-list"), $("section-tools").querySelectorAll("button"), options.sections, () => {
    // Someone who starts to change the sections of a song wants the same song.
    const sameStyle = current && selected("style") === current.song.style;
    if (sameStyle && !edited && !$("keep").checked) $("keep").checked = keepOnce = true;
    edited = true;
    showLength();
  });

  $("keep").addEventListener("change", () => { keepOnce = false; });
  $("form").addEventListener("input", showLength);
  $("form").addEventListener("change", (event) => {
    // Another style or scale makes another melody.
    if (event.target.name === "style" || event.target.id === "scale") $("keep").checked = false;
    if (event.target.name === "sound" && current) changeSound(event.target.value);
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
  $("seconds-field").hidden = selected("length") !== "full";
  $("seconds-text").value = clock(Number($("seconds").value)) + " minutes";

  $("sections-field").hidden = selected("length") !== "own";
  const [slowest, fastest] = expectedTempo();
  const barSeconds = (tempo) => BEATS_PER_BAR * 60 / tempo;
  editor.maxBars = Math.floor(options.seconds[1] / barSeconds(slowest));
  const length = `${editor.bars} bars, about ${clock(editor.bars * barSeconds((slowest + fastest) / 2))} minutes.`;
  const end = editor.names.at(-1) === "ending" ? "Without the ending, it is a loop." : "It has no ending, so it is a loop.";
  $("sections-text").textContent = `${length} ${end}`;
}

// The range of the tempo of the next song.
function expectedTempo() {
  const tempo = Number($("tempo").value) || ($("keep").checked && current.song.tempo);
  return tempo ? [tempo, tempo] : options.styles[selected("style")].tempo;
}

function readForm() {
  return {
    style: selected("style"),
    sound: selected("sound"),
    seconds: selected("length") === "full" ? $("seconds").value : "",
    sections: selected("length") === "own" ? editor.names.join(",") : "",
    key: $("key").value,
    scale: $("scale").value,
    tempo: $("tempo").value,
  };
}

function fillForm(params) {
  select("style", params.style);
  select("sound", params.sound);
  select("length", params.sections ? "own" : params.seconds ? "full" : "loop");
  if (params.seconds) $("seconds").value = params.seconds;
  if (params.sections || params.seconds) editor.names = current.sections.map(({ name }) => name.replace(" ", "-"));
  for (const name of ["key", "scale", "tempo"]) $(name).value = params[name] ?? "";
  showLength();
}

// Making songs. The address always holds the options and the seed of the song on
// screen, so links, the back button and the list of songs can all bring it back.

function submit(event) {
  event.preventDefault();
  const { seed, mute } = $("keep").checked ? current.params : { seed: Math.floor(Math.random() * (MAX_SEED + 1)) };
  openSong({ ...readForm(), seed, mute });
  if (keepOnce) $("keep").checked = keepOnce = false;
  edited = false;
}

function changeSound(sound) {
  // Not every sound has every instrument, so the only one that plays can be missing.
  const silent = instrumentsOf(sound, current.sections).every((id) => mutedIn(wanted).includes(id));
  openSong({ ...wanted, sound, mute: silent ? "" : wanted.mute });
}

function toggleInstrument(toggled) {
  const muted = INSTRUMENTS.map(({ id }) => id).filter((id) => mutedIn(wanted).includes(id) !== (id === toggled));
  openSong({ ...wanted, mute: muted.join(",") });
  showInstruments();
}

function mutedIn(params) {
  return params.mute ? params.mute.split(",") : [];
}

function instrumentsOf(sound, sections) {
  const tracks = options.sounds[sound].tracks.filter((track) => sections.some((section) => track in section.tracks));
  return INSTRUMENTS.filter((instrument) => instrument.tracks.some((track) => tracks.includes(track))).map(({ id }) => id);
}

function openSong(params) {
  wanted = params;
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
  wanted = params;
  const body = Object.fromEntries(PARAMS.filter((name) => name in params).map((name) =>
    [name, NUMBERS.includes(name) ? Number(params[name]) : params[name]]));
  body.mute = mutedIn(params);
  if (params.sections) body.sections = params.sections.split(",");

  const id = ++latestRequest;
  const notes = (of) => linkTo({ ...of, sound: "", mute: "" });
  const sameSong = current && notes(current.params) === notes(params);
  $("make").disabled = true;
  showStatus("Making your song…");
  const slow = setTimeout(() => id === latestRequest && showStatus(slowText), 3000);
  try {
    const { song, audio } = await makeSong(body);
    if (id !== latestRequest) return;

    // Another request can arrive while this one loads, and it has to find the song playing.
    const position = sameSong ? player.time : 0;
    const play = player.playing || !sameSong;
    const isLoop = song.sections.at(-1).name !== "ending";
    await player.load(audio, { gapless: isLoop && song.seconds <= MAX_GAPLESS, loop: $("loop").checked });
    player.seek(position);
    if (play) await player.play();
    if (id !== latestRequest) return;
    showSong({ ...params, seed: song.seed }, song);
    if (!sameSong && $("screen").getBoundingClientRect().top < 0) $("screen").scrollIntoView();
    showStatus("");
  } catch (error) {
    if (id !== latestRequest) return;
    showError(error);
    if (!current) return;
    wanted = current.params;
    showInstruments();
  } finally {
    clearTimeout(slow);
    if (id === latestRequest) $("make").disabled = false;
  }
}

function showSong(params, song) {
  let beat = 0;
  const sections = song.sections.map((section) => {
    const start = beat;
    beat += section.chords.length * BEATS_PER_BAR;
    return { ...section, start, end: beat };
  });
  current = { params, song, sections, beats: beat, instruments: instrumentsOf(song.sound, sections) };
  wanted = params;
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

  roll.load(sections, options.sounds[song.sound].tracks);
  showInstruments();
  addRecent(name, song);
}

function showInstruments() {
  const muted = mutedIn(wanted);
  const playing = current.instruments.filter((id) => !muted.includes(id));
  for (const button of $("instruments").children) {
    button.hidden = !current.instruments.includes(button.value);
    button.setAttribute("aria-pressed", !muted.includes(button.value));
    button.disabled = playing.length === 1 && playing[0] === button.value; // a song needs one
  }
  roll.mute(muted);
  drawFrame();
}

// The list has each song once, with the instruments that it had the last time.
function addRecent(name, song) {
  const list = $("recent-list");
  const id = linkTo({ ...current.params, mute: "" });
  let anchor = [...list.querySelectorAll("a")].find((other) => other.dataset.song === id);
  if (!anchor) {
    anchor = document.createElement("a");
    anchor.dataset.song = id;
    anchor.textContent = `${name}, ${soundTitle(song.sound)} sound, ${clock(song.seconds)}, seed ${song.seed}`;
    const element = document.createElement("li");
    element.append(anchor);
    list.prepend(element);
  }
  anchor.href = linkTo(current.params);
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
  const { song, params } = current;
  const without = mutedIn(params).map((id) => `no-${id}`);
  const details = button.querySelector("small");
  const text = details.textContent;
  details.textContent = "Preparing…";
  button.disabled = true;
  try {
    const file = await makeFile(song, button.value);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = `${[song.style, song.seed, song.sound, ...without].join("-")}.${button.value}`;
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
  roll.draw(beat, index, current.beats <= MAX_WHOLE);
}

// Helpers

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
