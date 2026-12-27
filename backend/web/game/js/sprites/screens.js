// Pictures for the screens around the adventure: the logo, the land at night behind the title,
// Chip on the hill, and small icons for the strip at the top and the menus.
//
// Large pictures are painted the first time that they are asked for, with lazy().

import { VIEW_W } from "../core/const.js";
import { hash2 } from "../core/rng.js";
import { Painter } from "../gfx/image.js";
import { defineSprite } from "../gfx/sprite.js";

/** A function that paints something once, and gives the same picture from then on. */
export function lazy(paint) {
  const made = new Map();
  return (key = 0) => {
    if (!made.has(key)) made.set(key, paint(key));
    return made.get(key);
  };
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((value) => (value + 0.5) / 16);
const grain = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

/** Fill an area with colours from top to bottom, that mix in a pattern of dots. */
export function gradient(p, x, y, w, h, colours) {
  for (let j = 0; j < h; j++) {
    const at = (j / h) * (colours.length - 1);
    for (let i = 0; i < w; i++) p.px(x + i, y + j, colours[Math.min(colours.length - 1, Math.floor(at + grain(x + i, y + j)))]);
  }
  return p;
}

/**
 * Paint a hill that fills a picture down to its bottom edge. top is a function that gives the
 * height of the ground at each x. The first colours are at its edge, and the last ones deep below.
 */
export function hill(p, top, colours, depth = 5) {
  for (let x = 0; x < p.w; x++) {
    const from = Math.round(top(x));
    for (let y = Math.max(0, from); y < p.h; y++) {
      const at = (y - from) / depth + grain(x, y) - 0.5;
      p.px(x, y, colours[Math.max(0, Math.min(colours.length - 1, Math.floor(at)))]);
    }
  }
  return p;
}

// Smooth curves, for tails

const between = (a, b, c, d, t) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

function curve(points, steps = 90) {
  const last = points.length - 1;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const at = (i / steps) * last, k = Math.min(Math.floor(at), last - 1);
    const near = [points[Math.max(0, k - 1)], points[k], points[k + 1], points[Math.min(last, k + 2)]];
    return [0, 1, 2].map((axis) => between(...near.map((point) => point[axis]), at - k));
  });
}

/** A large striped tail along [x, y, radius] points, with bits of fur that stick out at its edge. */
function paintTail(p, points, { stripes = 4.5, tip = 0.7, outline = "a" } = {}) {
  const line = curve(points), layer = new Painter(p.w, p.h);
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      let best = 9, at = 0;
      line.forEach(([cx, cy, r], i) => {
        const d = Math.hypot(x - cx, y - cy) / Math.max(r, 0.1);
        if (d < best) [best, at] = [d, i];
      });
      const [cx, cy, r] = line[at];
      const next = line[Math.min(at + 1, line.length - 1)], before = line[Math.max(0, at - 1)];
      const side = Math.sign((x - cx) * (next[1] - before[1]) - (y - cy) * (next[0] - before[0]));
      // The fur leans towards the tip, so its edge is a row of small points.
      const fur = 1 + (((at * 0.17 * (r / 6) + (side > 0 ? 0.4 : 0)) % 1) - 0.5) * Math.min(0.24, 1.7 / r);
      if (best > fur) continue;
      const t = at / (line.length - 1);
      // The stripes bend towards the tip in the middle of the tail.
      const pale = t > tip - best * 0.05 || ((t + (1 - best * best) * 0.035) * stripes) % 1 > 0.62;
      const light = ((cx - x) * 0.6 + (cy - y) * 0.8) / r + (grain(x, y) - 0.5) * 0.3;
      layer.px(x, y, (pale ? "efgg" : "mnoo")[light > 0.5 ? 3 : light > 0.05 ? 2 : light > -0.5 ? 1 : 0]);
    }
  }
  p.paste(layer.outline(outline).image, 0, 0);
}

// The logo. Each letter is a set of thick lines, with light on its edges from the top left.

const arc = (cx, cy, rx, ry, from, to, steps = 14) =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (from + ((to - from) * i) / steps) * Math.PI * 2;
    return [cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry];
  });

const LOGO = {
  C: { w: 32, lines: [arc(17.5, 21, 11, 13.5, 0.12, 0.88, 24)], r: 5.2 },
  H: { w: 32, lines: [[[7, 7], [7, 35]], [[25, 7], [25, 35]], [[7, 21], [25, 21]]], r: 5 },
  P: { w: 30, lines: [[[7, 8], [7, 35]], [[7, 8], [15, 8], ...arc(15.5, 15.5, 7.5, 7.5, -0.25, 0.25, 8), [7, 23]]], r: 5 },
  T: { w: 33, lines: [[[7, 8], [27, 8]], [[17, 8], [17, 35]]], r: 5.2 },
  A: { w: 34, lines: [[[7, 35], [15.6, 8], [18.4, 8], [27, 35]], [[11, 26], [23, 26]]], r: 4.8 },
  I: { w: 16, lines: [[[8, 7], [8, 35]]], r: 5.2 },
  L: { w: 28, lines: [[[7, 7], [7, 35], [22, 35]]], r: 5 },
  // For "The End"
  E: { w: 28, lines: [[[7, 8], [7, 35]], [[7, 8], [21, 8]], [[7, 21], [19, 21]], [[7, 35], [21, 35]]], r: 4.8 },
  N: { w: 33, lines: [[[7, 35], [7, 8]], [[7, 9], [26, 33]], [[26, 35], [26, 8]]], r: 4.6 },
  D: { w: 31, lines: [[[7, 8], [7, 35]], [[7, 8], [12, 8], ...arc(12, 21.5, 12, 13.5, -0.25, 0.25, 14), [7, 35]]], r: 4.8 },
};

function distance(lines, x, y) {
  let best = 99;
  for (const points of lines) {
    for (let i = 0; i + 1 < points.length; i++) {
      const [ax, ay] = points[i], [bx, by] = points[i + 1];
      const dx = bx - ax, dy = by - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t));
    }
  }
  return best;
}

export const LOGO_H = 50;
const DEPTH = 4; // rows of the side that we see below each letter

/** Paint a shape with an edge of light, a dark side below and a line around it. */
function carve(w, h, field, face) {
  const p = new Painter(w, h);
  const inside = (x, y) => field(x, y) < 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (inside(x, y)) {
        const d = field(x, y);
        const nx = field(x + 0.5, y) - field(x - 0.5, y), ny = field(x, y + 0.5) - field(x, y - 0.5);
        p.px(x, y, face(x, y, d, d > -2.1 ? -(nx * 0.6 + ny * 0.8) : 0));
      } else {
        for (let k = 1; k <= DEPTH; k++) {
          if (!inside(x, y - k)) continue;
          p.px(x, y, k > 2 ? "b" : "c");
          break;
        }
      }
    }
  }
  return p.outline("a").outline("0").image;
}

const GOLD = "qpppooon";
const gold = (x, y, d, light) => {
  if (light > 0.55) return y < 12 ? "7" : "q";
  if (light > 0.2) return "q";
  if (light < -0.45) return "m";
  if (light < -0.1) return "n";
  return GOLD[Math.min(GOLD.length - 1, Math.max(0, Math.floor(((y - 3) / 37) * GOLD.length + grain(x, y) - 0.5)))];
};
const silver = (x, y, d, light) => {
  if (light > 0.3) return "7";
  if (light < -0.35) return "3";
  if (light < -0.05) return "4";
  return "766555"[Math.min(5, Math.max(0, Math.floor(((y - 3) / 37) * 6 + grain(x, y) - 0.5)))];
};

/** One letter of the logo: "fork" is the first I, and "tail" is the L that ends in a tail. */
export const logoLetter = lazy((letter) => {
  if (letter === "fork") {
    const prongs = [[4.4, 5], [4.4, 24], ...arc(9, 24, 4.6, 3.6, 0.5, 0, 8), [13.6, 24], [13.6, 5]];
    const stem = [[9, 28], [9, 34]];
    const field = (x, y) => Math.min(distance([prongs], x, y) - 2.7, distance([stem], x, y) - 3.2, distance([[[7, 36], [11, 36]]], x, y) - 3.8);
    return carve(19, LOGO_H, field, silver);
  }
  if (letter === "tail") {
    const p = new Painter(62, LOGO_H + 4);
    paintTail(p, [[16, 38, 5], [27, 38.5, 7], [38, 35, 8], [44, 26, 8], [44, 17, 7.6], [50, 9.6, 6.8], [57, 13, 3.6], [57, 18, 0.8]], { stripes: 5, tip: 0.74, outline: "a" });
    p.outline("0");
    const { lines, r } = LOGO.L;
    const field = (x, y) => distance([[lines[0][0], lines[0][1], [14, 35]]], x, y) - r;
    return p.paste(carve(28, LOGO_H, field, gold), 0, 0).image;
  }
  const { w, lines, r } = LOGO[letter];
  return carve(w, LOGO_H, (x, y) => distance(lines, x, y) - r, gold);
});

/** The letters of the logo with the place of each one. */
export const LOGO_LETTERS = [];
{
  let x = 0;
  for (const [letter, w] of [["C", 29], ["H", 31], ["fork", 18], ["P", 28], ["T", 29], ["A", 32], ["I", 16], ["tail", 60]]) {
    LOGO_LETTERS.push({ letter, x, y: [3, 1, 0, 0, 0, 0, 1, 3][LOGO_LETTERS.length] });
    x += w;
  }
}
export const LOGO_W = LOGO_LETTERS.at(-1).x + 60;

const SMALL_LETTERS = {
  a: `
    ........
    ........
    ........
    ..####..
    .....##.
    ..#####.
    .##..##.
    .##..##.
    ..####.#`,
  n: `
    ........
    ........
    ........
    ##.###..
    .###.##.
    .##..##.
    .##..##.
    .##..##.
    ####.###`,
  d: `
    ....###.
    .....##.
    .....##.
    ..#####.
    .##..##.
    .##..##.
    .##..##.
    .##..##.
    ..####.#`,
  t: `
    .......
    ..##...
    ..##...
    ######.
    ..##...
    ..##...
    ..##...
    ..##.#.
    ...##..`,
  h: `
    ###.....
    .##.....
    .##.....
    .##.##..
    .###.##.
    .##..##.
    .##..##.
    .##..##.
    ####.###`,
  e: `
    ........
    ........
    ........
    ..####..
    .##..##.
    .######.
    .##.....
    .##...#.
    ..####..`,
  G: `
    ..#####.#
    .##...###
    ##.....##
    ##......#
    ##.......
    ##...####
    ##.....##
    .##...###
    ..#####.#`,
  r: `
    .......
    .......
    .......
    ##.###.
    .###.##
    .##....
    .##....
    .##....
    ####...`,
  Q: `
    ..#####...
    .##...##..
    ##.....##.
    ##.....##.
    ##.....##.
    ##.....##.
    ##..##.##.
    .##..###..
    ..#######.
    .......###`,
  u: `
    ........
    ........
    ........
    ###.###.
    .##..##.
    .##..##.
    .##..##.
    .##..##.
    ..####.#`,
  i: `
    .##.
    .##.
    ....
    ###.
    .##.
    .##.
    .##.
    .##.
    ####`,
};

/** "and the Great Quiet", in letters that look cold. */
export const subtitle = lazy(() => {
  const p = new Painter(180, 18);
  let x = 3;
  for (const letter of "and the Great Quiet") {
    if (letter === " ") {
      x += 6;
      continue;
    }
    const rows = SMALL_LETTERS[letter].trim().split("\n").map((row) => row.trim());
    rows.forEach((row, y) => [...row].forEach((mark, i) => {
      if (mark === "#") p.px(x + i, 3 + y, "7HHHGGGFFF"[y]);
    }));
    x += rows[0].length + 1;
  }
  const image = p.image.crop(0, 0, x + 3, 18);
  return new Painter(image).outline("C").outline("0").image;
});

// The land at night

const wave = (x, ...parts) => parts.reduce((sum, [size, length, shift]) => sum + Math.sin((x / length + shift) * Math.PI * 2) * size, 0);

export const SKY_H = 180;
/** The sky. "quiet" has no colours at the horizon. */
export const nightSky = lazy((mood) => {
  const colours = mood === "quiet" ? "00CCCCDDJJ" : "0CCCDDJJKKLPlf";
  return gradient(new Painter(VIEW_W, SKY_H), 0, 0, VIEW_W, SKY_H, colours).image;
});

export const moon = lazy(() => {
  const p = new Painter(64, 64);
  p.ellipse(32, 32, 27, 27, "g");
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const d = Math.hypot(x - 32, y - 32);
      if (d > 27) continue;
      const light = Math.hypot(x - 26, y - 25) / 30 + (grain(x, y) - 0.5) * 0.3;
      p.px(x, y, light > 1.02 ? "f" : light > 0.72 ? "g" : light > 0.4 ? "q" : "7");
    }
  }
  for (const [x, y, r] of [[22, 38, 5], [41, 22, 4], [38, 43, 3], [27, 21, 2.4], [46, 35, 2]]) {
    p.ellipse(x, y, r, r * 0.86, "f").ellipse(x + 0.7, y + 0.8, r * 0.72, r * 0.6, "g");
  }
  return p.image;
});

const CLOUDS = {
  big: [104, 34, [[20, 24, 13, 7], [36, 17, 14, 11], [54, 12, 15, 11], [72, 18, 14, 10], [88, 25, 12, 6]]],
  long: [120, 22, [[18, 16, 14, 4], [42, 11, 20, 7], [70, 8, 16, 7], [96, 14, 20, 5]]],
  small: [58, 20, [[14, 14, 10, 4], [28, 8, 12, 7], [43, 13, 11, 5]]],
};

/** A cloud with moonlight on its top. Its key is a shape, such as "big", and its colours from top to bottom. */
export const cloud = lazy((key) => {
  const [shape, colours] = key.split(" ");
  const [w, h, balls] = CLOUDS[shape];
  const p = new Painter(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let best = 9, height = 0;
      for (const [cx, cy, rx, ry] of balls) {
        const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
        if (d <= 1 && y <= cy + ry * 0.55 && d < best) [best, height] = [d, (y - cy) / ry - (x - cx) / rx / 3];
      }
      if (best > 1) continue;
      const tone = 1.5 + height * 1.7 + (grain(x, y) - 0.5) * 0.8;
      p.px(x, y, colours[Math.max(0, Math.min(colours.length - 1, Math.floor(tone)))]);
    }
  }
  return p.image;
});

export const mountains = lazy(() => {
  const p = new Painter(VIEW_W, 90);
  const peak = (x, cx, height, slope) => Math.max(0, height - Math.abs(x - cx) * slope);
  const ridge = (x) => 62 - Math.max(peak(x, 30, 46, 0.75), peak(x, 96, 34, 0.62), peak(x, 168, 28, 0.5), peak(x, 262, 40, 0.6), peak(x, 318, 50, 0.72)) - wave(x, [1.6, 17, 0], [1, 7, 0.3]);
  hill(p, ridge, "KJJJJJ", 7);
  // Snow on the peaks, brighter on the side of the moon
  for (const [cx, height] of [[30, 46], [96, 34], [262, 40], [318, 50]]) {
    for (let x = cx - 16; x <= cx + 16; x++) {
      const from = Math.round(ridge(x)), deep = height * 0.3 - Math.abs(x - cx) * 0.62 + hash2(x, cx) * 4;
      const bright = cx < 258 ? x >= cx : x <= cx;
      for (let y = from; y < from + deep; y++) p.px(x, y, bright ? (y - from < deep * 0.5 ? "M" : "L") : "L");
    }
  }
  return p.image;
});

/** The tower of the Everchime, far away. Its light is on when the lead sings. Its bell is towerBell. */
export const tower = lazy((lit) => {
  const p = new Painter(40, 84);
  const [dark, mid, pale, high] = lit ? "defg" : "2345";
  const roof = lit ? "DEFG" : "CDDE", cx = 20;
  const box = (x, y, w, h) => {
    p.rect(x, y, w, h, mid).rect(x, y, Math.ceil(w * 0.3), h, pale).rect(x, y, 1, h, high);
    p.rect(x + Math.floor(w * 0.72), y, w - Math.floor(w * 0.72), h, dark);
  };
  // The spire
  for (let y = 0; y < 20; y++) {
    const half = Math.round((y / 20) ** 1.2 * 10);
    for (let x = -half; x <= half; x++) p.px(cx + x, 8 + y, roof[x < -half * 0.4 ? 3 : x < half * 0.15 ? 2 : x < half * 0.6 ? 1 : 0]);
    if (y % 5 === 4) p.rect(cx - half, 8 + y, half * 2 + 1, 1, roof[0]);
  }
  p.rect(cx, 3, 1, 6, "p").rect(cx - 2, 4, 5, 1, "p").px(cx, 1, "q").px(cx, 2, "q").px(cx, 4, "7");
  p.ellipse(cx, 21, 2, 2, "p").px(cx, 21, "7");
  // The belfry, with a hole for the bell
  box(9, 28, 23, 2);
  p.rect(10, 30, 3, 13, pale).rect(28, 30, 3, 13, dark).rect(13, 30, 15, 13, lit ? "n" : "C").rect(13, 30, 15, 2, dark).px(13, 32, dark).px(27, 32, dark);
  // The clock
  box(9, 43, 23, 2);
  box(11, 45, 19, 13);
  p.ellipse(cx, 51, 5.2, 5.2, lit ? "o" : "8").ellipse(cx, 51, 4, 4, lit ? "7" : "g").line(cx, 51, cx, 48, "1").line(cx, 51, cx + 2, 52, "1");
  // The shaft, with windows in the colours of the Voices
  box(9, 58, 23, 2);
  box(12, 60, 17, 24);
  for (let i = 0; i < 6; i++) p.rect(i % 2 ? 23 : 16, 62 + (i >> 1) * 6, 2, 4, lit ? "FkvGLp"[i] : "D").px(i % 2 ? 23 : 16, 62 + (i >> 1) * 6, lit ? "7" : "E");
  return p.outline("0").image;
});

defineSprite("screen_tower_bell", {
  size: [13, 11],
  anchor: [6, 1],
  frames: Object.fromEntries([-1, 0, 1].map((lean) => [`swing${lean}`, (p) => {
    for (let y = 0; y < 8; y++) {
      const half = [1, 2, 2, 3, 3, 3, 4, 5][y];
      const x = 6 + Math.round((lean * y) / 4);
      p.rect(x - half, 1 + y, half * 2 + 1, 1, y === 6 ? "n" : "o").rect(x - half, 1 + y, Math.max(1, half - 1), 1, "p").px(x - half + 1, 1 + y, "q").px(x + half, 1 + y, "m");
    }
    p.rect(5 + lean * 3, 9, 2, 2, "q");
  }])),
});

/** The roofs of the capital on its island, and the trees around it. */
export const city = lazy(() => {
  const p = new Painter(170, 40);
  hill(p, (x) => 33 - Math.max(0, 1 - ((x - 85) / 84) ** 2) * 5, "C1", 6);
  const houses = [[14, 14, 10], [28, 20, 12], [42, 15, 9], [52, 24, 12], [106, 22, 12], [120, 16, 10], [131, 21, 11], [145, 13, 10]];
  houses.forEach(([x, h, w], i) => {
    const top = 34 - h;
    p.rect(x, top + 5, w, h, "1").rect(x, top + 5, 2, h, "2");
    for (let k = 0; k < 6; k++) p.rect(x - 1 + k * ((w + 2) / 12), top + 5 - k, (w + 2) - k * ((w + 2) / 6), 1, k > 3 ? "E" : "D");
    for (let j = 0; j < (h - 6) >> 2; j++) for (let k = 0; k < (w - 2) >> 2; k++) if (hash2(i * 7 + k, j, 3) > 0.35) p.rect(x + 3 + k * 4, top + 8 + j * 4, 1, 2, hash2(k, j + i, 9) > 0.4 ? "p" : "o");
  });
  // The Opera with its dome
  p.rect(66, 20, 32, 16, "1").ellipse(82, 19, 10, 9, "J").ellipse(80, 17, 6, 5, "K").rect(66, 20, 32, 1, "K").rect(81, 6, 2, 5, "L").rect(70, 24, 1, 8, "2").rect(75, 24, 1, 8, "2").rect(88, 24, 1, 8, "2").rect(93, 24, 1, 8, "2").rect(80, 27, 4, 7, "I");
  for (let i = 0; i < 9; i++) p.ellipse(4 + i * 20 + (i % 2) * 5, 34, 5, 3 + (i % 3), "r");
  return p.image;
});

export const farHills = lazy(() => {
  const p = new Painter(VIEW_W, 80);
  const top = (x) => 26 + wave(x, [7, 300, 0.05], [3, 110, 0.4]) - Math.max(0, 1 - ((x - 300) / 60) ** 2) * 14;
  hill(p, top, "tsssrrrr", 5);
  for (let i = 0; i < 34; i++) {
    const x = hash2(i, 1) * VIEW_W, y = top(x), size = 3 + hash2(i, 2) * 4;
    if (x < 36) continue;
    p.poly([[x, y - size * 2.4], [x + size * 0.8, y + 2], [x - size * 0.8, y + 2]], "r").line(x, y - size * 2.2, x - size * 0.7, y + 1, "s");
  }
  return p.image;
});

export const nearHill = lazy(() => {
  const p = new Painter(VIEW_W, 100);
  const top = nearTop;
  hill(p, top, "vutsssrrr", 3.5);
  for (let i = 0; i < 260; i++) {
    const x = hash2(i, 5) * VIEW_W, y = top(x) + hash2(i, 6) ** 2 * 70, tall = 2 + hash2(i, 7) * 3;
    const colour = y - top(x) < 10 ? "u" : y - top(x) < 24 ? "t" : "s";
    p.line(x, y, x - 1, y - tall, colour).line(x + 2, y, x + 3, y - tall + 1, colour);
  }
  return p.image;
});
/** The height of the ground where Chip sits, from the top of nearHill. */
export function nearTop(x) {
  return 24 + ((x - 74) / 74) ** 2 * (x < 74 ? 9 : 7) - (x > 74 ? Math.max(0, x - 150) ** 1.45 / 85 : 0) + wave(x, [0.8, 23, 0], [0.6, 11, 0.2]);
}

/** A small windmill without its sails, whose middle is at 11, 9. */
export const mill = lazy(() => {
  const p = new Painter(22, 34);
  p.poly([[6, 10], [16, 10], [19, 34], [3, 34]], "3").poly([[6, 10], [9, 10], [8, 34], [3, 34]], "4").ellipse(11, 9, 6, 5, "K").ellipse(9, 8, 3, 2.4, "L").rect(9, 27, 4, 7, "0").rect(10, 17, 2, 4, "p");
  return p.outline("0").image;
});

/** Chip on the hill, seen from the side. The key is how far the tail swings, from -4 to 4, or with "o": the mouth is open. */
export const hillChip = lazy((key) => {
  const sway = parseInt(key, 10) || 0, open = String(key).includes("o"), blink = String(key).includes("b");
  const p = new Painter(80, 66);
  const s = sway * 0.9, bob = sway > 0 ? 1 : 0;
  paintTail(p, [[35, 57, 4], [25, 58, 7.5], [18 + s * 0.2, 49, 8.6], [19 + s * 0.5, 38, 8.8], [24 + s * 0.8, 27, 8.6], [22 + s, 15, 8.4], [15 + s * 1.1, 11, 5.6], [11.6 + s * 1.1, 15 + Math.abs(s) * 0.2, 1.4]], { stripes: 5, tip: 0.72 });
  const body = new Painter(80, 66);
  // The ends of the scarf, in the wind
  body.line(36, 38, 29, 40 + bob, "z", 5).line(30, 40 + bob, 24, 38 - bob, "y", 4).line(35, 36, 29, 38 + bob, "A", 1);
  // The far ear, then the body
  body.poly([[53, 6 + bob], [58, 15 + bob], [49, 15 + bob]], "n").poly([[53, 8 + bob], [56, 14 + bob], [51, 14 + bob]], "m");
  body.ball(41, 48, 10.6, 13, "mnno");
  for (let y = 38; y < 60; y++) {
    const half = Math.sqrt(Math.max(0, 1 - ((y - 48) / 11) ** 2));
    for (let x = 46; x <= 40 + half * 11.4; x++) if (x > 45.4 + Math.abs(y - 47) * 0.14) body.px(x, y, x < 48 ? "U" : "V");
  }
  body.ball(40, 56, 9.6, 7, "mnoo").ball(51, 61, 6.4, 2.9, "TUV");
  for (let i = 0; i < 9; i++) body.px(47.4 + Math.sin(i / 3) * 2, 51 + i, "m");
  // The head
  body.ball(47, 24 + bob, 13.4, 11.6, "mnnoo");
  body.poly([[38, 3 + bob], [46, 14 + bob], [34, 18 + bob]], "o").poly([[39, 7 + bob], [43.4, 14 + bob], [37, 16 + bob]], "P").line(38, 3 + bob, 37, bob, "a", 2).line(53, 6 + bob, 54, 3 + bob, "a", 1);
  body.ball(57, 29 + bob, 6.6, 5, "UUVV").ellipse(49, 32 + bob, 8, 3.4, "V").ellipse(48.4, 29.4 + bob, 2.4, 1.6, "l");
  body.poly([[45, 13 + bob], [52, 9 + bob], [50, 14 + bob], [56, 12 + bob], [52, 17 + bob], [46, 17 + bob]], "o").line(45, 13 + bob, 51, 10 + bob, "p");
  // The eye, the nose and the mouth
  if (blink) body.line(51, 24 + bob, 53, 22 + bob, "a").line(53, 22 + bob, 56, 24 + bob, "a");
  else body.ellipse(53.4, 23 + bob, 2, 3.4, "a").rect(53, 21 + bob, 2, 2, "7").px(52, 25 + bob, "d");
  body.ellipse(62, 27 + bob, 1.6, 1.4, "a").px(62, 26 + bob, "4");
  if (open) body.ellipse(58, 32.4 + bob, 1.8, 1.6, "h").px(58, 33 + bob, "k");
  else body.line(55, 31 + bob, 57, 32 + bob, "c").line(57, 32 + bob, 60, 31 + bob, "c");
  // The scarf, and the arm that rests on the knee
  body.ball(43, 37 + bob * 0.5, 10.4, 3.8, "yzzA").line(36, 36, 48, 38, "A");
  body.line(42, 43, 49, 49, "m", 6).line(41, 42, 49, 48, "n", 5).line(41, 41, 48, 46, "o", 2).ellipse(51, 50, 2.6, 2.2, "n").px(51, 49, "o");
  p.paste(body.outline("a").image, 0, 0);
  return p.image;
});

/** Flowers that nod: their two frames lean to each side. */
defineSprite("screen_flower", {
  size: [9, 13],
  frames: Object.fromEntries(["k7", "p7", "MK", "Gp", "Qp"].flatMap(([petal, heart], i) => [0, 1].map((side) => [`f${i}${side}`, (p) => {
    const x = side ? 5 : 3;
    p.line(4, 12, x, 5, "u").px(5, 9, "v").px(3, 10, "v");
    p.rect(x - 1, 1, 3, 5, petal).rect(x - 2, 2, 5, 3, petal).px(x, 3, heart);
  }]))),
});

defineSprite("screen_clef", {
  frames: {
    idle: `
      .0000000.
      0oq0o0qo0
      0pppqppo0
      .0poopo0.
      ..00p00..
      ...0p00..
      ...0pqo0.
      ...0o000.
      ...0000..`,
  },
});

defineSprite("screen_copy", {
  frames: {
    idle: `
      .666666..
      .6....6..
      .6.777777
      .6.7GGGG7
      .6.7GGGG7
      .666GGGG7
      ...7GGGG7
      ...777777`,
  },
});
defineSprite("screen_erase", {
  frames: {
    idle: `
      ...kkk...
      .kkkkkkk.
      .........
      .jljjjlj.
      .jljjjlj.
      .jljjjlj.
      .jljjjlj.
      ..jjjjj..`,
  },
});
defineSprite("screen_bell", {
  frames: {
    left: `
      ...00....
      ..0pp0...
      .0qppo0..
      .0qppo0..
      0qpppoo0.
      0qpppoo0.
      0000000..
      .0op0....
      ..00.....`,
    right: `
      ....00...
      ...0pp0..
      ..0qppo0.
      ..0qppo0.
      .0qpppoo0
      .0qpppoo0
      ..0000000
      ....0po0.
      .....00..`,
  },
  anims: { idle: { frames: ["left", "right"], rate: 9 } },
});
defineSprite("screen_heart", {
  frames: {
    full: `
      lk.kj
      kkkkj
      .kkj.
      ..j..`,
    half: `
      lk.33
      kkk33
      .kk3.
      ..3..`,
    empty: `
      33.33
      33333
      .333.
      ..3..`,
  },
});
defineSprite("screen_hand", {
  frames: {
    idle: `
      0000.....
      0qpp00...
      0pppoo00.
      0ppooooo0
      0poooo00.
      0ooo00...
      0000.....`,
  },
});

