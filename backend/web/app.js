import { getOptions, makeFile, makeSong, makeVersions, slowText } from "./generator.js";
import { MelodyEditor, readEdits } from "./melody.js";
import {
  $, addRecent, choice, clock, copyLink, download, randomSeed, showError, showHeaderLink, showStatus, soundTitle, title, words,
} from "./page.js";
import { isSaved, showSaveButton, showSaved, toggleSaved } from "./saved.js";
import { INSTRUMENTS, Screen } from "./screen.js";
import { SectionEditor } from "./sections.js";

const EDIT_DELAY = 600; // milliseconds without changes before the song is made again
const PARAMS = [
  "style", "melody", "sound", "mute", "levels", "seconds", "sections", "intro", "key", "scale", "tempo", "swing", "seed", "chords", "edits",
];
const NUMBERS = ["seconds", "tempo", "swing", "seed"];
const CHANGES = ["mute", "levels", "swing", "chords", "edits"]; // what someone changes in a song that is already made

const screen = new Screen();
const { player, roll } = screen;
const melody = new MelodyEditor();
const undone = []; // the changes to the melody before each step of the editor

let options;
let current; // the song on screen: { params, song, sections, instruments }
let wanted; // the options of the latest song asked for, which can still be on its way
let editor;
let edited = false; // whether the sections changed since the last song
let keepOnce = false; // whether to keep the melody only for the next song
let latestRequest = 0;
let editTimer;

start();

async function start() {
  showHeaderLink();
  try {
    options = await getOptions();
  } catch (error) {
    showError(error);
    return;
  }
  buildForm();
  $("form").addEventListener("submit", submit);
  $("surprise").addEventListener("click", surprise);
  $("share").addEventListener("click", copyLink);
  $("save").addEventListener("click", saveSong);
  showSaved(showSave);
  $("edit").addEventListener("click", toggleEditor);
  $("edit-chords").addEventListener("click", () => {
    $("arrange").hidden = !$("arrange").hidden;
    $("edit-chords").setAttribute("aria-expanded", !$("arrange").hidden);
  });
  $("swing").addEventListener("input", showSwing);
  $("swing").addEventListener("change", () => openSong({ ...wanted, swing: $("swing").value }));
  $("roll").addEventListener("click", selectNote);
  $("roll").addEventListener("keydown", pressKey);
  for (const button of $("melody-tools").children) button.addEventListener("click", () => editMelody(button.value));
  for (const button of $("downloads").querySelectorAll(":not([value=video])[value]")) button.addEventListener("click", () => downloadSong(button));
  window.addEventListener("hashchange", openLink);
  if (location.hash.length > 1) openLink();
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
    button.addEventListener("click", () => toggleInstrument(id));
    const [min, max] = options.levels;
    const volume = Object.assign(document.createElement("input"), { type: "range", min, max, step: 10 });
    volume.setAttribute("aria-label", `Volume of the ${name.toLowerCase()}`);
    volume.addEventListener("change", () => changeLevel(id, Number(volume.value)));
    const element = Object.assign(document.createElement("div"), { className: "instrument" });
    element.style.setProperty("--color", `var(${color})`);
    element.append(button, volume);
    return element;
  }));

  $("versions").prepend(...Object.entries(options.styles).map(([name, style]) => {
    const button = Object.assign(document.createElement("button"),
      { type: "button", className: "action", value: name, textContent: title(name), title: style.description });
    button.addEventListener("click", () => openVersion(name));
    return button;
  }));
  $("all-versions").addEventListener("click", downloadVersions);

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
    if (event.target.id === "scale") $("keep").checked = false; // it makes another melody
    if (event.target.name === "sound" && current) changeSound(event.target.value);
  });
  showLength();
}

function showLength() {
  $("seconds-field").hidden = selected("length") !== "full";
  $("seconds-text").value = clock(Number($("seconds").value)) + " minutes";

  $("sections-field").hidden = selected("length") !== "own";
  const [slowest, fastest] = expectedTempo();
  const { beats_per_bar: beatsPerBar } = options.styles[selected("style")];
  const barSeconds = (tempo) => beatsPerBar * 60 / tempo;
  editor.maxBars = Math.floor(options.seconds[1] / barSeconds(slowest));
  const length = `${editor.bars} bars, about ${clock(editor.bars * barSeconds((slowest + fastest) / 2))} minutes.`;
  const end = editor.names.at(-1) === "ending" ? "Without the ending, it is a loop." : "It has no ending, so it is a loop.";
  $("sections-text").textContent = `${length} ${end}`;
  $("intro-field").hidden = !canPlayIntroOnce();
}

// Whether the song on the form is a loop with an intro and something after it.
function canPlayIntroOnce() {
  const { names } = editor;
  return selected("length") === "own" && names.length > 1 && names[0] === "intro" && names.at(-1) !== "ending";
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
    intro: canPlayIntroOnce() && $("intro-once").checked ? "once" : "",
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
  $("intro-once").checked = params.intro === "once";
  showLength();
}

// Making songs. The address always holds the options and the seed of the song on
// screen, so links, the back button and the list of songs can all bring it back.

function submit(event) {
  event.preventDefault();
  const form = readForm();
  const kept = Object.fromEntries(["seed", ...CHANGES].map((name) => [name, wanted?.[name]]));
  openSong($("keep").checked ? { ...form, ...kept, melody: melodyFor(form.style) } : { ...form, seed: randomSeed() });
  if (keepOnce) $("keep").checked = keepOnce = false;
  edited = false;
}

// Makes a song in any style and sound, with the length that is chosen.
function surprise() {
  const any = (values) => values[Math.floor(Math.random() * values.length)];
  const others = Object.keys(options.styles).filter((style) => style !== current?.song.style);
  openSong({ ...readForm(), style: any(others), sound: any(Object.keys(options.sounds)), key: "", scale: "", tempo: "", seed: randomSeed() });
  edited = false;
}

// Get the melody option that keeps the melody of the song on screen in a style.
function melodyFor(style) {
  const melody = wanted.melody || wanted.style || current.song.style;
  return melody === style ? "" : melody;
}

// Each version has the tempo of its style.
function openVersion(style) {
  openSong({ ...wanted, style, melody: melodyFor(style), tempo: "" });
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

function changeLevel(id, level) {
  const levels = { ...levelsIn(wanted), [id]: level };
  openSong({ ...wanted, levels: Object.entries(levels).filter(([, value]) => value !== 100).map((entry) => entry.join(":")).join(",") });
}

// Get the volume of the instruments that have another one, as percentages.
function levelsIn(params) {
  if (!params.levels) return {};
  return Object.fromEntries(params.levels.split(",").map((entry) => entry.split(":")).map(([id, level]) => [id, Number(level)]));
}

function mutedIn(params) {
  return params.mute ? params.mute.split(",") : [];
}

function instrumentsOf(sound, sections) {
  const tracks = options.sounds[sound].tracks.filter((track) => sections.some((section) => track in section.tracks));
  return INSTRUMENTS.filter((instrument) => instrument.tracks.some((track) => tracks.includes(track))).map(({ id }) => id);
}

function openSong(params) {
  clearTimeout(editTimer);
  wanted = params;
  const link = linkTo(params);
  if (location.hash === link) openLink();
  else location.hash = link;
}

function linkTo(params) {
  return "#" + new URLSearchParams(given(params).map((name) => [name, params[name]]));
}

function given(params) {
  return PARAMS.filter((name) => (params[name] ?? "") !== "");
}

// Turn the options of a link into those that the generator takes.
function requestFor(params) {
  const request = Object.fromEntries(given(params).map((name) =>
    [name, NUMBERS.includes(name) ? Number(params[name]) : params[name]]));
  request.mute = mutedIn(params);
  request.levels = levelsIn(params);
  if (params.chords) request.chords = params.chords.split(",").map(Number);
  if (params.sections) request.sections = params.sections.split(",");
  delete request.intro;
  if (params.intro === "once") request.intro_once = true;
  if (params.edits) request.edits = readEdits(params.edits);
  return request;
}

async function openLink() {
  const params = Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
  if (!Object.keys(params).length) return;
  wanted = params;
  const id = ++latestRequest;
  const song = (of) => linkTo({ ...withoutChanges(of), sound: "" });
  const source = (of) => song({ ...of, melody: of.melody || of.style, style: "", tempo: "" });
  const sameSong = current && song(current.params) === song(params);
  const sameMelody = current && source(current.params) === source(params);
  $("make").disabled = true;
  showStatus("Making your song…");
  const slow = setTimeout(() => id === latestRequest && showStatus(slowText), 3000);
  try {
    const { song, audio } = await makeSong(requestFor(params));
    if (id !== latestRequest) return;

    // Another request can arrive while this one loads, and it has to find the song playing.
    const position = sameMelody ? screen.position * current.song.tempo / song.tempo : 0;
    const play = player.playing || !sameSong;
    await screen.load(song, audio, position);
    if (play) await player.play();
    if (id !== latestRequest) return;
    if (!sameMelody) undone.length = 0;
    showSong({ ...params, seed: song.seed }, song);
    if (!sameMelody && $("screen").getBoundingClientRect().top < 0) $("screen").scrollIntoView();
    showStatus("");
  } catch (error) {
    if (id !== latestRequest) return;
    showError(error);
    if (!current) return;
    wanted = { ...current.params, edits: melody.edits }; // the changes are still on screen
    showInstruments();
  } finally {
    clearTimeout(slow);
    if (id === latestRequest) $("make").disabled = false;
  }
}

function withoutChanges(params) {
  return Object.fromEntries(Object.entries(params).filter(([name]) => !CHANGES.includes(name)));
}

function showSong(params, song) {
  const name = `${title(song.style)} in ${song.key} ${words(song.scale)}`;
  screen.show(song, options.sounds[song.sound].tracks, {
    title: name,
    file: `${song.style}-${fileName(song, params)}`,
    openSection: (section) => {
      if (!isEditing()) return;
      melody.select(section.start);
      showEditor();
    },
  });
  const { sections } = screen;
  current = { params, song, sections, instruments: instrumentsOf(song.sound, sections) };
  wanted = params;
  fillForm({ ...params, style: song.style, sound: song.sound });

  const details = [
    song.melody && `version of ${title(song.melody)}`, params.edits && "edited melody", params.chords && "your chords",
    params.intro && "the intro plays once", song.sections[0].swing && `swing ${Math.round(100 * song.sections[0].swing)}%`, `seed ${song.seed}`,
  ].filter(Boolean);
  $("song-title").textContent = name;
  $("song-details").textContent =
    [`${soundTitle(song.sound)} sound`, `${song.tempo} BPM`, clock(song.seconds), ...details].join(", ");
  document.title = `${name} – 8-bit music generator`;
  $("keep-field").hidden = false;
  for (const button of $("versions").querySelectorAll("[value]")) button.setAttribute("aria-pressed", button.value === song.style);
  melody.load(sections, song.lead_scale, params.edits);
  showInstruments();
  showEditor();
  showChords();

  // The list has each song once, with the instruments and melody that it had the last time.
  current.text = [name, `${soundTitle(song.sound)} sound`, clock(song.seconds), ...details].join(", ");
  addRecent(linkTo(withoutChanges(current.params)), linkTo(current.params), current.text);
  showSave();
  $("soundtrack-link").href = "soundtrack.html#" + new URLSearchParams(
    { seed: song.seed, style: song.melody ?? song.style, sound: song.sound, key: song.key });
  $("jingles-link").href = "jingles.html#" + new URLSearchParams({ sound: song.sound, key: song.key });
  $("effects-link").href = "effects.html#" + new URLSearchParams({ key: song.key });
}

// Saving. A song that changes after it is saved is another one, so both can be in the list.

function showSave() {
  if (current) showSaveButton(linkTo(current.params));
}

function saveSong() {
  const link = linkTo(current.params);
  if (!toggleSaved({ link, text: current.text })) showError(new Error("This browser does not let the page save songs."));
  else showStatus(isSaved(link) ? "Saved. It stays in this browser, in the list under the options." : "");
  showSave();
  showSaved(showSave);
}

function showInstruments() {
  const muted = mutedIn(wanted);
  const playing = current.instruments.filter((id) => !muted.includes(id));
  for (const element of $("instruments").children) {
    const [button, volume] = element.children;
    element.hidden = !current.instruments.includes(button.value);
    volume.value = levelsIn(wanted)[button.value] ?? 100;
    volume.disabled = muted.includes(button.value);
    button.setAttribute("aria-pressed", !muted.includes(button.value));
    button.disabled = playing.length === 1 && playing[0] === button.value; // a song needs one
  }
  screen.mute(muted);
}

// Changing the chords of the theme, and the swing

function showChords() {
  const { song, sections, params } = current;
  $("swing").value = 100 * sections[0].swing;
  showSwing();
  const theme = sections.find(({ name }) => name === "theme");
  $("chords-field").hidden = !theme;
  if (!theme) return;
  $("chords").replaceChildren(...theme.chords.map((chosen, bar) => {
    const select = document.createElement("select");
    select.setAttribute("aria-label", `Bar ${bar + 1}`);
    song.scale_chords.forEach((chord, i) => {
      // The tense chords of the scale rarely sound well in a theme.
      if (chord === chosen || !/dim|aug/.test(chord)) select.append(new Option(chord, i + 1));
    });
    select.value = song.scale_chords.indexOf(chosen) + 1;
    select.addEventListener("change", () => {
      openSong({ ...wanted, chords: [...$("chords").querySelectorAll("select")].map(({ value }) => value).join(",") });
    });
    return select;
  }));
  if (!params.chords) return;
  const button = Object.assign(document.createElement("button"), { type: "button", className: "action", textContent: "Original chords" });
  button.addEventListener("click", () => openSong({ ...wanted, chords: "" }));
  $("chords").append(button);
}

function showSwing() {
  $("swing-text").value = Number($("swing").value) ? `${$("swing").value}%` : "none";
}

// Editing the melody. The notes change on screen at once, and the song is made again after
// the last of several quick changes.

function isEditing() {
  return !$("melody").hidden;
}

function toggleEditor() {
  $("melody").hidden = !$("melody").hidden;
  $("edit").setAttribute("aria-expanded", isEditing());
  $("roll").classList.toggle("editing", isEditing());
  if (isEditing()) {
    screen.showNotes();
    $("roll").tabIndex = 0;
    melody.select(screen.beat);
  } else {
    $("roll").removeAttribute("tabindex");
  }
  showEditor();
}

function selectNote(event) {
  if (!isEditing()) return;
  melody.select(roll.beatAt(event.offsetX));
  melody.play();
  showEditor();
}

function pressKey(event) {
  const action = { ArrowLeft: "previous", ArrowRight: "next", ArrowUp: "higher", ArrowDown: "lower", Delete: "silence" }[event.key];
  if (!action || !isEditing()) return;
  event.preventDefault();
  editMelody(action);
}

function editMelody(action) {
  if (action === "previous" || action === "next") {
    melody.move(action === "next" ? 1 : -1);
    melody.play();
  } else if (action === "hear") {
    const { section, bar } = melody.selected;
    player.seek((section.start + bar * section.beats_per_bar) * 60 / current.song.tempo);
    player.play();
  } else if (action === "undo") {
    openSong({ ...wanted, edits: undone.pop() });
  } else if (action === "reset") {
    undone.push(melody.edits);
    openSong({ ...wanted, edits: "" });
  } else if (melody.can(action)) {
    undone.push(melody.edits);
    melody.change(action);
    melody.play();
    wanted = { ...wanted, edits: melody.edits };
    latestRequest++; // a song that is on its way does not have this change
    clearTimeout(editTimer);
    editTimer = setTimeout(() => openSong(wanted), EDIT_DELAY);
    screen.redraw(options.sounds[current.song.sound].tracks);
  }
  showEditor();
}

function showEditor() {
  roll.select(isEditing() ? melody.selected : undefined);
  screen.focus = isEditing() ? melody.selected.section : undefined;
  screen.draw();
  if (!isEditing()) return;
  const { pitch, beats, bar, section } = melody.selected;
  $("melody-text").textContent = `Bar ${bar + 1} of the ${section.name}: ${pitch ?? "silence"}, ${beats} beat${beats === 1 ? "" : "s"}.`
    + (melody.repeats ? " A change here applies each time that this part returns." : "");
  for (const button of $("melody-tools").children) {
    if (button.value === "undo") button.disabled = !undone.length;
    else if (button.value === "reset") button.disabled = !melody.edits;
    else if (button.value !== "hear") button.disabled = !melody.can(button.value);
    if (button.value === "silence") button.textContent = pitch ? "Silence" : "Add a note";
  }
}

// Downloading

function downloadSong(button) {
  const { song, params } = current;
  download(button, `${song.style}-${fileName(song, params)}.${button.value}`, () => makeFile(song, button.value));
}

function downloadVersions() {
  const params = requestFor({ ...current.params, tempo: "" });
  download($("all-versions"), `versions-${fileName(current.song, current.params)}.zip`, () => makeVersions(params));
}

function fileName(song, params) {
  const isEdited = CHANGES.some((name) => name !== "mute" && params[name]);
  return [song.seed, song.sound, ...mutedIn(params).map((id) => `no-${id}`), isEdited && "edited"].filter(Boolean).join("-");
}

// Helpers

function selected(name) {
  return document.querySelector(`[name=${name}]:checked`).value;
}

function select(name, value) {
  const input = [...document.querySelectorAll(`[name=${name}]`)].find((element) => element.value === value);
  if (input) input.checked = true;
}
