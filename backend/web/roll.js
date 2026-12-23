// Draws the notes of a song as they play.

const SEMITONES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const DRUMS = ["hat", "snare", "kick"]; // from top to bottom
const BEATS_PER_BAR = 4;
const HEADER = 22; // pixels for the names of the chords
const WIDE = 700; // pixels from which a whole short song fits on screen

export class Roll {
  #canvas;
  #instruments;
  #sections = [];
  #muted = [];
  #low = 0;
  #high = 0;

  constructor(canvas, instruments) {
    this.#canvas = canvas;
    this.#instruments = instruments;
  }

  load(sections, tracks) {
    this.#sections = sections.map((section) => ({
      ...section,
      notes: tracks.flatMap((track) => placeNotes(section, track)),
    }));
    const rows = this.#sections.flatMap((section) => section.notes)
      .filter((note) => !DRUMS.includes(note.track)).map((note) => note.row);
    this.#low = Math.min(...rows);
    this.#high = Math.max(...rows);
  }

  // Takes the ids of the instruments that do not play, which are drawn very faintly.
  mute(instruments) {
    this.#muted = instruments;
  }

  // Draws the section with the given index, or the whole song if it is short.
  draw(beat, index, isShort) {
    const { clientWidth: width, clientHeight: height } = this.#canvas;
    const scale = window.devicePixelRatio || 1;
    this.#canvas.width = Math.round(width * scale);
    this.#canvas.height = Math.round(height * scale);
    const context = this.#canvas.getContext("2d");
    context.scale(scale, scale);

    const colors = getComputedStyle(this.#canvas);
    const shown = isShort && width >= WIDE ? this.#sections : [this.#sections[index]];
    const start = shown[0].start;
    const x = (at) => (at - start) / (shown.at(-1).end - start) * width;

    const hasDrums = this.#sections.some((section) => section.notes.some((note) => DRUMS.includes(note.track)));
    const lane = 9;
    const bottom = height - (hasDrums ? DRUMS.length * lane + 8 : 0);
    const rowHeight = (bottom - HEADER) / (this.#high - this.#low + 1);

    context.font = `12px ${colors.getPropertyValue("--mono")}`;
    for (const section of shown) {
      section.chords.forEach((chord, bar) => {
        const left = x(section.start + bar * BEATS_PER_BAR);
        context.fillStyle = colors.getPropertyValue("--screen-line");
        context.fillRect(Math.round(left), 0, 1, height);
        context.fillStyle = colors.getPropertyValue("--screen-muted");
        context.fillText(chord, left + 5, 13);
      });
      // Pads go first, behind the other instruments.
      for (const instrument of [...this.#instruments].sort((a, b) => (b.id === "pads") - (a.id === "pads"))) {
        context.fillStyle = colors.getPropertyValue(instrument.color);
        for (const note of section.notes) {
          if (!instrument.tracks.includes(note.track)) continue;
          const sounding = beat >= note.start && beat < note.end;
          if (this.#muted.includes(instrument.id)) context.globalAlpha = 0.15;
          else context.globalAlpha = sounding ? 1 : instrument.id === "pads" ? 0.45 : 0.72;
          const left = x(note.start);
          const drum = DRUMS.indexOf(note.track);
          if (drum >= 0) {
            context.fillRect(left, height - (DRUMS.length - drum) * lane, Math.min(5, x(note.end) - left - 1), lane - 3);
          } else {
            const top = HEADER + (this.#high - note.row) * rowHeight;
            context.fillRect(left, top, Math.max(1, x(note.end) - left - 1), Math.max(2, rowHeight - 1));
          }
        }
      }
      context.globalAlpha = 1;
    }

    context.fillStyle = colors.getPropertyValue("--screen-ink");
    context.fillRect(Math.min(x(beat), width - 2), 0, 2, height);
  }
}

function placeNotes(section, track) {
  let beat = section.start;
  const notes = [];
  for (const { pitch, beats } of section.tracks[track] ?? []) {
    if (pitch) notes.push({ track, start: beat, end: beat + beats, row: rowOf(pitch) });
    beat += beats;
  }
  return notes;
}

function rowOf(pitch) {
  const [, name, octave] = pitch.match(/^([A-G]#?)(\d+)$/);
  return SEMITONES.indexOf(name) + 12 * Number(octave);
}
