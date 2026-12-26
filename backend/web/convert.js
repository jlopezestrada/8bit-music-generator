// Plays MIDI files with the sounds of the generator. Each change makes the song again.

import { convertMidi, getClassic, getOptions, makeFile, slowText } from "./generator.js";
import { $, choice, clock, download, semitones, showError, showHeaderLink, showStatus, soundTitle } from "./page.js";
import { Screen } from "./screen.js";

const MAX_BYTES = 1000000;
const ROLES = {
  lead: "Lead", harmony: "Harmony", bass: "Bass", pads: "Chords", drums: "Drums", all: "Melody, chords and bass", none: "Leave it out",
};

const screen = new Screen();
let options;
let source; // the file to play: { name, file, voices }, with its voices once it is read
let current; // the song on screen: { source, song }
let latestRequest = 0;

start();

async function start() {
  showHeaderLink();
  try {
    options = await getOptions();
  } catch (error) {
    showError(error);
    return;
  }
  $("sounds").append(...Object.entries(options.sounds).map(([name, sound]) =>
    choice("sound", name, soundTitle(name), sound.description)));
  $("classics").append(...Object.entries(options.classics).map(([name, { title, author }]) => {
    const button = Object.assign(document.createElement("button"), { type: "button", value: name });
    button.append(
      Object.assign(document.createElement("b"), { textContent: title }),
      Object.assign(document.createElement("small"), { textContent: author }),
    );
    button.addEventListener("click", () => {
      if (new URLSearchParams(location.hash.slice(1)).get("classic") === name) openLink();
      else location.hash = new URLSearchParams({ classic: name });
    });
    return button;
  }));
  [$("tempo").min, $("tempo").max] = options.tempo;
  [$("transpose").min, $("transpose").max] = options.transpose;
  document.querySelector("[name=sound]").checked = true;

  $("file").addEventListener("change", () => openFile($("file").files[0]));
  document.addEventListener("dragover", (event) => {
    event.preventDefault();
    $("drop").classList.add("over");
  });
  document.addEventListener("dragleave", (event) => { if (!event.relatedTarget) $("drop").classList.remove("over"); });
  document.addEventListener("drop", (event) => {
    event.preventDefault();
    $("drop").classList.remove("over");
    openFile(event.dataTransfer.files[0]);
  });
  $("transpose").addEventListener("input", showPitch);
  $("form").addEventListener("submit", (event) => event.preventDefault());
  $("form").addEventListener("change", (event) => { if (event.target.id !== "file" && source) convert(); });
  for (const button of $("downloads").querySelectorAll(":not([value=video])[value]")) button.addEventListener("click", () => downloadSong(button));
  window.addEventListener("hashchange", openLink);
  openLink();
}

// Famous melodies have a link. The files of the user do not, because they never leave the generator.

async function openLink() {
  const name = new URLSearchParams(location.hash.slice(1)).get("classic");
  if (!(name in options.classics)) return;
  const id = ++latestRequest;
  showStatus("Opening the melody…");
  try {
    const file = await getClassic(name);
    if (id === latestRequest) open(options.classics[name].title, file);
  } catch (error) {
    if (id === latestRequest) showError(error);
  }
}

function openFile(file) {
  if (!file) return;
  $("file").value = ""; // so that the same file can be chosen again after a change
  if (file.size > MAX_BYTES) {
    showError(new Error("This file is too large to be a MIDI file. They hold notes instead of sound, and rarely reach 1 MB."));
    return;
  }
  if (location.hash) history.replaceState(null, "", location.pathname);
  open(file.name.replace(/\.[^.]+$/, ""), file);
}

function open(name, file) {
  source = { name, file };
  $("tempo").value = "";
  $("transpose").value = 0;
  $("is-loop").checked = false;
  showPitch();
  convert();
}

function readOptions() {
  const roles = source.voices && [...$("voices").querySelectorAll("select")].map(({ value }) => value);
  const { min, max } = $("tempo");
  const tempo = Number($("tempo").value) && Math.round(Math.min(Math.max($("tempo").value, min), max));
  return {
    sound: document.querySelector("[name=sound]:checked").value,
    transpose: Number($("transpose").value),
    loop: $("is-loop").checked,
    seconds: options.seconds[1],
    ...(roles && { roles }),
    ...(tempo && { tempo }),
  };
}

async function convert() {
  const opened = source;
  const request = readOptions();
  if (request.roles?.every((role) => role === "none")) {
    showError(new Error("Choose at least one part to play."));
    return;
  }
  const id = ++latestRequest;
  showStatus("Making your song…");
  const slow = setTimeout(() => id === latestRequest && showStatus(slowText), 3000);
  try {
    const { song, audio } = await convertMidi(opened.file, request);
    if (id !== latestRequest) return;
    const isNew = current?.source !== opened;
    const play = isNew || screen.player.playing;
    await screen.load(song, audio, isNew ? 0 : screen.player.time * current.song.tempo / song.tempo);
    if (play) await screen.player.play();
    if (id !== latestRequest) return;
    show(opened, song);
    showStatus("");
  } catch (error) {
    if (id !== latestRequest) return;
    showError(error);
    source = current?.source; // the song on screen is still there
  } finally {
    clearTimeout(slow);
  }
}

function show(opened, song) {
  const isNew = current?.source !== opened;
  opened.voices = song.voices;
  current = { source: opened, song };
  screen.show(song, options.sounds[song.sound].tracks, { title: opened.name, file: `${opened.name}-${song.sound}` });

  const [, longest] = options.seconds;
  $("file-title").textContent = opened.name;
  $("file-details").textContent = [
    `${song.key} ${song.scale}`, `${soundTitle(song.sound)} sound`, `${song.tempo} BPM`, clock(song.seconds),
    song.is_cut && `only the first ${longest / 60} minutes`,
  ].filter(Boolean).join(", ");
  document.title = `${opened.name} – 8-bit music generator`;
  $("tempo").value = song.tempo;
  $("settings").hidden = false;
  for (const button of $("classics").children) {
    button.setAttribute("aria-pressed", options.classics[button.value].title === opened.name);
  }
  if (isNew) $("voices").replaceChildren(...song.voices.map(buildVoice));
  if ($("screen").getBoundingClientRect().top < 0 && isNew) $("screen").scrollIntoView();
  $("jingles-link").href = "jingles.html#" + new URLSearchParams({ sound: song.sound, key: song.key });
  $("effects-link").href = "effects.html#" + new URLSearchParams({ key: song.key });
}

function buildVoice({ name, notes, is_drums: isDrums, role }) {
  const text = document.createElement("span");
  text.append(name, " ", Object.assign(document.createElement("small"), { textContent: `${notes} note${notes === 1 ? "" : "s"}` }));
  const select = document.createElement("select");
  const roles = options.roles.filter((other) => other === "none" || (other === "drums") === isDrums);
  select.append(...roles.map((other) => new Option(ROLES[other], other)));
  select.value = role;
  const element = Object.assign(document.createElement("label"), { className: "slider" });
  element.append(text, select);
  return element;
}

function showPitch() {
  $("transpose-text").value = semitones(Number($("transpose").value)) || "as it is";
}

function downloadSong(button) {
  const { source: { name }, song } = current;
  download(button, `${name}-${song.sound}.${button.value}`, () => makeFile(song, button.value));
}
