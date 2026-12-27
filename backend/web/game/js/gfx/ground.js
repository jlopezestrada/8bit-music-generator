// The textures of the ground outdoors. Each one is painted tile by tile from noise and small
// stamps that depend on the place in the world, so that no tile repeats and none has a border.

import { C } from "./palette.js";
import { hash2 } from "../core/rng.js";
import { G } from "../world/tiles.js";

const nums = (chars) => Uint8Array.from([...chars].map((char) => C[char]));

// Noise. Tables of 256 x 256 that wrap around, built when they are first needed.

const SIDE = 256;
/** Where the value of a pixel of the world is in one of these tables. */
export const at256 = (x, y) => ((y & 255) << 8) | (x & 255);

/** A function that builds its value the first time that it is called. */
const once = (build) => {
  let value;
  return () => (value ??= build());
};

/** Smooth noise from -1 to 1, with a bump every so many pixels. */
function smooth(cell, salt) {
  const count = SIDE / cell;
  const out = new Float32Array(SIDE * SIDE);
  const point = (x, y) => hash2(x % count, y % count, salt) * 2 - 1;
  const ease = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < SIDE; y++) {
    const j = Math.floor(y / cell), v = ease((y / cell) % 1);
    for (let i = 0; i < count; i++) {
      const a = point(i, j), b = point(i + 1, j), c = point(i, j + 1), d = point(i + 1, j + 1);
      const left = a + (c - a) * v, right = b + (d - b) * v;
      for (let k = 0; k < cell; k++) out[y * SIDE + i * cell + k] = left + (right - left) * ease(k / cell);
    }
  }
  return out;
}

export const noise = {
  fine: once(() => smooth(4, 11)),
  edgeX: once(() => mix(smooth(8, 21), 0.65, smooth(4, 22), 0.5)),
  edgeY: once(() => mix(smooth(8, 23), 0.65, smooth(4, 24), 0.5)),
  mid: once(() => smooth(16, 31)),
  patch: once(() => mix(smooth(64, 41), 0.6, smooth(32, 42), 0.6)),
  patch2: once(() => mix(smooth(64, 43), 0.5, smooth(32, 44), 0.7)),
};

function mix(a, weightA, b, weightB) {
  return a.map((value, i) => value * weightA + b[i] * weightB);
}

/**
 * Irregular cells, such as stones: calls paint for each pixel with the distance to the border
 * of its cell, the place in the cell from -0.5 to 0.5 or so, and a random number of the cell.
 * jitter is how far the cells are from a regular grid, and shift how far each second row moves.
 */
function cells(columns, rows, { salt, jitter, shift = 0.5 }, paint) {
  const cw = SIDE / columns, ch = SIDE / rows;
  const points = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const x = i + 0.5 + (j & 1) * shift + (hash2(i, j, salt) - 0.5) * jitter, y = j + 0.5 + (hash2(i, j, salt + 1) - 0.5) * jitter;
      points.push([x * cw, y * ch, hash2(i, j, salt + 4)]);
    }
  }
  const near = new Float32Array(3); // dx, dy and seed of the closest point
  const ratio = cw / ch;
  for (let y = 0; y < SIDE; y++) {
    const j0 = Math.floor(y / ch);
    for (let x = 0; x < SIDE; x++) {
      const i0 = Math.floor(x / cw);
      let best = 1e9, second = 1e9;
      for (let j = j0 - 1; j <= j0 + 1; j++) {
        const wrapJ = (j + rows) % rows, offY = (j - wrapJ) * ch;
        for (let i = i0 - 2; i <= i0 + 1; i++) {
          const wrapI = (i + columns) % columns;
          const point = points[wrapJ * columns + wrapI];
          const dx = x + 0.5 - point[0] - (i - wrapI) * cw, dy = (y + 0.5 - point[1] - offY) * ratio;
          const d = dx * dx + dy * dy;
          if (d < best) {
            second = best;
            best = d;
            near[0] = dx; near[1] = dy / ratio; near[2] = point[2];
          } else if (d < second) second = d;
        }
      }
      paint(x, y, Math.sqrt(second) - Math.sqrt(best), near[0] / cw, near[1] / ch, near[2]);
    }
  }
}

/** The tones of a wall of rock, from -2 (crack) to 2 (edge in the light), plus 2. */
export const rockFace = once(() => {
  const out = new Uint8Array(SIDE * SIDE);
  cells(26, 19, { salt: 51, jitter: 0.75 }, (x, y, edge, dx, dy, seed) => {
    const light = -dx * 1.1 - dy * 1.5 + (seed - 0.5) * 0.5;
    out[y * SIDE + x] = edge < 1.1 ? (dy < -0.1 ? 2 : 0) : light > 0.45 ? 4 : light > 0.05 ? 3 : light > -0.45 ? 2 : 1;
  });
  return out;
});

/** The same for the top of a mass of rock, seen from above: calmer, with few cracks. */
const rockTop = once(() => {
  const out = new Uint8Array(SIDE * SIDE);
  const gate = noise.patch2();
  cells(13, 15, { salt: 61, jitter: 0.9 }, (x, y, edge, dx, dy) => {
    const open = gate[y * SIDE + x] > 0.1;
    out[y * SIDE + x] = edge < 1.2 && open ? (dx + dy > 0 ? 2 : 4) : 3;
  });
  return out;
});

/** Round stones: 0 is the joint, 1 dark edge, 2 stone, 3 light edge, and 4 is added for lighter ones. */
const cobbles = once(() => {
  const out = new Uint8Array(SIDE * SIDE);
  cells(32, 37, { salt: 71, jitter: 0.45 }, (x, y, edge, dx, dy, seed) => {
    const light = -dx * 0.8 - dy;
    const tone = edge < 1.25 ? 0 : light > 0.32 ? 3 : light < -0.3 ? 1 : 2;
    out[y * SIDE + x] = tone && seed > 0.7 ? tone + 4 : tone;
  });
  return out;
});

/** Broken plates: 0 is the crack, and 1 to 3 the plate from dark to light. */
const slabs = once(() => {
  const out = new Uint8Array(SIDE * SIDE);
  cells(19, 23, { salt: 81, jitter: 0.85 }, (x, y, edge, dx, dy) => {
    out[y * SIDE + x] = edge < 1.3 ? 0 : -dx - dy > 0.35 ? 3 : -dx - dy < -0.4 ? 1 : 2;
  });
  return out;
});

// Colours of each theme. Each ramp goes: deep, dark, base, light, spark. Other names than those of
// the grounds: under (patches in the paths), rock (cliffs), top (their top, if it is not of rock), rim
// (its outline), turf (what hangs over their edge), glow (in their cracks) and bank (of the water).

const LOOKS = {
  meadow: {
    grass: "tuvwq", path: "cd89g", sand: "d89g7", soil: "bcdef", mud: "abcde", cobble: "u4567", plaza: "45677",
    rock: "bcdef", turf: "tuvw", bank: "bcde", water: "DEFG7", shallow: "FGGH7", under: "e",
  },
  wood: {
    grass: "rstuv", path: "bcdef", sand: "cd89g", soil: "abcde", mud: "abcde", cobble: "s3456", plaza: "34567",
    rock: "12345", turf: "rstu", bank: "abcd", water: "xyzAB", shallow: "yzABH", under: "S",
  },
  coast: {
    grass: "tuvwq", path: "de89g", sand: "d89g7", soil: "bcdef", mud: "abcde", cobble: "89g77", plaza: "89g77",
    rock: "cSTUV", bank: "cd89", water: "yzAB7", shallow: "ABBH7", under: "e",
  },
  mire: {
    grass: "WXYZ9", path: "XYZ9g", sand: "YZ9gg", soil: "abcde", mud: "IIJKL", cobble: "W345Z", plaza: "23456",
    rock: "0I234", turf: "WXYZ", bank: "0WRX", water: "rstuv", shallow: "WXYZ9", under: "9",
  },
  highland: {
    grass: "uvwq7", path: "d89g7", sand: "d89g7", soil: "bcdef", mud: "abcde", cobble: "v5677", plaza: "45677",
    rock: "34567", turf: "tuvw", bank: "3456", water: "DEFG7", shallow: "FGGH7", under: "9",
  },
  frost: {
    grass: "stuAH", path: "34567", sand: "45677", soil: "RS456", mud: "23456", cobble: "45677", plaza: "FGH77",
    rock: "3FGGH", top: "FFGH7", rim: "F", turf: "FGH7", bank: "DFGH", water: "CDEFH", shallow: "EFGH7", under: "5",
  },
  dune: {
    grass: "XYZ9g", path: "cd89g", sand: "def9g", soil: "bcdef", mud: "abcde", cobble: "de9gg", plaza: "de9g7",
    rock: "bmnTU", bank: "bmde", water: "yzAB7", shallow: "ABBH7", under: "e",
  },
  cinder: {
    grass: "01WXn", path: "1aRST", sand: "aRSTU", soil: "01abc", mud: "01abc", cobble: "12345", plaza: "12345",
    rock: "0ahRS", glow: "jn", bank: "0ahR", water: "Cxyz5", shallow: "xyzA6", under: "3",
  },
  city: {
    grass: "stuvw", path: "cd89g", sand: "d89g7", soil: "bcdef", mud: "abcde", cobble: "99ggV", plaza: "45677",
    rock: "23456", bank: "2345", water: "DEFG7", shallow: "FGGH7", under: "9",
  },
  // Indoors, only what gfx/walls.js does not draw.
  cave: { rock: "abcd8", bank: "abcd" },
  oak: { rock: "abcde", bank: "abcd" },
  tide: { rock: "0xyzA", bank: "0xyz", water: "CDEFG", shallow: "zAABH" },
  mill: { rock: "bcde9", bank: "bcde", water: "yzAB7", shallow: "zABH7" },
  cathedral: { rock: "DEFGH", bank: "DEFG", water: "CDEFH", shallow: "EFGH7" },
  tomb: { rock: "bcd8f", bank: "bcd8", water: "xyzAB", shallow: "zABH7", path: "cde89" },
  forge: { rock: "01234", bank: "0123" },
  opera: { rock: "0IJKL", bank: "0IJK", water: "CDEFG" },
  manor: { rock: "0aRST", bank: "0aRS", water: "rstuv", shallow: "tuuvw", mud: "IIJKL" },
  tower: { rock: "0CDEF", bank: "0CDE", water: "xyzAB" },
};
// What the themes above do not say.
const DEFAULTS = {
  grass: "rstuv", path: "cd89g", sand: "d89g7", soil: "abcde", mud: "abcde", cobble: "23456", plaza: "34567",
  rock: "12345", bank: "0123", water: "CDEFG", shallow: "EFFG7", under: "4",
  snow: "FGH77", ash: "12345", ice: "EFGH7", frozen: "EFGH7", crust: "01234", lava: "ijnop", quicksand: "cde8f", wood: "bcdef",
};

const looks = new Map();

/** The colours of a theme: ramps of numbers by the name of the ground, and of the rock. */
export function lookOf(theme) {
  let look = looks.get(theme);
  if (!look) {
    look = { theme };
    for (const [name, ramp] of Object.entries({ ...DEFAULTS, ...LOOKS[theme] })) look[name] = nums(ramp);
    looks.set(theme, look);
  }
  return look;
}

// Stamps. Digits are tones of the ramp: 0 deep, 1 dark, 2 base, 3 light, 4 spark. Letters, and
// digits from 5 on, are colours of the palette.

function stamps(...texts) {
  return texts.map((text) => {
    const rows = text.split("/");
    const points = [];
    rows.forEach((row, y) => [...row].forEach((char, x) => { if (char !== ".") points.push(x, y, char.charCodeAt(0) - 48); }));
    return Int8Array.from(points);
  });
}

const TUFTS = stamps(
  "3...3/13.31/.131./..1..", ".3.../.13.3/1.131/.111.", "..3/3.1/131/.1.", "3..3./1331./.11..",
  "3../.13/.1.", ".3./31./1..", "3.3/1.1", "1.1/.1.", ".3.3/3131/.11.", "3/1", "1.../.1.1/..1.",
);
const PEBBLES = stamps("33/21", ".33./3221/.11.", "3/1", "332/211", "33./321/.11", "1", "3.1", ".3/31");
const LEAVES = stamps("e./.d", ".e/d.", "ed", "f./e.");
const TWIGS = stamps("11..../..111.", "..11/11..", "1.1/.1.");
const BLOOMS = stamps("7.7/.p./7.7", "p", "7", "p.p", ".7./7.7");
const SHELLS = stamps(".77./7PP7/.PP.", ".o./ooo/o.o", "7./67");

/**
 * Put stamps at random on a tile. pick gets a random number and the density of the place, and
 * returns a stamp or null. ramp turns its digits into colours.
 */
function scatter(out, wx, wy, cell, salt, pick, ramp) {
  for (let j = Math.floor((wy - 8) / cell); j * cell < wy + 16; j++) {
    for (let i = Math.floor((wx - 8) / cell); i * cell < wx + 16; i++) {
      const seed = hash2(i, j, salt);
      const px = i * cell + Math.floor(hash2(i, j, salt + 1) * cell), py = j * cell + Math.floor(hash2(i, j, salt + 2) * cell);
      const stamp = pick(seed, px, py);
      if (!stamp) continue;
      for (let k = 0; k < stamp.length; k += 3) {
        const x = px + stamp[k] - wx, y = py + stamp[k + 1] - wy;
        if (x >= 0 && y >= 0 && x < 16 && y < 16) out[y * 16 + x] = stamp[k + 2] < 5 ? ramp[stamp[k + 2]] : C[String.fromCharCode(stamp[k + 2] + 48)];
      }
    }
  }
}

const some = (list, seed) => list[Math.floor(seed * 9973) % list.length];

/** Paint each pixel of a tile. pick gets its place in the tables of noise and in the world. */
function each(out, wx, wy, pick) {
  for (let i = 0; i < 256; i++) {
    const x = wx + (i & 15), y = wy + (i >> 4);
    out[i] = pick(at256(x, y), x, y);
  }
}

/** What is left of a division, also below zero, from 0 to 1. */
const part = (value, size) => (((value / size) % 1) + 1) % 1;

// Each texture fills out, a list of 16 x 16 colours, for the tile whose corner is at wx, wy.

const TEXTURES = {
  grass(out, look, wx, wy) {
    const ramp = look.grass, patch = noise.patch();
    out.fill(ramp[2]);
    scatter(out, wx, wy, 9, 101, (seed, x, y) => {
      const lush = 0.22 + patch[at256(x, y)] * 0.45;
      return seed < lush ? some(TUFTS, seed) : null;
    }, ramp);
    if (look.theme === "meadow") scatter(out, wx, wy, 36, 115, (seed) => (seed < 0.4 ? some(BLOOMS, seed) : null), ramp);
    if (look.theme === "wood") scatter(out, wx, wy, 26, 111, (seed) => (seed < 0.4 ? some(LEAVES, seed) : null), ramp);
  },
  sand(out, look, wx, wy) {
    const ramp = look.sand, wide = noise.patch(), fine = noise.edgeX(), gate = noise.patch2();
    each(out, wx, wy, (i, x, y) => (gate[i] > -0.05 && part(y + wide[i] * 14 + fine[i] * 1.5 + x * 0.06, 7) < 0.16 ? ramp[3] : ramp[2]));
    scatter(out, wx, wy, 14, 121, (seed) => (seed < 0.3 ? some(PEBBLES, seed) : null), [0, ramp[1], ramp[1], ramp[3], ramp[4]]);
    if (look.theme === "coast") scatter(out, wx, wy, 60, 131, (seed) => (seed < 0.5 ? some(SHELLS, seed) : null), ramp);
  },
  path(out, look, wx, wy) {
    const ramp = look.path, patch = noise.mid(), fine = noise.fine();
    each(out, wx, wy, (i) => (patch[i] + fine[i] * 0.35 > 0.42 ? look.under[0] : ramp[2]));
    scatter(out, wx, wy, 8, 141, (seed) => (seed < 0.24 ? some(PEBBLES, seed) : null), ramp);
  },
  snow(out, look, wx, wy) {
    const wide = noise.patch(), fine = noise.edgeX();
    const [, shade, soft, white] = look.snow;
    each(out, wx, wy, (i, x, y) => (part(y + wide[i] * 22 + fine[i] * 1.2, 19) < 0.09 + wide[i] * 0.12 ? soft : white));
    scatter(out, wx, wy, 13, 151, (seed) => (seed < 0.12 ? some(PEBBLES, seed) : null), [shade, shade, soft, soft, white]);
  },
  ash(out, look, wx, wy) {
    const ramp = look.ash, patch = noise.mid(), fine = noise.fine();
    each(out, wx, wy, (i) => (patch[i] + fine[i] * 0.4 > 0.8 ? ramp[1] : ramp[2]));
    scatter(out, wx, wy, 10, 161, (seed) => (seed < 0.25 ? some(PEBBLES, seed) : null), ramp);
  },
  soil(out, look, wx, wy) {
    const ramp = look.soil, fine = noise.edgeX(), lumps = noise.fine();
    each(out, wx, wy, (i, x, y) => {
      const row = (y + Math.round(fine[i] * 1.2)) & 7;
      if (row === 0) return lumps[i] > -0.1 ? ramp[3] : ramp[2];
      return row < 4 || (row === 4 && lumps[i] > 0.2) ? ramp[2] : ramp[1];
    });
  },
  cobble(out, look, wx, wy) {
    const ramp = look.cobble, stones = cobbles();
    const tones = [ramp[0], ramp[1], ramp[2], ramp[3], ramp[0], ramp[2], ramp[3], ramp[3]];
    each(out, wx, wy, (i) => tones[stones[i]]);
  },
  plaza(out, look, wx, wy) {
    const ramp = look.plaza;
    const seed = hash2(wx, wy, 171);
    out.fill(ramp[2]);
    for (let i = 0; i < 16; i++) {
      out[i] = out[i * 16] = ramp[3];
      out[15 * 16 + i] = out[i * 16 + 15] = ramp[1];
    }
    if (seed < 0.3) scatter(out, wx, wy, 16, 173, () => some(TWIGS, seed), ramp);
  },
  // The Frost Chime turns water into frozen, and lava into crust.
  frozen(out, look, wx, wy) {
    const cracks = rockTop();
    TEXTURES.ice(out, look, wx, wy);
    each(out, wx, wy, (i, x, y) => (cracks[i] === 4 ? look.frozen[4] : out[(y - wy) * 16 + x - wx]));
  },
  crust(out, look, wx, wy) {
    const plates = slabs(), heat = noise.mid();
    each(out, wx, wy, (i) => (plates[i] ? look.crust[plates[i]] : heat[i] > 0.1 ? C.n : C.i));
  },
  ice(out, look, wx, wy) {
    const ramp = look.ice, wide = noise.patch(), fine = noise.edgeX();
    each(out, wx, wy, (i, x, y) => {
      const slant = part(x + y + fine[i] * 0.8, 37);
      return wide[i] > -0.1 && (slant < 0.08 || (slant > 0.16 && slant < 0.2)) ? ramp[3] : ramp[2];
    });
  },
};

const PAINTERS = [];
for (const [name, paint] of Object.entries(TEXTURES)) PAINTERS[G[name]] = paint;

/** The same for the top of a cliff: bare rock with some stones, and some grass where there is any. */
export function paintRock(out, look, wx, wy) {
  const ramp = look.top ?? look.rock, cracks = rockTop(), patch = noise.patch();
  each(out, wx, wy, (i) => ramp[cracks[i]]);
  const stone = [ramp[1], ramp[1], ramp[2], ramp[4], ramp[4]];
  scatter(out, wx, wy, 11, 181, (seed, x, y) => (seed < 0.16 - patch[at256(x, y)] * 0.1 ? some(PEBBLES, seed) : null), stone);
  if (look.turf) scatter(out, wx, wy, 13, 191, (seed, x, y) => (seed < patch[at256(x, y)] * 0.5 ? some(TUFTS, seed) : null), [look.turf[0], look.turf[1], look.turf[1], look.turf[2], look.turf[3]]);
}

/** Fill a list of 16 x 16 colours with the ground of the tile whose corner is at wx, wy. */
export function paintGround(out, kind, look, wx, wy) {
  (PAINTERS[kind] ?? TEXTURES.path)(out, look, wx, wy);
}

// What flows: water, lava and mud. A pattern of 128 x 128 numbers from 0 to 7 moves slowly, and a
// table gives the colour of each number for each zone: 0 to 15 is the distance to the shore in
// pixels, 16 is near it, 17 further in and 18 deep.

const POND = 128;

const TURN = Float32Array.from({ length: 256 }, (_, i) => Math.sin((i / 128) * Math.PI));

/**
 * Frames of a surface that moves: paint gets its height, from -1 to 1, and gives the number.
 * Each swell is [waves across, waves down, height, turns in all the frames]. They are whole
 * numbers, so the pattern goes on at its borders and the last frame leads to the first.
 */
function surface(frames, swells, paint) {
  const heights = new Float32Array(POND * POND);
  return Array.from({ length: frames }, (_, frame) => {
    heights.fill(0);
    for (const [across, down, size, turns] of swells) {
      const start = Math.round((frame / frames) * turns * 256) + across * 71 + down * 29;
      for (let y = 0, at = 0; y < POND; y++) {
        for (let x = 0, turn = start + down * y * 2; x < POND; x++, at++, turn += across * 2) heights[at] += TURN[turn & 255] * size;
      }
    }
    const out = new Uint8Array(POND * POND);
    for (let at = 0; at < out.length; at++) out[at] = paint(heights[at], heights[(at - POND) & (POND * POND - 1)], at & 127, at >> 7);
    return out;
  });
}

/** Put small things that live for some frames at steady places of a pattern. */
function sprinkle(patterns, count, salt, shapes) {
  patterns.forEach((out, frame) => {
    for (let k = 0; k < count; k++) {
      const shape = shapes[(frame + Math.floor(hash2(k, 3, salt) * patterns.length)) % patterns.length];
      if (!shape) continue;
      const cx = Math.floor(hash2(k, 1, salt) * POND), cy = Math.floor(hash2(k, 2, salt) * POND);
      shape.split("/").forEach((row, y) => [...row].forEach((char, x) => {
        const at = ((cy + y) & 127) * POND + ((cx + x) & 127);
        if (char !== ".") out[at] = (out[at] & 4) | Number(char);
      }));
    }
  });
  return patterns;
}

// 0 is still water, 1 a light ripple, 2 a dark one, 3 a glint, and 4 is added in gaps of the foam.
const waves = once(() => {
  const gaps = noise.edgeX(), gate = noise.mid();
  const swells = [[2, 7, 0.32, 1], [-3, 9, 0.3, 1], [1, 12, 0.22, -1], [5, 5, 0.2, 1], [-4, 14, 0.2, -1], [7, 3, 0.12, 2]];
  const patterns = surface(12, swells, (h, above, x, y) => {
    const open = gate[at256(x * 2, y * 2 + 5)] > -0.4;
    const ripple = open && h > 0.5 && above <= 0.58 ? 1 : 0;
    return ripple | (gaps[at256(x * 2, y * 2 + 90)] > 0.15 ? 4 : 0);
  });
  return sprinkle(patterns, 14, 201, ["3", ".3./333/.3.", ".3./3.3/.3.", ""]);
});

const holes = new WeakMap();

/** The place in a square of 4 x 4 tiles where its quicksand sinks, in pixels, or null. */
function holeIn(map, i, j) {
  if (!holes.has(map)) holes.set(map, new Map());
  const known = holes.get(map), key = j * 4096 + i;
  if (known.has(key)) return known.get(key);
  let best = 0, hole = null;
  for (let ty = j * 4; ty < j * 4 + 4; ty++) {
    for (let tx = i * 4; tx < i * 4 + 4; tx++) {
      if (!map.inside(tx, ty) || map.ground(tx, ty) !== G.quicksand) continue;
      let score = 1 + hash2(tx, ty, 261);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) if (map.ground(tx + dx, ty + dy) === G.quicksand) score += 1;
      if (score > best) {
        best = score;
        hole = [tx * 16 + 8, ty * 16 + 8];
      }
    }
  }
  if (best < 4) hole = null;
  known.set(key, hole);
  return hole;
}

const FLUID = {
  water: {
    frames: waves, rate: 10,
    table(table, look, tick) {
      const [deep, base, light, glint, foam] = look.water;
      const zones = [[light, glint, base, foam], [base, light, base, glint], [deep, base, deep, light]];
      const wave = 9 - (Math.floor(tick / 8) % 24) * 0.5;
      for (let zone = 0; zone < 19; zone++) {
        for (let p = 0; p < 8; p++) {
          const gap = p & 4;
          let colour = zones[Math.max(0, zone - 16)][p & 3];
          if (zone === 0) colour = gap && wave > 2 ? glint : foam;
          else if (zone === 1 && !gap) colour = glint;
          if (zone < 9 && zone === Math.round(wave) && !gap) colour = zone < 4 ? foam : glint;
          table[(zone << 3) | p] = colour;
        }
      }
    },
  },
  shallow: {
    frames: waves, rate: 12,
    table(table, look) {
      const [bottom, base, , glint, foam] = look.shallow;
      for (let zone = 0; zone < 20; zone++) {
        for (let p = 0; p < 8; p++) table[(zone << 3) | p] = zone === 0 && !(p & 4) ? foam : p & 1 ? glint : zone === 19 ? bottom : base;
      }
    },
    /** Zone 19 is the ripples of the sand below the water. */
    zone(x, y, map, zone) {
      const i = at256(x, y);
      const ripple = part(y + noise.patch()[i] * 12 + noise.edgeX()[i] * 2, 6);
      return zone > 2 && ripple < 0.2 && noise.mid()[at256(x + 40, y)] > 0.1 ? 19 : zone;
    },
  },
  lava: {
    // 0 is lava, 1 and 3 where it is hotter, 2 and 6 where it gets a crust.
    frames: once(() => {
      const swells = [[1, 3, 0.4, 1], [-2, 4, 0.35, -1], [4, 1, 0.3, 1], [3, 6, 0.2, 1], [-5, 5, 0.15, -1]];
      const patterns = surface(32, swells, (h) => (h > 0.78 ? 3 : h > 0.42 ? 1 : h < -0.72 ? 6 : h < -0.45 ? 2 : 0));
      return sprinkle(patterns, 12, 231, [".33./3113/3003/.33.", ".3333./311113/310003/300003/.3333.", "3..3.3/......./3.....3", "3...3"]);
    }), rate: 10,
    table(table, look) {
      const [dark, red, base, light, spark] = look.lava;
      const tones = [base, light, red, spark, base, light, dark, spark];
      for (let zone = 0; zone < 19; zone++) for (let p = 0; p < 8; p++) table[(zone << 3) | p] = zone === 0 ? spark : zone === 1 && p === 0 ? light : tones[p];
    },
  },
  mud: {
    frames: once(() => {
      const gate = noise.mid();
      const patterns = surface(12, [[1, 5, 0.4, 1], [-2, 7, 0.35, -1], [3, 4, 0.3, 1], [-4, 8, 0.2, 0]], (h, above, x, y) => {
        const open = gate[at256(x * 2 + 60, y * 2)] > -0.3;
        return open && h > 0.45 && above <= 0.5 ? 1 : open && h < -0.55 ? 2 : 0;
      });
      return sprinkle(patterns, 16, 241, [".11./1002/1002/.22.", ".111./13002/10002/10002/.222.", ".1.1./1..../....2/2..../.2.2.", ""]);
    }), rate: 14,
    table(table, look) {
      const [deep, dark, base, light, spark] = look.mud;
      for (let zone = 0; zone < 19; zone++) for (let p = 0; p < 8; p++) table[(zone << 3) | p] = zone === 0 ? deep : [base, light, dark, spark][p & 3];
    },
  },
  quicksand: {
    frames: once(() => [new Uint8Array(POND * POND)]), rate: 16,
    table(table, look, tick) {
      const [deep, dark, base, light] = look.quicksand;
      for (let zone = 0; zone < 48; zone++) {
        const turn = (zone + Math.floor(tick / 7)) % 48;
        table.fill(turn % 24 < 6 ? light : turn % 24 < 8 ? dark : base, zone * 8, zone * 8 + 8);
      }
      table.fill(deep, 48 * 8, 49 * 8);
    },
    /** Rings around the closest hole that the sand sinks into, which turn into a spiral near it. */
    zone(x, y, map) {
      const tile = (value) => Math.floor(value / 64);
      let best = 1e9, bx = 0, by = 0;
      for (let j = tile(y) - 1; j <= tile(y) + 1; j++) {
        for (let i = tile(x) - 1; i <= tile(x) + 1; i++) {
          const hole = holeIn(map, i, j);
          if (!hole) continue;
          const dx = x - hole[0], dy = (y - hole[1]) * 1.5, d = dx * dx + dy * dy;
          if (d < best) { best = d; bx = dx; by = dy; }
        }
      }
      if (best === 1e9) by = y; // too small to have a hole
      const far = best === 1e9 ? y : Math.sqrt(best);
      if (far < 3) return 48;
      const turn = far + (Math.atan2(by, bx) / Math.PI) * 6 * Math.max(0, 1 - far / 40) + noise.edgeX()[at256(x, y)] * 1.5;
      return ((Math.floor(turn * 2) % 48) + 48) % 48;
    },
  },
};

export const FLUIDS = Object.keys(FLUID).map((name) => G[name]);
const styles = new Map();

/** How to paint the pixels of something that flows. Call update before using table and pattern. */
export function fluidStyle(kind, theme) {
  const key = `${kind}:${theme}`;
  let style = styles.get(key);
  if (!style) {
    const fluid = Object.entries(FLUID).find(([name]) => G[name] === kind)[1];
    const look = lookOf(theme);
    const frames = fluid.frames();
    style = {
      kind, zone: fluid.zone, table: new Uint8Array(512), pattern: null, tick: -1,
      update(tick) {
        if (tick === this.tick) return;
        this.tick = tick;
        this.pattern = frames[Math.floor(tick / fluid.rate) % frames.length];
        fluid.table(this.table, look, tick);
      },
    };
    styles.set(key, style);
  }
  return style;
}

/** Build all the tables now, not when each one is first needed. */
export function prepareTables() {
  for (const table of [...Object.values(noise), rockFace, rockTop, cobbles, slabs, ...Object.values(FLUID).map((fluid) => fluid.frames)]) table();
}
