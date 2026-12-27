// Pictures that tell the story: the land on the night of the festival, the Maestro on top of the
// Everchime, the room behind its clock, and the things of the bell tower of Prelude.
//
// Large pictures are painted the first time that they are asked for. entity/things-story.js moves them.

import { VIEW_W } from "../core/const.js";
import { hash2 } from "../core/rng.js";
import { Painter } from "../gfx/image.js";
import { C, RGB, COUNT, CHARS, tones } from "../gfx/palette.js";
import { defineSprite } from "../gfx/sprite.js";
import { lazy, gradient, hill } from "./screens.js";

/** The world without its music: every colour as a grey. */
export const GREY = tones("0123456");
/** The same in the pale light of a day that does not go on. */
export const PALE = tones("3445667");
/** Far away on a sunny day. */
export const HAZE = tones("EFFGGH7");

/** A table with every colour closest to itself times a light, such as that of the night. keep has the ones that shine. */
function inLight(light, keep = "") {
  const table = new Uint8Array(COUNT);
  for (const char of CHARS) {
    const goal = RGB[C[char]].map((value, i) => value * light[i]);
    let best = Infinity;
    for (const other of CHARS) {
      const d = RGB[C[other]].reduce((sum, value, i) => sum + (value - goal[i]) ** 2 * [3, 5, 2][i], 0);
      if (d < best) [best, table[C[char]]] = [d, C[keep.includes(char) ? char : other]];
    }
  }
  return table;
}
export const NIGHT = inLight([0.42, 0.44, 0.72], "pqo");

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((value) => (value + 0.5) / 16);
const grain = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

// ---------------------------------------------------------------- the land

/** The dark hill of Prelude, close to who looks. */
export const villageHill = lazy(() => {
  const p = new Painter(VIEW_W, 70);
  hill(p, (x) => 16 + Math.cos(x * 0.012) * 9 + Math.sin(x * 0.07) * 1.4, "uttsssrrrr", 4);
  for (let x = 0; x < VIEW_W; x += 3) {
    const top = 16 + Math.cos(x * 0.012) * 9 + Math.sin(x * 0.07) * 1.4;
    if (hash2(x, 7) > 0.4) p.rect(x, top - 1 - hash2(x, 8) * 2, 1, 3, "u");
  }
  return p.image;
});

/** A round tree in the night, for the hill. */
export const nightTree = lazy((size) => {
  const p = new Painter(size * 2 + 6, size * 2 + 14);
  p.rect(size + 1, size + 6, 4, size + 7, "a").rect(size + 1, size + 6, 1, size + 7, "b");
  p.ball(size + 2.5, size + 1, size, size * 0.92, "rrsst").ball(size - 2, size + 5, size * 0.6, size * 0.5, "rst").ball(size + 8, size + 5, size * 0.6, size * 0.5, "rrs");
  return p.outline("0").image;
});

// ---------------------------------------------------------------- the top of the Everchime

const MOON = 60;
export const greatMoon = lazy(() => {
  const p = new Painter(MOON * 2 + 2, MOON * 2 + 2);
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      const dx = x - MOON, dy = y - MOON;
      if (Math.hypot(dx, dy) > MOON) continue;
      const light = Math.hypot(dx + 16, dy + 18) / 74 + (grain(x, y) - 0.5) * 0.22;
      p.px(x, y, light > 1.06 ? "e" : light > 0.88 ? "f" : light > 0.6 ? "g" : light > 0.3 ? "q" : "7");
    }
  }
  for (const [x, y, r] of [[36, 78, 11], [82, 40, 9], [74, 92, 8], [48, 38, 5], [98, 66, 6], [26, 50, 4], [60, 108, 4], [90, 88, 3]]) {
    p.ellipse(x, y, r, r * 0.84, "f").ellipse(x + 1.4, y + 1.4, r * 0.76, r * 0.62, "g");
  }
  return p.image;
});

/** The terrace where the Maestro stands, with the lit windows of the tower under it. */
export const terrace = lazy(() => {
  const p = new Painter(VIEW_W, 56);
  // The tower
  for (let y = 18; y < 56; y++) {
    for (let x = 58; x < 262; x++) {
      const light = 1 - Math.abs(x - 150) / 130 + (grain(x, y) - 0.5) * 0.3;
      p.px(x, y, light > 0.72 ? "e" : light > 0.42 ? "d" : "c");
    }
  }
  for (let i = 0; i < 6; i++) {
    const x = 76 + i * 30 + (i > 2 ? 6 : 0), glow = "FkvGLp"[i];
    p.ellipse(x + 6, 32, 7, 8, "b").rect(x - 1, 32, 15, 24, "b").ellipse(x + 6, 32, 5, 6, glow).rect(x + 1, 32, 11, 24, glow).rect(x + 6, 26, 1, 30, "b").rect(x + 1, 40, 11, 1, "b");
    p.px(x + 3, 30, "7").px(x + 4, 29, "7");
  }
  // The edge of the terrace, in gold
  p.rect(46, 12, 228, 7, "e").rect(46, 12, 228, 1, "q").rect(46, 13, 228, 2, "f").rect(46, 18, 228, 1, "b");
  for (let x = 50; x < 272; x += 8) p.rect(x, 16, 4, 2, "d");
  // The rail, open in the middle
  for (let x = 48; x < 272; x += 9) {
    if (x > 122 && x < 194) continue;
    p.rect(x, 4, 3, 8, "e").rect(x, 4, 1, 8, "g").rect(x - 1, 9, 5, 2, "d");
  }
  for (const [x, w] of [[46, 78], [196, 78]]) p.rect(x, 1, w, 3, "f").rect(x, 1, w, 1, "q").rect(x, 4, w, 1, "c");
  // The desk of the Maestro
  p.rect(134, 8, 52, 4, "J").rect(134, 8, 52, 1, "L").rect(140, 5, 40, 3, "K").rect(140, 5, 40, 1, "M");
  return p.outline("0").image;
});

/** An arm in two parts, from the shoulder over the elbow to the hand. */
function arm(p, [x0, y0], [x1, y1], [x2, y2]) {
  p.line(x0, y0, x1, y1, "1", 6).line(x1, y1, x2, y2, "1", 5);
  p.line(x0 - 1, y0 - 1, x1 - 1, y1 - 2, "2", 2).line(x1 - 1, y1 - 1, x2 - 1, y2 - 1, "2", 2);
  p.ellipse(x2, y2, 2.4, 2.4, "6").px(x2 - 1, y2 - 1, "7");
}

const POSES = {
  // The elbow and the hand of each arm, and the tip of the baton. The body leans by the last number.
  left: [[30, 40], [20, 26], [4, 14], [66, 44], [74, 34], -1],
  right: [[34, 42], [26, 34], [18, 14], [68, 40], [80, 26], 1],
  low: [[30, 48], [18, 44], [2, 40], [66, 50], [78, 46], 0],
  hold: [[34, 32], [36, 14], [40, -6], [66, 48], [68, 58], 0],
};

/** The Maestro, larger than in the world. The key is a pose: left, right, low or hold. */
export const maestro = lazy((pose) => {
  const [elbow, hand, tip, elbow2, hand2, lean] = POSES[pose];
  const dy = 8;
  const p = new Painter(86, 92);
  const at = ([x, y]) => [x, y + dy];
  // Legs and feet
  for (const x of [44, 52]) p.rect(x, 66 + dy, 2, 15, "n").rect(x, 66 + dy, 1, 15, "o").rect(x - 3, 80 + dy, 7, 2, "n").px(x + 4, 81 + dy, "n");
  // The long tails of the coat
  p.poly([[38, 48 + dy], [50, 52 + dy], [44, 64 + dy], [33, 77 + dy], [29, 76 + dy], [33, 60 + dy]], "0");
  p.poly([[50, 50 + dy], [60, 50 + dy], [62, 66 + dy], [57, 73 + dy], [53, 62 + dy]], "0");
  arm(p, at([59, 37]), at(elbow2), at(hand2));
  // The coat, the shirt and the red tie
  p.poly([[40, 32 + dy], [59, 32 + dy], [62, 44 + dy], [59, 62 + dy], [40, 62 + dy], [37, 44 + dy]], "1");
  p.poly([[40, 33 + dy], [43, 33 + dy], [41, 60 + dy], [39, 60 + dy], [38, 45 + dy]], "2");
  p.poly([[47, 31 + dy], [56, 31 + dy], [52, 50 + dy]], "7").poly([[53, 31 + dy], [56, 31 + dy], [52, 50 + dy]], "5");
  p.rect(48, 32 + dy, 3, 3, "j").rect(53, 32 + dy, 3, 3, "j").px(51, 33 + dy, "i").px(52, 33 + dy, "i").px(48, 32 + dy, "k");
  p.px(52, 42 + dy, "p").px(52, 46 + dy, "p");
  // The neck, the head, the red cap and the beak
  const x = 51 + lean;
  p.line(51, 31 + dy, x + 1, 22 + dy, "5", 6).line(x + 1, 22 + dy, x, 14 + dy, "5", 6).line(50, 30 + dy, x - 1, 14 + dy, "6", 3).line(54, 30 + dy, x + 3, 16 + dy, "4", 1);
  p.ellipse(x, 11 + dy, 6, 5.4, "6").ellipse(x - 1, 10 + dy, 4, 3.4, "7").rect(x - 2, 15 + dy, 6, 1, "4");
  p.poly([[x - 5, 8 + dy], [x - 3, 4 + dy], [x + 2, 3 + dy], [x + 6, 8 + dy]], "j").rect(x - 3, 5 + dy, 4, 1, "k").rect(x - 5, 8 + dy, 11, 1, "i");
  p.poly([[x + 5, 9 + dy], [x + 20, 14 + dy], [x + 5, 14 + dy]], "o").line(x + 5, 13 + dy, x + 19, 14 + dy, "n").px(x + 6, 10 + dy, "p").px(x + 8, 11 + dy, "p");
  // His eyes are closed when he holds the note.
  if (pose === "hold") p.rect(x + 1, 11 + dy, 3, 1, "0");
  else p.rect(x + 2, 9 + dy, 2, 3, "0").px(x + 2, 9 + dy, "7");
  arm(p, at([41, 37]), at(elbow), at(hand));
  p.outline("0");
  const [hx, hy] = at(hand), [bx, by] = at(tip);
  p.line(hx, hy, bx, by, "7", 1).line(hx + 1, hy, bx + 1, by, "0", 1);
  p.px(hx, hy, "e");
  return p.image;
});
/** Where the feet of the Maestro and the tip of his baton are in his picture. */
export const MAESTRO = { feet: [49, 90], tip: [40, 2] };

// ---------------------------------------------------------------- behind the clock

/** The room behind the clock of the Everchime, where the Maestro and Aria live. */
export const clockRoom = lazy(() => {
  const p = new Painter(VIEW_W, 180);
  gradient(p, 0, 0, VIEW_W, 180, "00IIIJJI0");
  const cx = 160, cy = 66, r = 62;
  // Beams of the roof and gears in the shade
  for (const [x, y, size] of [[42, 40, 25], [20, 86, 17], [280, 46, 27], [302, 98, 16]]) {
    for (let k = 0; k < 12; k++) p.rect(x + Math.cos((k / 12) * Math.PI * 2) * size - 3, y + Math.sin((k / 12) * Math.PI * 2) * size - 3, 6, 6, "I");
    p.ellipse(x, y, size, size, "I").ellipse(x, y, size * 0.72, size * 0.72, "0").rect(x - size * 0.8, y - 1.5, size * 1.6, 3, "I").rect(x - 1.5, y - size * 0.8, 3, size * 1.6, "I").ellipse(x, y, 4, 4, "J");
  }
  // The floor, with the light of the clock on it
  for (let y = 126; y < 180; y++) {
    for (let x = 0; x < VIEW_W; x++) {
      const near = 1 - Math.hypot((x - 160) / (74 + (y - 126) * 1.1), (y - 150) / 26);
      const tone = near * 2.4 + (grain(x, y) - 0.5) * 0.9;
      const board = (y - 126) % 9 === 0 || (x + Math.floor((y - 126) / 9) * 37) % 64 === 0;
      p.px(x, y, board ? (tone > 1 ? "K" : "I") : tone > 1.6 ? "Q" : tone > 1 ? "M" : tone > 0.45 ? "L" : tone > 0 ? "K" : "J");
    }
  }
  p.rect(0, 124, VIEW_W, 2, "0").rect(0, 122, VIEW_W, 2, "K");
  // The dial, seen from behind, with the moon in it
  p.ellipse(cx, cy, r + 5, r + 5, "0").ellipse(cx, cy, r + 4, r + 4, "K").ellipse(cx - 0.6, cy - 0.8, r + 2, r + 2, "J");
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if (Math.hypot(x - cx, y - cy) > r) continue;
      const light = Math.hypot(x - 136, y - 44) / 92 + (grain(x, y) - 0.5) * 0.24;
      p.px(x, y, light > 0.98 ? "L" : light > 0.76 ? "M" : light > 0.5 ? "Q" : light > 0.26 ? "g" : "7");
    }
  }
  for (let k = 0; k < 12; k++) {
    const angle = (k / 12) * Math.PI * 2, x = cx + Math.cos(angle) * (r - 9), y = cy + Math.sin(angle) * (r - 9);
    p.line(x, y, cx + Math.cos(angle) * (r - 3), cy + Math.sin(angle) * (r - 3), "J", k % 3 ? 2 : 5);
  }
  // The frame of the window
  for (const angle of [0.4, 0.4 + Math.PI / 2, 0.4 + Math.PI, 0.4 + Math.PI * 1.5]) p.line(cx, cy, cx + Math.cos(angle) * r, cy + Math.sin(angle) * r, "K", 1);
  // A desk with the great score, and pages on the floor
  p.rect(222, 108, 40, 3, "d").rect(222, 108, 40, 1, "f").rect(225, 111, 3, 26, "c").rect(256, 111, 3, 26, "c").rect(222, 111, 40, 1, "a");
  p.poly([[228, 107], [242, 103], [256, 107], [256, 101], [242, 97], [228, 101]], "g").line(242, 97, 242, 105, "e");
  for (const [x, y] of [[230, 101], [230, 103], [246, 100], [246, 102]]) p.rect(x, y, 8, 1, "d");
  p.rect(258, 100, 2, 8, "7").px(258, 98, "o").px(259, 98, "o").px(258, 97, "p").px(258, 96, "q");
  for (const [x, y] of [[92, 160], [104, 166], [214, 164], [74, 150]]) p.poly([[x, y], [x + 9, y - 2], [x + 12, y + 3], [x + 3, y + 5]], "g").line(x + 3, y + 1, x + 8, y, "d").line(x + 4, y + 3, x + 9, y + 2, "d");
  // Two beds: a tall one, and a very small one in half an egg shell
  p.rect(40, 120, 52, 12, "K").rect(40, 120, 52, 2, "M").rect(38, 104, 4, 32, "d").rect(90, 114, 4, 22, "d").rect(44, 114, 15, 7, "7").rect(44, 119, 15, 2, "5");
  p.ellipse(110, 141, 11, 2, "I").poly([[101, 132], [104, 128], [107, 132], [110, 128], [113, 132], [116, 128], [119, 132], [117, 138], [113, 141], [107, 141], [103, 138]], "7").rect(103, 132, 15, 3, "P").rect(103, 132, 15, 1, "Q").rect(114, 136, 3, 2, "5");
  return p.image;
});

// ---------------------------------------------------------------- the belfry

/** What stands around who looks out of the bell tower: its posts, the beam and the low wall. */
export const belfry = lazy(() => {
  const p = new Painter(VIEW_W, 96);
  // The low wall, of stone with a wooden rail
  for (let y = 62; y < 81; y++) {
    for (let x = 0; x < VIEW_W; x++) {
      const row = Math.floor((y - 62) / 6), column = Math.floor((x + (row % 2) * 10) / 20);
      const u = (x + (row % 2) * 10) % 20, v = (y - 62) % 6;
      const tone = hash2(column, row, 5);
      p.px(x, y, v === 5 || u === 19 ? "2" : v === 0 || u === 0 ? "5" : tone > 0.75 ? "4" : tone > 0.3 ? "4" : "3");
      if (hash2(x, y, 9) > 0.94) p.px(x, y, "3");
    }
  }
  p.rect(0, 57, VIEW_W, 6, "d").rect(0, 57, VIEW_W, 1, "f").rect(0, 58, VIEW_W, 1, "e").rect(0, 62, VIEW_W, 1, "a").rect(0, 81, VIEW_W, 1, "0");
  for (let x = 13; x < VIEW_W; x += 46) p.rect(x, 59, 1, 3, "b");
  // The posts, and the beam that carries the bell
  for (const x of [22, 284]) {
    p.rect(x, 0, 14, 84, "d").rect(x, 0, 2, 84, "f").rect(x + 2, 0, 3, 84, "e").rect(x + 11, 0, 3, 84, "c").rect(x + 6, 14, 1, 30, "c").rect(x + 8, 40, 1, 26, "c");
    p.rect(x - 3, 80, 20, 6, "c").rect(x - 3, 80, 20, 1, "e").rect(x - 2, 10, 18, 4, "c").rect(x - 2, 10, 18, 1, "e");
    p.poly(x < 160 ? [[x + 14, 12], [x + 30, 12], [x + 14, 30]] : [[x, 12], [x - 16, 12], [x, 30]], "c");
  }
  p.rect(0, 0, VIEW_W, 12, "c").rect(0, 0, VIEW_W, 1, "b").rect(0, 9, VIEW_W, 3, "b").rect(0, 3, VIEW_W, 1, "d").rect(0, 12, VIEW_W, 1, "0");
  for (let x = 0; x < VIEW_W; x += 1) if (hash2(x, 3) > 0.7) p.rect(x, 4 + hash2(x, 4) * 4, 3, 1, "b");
  return p.outline("0").image;
});

/** The great bell of Prelude. Its frames lean to each side. The feet are at the floor below it. */
const BELL = (lean) => (p) => {
  const cx = 32, top = 7, bottom = 60;
  // The wooden head that it hangs from
  p.rect(cx - 13, 0, 26, 6, "c").rect(cx - 13, 0, 26, 1, "e").rect(cx - 13, 5, 26, 1, "a").rect(cx - 3, 4, 6, 5, "3").rect(cx - 3, 4, 2, 5, "5");
  for (let y = top; y <= bottom; y++) {
    const t = (y - top) / (bottom - top);
    const half = Math.round(t < 0.16 ? 7 + Math.sqrt(t / 0.16) * 8 : 15 + (t - 0.16) ** 1.7 * 9 + (t > 0.86 ? (t - 0.86) * 34 : 0));
    const x = cx + lean * t * 5;
    for (let dx = -half; dx <= half; dx++) {
      const side = dx / half, light = 0.78 - Math.abs(side + 0.42) * 0.75 + (grain(Math.round(x + dx), y) - 0.5) * 0.14;
      let colour = light > 0.7 ? "q" : light > 0.52 ? "p" : light > 0.24 ? "o" : light > 0 ? "n" : "m";
      if (t > 0.93) colour = light > 0.5 ? "p" : light > 0.1 ? "n" : "m";
      if ([0.2, 0.24, 0.8].some((line) => Math.abs(t - line) < 0.012)) colour = light > 0.45 ? "o" : "m";
      p.px(x + dx, y, colour);
    }
  }
  // Notes that somebody cut into it long ago
  const mid = cx + lean * 2;
  for (const [x, y] of [[-10, 34], [0, 31], [10, 35]]) p.rect(mid + x + 2, y - 5, 1, 7, "m").rect(mid + x, y + 1, 3, 2, "m").px(mid + x + 3, y - 4, "m").px(mid + x + 4, y - 3, "m").px(mid + x, y + 3, "q");
  p.outline("0");
};
defineSprite("story_bell", { size: [64, 64], anchor: [32, 63], frames: { still: BELL(0), left: BELL(-1), right: BELL(1) } });

/** The tail of who sleeps in the bell. */
defineSprite("story_tail", {
  size: [16, 10],
  frames: {
    a: `
      .....000000.....
      ...00eeffff00...
      ..0nnnneegggg0..
      .0nooonneffgg70.
      0nooqonnneffgg70
      0nnooonn0eeffg70
      .0nnnn00.0eeff0.
      ..0000....0000..
      ................
      ................`,
    b: `
      ................
      .....00000......
      ...00eefff000...
      ..0nnnneeggg700.
      .0nooonneffgg770
      0nooqonnneffgg70
      0nnooonn0eeffg70
      .0nnnn00.0eeff0.
      ..0000....0000..
      ................`,
  },
  anims: { idle: { frames: ["a", "b"], rate: 40 } },
});

/** The weight of the clock's pendulum, a disc of brass. */
defineSprite("story_pendulum", {
  size: [26, 26],
  anchor: [13, 13],
  frames: {
    idle: (p) => {
      p.ellipse(12.5, 12.5, 11.5, 11.5, "m").ball(12, 12, 10.4, 10.4, "mnnoopq").ellipse(12.5, 12.5, 6, 6, "n").ball(12.5, 12.5, 5, 5, "nopq");
      p.rect(13, 8, 1, 7, "m").rect(11, 14, 3, 2, "m").px(14, 9, "m").px(15, 10, "m");
      p.outline("0");
    },
  },
});

/** The window of Chip's room, with the lights of the capital in it. */
defineSprite("story_window", {
  size: [30, 26],
  frames: Object.fromEntries([["night", "CCDJKL", "p"], ["quiet", "445566", "4"], ["day", "EFFGGH", "6"]].map(([name, sky, lamp]) => [name, (p) => {
    p.ellipse(14.5, 11, 13, 10, "d").rect(1, 11, 28, 13, "d").ellipse(14.5, 11, 13, 10, "d");
    for (let y = 3; y < 22; y++) {
      const half = y < 11 ? Math.sqrt(1 - ((y - 11) / 8.5) ** 2) * 11 : 11;
      for (let x = Math.ceil(14.5 - half); x <= 14.5 + half; x++) p.px(x, y, sky[Math.min(5, Math.floor((y - 3) / 3.4 + grain(x, y) - 0.4)) < 0 ? 0 : Math.min(5, Math.max(0, Math.floor((y - 3) / 3.4 + grain(x, y) - 0.4)))]);
    }
    const dark = name === "night" ? "1" : name === "quiet" ? "3" : "E";
    for (const [x, h] of [[5, 4], [8, 6], [11, 3], [16, 5], [19, 11], [22, 4]]) p.rect(x, 22 - h, 3, h, dark).px(x + 1, 23 - h, lamp);
    p.px(20, 10, dark).px(20, 13, lamp).rect(14, 2, 2, 20, "c").rect(4, 12, 22, 1, "c");
    p.rect(0, 22, 30, 3, "e").rect(0, 22, 30, 1, "f").rect(0, 24, 30, 1, "b").outline("a");
  }])),
});

/** A coil of rope with a torn end. */
defineSprite("story_coil", {
  size: [24, 16],
  frames: {
    idle: (p) => {
      for (const [y, r] of [[11, 10], [8, 9], [5, 7.5]]) p.ellipse(11.5, y, r, 3.6, "d").ellipse(11.5, y - 0.6, r - 1, 2.8, "e").ellipse(11.5, y, r - 3, 1.7, "b");
      for (let x = 2; x < 22; x += 3) p.px(x, 12, "c").px(x + 1, 9, "c");
      p.line(18, 5, 22, 1, "e", 2).px(23, 0, "g").px(21, 0, "g").px(23, 2, "g");
      p.outline("0");
    },
  },
});

/** A feather of a magpie. */
defineSprite("story_feather", {
  size: [12, 8],
  frames: {
    a: `
      ..........00
      .......000F0
      ....000EEF0.
      ..00DDEEF0..
      .0CDDEE00...
      06CC000.....
      .00.........
      ............`,
    b: `
      ............
      00000.......
      0FFEE000....
      .0FEEDDD00..
      ..00EEDDC60.
      ....000000..
      ............
      ............`,
  },
  anims: { idle: { frames: ["a", "b"], rate: 14 } },
});
