import { getOptions, makeFile, makeSong, makeVersions, slowText } from "./generator.js";
import { MelodyEditor, readEdits } from "./melody.js";
import { $, addRecent, copyLink, download, randomSeed, showError, showHeaderLink, showStatus, title } from "./page.js";
import { Player } from "./player.js";
import { Roll } from "./roll.js";
import { SectionEditor } from "./sections.js";

const BEATS_PER_BAR = 4;
const MAX_WHOLE = 64; // beats of the longest song that is drawn whole
const MAX_GAPLESS = 300; // seconds of the longest loop that is kept in memory
const EDIT_DELAY = 600; // milliseconds without changes before the song is made again
const PARAMS = ["style", "melody", "sound", "mute", "seconds", "sections", "key", "scale", "tempo", "seed", "edits"];
const NUMBERS = ["seconds", "tempo", "seed"];
const INSTRUMENTS = [
  { id: "lead", name: "Lead", color: "--lead", tracks: ["lead"] },
  { id: "harmony", name: "Harmony", color: "--harmony", tracks: ["harmony"] },
  { id: "bass", name: "Bass", color: "--bass", tracks: ["bass"] },
  { id: "pads", name: "Pads", color: "--pads", tracks: ["pad_1", "pad_2", "pad_3"] },
  { id: "drums", name: "Drums", color: "--drums", tracks: ["kick", "snare", "hat"] },
];

const player = new Player();
const roll = new Roll($("roll"), INSTRUMENTS);
const melody = new MelodyEditor();
const undone = []; // the changes to the melody before each step of the editor

let options;
let current; // the song on screen: { params, song, sections, beats, instruments }
let wanted; // the options of the latest song asked for, which can still be on its way
let editor;
let edited = false; // whether the sections changed since the last song
let keepOnce = false; // whether to keep the melody only for the next song
let latestRequest = 0;
let editTimer;
let drawnTime;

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
  $("play").addEventListener("click", togglePlay);
  $("seek").addEventListener("input", () => player.seek(Number($("seek").value)));
  $("loop").addEventListener("change", () => player.setLoop($("loop").checked));
  $("share").addEventListener("click", copyLink);
  $("edit").addEventListener("click", toggleEditor);
  $("roll").addEventListener("click", selectNote);
  $("roll").addEventListener("keydown", pressKey);
  for (const button of $("melody-tools").children) button.addEventListener("click", () => editMelody(button.value));
  for (const button of $("downloads").children) button.addEventListener("click", () => downloadSong(button));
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

  $("versions").prepend(...Object.entries(options.styles).map(([name, style]) => {
    const button = Object.assign(document.createElement("button"), { type: "button", className: "action", value: name });
    button.append(
      Object.assign(document.createElement("b"), { textContent: title(name) }),
      Object.assign(document.createElement("small"), { textContent: style.description }),
    );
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
  const form = readForm();
  const { seed, mute, edits } = wanted ?? {};
  openSong($("keep").checked ? { ...form, seed, mute, edits, melody: melodyFor(form.style) } : { ...form, seed: randomSeed() });
  if (keepOnce) $("keep").checked = keepOnce = false;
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
  if (params.sections) request.sections = params.sections.split(",");
  if (params.edits) request.edits = readEdits(params.edits);
  return request;
}

async function openLink() {
  const params = Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
  if (!Object.keys(params).length) return;
  wanted = params;
  const id = ++latestRequest;
  const song = (of) => linkTo({ ...of, sound: "", mute: "", edits: "" });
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
    const position = sameMelody ? player.time * current.song.tempo / song.tempo : 0;
    const play = player.playing || !sameSong;
    const isLoop = song.sections.at(-1).name !== "ending";
    await player.load(audio, { gapless: isLoop && song.seconds <= MAX_GAPLESS, loop: $("loop").checked });
    player.seek(position);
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
  const details = [song.melody && `version of ${title(song.melody)}`, params.edits && "edited melody", `seed ${song.seed}`].filter(Boolean);
  $("song-title").textContent = name;
  $("song-details").textContent =
    [`${soundTitle(song.sound)} sound`, `${song.tempo} BPM`, clock(song.seconds), ...details].join(", ");
  document.title = `${name} – 8-bit music generator`;
  $("seek").max = player.duration;
  $("roll").hidden = $("player").hidden = false;
  $("keep-field").hidden = false;

  $("sections").replaceChildren(...sections.map((section) => {
    const element = document.createElement("div");
    element.textContent = element.title = section.name;
    element.style.flexGrow = section.chords.length;
    element.addEventListener("click", () => {
      player.seek(section.start * 60 / song.tempo);
      if (!isEditing()) return;
      melody.select(section.start);
      showEditor();
    });
    return element;
  }));

  for (const button of $("versions").querySelectorAll("[value]")) button.setAttribute("aria-pressed", button.value === song.style);
  roll.load(sections, options.sounds[song.sound].tracks);
  melody.load(sections, song.lead_scale, params.edits);
  showInstruments();
  showEditor();

  // The list has each song once, with the instruments and melody that it had the last time.
  addRecent(linkTo({ ...current.params, mute: "", edits: "" }), linkTo(current.params),
    [name, `${soundTitle(song.sound)} sound`, clock(song.seconds), ...details].join(", "));
  $("effects-link").href = "effects.html#" + new URLSearchParams({ key: song.key });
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
    $("roll").tabIndex = 0;
    melody.select(player.time * current.song.tempo / 60);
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
    player.seek((section.start + bar * BEATS_PER_BAR) * 60 / current.song.tempo);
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
    roll.load(current.sections, options.sounds[current.song.sound].tracks);
  }
  showEditor();
}

function showEditor() {
  roll.select(isEditing() ? melody.selected : undefined);
  drawFrame();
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

// Playing

async function togglePlay() {
  if (player.playing) player.pause();
  else await player.play();
}

function downloadSong(button) {
  const { song } = current;
  download(button, `${song.style}-${fileName()}.${button.value}`, () => makeFile(song, button.value));
}

function downloadVersions() {
  const params = requestFor({ ...current.params, tempo: "" });
  download($("all-versions"), `versions-${fileName()}.zip`, () => makeVersions(params));
}

function fileName() {
  const { song, params } = current;
  return [song.seed, song.sound, ...mutedIn(params).map((id) => `no-${id}`), params.edits && "edited"].filter(Boolean).join("-");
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
  if (isEditing()) roll.draw(beat, current.sections.indexOf(melody.selected.section), false);
  else roll.draw(beat, index, current.beats <= MAX_WHOLE);
}

// Helpers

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

function soundTitle(name) {
  return name === "8bit" ? "8-bit" : title(name);
}

function clock(seconds) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
