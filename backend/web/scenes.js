// Animated scenes in pixel art that play a song. Each picture depends only on the song and
// the beat, so that the page and a video show the same.

import { placeNotes } from "./roll.js";

const LEAD = "#ffd166";
const HARMONY = "#4cc9b0";
const BASS = "#f27d72";
const PADS = "#7f9fe0";
const INK = "#14171f";

// The land of the run scene: the sky from the top, the sun, two rows of hills, the ground
// from the grass down, and what grows on it.
const LANDS = {
  day: { sky: ["#5aa9e6", "#7fc8f8", "#b8e4fb"], sun: "#fff3b0", hills: ["#86aede", "#5fa777"], ground: ["#8bd450", "#a0693f", "#7f4f2d"], plant: "tree", leaf: "#3d8b57" },
  dusk: { sky: ["#2b1b4d", "#7a2f6b", "#e8705a", "#f9b26b"], sun: "#ffe08a", hills: ["#6b2f63", "#43234f"], ground: ["#c06c84", "#4a2545", "#351a35"], plant: "tree", leaf: "#8a3a63" },
  night: { sky: ["#0b1030", "#141b4a", "#223071"], sun: "#e8ecf5", hills: ["#2a3a7c", "#1b2659"], ground: ["#4f9d8f", "#24345c", "#1a2748"], plant: "pine", stars: true },
  cave: { sky: ["#0f0d18", "#191428", "#251d3c"], hills: ["#33284f", "#2a2142"], ground: ["#8a6fd1", "#3a2d5c", "#2a2044"], plant: "crystal", stars: true },
  fire: { sky: ["#1d0a14", "#4a0f1a", "#8c1c1c", "#d1491f"], sun: "#ffb347", hills: ["#5c1420", "#380d18"], ground: ["#ff7b2e", "#3b1a1f", "#291216"], plant: "crystal" },
  desert: { sky: ["#f4a950", "#f8c471", "#fce3a6"], sun: "#fffbe0", hills: ["#d98a4b", "#b9653a"], ground: ["#f0c27b", "#c98b4f", "#a86f3c"], plant: "cactus" },
  snow: { sky: ["#6fa8dc", "#a4cdee", "#dceffa"], sun: "#ffffff", hills: ["#9dbfe0", "#c5dcf0"], ground: ["#ffffff", "#8fb4d6", "#6d94bb"], plant: "pine" },
  sea: { sky: ["#19a7ce", "#5fd0e6", "#c2f3ee"], sun: "#fff6bf", hills: ["#2f8fb8", "#1f7a8c"], ground: ["#ffe29a", "#e8b866", "#c99648"], plant: "palm" },
  candy: { sky: ["#f58fc0", "#f9b4d4", "#fddcea"], sun: "#fff7d6", hills: ["#d48ad6", "#a678d3"], ground: ["#fff0a8", "#e0719c", "#bd5480"], plant: "tree", leaf: "#8a55c0" },
};

// The land of the theme of each style, and the one of its other sections.
const STYLE_LANDS = {
  adventure: ["day", "sea"], battle: ["fire", "night"], calm: ["dusk", "night"], victory: ["day", "candy"], ambient: ["night", "cave"],
  mystery: ["cave", "night"], boss: ["fire", "cave"], sad: ["snow", "dusk"], playful: ["candy", "day"], journey: ["desert", "dusk"],
  wonder: ["night", "candy"], dance: ["candy", "night"], waltz: ["snow", "candy"], jazz: ["night", "dusk"], western: ["desert", "night"],
  island: ["sea", "dusk"],
};

const HERO = [
  "......kk....",
  "......kyk...",
  "......k.kk..",
  "......k.....",
  "..kkkkk.....",
  ".kyyyyyk....",
  "kyyyeyeyk...",
  "kyyyeyeyk...",
  "kyyyyyyyk...",
  ".kyyyyyk....",
  "..kkkkk.....",
];
const LEGS = {
  run: [["..k...k.....", ".kk...kk...."], ["...k.k......", "...kkk......"]],
  jump: [[".k.....k....", "k.......k..."]],
  stand: [["..k..k......", "..kk.kk....."]],
};
const BUG = ["..#...#..", "...###...", "..#####..", ".##.#.##.", "#########", "#.#####.#", "#.#...#.#", "...#.#..."];
const SHIP = ["##......", "###.....", "#####...", "########", "#####...", "###.....", "##......"];

// Letters of three by five pixels. Each number has the three pixels of a row.
const LETTERS = {
  A: "25755", B: "65656", C: "34443", D: "65556", E: "74647", F: "74644", G: "34553", H: "55755", I: "72227", J: "11152", K: "55655",
  L: "44447", M: "57755", N: "65555", O: "25552", P: "65644", Q: "25563", R: "65655", S: "34216", T: "72222", U: "55557", V: "55552",
  W: "55775", X: "55255", Y: "55222", Z: "71247", 0: "75557", 1: "26227", 2: "61247", 3: "61216", 4: "55711", 5: "74616", 6: "34757",
  7: "71222", 8: "75757", 9: "75716", "#": "57575", "-": "00700", ".": "00002", "'": "22000", "!": "22202",
};

export const SCENES = { run: drawRun, space: drawSpace, city: drawCity };

// Gets a song ready to draw: its notes by instrument, with their place from 0, the lowest
// note of the instrument, to 1, the highest one.
export function prepareScene(sections, tracks, style) {
  const place = (names) => {
    const notes = sections.flatMap((section) => names.filter((name) => tracks.includes(name)).flatMap((name) => placeNotes(section, name)));
    const rows = notes.map(({ row }) => row);
    const low = Math.min(...rows);
    const range = Math.max(...rows) - low || 1;
    return notes.map((note) => ({ ...note, height: (note.row - low) / range })).sort((a, b) => a.start - b.start);
  };
  const parts = { lead: place(["lead"]), harmony: place(["harmony"]), bass: place(["bass"]), pads: place(["pad_1", "pad_2", "pad_3"]) };
  const rows = Object.values(parts).flatMap((notes) => notes.map(({ row }) => row));
  if (!rows.length) rows.push(0, 40); // only drums
  const low = Math.min(...rows);
  return {
    sections, style, ...parts, low, rows: Math.max(...rows) - low + 1,
    kick: place(["kick"]), snare: place(["snare"]), hat: place(["hat"]),
  };
}

// Draws a scene on a small canvas.
export function drawScene(canvas, name, song, beat, title) {
  const context = canvas.getContext("2d", { alpha: false });
  const { width, height } = canvas;
  SCENES[name](context, song, beat, width, height);
  if (title && beat < 8) drawTitle(context, title, beat, width, height);
}

// Helpers

// Get a number from 0 to 1 that looks random, but is always the same.
function random(seed) {
  const value = Math.sin(seed * 127.1 + 11.7) * 43758.5453;
  return value - Math.floor(value);
}

function box(context, color, x, y, width, height) {
  context.fillStyle = color;
  context.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(width)), Math.max(1, Math.round(height)));
}

function sprite(context, rows, colors, x, y) {
  rows.forEach((row, j) => [...row].forEach((letter, i) => {
    if (colors[letter]) box(context, colors[letter], Math.round(x) + i, Math.round(y) + j, 1, 1);
  }));
}

function disc(context, color, x, y, radius) {
  for (let j = -radius; j <= radius; j++) {
    const half = Math.round(Math.sqrt(radius * radius - j * j));
    box(context, color, x - half, y + j, 2 * half, 1);
  }
}

function drawSky(context, colors, width, height) {
  const band = height / colors.length;
  colors.forEach((color, i) => {
    box(context, color, 0, i * band, width, band + 1);
    if (!i) return;
    // Two rows of dots soften the step from one color to the next.
    for (let x = 0; x < width; x += 2) {
      box(context, colors[i - 1], x, i * band, 1, 1);
      if (x % 4 === 0) box(context, colors[i - 1], x + 1, i * band + 2, 1, 1);
    }
  });
}

function drawStars(context, width, height, shift, glow, count = 60) {
  for (let i = 0; i < count; i++) {
    const depth = 0.3 + random(i) * 0.7;
    const x = ((random(i + 100) * width - shift * depth) % width + width) % width;
    context.globalAlpha = Math.min(1, depth * (0.5 + 0.5 * random(i + 300)) + glow * (i % 3 === 0));
    box(context, "#ffffff", x, random(i + 200) * height, depth > 0.85 ? 2 : 1, 1);
  }
  context.globalAlpha = 1;
}

// Get the notes that are near a beat, without looking at every one of a long song.
function near(notes, from, to) {
  let low = 0;
  let high = notes.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (notes[middle].start < from - 8) low = middle + 1;
    else high = middle;
  }
  const found = [];
  for (let i = low; i < notes.length && notes[i].start <= to; i++) if (notes[i].end >= from) found.push(notes[i]);
  return found;
}

// Get how recent the last hit of a drum is, from 1 at the hit to 0.
function pulse(notes, beat, length = 0.5) {
  const last = near(notes, beat - length, beat).findLast((note) => note.start <= beat);
  return last ? Math.max(0, 1 - (beat - last.start) / length) : 0;
}

function sectionAt(song, beat) {
  return song.sections.find((section) => beat < section.end) ?? song.sections.at(-1);
}

function drawTitle(context, title, beat, width, height) {
  const text = title.normalize("NFD").toUpperCase().replace(/[^A-Z0-9#\-.'! ]/g, "");
  const words = text.split(" ");
  const size = Math.max(2, Math.min(4, Math.floor(width / 4 / Math.max(...words.map((word) => word.length), 12)) + 1));
  const lines = [""];
  for (const word of words) {
    if ((lines.at(-1).length + word.length + 1) * 4 * size > width - 16) lines.push("");
    lines[lines.length - 1] = `${lines.at(-1)} ${word}`.trim();
  }
  context.globalAlpha = Math.min(1, beat * 2, (8 - beat) / 2);
  lines.filter(Boolean).forEach((line, row) => {
    const left = (width - (line.length * 4 - 1) * size) / 2;
    const top = height * 0.1 + row * 7 * size;
    for (const [color, shift] of [[INK, 1], ["#ffffff", 0]]) {
      [...line].forEach((letter, i) => [...LETTERS[letter] ?? ""].forEach((pixels, y) => {
        for (let x = 0; x < 3; x++) {
          if (pixels & (4 >> x)) box(context, color, left + (i * 4 + x) * size + shift, top + y * size + shift, size, size);
        }
      }));
    }
  });
  context.globalAlpha = 1;
}

// Run: the melody is a path of platforms that the hero follows. Each note is one, as high
// as its pitch and as long as it lasts.

function drawRun(context, song, beat, width, height) {
  const section = sectionAt(song, beat);
  const lands = STYLE_LANDS[song.style] ?? ["day", "dusk"];
  const land = LANDS[lands[/^(theme|intro|ending|part \d*[13579])$/.test(section.name) ? 0 : 1]];
  const scale = Math.max(34, width / 7); // pixels of a beat
  const heroX = Math.round(width * 0.3);
  const x = (at) => heroX + (at - beat) * scale;
  const ground = Math.round(height * 0.84);
  const top = height * 0.24;
  const platformY = (note) => Math.round(ground - 30 - note.height * (ground - 30 - top));
  const [from, to] = [beat - heroX / scale - 1, beat + (width - heroX) / scale + 1];
  const kick = pulse(song.kick, beat, 0.4);
  const hat = pulse(song.hat, beat, 0.3);

  drawSky(context, land.sky, width, ground);
  if (land.stars) drawStars(context, width, ground * 0.7, beat * 2, hat * 0.5);
  if (land.sun) disc(context, land.sun, width * 0.78, height * 0.22, Math.round(Math.min(width, height) * 0.075 + kick * 1.5));

  land.hills.forEach((color, row) => {
    const step = row ? 34 : 56;
    const shift = beat * scale * (row ? 0.3 : 0.12);
    for (let i = 0; i < width; i++) {
      const place = (i + shift) / step;
      const [left, part] = [Math.floor(place), place % 1];
      const soft = row ? (1 - Math.cos(part * Math.PI)) / 2 : part; // the ones at the back are sharp
      const tall = random(left + row * 50) * (1 - soft) + random(left + 1 + row * 50) * soft;
      const size = (row ? 14 : 24) + tall * (row ? 24 : 46) * height / 180;
      box(context, color, i, ground - size, 1, size);
    }
  });

  // Plants, a little slower than the ground.
  const shift = beat * scale * 0.6;
  for (let i = Math.floor((shift - 20) / 46); i * 46 < shift + width + 20; i++) {
    if (random(i + 700) < 0.75) drawPlant(context, land, i * 46 + random(i + 800) * 26 - shift, ground, 0.7 + random(i + 900) * 0.6);
  }

  for (const note of near(song.bass, from, to)) {
    const sounding = beat >= note.start && beat < note.end;
    const size = 5 + note.height * 14 + (sounding ? 3 : 0);
    context.globalAlpha = sounding ? 1 : 0.7;
    box(context, BASS, x(note.start), ground - size, (note.end - note.start) * scale - 2, size);
    box(context, "#ffffff", x(note.start), ground - size, (note.end - note.start) * scale - 2, 1);
    context.globalAlpha = 1;
  }

  for (const note of near(song.harmony, beat - 0.5, to)) {
    const y = top - 6 + (1 - note.height) * (ground - top) * 0.4;
    const age = beat - note.start;
    if (age < 0) {
      box(context, INK, x(note.start) - 2, y - 2, 5, 5);
      box(context, HARMONY, x(note.start) - 1, y - 1, 3, 3);
      box(context, "#ffffff", x(note.start) - 1, y - 1, 1, 1);
    } else if (age < 0.4) {
      const size = 2 + age * 14;
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(context, HARMONY, heroX + dx * size, y - age * 12 + dy * size, 1, 1);
    }
  }

  for (const note of near(song.lead, from, to)) {
    const sounding = beat >= note.start && beat < note.end;
    const dip = sounding ? Math.round(2 * Math.max(0, 1 - (beat - note.start) * 4)) : 0; // it sinks when the hero lands
    const [left, y, long] = [x(note.start) - 5, platformY(note) + dip, Math.max(9, (note.end - note.start) * scale - 4)];
    box(context, INK, left - 1, y - 1, long + 2, 8);
    box(context, sounding ? "#fff1b8" : LEAD, left, y, long, 6);
    box(context, sounding ? LEAD : "#c98f2b", left, y + 4, long, 2);
    for (let brick = 8; brick < long - 2; brick += 8) box(context, "#c98f2b", left + brick, y, 1, 4);
  }

  const [grass, soil, dark] = land.ground;
  box(context, soil, 0, ground, width, height - ground);
  for (let i = -1; i <= width / 12 + 1; i++) {
    const left = i * 12 - (beat * scale) % 12;
    const stone = Math.floor(beat * scale / 12) + i;
    box(context, dark, left + random(stone) * 8, ground + 7 + random(stone + 40) * (height - ground - 12), 4, 2);
  }
  box(context, grass, 0, ground, width, 4 - Math.round(kick));
  for (let i = 0; i < width + 6; i += 6) box(context, grass, i - (beat * scale) % 6, ground + 4 - Math.round(kick), 3, 1);

  drawHero(context, song.lead, beat, heroX, ground, platformY, land.stars ? "#8f9ccc" : INK);
}

function drawPlant(context, land, x, ground, size) {
  const [, trunk] = land.ground;
  const tall = 22 * size;
  if (land.plant === "cactus") {
    box(context, "#4f7f4a", x, ground - tall, 4, tall);
    box(context, "#4f7f4a", x - 4, ground - tall * 0.7, 4, 2);
    box(context, "#4f7f4a", x - 4, ground - tall * 0.9, 2, tall * 0.2);
    box(context, "#4f7f4a", x + 4, ground - tall * 0.5, 4, 2);
    box(context, "#4f7f4a", x + 6, ground - tall * 0.75, 2, tall * 0.25);
  } else if (land.plant === "crystal") {
    for (let i = 0; i < tall * 0.7; i++) box(context, i % 5 ? land.ground[0] : "#ffffff", x - (tall * 0.7 - i) / 5, ground - i, (tall * 0.7 - i) / 2.5, 1);
  } else if (land.plant === "pine") {
    box(context, trunk, x - 1, ground - 6, 3, 6);
    for (let i = 0; i < tall; i++) box(context, i % 7 === 6 ? "#ffffff" : "#3f7d6b", x - (tall - i) / 3 - (i % 7 < 3) + 0.5, ground - 5 - i, (tall - i) / 1.5 + 2 * (i % 7 < 3), 1);
  } else if (land.plant === "palm") {
    for (let i = 0; i < tall * 1.3; i++) box(context, "#a8743e", x + Math.sin(i / 14) * 4, ground - i, 3, 1);
    for (const [dx, dy] of [[-9, 2], [-7, -2], [3, -3], [5, 1]]) box(context, "#2e9e5b", x + 4 + dx, ground - tall * 1.3 + dy, 9, 3);
  } else {
    box(context, trunk, x - 1, ground - tall * 0.6, 3, tall * 0.6);
    disc(context, land.leaf, x, ground - tall * 0.9, Math.round(7 * size));
    disc(context, land.ground[0], x - 2, ground - tall * 0.95, Math.round(3 * size));
  }
}

// The hero runs on the platform of the note that plays, and jumps to be on the next one
// just in time. In a long silence, there is time to run on the ground.
function drawHero(context, lead, beat, x, ground, platformY, outline) {
  const last = near(lead, beat - 12, beat).findLast((note) => note.start <= beat);
  const next = near(lead, beat, beat + 12).find((note) => note.start > beat);
  const [here, there] = [last ? platformY(last) : ground, next ? platformY(next) : ground];
  const leaves = last ? Math.max(last.end - Math.min(0.4, (last.end - last.start) / 2), last.start) : -Infinity;
  const lands = next ? next.start : leaves + 1;

  const arc = (part, start, end, high) => start + (end - start) * part - 4 * high * part * (1 - part);
  let y = here;
  let jumps = false;
  if (beat >= leaves) {
    const long = lands - leaves > 2;
    const [down, up] = [leaves + 0.8, lands - 0.8];
    if (!long && next) {
      jumps = true;
      y = arc((beat - leaves) / (lands - leaves), here, there, 10 + 12 * (lands - leaves));
    } else if (beat < down) {
      jumps = true;
      y = arc((beat - leaves) / 0.8, here, ground, 12);
    } else if (next && beat > up) {
      jumps = true;
      y = arc((beat - up) / 0.8, ground, there, 14);
    } else {
      y = ground;
    }
  }

  const step = Math.floor(beat * 4) % 2;
  const colors = { k: outline, y: LEAD, e: INK };
  const legs = jumps ? LEGS.jump[0] : LEGS.run[step];
  const feet = Math.round(y) - 13 - (jumps ? 0 : step);
  sprite(context, HERO, colors, x - 5, feet);
  sprite(context, legs, colors, x - 5, feet + HERO.length);
  if (!jumps && last && beat - last.start < 0.3 && y === here) {
    for (const side of [-1, 1]) box(context, "#ffffff", x + side * (6 + (beat - last.start) * 20), y - 2 - (beat - last.start) * 8, 2, 1);
  }
}

// Space: each note of the melody is an enemy, and the ship hits it when it sounds.

function drawSpace(context, song, beat, width, height) {
  const scale = Math.max(30, width / 8);
  const [shipX, targetX] = [Math.round(width * 0.12), Math.round(width * 0.55)];
  const floor = height - 26;
  const y = (note) => Math.round(floor - 22 - note.height * (floor - 22 - height * 0.12));
  const kick = pulse(song.kick, beat, 0.5);
  const snare = pulse(song.snare, beat, 0.25);
  const to = beat + (width - targetX) / scale + 1;

  box(context, kick > 0.6 ? "#161a3a" : "#0b0d22", 0, 0, width, height);
  drawStars(context, width, height, beat * 26, pulse(song.hat, beat, 0.3) * 0.6, 90);

  // A planet for each section, that goes by slowly.
  const section = sectionAt(song, beat);
  const part = (beat - section.start) / (section.end - section.start);
  const number = song.sections.indexOf(section);
  const radius = Math.round(Math.min(width, height) * (0.12 + 0.08 * random(number + 5)));
  const planet = ["#5f7fb8", "#c06c84", "#4f9d8f", "#d98a4b", "#8a6fd1"][number % 5];
  const planetX = width + radius - part * (width + 2 * radius);
  disc(context, planet, planetX, height * 0.3, radius);
  context.globalAlpha = 0.25;
  for (let i = 1; i < 4; i++) box(context, INK, planetX - radius * 0.8, height * 0.3 - radius + i * radius / 2, radius * 1.6, 3);
  context.globalAlpha = 1;

  for (const note of near(song.harmony, beat - 1, beat + 4)) {
    const at = targetX * 0.9 + (note.start - beat) * scale * 1.6;
    const sounding = beat >= note.start && beat < note.end + 0.2;
    context.globalAlpha = sounding ? 1 : 0.45;
    box(context, HARMONY, at, height * 0.1 + (1 - note.height) * height * 0.62, sounding ? 7 : 4, 1);
    context.globalAlpha = 1;
  }

  // The bass is the ground, as far mountains that light up.
  for (const note of near(song.bass, beat - targetX / scale - 1, beat + (width - shipX) / scale + 1)) {
    const left = shipX + (note.start - beat) * scale;
    const long = (note.end - note.start) * scale;
    const sounding = beat >= note.start && beat < note.end;
    const tall = 8 + note.height * 16 + (sounding ? 3 : 0);
    for (let i = 0; i < tall; i++) box(context, sounding ? BASS : "#7a3b45", left + i / 2, height - i, long - i - 1, 1);
  }

  const last = near(song.lead, beat - 12, beat).findLast((note) => note.start <= beat);
  const next = near(song.lead, beat, beat + 12).find((note) => note.start > beat);
  const [here, there] = [last ? y(last) : height / 2, next ? y(next) : height / 2];
  const wait = last ? Math.min(last.end, next ? (last.start + next.start) / 2 : Infinity) : 0;
  const turn = next ? Math.min(1, Math.max(0, (beat - wait) / Math.max(0.05, next.start - wait))) : 0;
  const shipY = Math.round(here + (there - here) * (1 - Math.cos(turn * Math.PI)) / 2);

  for (const note of near(song.lead, beat, to)) {
    if (note.start <= beat) continue;
    const at = targetX + (note.start - beat) * scale;
    const size = note.end - note.start;
    sprite(context, BUG, { "#": size > 1.4 ? "#ff8fb1" : LEAD }, at - 4, y(note) - 4 + Math.round(Math.sin(beat * Math.PI)));
  }
  if (last) {
    const age = beat - last.start;
    if (age < 0.18) box(context, "#ffffff", shipX + 9, here, targetX - shipX - 9, 1);
    if (age < 0.7) {
      const spread = 3 + age * 26;
      for (let i = 0; i < 12; i++) {
        const angle = i * Math.PI / 6 + random(last.start);
        const far = spread * (0.5 + random(i + last.start));
        context.globalAlpha = 1 - age / 0.7;
        box(context, i % 2 ? LEAD : "#ff8f5a", targetX + Math.cos(angle) * far, here + Math.sin(angle) * far, 2, 2);
      }
      context.globalAlpha = 1;
    }
  }
  sprite(context, SHIP, { "#": "#eceff4" }, shipX, shipY - 3 + Math.round(snare));
  box(context, HARMONY, shipX + 3, shipY, 3, 1);
  box(context, beat * 8 % 2 < 1 ? "#ff8f5a" : LEAD, shipX - 3 - Math.round(kick * 3), shipY - 1, 3 + Math.round(kick * 3), 3);
}

// City: each note has its own building, and its windows light up while it sounds.

function drawCity(context, song, beat, width, height) {
  const water = Math.round(height * 0.78);
  const parts = [[song.pads, PADS, 1.5], [song.bass, BASS, 0.6], [song.harmony, HARMONY, 0.4], [song.lead, LEAD, 0.6]];
  const { low, rows: count } = song;
  const size = width / count;
  const kick = pulse(song.kick, beat, 0.5);

  drawSky(context, ["#0a0d24", "#131a40", "#232a63", "#4a3670"], width, water);
  drawStars(context, width, water * 0.6, 0, pulse(song.hat, beat, 0.3) * 0.6);
  disc(context, "#f4f1de", width * 0.8, height * 0.18, Math.round(Math.min(width, height) * 0.06));
  if (kick) {
    context.globalAlpha = kick * 0.16;
    for (const [from, lean] of [[0.25, 0.25], [0.7, -0.3]]) {
      for (let i = 0; i < water; i++) box(context, "#ffffff", width * from + i * lean - i / 9, water - i, i / 4.5, 1);
    }
    context.globalAlpha = 1;
  }

  const lights = new Map(); // the color and strength of the latest sound of each building
  for (const [notes, color, fade] of parts) {
    for (const note of near(notes, beat - fade, beat)) {
      if (note.start > beat) continue;
      const strength = beat < note.end ? 1 : 1 - (beat - note.end) / fade;
      if (strength > (lights.get(note.row)?.strength ?? 0)) lights.set(note.row, { color, strength });
    }
  }
  for (let i = 0; i < count; i++) {
    const light = lights.get(low + i);
    const [left, wide] = [Math.round(i * size), Math.max(2, Math.round((i + 1) * size) - Math.round(i * size) - 1)];
    const tall = Math.round((0.22 + 0.38 * random(i + 31) + 0.14 * i / count) * water + (light?.strength ?? 0) * 6);
    box(context, "#0c1024", left, water - tall, wide, tall);
    box(context, "#1d2550", left, water - tall, wide, 1);
    for (let row = 4; row < tall - 3; row += 5) {
      for (let column = 1; column < wide - 1; column += 3) {
        const home = random(i * 50 + row * 7 + column) > 0.86; // someone is always awake
        context.globalAlpha = light ? 0.25 + 0.75 * light.strength : home ? 0.5 : 0.16;
        box(context, light ? light.color : home ? "#ffe9a8" : "#3a4585", left + column, water - tall + row, 2, 3);
      }
    }
    context.globalAlpha = 1;
  }

  // The water shows the lights of the city upside down.
  box(context, "#0a1030", 0, water, width, height - water);
  for (const [row, { color, strength }] of lights) {
    const left = Math.round((row - low) * size);
    for (let j = 1; j < height - water; j += 2) {
      context.globalAlpha = strength * 0.55 * (1 - j / (height - water));
      box(context, color, left + Math.round(Math.sin(j * 0.8 + beat * 3) * j / 9), water + j, Math.max(2, size - 1), 1);
    }
  }
  context.globalAlpha = 1;
  box(context, "#2b3570", 0, water, width, 1);
}
