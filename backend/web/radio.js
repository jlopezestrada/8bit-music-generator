// Plays new songs one after another. The next one is made while the current one plays.

import { getOptions, makeSong } from "./generator.js";
import { $, choice, clock, randomSeed, showError, showHeaderLink, showStatus, soundTitle, title, words } from "./page.js";
import { Player } from "./player.js";
import { isSaved, showSaveButton, toggleSaved } from "./saved.js";
import { SCENES, drawScene, prepareScene } from "./scenes.js";

const KEPT = "8bit-radio"; // where the browser keeps the choices for the next visit
const PIXEL = 3; // screen pixels of each one of the drawing
const RETRY = 5000; // milliseconds until it tries again after a problem

const player = new Player();
let options;
let current; // the song that plays: { params, song, scene, view }
let next; // the promise of the one after it: { params, song, audio }
let nextChoices; // the choices that the next song was made with
let isOn = false; // whether the music should play
let views = [];

start();

async function start() {
  showHeaderLink();
  try {
    options = await getOptions();
  } catch (error) {
    showError(error);
    return;
  }
  $("styles").append(...Object.entries(options.styles).map(([name, { description }]) =>
    choice("style", name, title(name), description, "checkbox")));
  $("sounds").append(...Object.entries(options.sounds).map(([name, { description }]) =>
    choice("sound", name, soundTitle(name), description, "checkbox")));
  restoreChoices();

  $("play").addEventListener("click", toggle);
  $("next").addEventListener("click", playNext);
  $("save").addEventListener("click", save);
  $("whole-screen").hidden = !document.fullscreenEnabled;
  $("whole-screen").addEventListener("click", () => $("scene").requestFullscreen().catch(() => {}));
  for (const button of document.querySelectorAll(".presets button")) button.addEventListener("click", () => choosePreset(button.value));
  $("form").addEventListener("submit", (event) => event.preventDefault());
  $("form").addEventListener("input", showSeconds);
  $("form").addEventListener("change", changeChoices);
  player.onEnd = playNext; // this also works while the page is not on screen
  navigator.mediaSession?.setActionHandler("nexttrack", playNext);
  navigator.mediaSession?.setActionHandler("play", toggle);
  navigator.mediaSession?.setActionHandler("pause", toggle);
  showSeconds();
  requestAnimationFrame(draw);
}

// Choosing

function chosen(name) {
  return [...document.querySelectorAll(`[name=${name}]:checked`)].map(({ value }) => value);
}

function check(name, values) {
  for (const input of document.querySelectorAll(`[name=${name}]`)) input.checked = values.includes(input.value);
}

function restoreChoices() {
  let kept = {};
  try {
    kept = JSON.parse(localStorage.getItem(KEPT)) ?? {};
  } catch { /* some browsers do not let a page keep anything */ }
  check("style", kept.styles ?? Object.keys(options.styles));
  check("sound", kept.sounds ?? Object.keys(options.sounds));
  $("seconds").max = Math.min($("seconds").max, options.seconds[1]);
  $("seconds").value = kept.seconds ?? 80;
}

function choosePreset(value) {
  check("style", value === "all" ? Object.keys(options.styles) : value.split(","));
  changeChoices();
}

function readChoices() {
  return { styles: chosen("style"), sounds: chosen("sound"), seconds: Number($("seconds").value) };
}

function changeChoices() {
  const choices = readChoices();
  try {
    localStorage.setItem(KEPT, JSON.stringify(choices));
  } catch { /* the choices last until the page closes */ }
  // The next song follows the new choices, unless it already does.
  if (current && JSON.stringify(choices) !== nextChoices && choices.styles.length && choices.sounds.length) prepare();
}

function showSeconds() {
  $("seconds-text").value = `${clock(Number($("seconds").value))} min`;
}

// Choose the options of a new song, with another style than the last one if there are several.
function chooseSong() {
  const { styles, sounds, seconds } = readChoices();
  if (!styles.length || !sounds.length) throw new Error("Choose at least one style and one sound.");
  const pick = (values, last) => {
    const others = values.filter((value) => value !== last);
    const from = others.length ? others : values;
    return from[Math.floor(Math.random() * from.length)];
  };
  return { style: pick(styles, current?.params.style), sound: pick(sounds, current?.params.sound), seconds, seed: randomSeed() };
}

// Playing

function prepare() {
  nextChoices = JSON.stringify(readChoices());
  $("next-text").value = "";
  const preparing = next = (async () => {
    const params = chooseSong();
    return { params, ...await makeSong(params) };
  })();
  preparing.then(({ params }) => {
    if (next === preparing && current) $("next-text").value = `Then: ${title(params.style)}`;
  }, () => {}); // playNext reports the problem
}

async function toggle() {
  if (isOn) {
    isOn = false;
    player.pause();
  } else {
    isOn = true;
    if (current) await player.play();
    else await playNext();
  }
  showButtons();
}

async function playNext() {
  if (!next) prepare();
  isOn = true;
  $("next").disabled = $("play").disabled = true;
  if (!current) $("song-details").textContent = "Making the first song…";
  try {
    const waiting = next;
    const { params, song, audio } = await waiting;
    if (next !== waiting) return void playNext(); // the choices changed meanwhile
    await player.load(audio, { gapless: false, loop: false });
    show(params, song);
    if (isOn) await player.play();
    showStatus("");
    prepare();
  } catch (error) {
    next = undefined;
    showError(error);
    // After a problem in the middle of the night, it goes on by itself.
    if (current) setTimeout(() => isOn && !player.playing && !next && playNext(), RETRY);
    else isOn = false;
  } finally {
    showButtons();
  }
}

function show(params, song) {
  let beat = 0;
  const sections = song.sections.map((section) => {
    const start = beat;
    beat += section.chords.length * section.beats_per_bar;
    return { ...section, start, end: beat };
  });
  if (!views.length) views = Object.keys(SCENES).sort(() => Math.random() - 0.5); // each one before any returns
  current = { params, song, scene: prepareScene(sections, options.sounds[song.sound].tracks, song.style), view: views.pop() };

  const name = `${title(song.style)} in ${song.key} ${words(song.scale)}`;
  current.name = name;
  $("next-text").value = "";
  $("song-title").textContent = name;
  $("song-details").textContent = [`${soundTitle(song.sound)} sound`, `${song.tempo} BPM`, clock(song.seconds)].join(", ");
  document.title = `${name} – 8-bit radio`;
  $("open").href = `index.html${linkTo(params)}`;
  $("open").hidden = false;
  showSaveButton(linkTo(params));
  if (navigator.mediaSession) navigator.mediaSession.metadata = new MediaMetadata({ title: name, artist: "8-bit music generator" });
}

function showButtons() {
  $("play").disabled = false;
  $("play").textContent = isOn ? "Pause" : "Play";
  $("next").disabled = $("save").disabled = !current;
}

function save() {
  const { params, song, name } = current;
  const link = linkTo(params);
  const text = [name, `${soundTitle(song.sound)} sound`, clock(song.seconds), `seed ${song.seed}`].join(", ");
  if (!toggleSaved({ link, text })) {
    showError(new Error("This browser does not let the page save songs."));
  } else {
    showStatus(isSaved(link) ? "Saved. It is in the list of the page of songs." : "");
  }
  showSaveButton(link);
}

// Get the link of a song in the page of songs, with the options in the same order as there.
function linkTo({ style, sound, seconds, seed }) {
  return `#${new URLSearchParams({ style, sound, seconds, seed })}`;
}

// Drawing

function draw() {
  requestAnimationFrame(draw);
  const canvas = $("scene");
  const { clientWidth: width, clientHeight: height } = canvas;
  const pixel = Math.max(2, Math.round(Math.max(width / 1000, height / 560) * PIXEL));
  const size = [Math.ceil(width / pixel), Math.ceil(height / pixel)];
  if (canvas.width !== size[0] || canvas.height !== size[1]) [canvas.width, canvas.height] = size;
  if (!current) return;
  const beat = player.time * current.song.tempo / 60;
  drawScene(canvas, $("view").value || current.view, current.scene, beat, current.name);
  $("progress").value = player.time / (player.duration || 1);
}
