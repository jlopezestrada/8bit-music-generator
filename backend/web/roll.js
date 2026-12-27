// Draws the notes of a song as they play.

const SEMITONES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const DRUMS = ["hat", "snare", "kick"]; // from top to bottom
const HEADER = 22; // pixels for the names of the chords
const WIDE = 700; // pixels from which a whole short song fits on screen

export class Roll {
  #canvas;
  #instruments;
  #sections = [];
  #muted = [];
  #selected;
  #start = 0; // beats of the last drawing
  #end = 0;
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

  // Takes the note or rest of the melody to mark while it is edited, or nothing to stop.
  select(note) {
    this.#selected = note;
  }

  // Get the beat at a horizontal position of the last drawing, without its swing.
  beatAt(x) {
    const beat = this.#start + x / this.#canvas.clientWidth * (this.#end - this.#start);
    return straight(beat, this.#sections.find(({ end }) => beat < end) ?? this.#sections.at(-1));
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
    const start = this.#start = shown[0].start;
    const end = this.#end = shown.at(-1).end;
    const x = (at) => (at - start) / (end - start) * width;

    const hasDrums = this.#sections.some((section) => section.notes.some((note) => DRUMS.includes(note.track)));
    const lane = 9;
    const bottom = height - (hasDrums ? DRUMS.length * lane + 8 : 0);
    const rowHeight = (bottom - HEADER) / (this.#high - this.#low + 1);

    context.font = `12px ${colors.getPropertyValue("--mono")}`;
    for (const section of shown) {
      section.chords.forEach((chord, bar) => {
        const left = x(section.start + bar * section.beats_per_bar);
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
          const faint = this.#selected ? instrument.id !== "lead" : this.#muted.includes(instrument.id);
          if (faint) context.globalAlpha = 0.15;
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

    if (this.#selected) {
      const { pitch, section } = this.#selected;
      const [left, right] = [swung(this.#selected.start, section), swung(this.#selected.end, section)];
      const row = pitch ? rowOf(pitch) : (this.#high + this.#low) / 2; // a rest goes in the middle
      context.strokeStyle = colors.getPropertyValue("--screen-ink");
      context.lineWidth = 2;
      context.setLineDash(pitch ? [] : [4, 3]);
      context.strokeRect(x(left) - 2, HEADER + (this.#high - row) * rowHeight - 4, x(right) - x(left) + 3, rowHeight + 7);
    }

    if (beat < start || beat > end) return;
    context.fillStyle = colors.getPropertyValue("--screen-ink");
    context.fillRect(Math.min(x(beat), width - 2), 0, 2, height);
  }
}

// Get the beat that plays at a time of the audio of a song. After an intro that plays only
// once, the audio goes on for a bit past the end, with the start of the part that repeats.
export function beatAt(time, { tempo, seconds, loop }) {
  const past = loop?.[0] ? time - seconds : 0;
  return (past > 0 ? loop[0] - loop[1] + seconds + past : time) * tempo / 60;
}

// Get the notes of a track of a section, with the beats where they start and end.
export function placeNotes(section, track) {
  let beat = section.start;
  const notes = [];
  for (const { pitch, beats } of section.tracks[track] ?? []) {
    if (pitch) notes.push({ track, start: swung(beat, section), end: swung(beat + beats, section), row: rowOf(pitch) });
    beat += beats;
  }
  return notes;
}

// Get when a beat plays with the swing of its section, which delays the second half of each beat.
function swung(beat, { swing }) {
  if (!swing) return beat;
  const whole = Math.floor(beat);
  const part = beat - whole;
  const half = 0.5 + swing / 6;
  return whole + (part < 0.5 ? part * 2 * half : half + (part - 0.5) * 2 * (1 - half));
}

// Get the beat that plays at another one with the swing of its section.
function straight(beat, { swing }) {
  const whole = Math.floor(beat);
  const part = beat - whole;
  const half = 0.5 + swing / 6;
  return whole + (part < half ? part / half : 1 + (part - half) / (1 - half)) / 2;
}

// Get the semitones from C0 to a note.
export function rowOf(pitch) {
  const [, name, octave] = pitch.match(/^([A-G]#?)(\d+)$/);
  return SEMITONES.indexOf(name) + 12 * Number(octave);
}
