// Records a melody, hummed or played on the keys, and turns it into the link of a song.

import { arrangeMelody, getOptions, hearMelody } from "./generator.js";
import { writeEdits } from "./melody.js";
import { Microphone } from "./microphone.js";
import { $, choice, randomSeed, showError, showHeaderLink, showStatus, soundTitle, title, words } from "./page.js";
import { Piano } from "./piano.js";

const TAIL = 0.45; // seconds that it records after the last bar, because the sound arrives late
const CLICK = 0.03; // seconds
const LOWEST_RANGE = 14; // semitones or scale steps that the drawing has at least

const context = new AudioContext();
const microphone = new Microphone();

let options;
let notes = []; // the melody: { start, end, pitch }, in seconds from the first beat
let take; // the recording in progress: { isHummed, startsAt, tempo, bars, beatsPerBar, timers }
let last; // the options of the last recording that ended: { tempo, bars, beatsPerBar }
let song; // the melody ready for a song, as arrangeMelody returns it

start();

async function start() {
  showHeaderLink();
  try {
    options = await getOptions();
  } catch (error) {
    showError(error);
    return;
  }
  $("styles").append(...Object.entries(options.styles).map(([name, { description }]) => choice("style", name, title(name), description)));
  $("sounds").append(...Object.entries(options.sounds).map(([name, { description }]) => choice("sound", name, soundTitle(name), description)));
  $("bars").append(...options.melody_bars.map((bars) => new Option(`${bars} bar${bars === 1 ? "" : "s"}`, bars)));
  $("bars").value = 4;
  $("key").append(...options.keys.map((key) => new Option(key, key)));
  $("scale").append(...options.melody_scales.map((scale) => new Option(title(words(scale)), scale)));
  document.querySelector("[name=style]").checked = true;
  document.querySelector("[name=sound]").checked = true;

  new Piano($("piano"), context, startNote, endNote);
  $("hum").addEventListener("click", () => record(true));
  $("keys").addEventListener("click", () => record(false));
  $("stop").addEventListener("click", cancel);
  $("tempo").addEventListener("input", showTempo);
  $("form").addEventListener("submit", (event) => event.preventDefault());
  $("form").addEventListener("change", (event) => {
    if (["key", "scale"].includes(event.target.id) && last) arrange();
    else showLink();
    draw();
  });
  window.addEventListener("resize", draw);
  showTempo();
  draw();
}

function showTempo() {
  $("tempo-text").value = `${$("tempo").value} BPM`;
}

// Recording

async function record(isHummed) {
  $("hum").hidden = $("keys").hidden = $("make").hidden = true;
  $("stop").hidden = false;
  showStatus("");
  await context.resume();
  if (isHummed) {
    try {
      await microphone.start(context);
    } catch (error) {
      showButtons();
      showError(error);
      return;
    }
  }
  const tempo = Number($("tempo").value);
  const bars = Number($("bars").value);
  const { beats_per_bar: beatsPerBar } = options.styles[selected("style")];
  const beat = 60 / tempo;
  const countAt = context.currentTime + 0.3;
  const startsAt = countAt + beatsPerBar * beat;
  take = { isHummed, startsAt, tempo, bars, beatsPerBar };
  notes = [];
  song = undefined;
  $("melody-title").textContent = isHummed ? "Humming" : "Playing";

  // The microphone would also hear the clicks, so they stop when the melody starts.
  const clicks = beatsPerBar * (isHummed ? 1 : 1 + bars);
  for (let i = 0; i < clicks; i++) click(countAt + i * beat, i % beatsPerBar === 0, i < beatsPerBar ? 0.2 : 0.06);
  const current = take;
  take.timer = setTimeout(() => finish(current), (startsAt - context.currentTime + bars * beatsPerBar * beat + TAIL) * 1000);
  requestAnimationFrame(animate);
}

function click(time, isFirst, volume) {
  const wave = new OscillatorNode(context, { type: "square", frequency: isFirst ? 1760 : 1175 });
  const gain = new GainNode(context, { gain: volume });
  wave.connect(gain).connect(context.destination);
  wave.start(time);
  wave.stop(time + CLICK);
  (take.clicks ??= []).push(wave);
}

function cancel() {
  clearTimeout(take.timer);
  for (const wave of take.clicks) wave.stop();
  if (take.isHummed) microphone.cancel();
  take = undefined;
  notes = [];
  last = undefined;
  showButtons();
  $("melody-title").textContent = "A song from your melody";
  $("melody-details").textContent = "Hum it or play it on the keys.";
  draw();
}

async function finish({ isHummed, startsAt, tempo, bars, beatsPerBar }) {
  const now = context.currentTime - startsAt;
  for (const note of notes) note.end ??= now; // a key that is still down
  take = undefined;
  last = { tempo, bars, beats_per_bar: beatsPerBar };
  $("stop").hidden = true;
  if (isHummed) {
    $("melody-details").textContent = "Listening to your melody…";
    try {
      notes = await hearMelody(await microphone.stop(startsAt));
    } catch (error) {
      last = undefined;
      showButtons();
      $("melody-title").textContent = "It did not work";
      $("melody-details").textContent = "Try again closer to the microphone, with a clear “da” for each note.";
      showError(error);
      return;
    }
  }
  showButtons();
  await arrange();
}

async function arrange() {
  if (!notes.length) {
    $("melody-title").textContent = "No notes yet";
    $("melody-details").textContent = "Wait for the bar of clicks, and then play on the keys.";
    draw();
    return;
  }
  try {
    const [key, scale] = [$("key").value, $("scale").value];
    song = await arrangeMelody({ notes: notes.map(({ start, end, pitch }) => ({ start: Math.max(0, start), end, pitch })), ...last, ...(key && { key }), ...(scale && { scale }) });
    song.seed = randomSeed();
    $("melody-title").textContent = `Your melody in ${song.key} ${words(song.scale)}`;
    $("melody-details").textContent = `${notes.length} note${notes.length === 1 ? "" : "s"}, ${last.tempo} BPM. In the player you can change any note, the chords, the style and the length.`;
    showStatus("");
  } catch (error) {
    song = undefined;
    showError(error);
  }
  showLink();
  draw();
}

function showLink() {
  $("make").hidden = !song || Boolean(take);
  if (!song) return;
  const { key, scale, tempo, seed, chords, edits } = song;
  $("make").href = "index.html#" + new URLSearchParams({
    style: selected("style"), sound: selected("sound"), key, scale, tempo, seed, chords: chords.join(","), edits: writeEdits(edits),
  });
}

function showButtons() {
  $("hum").hidden = $("keys").hidden = false;
  $("stop").hidden = true;
  // Once there is a melody, the next step is to make the song.
  for (const id of ["hum", "keys"]) $(id).className = last ? "action" : "play";
  $("hum").textContent = last ? "Hum again" : "Hum it";
  $("keys").textContent = last ? "Play again on the keys" : "Play it on the keys";
}

function startNote(pitch) {
  if (!take || take.isHummed) return;
  const now = context.currentTime - take.startsAt;
  const open = notes.at(-1);
  if (open && open.end === undefined) open.end = now; // the melody has one note at a time
  // A note right before the first beat is meant for it.
  if (now > -0.25) notes.push({ start: now, end: undefined, pitch });
}

function endNote(pitch) {
  const open = notes.findLast((note) => note.pitch === pitch && note.end === undefined);
  if (open) open.end = context.currentTime - take.startsAt;
}

// Drawing

function animate() {
  if (!take) return;
  const beat = (context.currentTime - take.startsAt) * take.tempo / 60;
  const { bars, beatsPerBar } = take;
  if (beat >= 0) $("melody-details").textContent = `Bar ${Math.min(bars, Math.floor(beat / beatsPerBar) + 1)} of ${bars}`;
  else $("melody-details").textContent = `Get ready: ${Math.min(beatsPerBar, Math.ceil(-beat))}`;
  draw();
  requestAnimationFrame(animate);
}

function draw() {
  const canvas = $("heard");
  const { clientWidth: width, clientHeight: height } = canvas;
  const scale = window.devicePixelRatio || 1;
  [canvas.width, canvas.height] = [Math.round(width * scale), Math.round(height * scale)];
  const context2d = canvas.getContext("2d");
  context2d.scale(scale, scale);
  const colors = getComputedStyle(canvas);
  const color = (name) => { context2d.fillStyle = colors.getPropertyValue(name); };

  const { tempo, bars, beatsPerBar } = take ?? (last && { ...last, beatsPerBar: last.beats_per_bar })
    ?? { tempo: 100, bars: Number($("bars").value), beatsPerBar: options.styles[selected("style")].beats_per_bar };
  const x = (beat) => beat / (bars * beatsPerBar) * width;
  const now = take && (context.currentTime - take.startsAt) * tempo / 60;

  for (let beat = 0; beat < bars * beatsPerBar; beat++) {
    color("--screen-line");
    context2d.globalAlpha = beat % beatsPerBar ? 0.5 : 1;
    context2d.fillRect(Math.round(x(beat)), 0, 1, height);
    if (take && beat === Math.floor(now)) { // the beat that sounds now
      context2d.globalAlpha = 0.8 * (1 - now % 1);
      context2d.fillRect(x(beat), 0, x(1), height);
    }
  }
  context2d.globalAlpha = 1;

  const shown = song && !take
    ? Object.values(song.edits).slice(0, bars).flatMap((bar, i) => {
      let beat = i * beatsPerBar;
      return bar.flatMap(([row, beats]) => {
        beat += beats;
        return row === null ? [] : [{ start: beat - beats, end: beat, row }];
      });
    })
    : notes.map(({ start, end, pitch }) => ({ start: start * tempo / 60, end: end === undefined ? now : end * tempo / 60, row: pitch }));
  if (shown.length) {
    const rows = shown.map(({ row }) => row);
    const middle = (Math.min(...rows) + Math.max(...rows)) / 2;
    const range = Math.max(LOWEST_RANGE, Math.max(...rows) - Math.min(...rows) + 2);
    const tall = height / range;
    color("--lead");
    for (const { start, end, row } of shown) {
      context2d.fillRect(Math.max(0, x(start)), height / 2 - (row - middle + 0.5) * tall, Math.max(2, x(end) - x(start) - 2), Math.max(4, tall - 2));
    }
  }
  if (!take) return;
  color("--screen-ink");
  if (now >= 0) {
    context2d.fillRect(Math.min(x(now), width - 2), 0, 2, height);
  } else {
    context2d.font = `700 ${height * 0.5}px ${colors.getPropertyValue("--mono")}`;
    context2d.textAlign = "center";
    context2d.textBaseline = "middle";
    context2d.fillText(Math.min(beatsPerBar, Math.ceil(-now)), width / 2, height / 2);
  }
}

function selected(name) {
  return document.querySelector(`[name=${name}]:checked`).value;
}
