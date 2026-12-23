// The editor of the melody. A change to a note is kept as the new notes of its bar, by the
// name of the bar, which is what the generator takes.

import { rowOf } from "./roll.js";

const BEATS_PER_BAR = 4;
const PARTS = 4; // steps of a beat, the shortest note
const A4_ROW = 57;

export class MelodyEditor {
  #sections = [];
  #scale = []; // every note that the melody can have, from the lowest to the highest
  #edits = {}; // the changed bars, as readEdits returns them
  #notes = []; // every note and rest: { section, bar, name, index, start, end, pitch, beats }
  #beat = 0; // where the selected note starts
  #context;

  // Takes a song and the changes that it already has, as they are in a link.
  load(sections, scale, edits) {
    this.#sections = sections;
    this.#scale = scale;
    this.#edits = readEdits(edits);
    this.#place();
  }

  get edits() {
    return writeEdits(this.#edits);
  }

  get selected() {
    return this.#notes.find((note) => note.start <= this.#beat && this.#beat < note.end) ?? this.#notes[0];
  }

  // Whether another section changes with the selected note.
  get repeats() {
    const { section, name } = this.selected;
    return this.#sections.some((other) => other !== section && other.lead_bars.some((bar) => this.#follows(bar, name)));
  }

  // Selects the note at a beat, or the closest one after it.
  select(beat) {
    const note = this.#notes.find((other) => other.end > beat) ?? this.#notes.at(-1);
    this.#beat = note.start;
  }

  move(step) {
    const note = this.#notes[this.#notes.indexOf(this.selected) + step];
    if (note) this.#beat = note.start;
  }

  can(action) {
    if (action === "previous") return this.selected !== this.#notes[0];
    if (action === "next") return this.selected !== this.#notes.at(-1);
    return Boolean(this.#after(action));
  }

  // Changes the selected note: "higher", "lower", "silence", "split" or "join".
  change(action) {
    const bar = this.#after(action);
    if (!bar) return;
    const { name } = this.selected;
    this.#edits[name] = bar.map(({ pitch, beats }) => [pitch && this.#scale.indexOf(pitch), beats]);
    for (const section of this.#sections) {
      const bars = this.#barsOf(section);
      section.lead_bars.forEach((other, i) => { if (this.#follows(other, name)) bars[i] = bar; });
      if (bars.length) section.tracks.lead = bars.flat();
    }
    this.#place();
  }

  // Plays the selected note, to hear a change at once.
  play() {
    const { pitch, beats } = this.selected;
    if (!pitch) return;
    this.#context ??= new AudioContext();
    const { currentTime, destination } = this.#context;
    const wave = new OscillatorNode(this.#context, { type: "square", frequency: 440 * 2 ** ((rowOf(pitch) - A4_ROW) / 12) });
    const volume = new GainNode(this.#context, { gain: 0.08 });
    const end = currentTime + Math.min(0.4, 0.15 + beats / 10);
    volume.gain.setValueAtTime(0.08, end - 0.05);
    volume.gain.linearRampToValueAtTime(0, end);
    wave.connect(volume).connect(destination);
    wave.start();
    wave.stop(end);
  }

  // Get the bar of the selected note after a change, or nothing if it is not possible.
  #after(action) {
    const { section, bar, index } = this.selected;
    const notes = this.#barsOf(section)[bar];
    const { pitch, beats } = notes[index];
    const place = this.#scale.indexOf(pitch);
    const replace = (count, ...others) => [...notes.slice(0, index), ...others, ...notes.slice(index + count)];

    if (action === "higher" || action === "lower") {
      const other = pitch && this.#scale[place + (action === "higher" ? 1 : -1)];
      return other && replace(1, { pitch: other, beats });
    }
    if (action === "silence") return replace(1, { pitch: pitch ? null : this.#pitchBefore(this.selected), beats });
    if (action === "split") {
      const first = Math.ceil(beats * PARTS / 2) / PARTS;
      return first < beats && replace(1, { pitch, beats: first }, { pitch, beats: beats - first });
    }
    const next = notes[index + 1];
    return next && replace(2, { pitch: pitch ?? next.pitch, beats: beats + next.beats });
  }

  // Get the last pitch before a rest, so that a new note fits in.
  #pitchBefore(rest) {
    const before = this.#notes.slice(0, this.#notes.indexOf(rest)).findLast((note) => note.pitch);
    return before?.pitch ?? this.#scale[Math.floor(this.#scale.length / 2)];
  }

  // Get whether a bar changes when another one does. The theme changes each time that it
  // returns, unless that bar has its own change.
  #follows(name, changed) {
    return name === changed || !(name in this.#edits) && name.replace(/^theme-\d+/, "theme") === changed;
  }

  #barsOf(section) {
    const bars = section.lead_bars.map(() => []);
    let beat = 0;
    if (bars.length) {
      for (const note of section.tracks.lead) {
        bars[Math.floor(beat / BEATS_PER_BAR)].push(note);
        beat += note.beats;
      }
    }
    return bars;
  }

  #place() {
    this.#notes = this.#sections.flatMap((section) => {
      let start = section.start;
      return this.#barsOf(section).flatMap((notes, bar) => notes.map((note, index) => {
        const placed = { ...note, section, bar, index, name: section.lead_bars[bar], start, end: start + note.beats };
        start = placed.end;
        return placed;
      }));
    });
  }
}

// In a link, the changes look like "theme.3_7-4_r-4_9-8*episode-1.2_7-16". Each note is its
// place in the scale, or r for a rest, and its length in quarters of a beat.

export function readEdits(text = "") {
  return Object.fromEntries(text.split("*").filter(Boolean).map((bar) => {
    const [name, ...notes] = bar.split("_");
    return [name, notes.map((note) => {
      const [place, parts] = note.split("-");
      return [place === "r" ? null : Number(place), Number(parts) / PARTS];
    })];
  }));
}

function writeEdits(edits) {
  return Object.entries(edits).map(([name, notes]) =>
    [name, ...notes.map(([place, beats]) => `${place ?? "r"}-${beats * PARTS}`)].join("_")).join("*");
}
