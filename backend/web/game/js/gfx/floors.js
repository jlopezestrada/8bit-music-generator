// The floors of houses, caves and dungeons.

import { C, DARKER } from "./palette.js";
import { Image, Painter } from "./image.js";
import { hash2 } from "../core/rng.js";
import { G, V, GROUNDS } from "../world/tiles.js";

const SIZE = 16;
export const REPEAT = 256; // the texture of a floor starts again after this many pixels, or 16 tiles

const cache = new Map();

/** Make a picture only the first time that it is asked for. */
export function cached(key, make) {
  let image = cache.get(key);
  if (!image) cache.set(key, (image = make()));
  return image;
}

export function isWall(map, tx, ty) {
  const over = map.over(tx, ty);
  return over === V.wall || over === V.crack;
}

// ---- Textures. They are functions of u and v, pixels from 0 to 255 that repeat without a seam.

const mod = (value, size) => ((value % size) + size) % size;

/** Soft noise from 0 to 1, with spots about as large as cell, which must divide 256. */
function noise(u, v, cell, seed) {
  const n = REPEAT / cell;
  const x = Math.floor(u / cell), y = Math.floor(v / cell);
  const fx = smooth(u / cell - x), fy = smooth(v / cell - y);
  const at = (i, j) => hash2(mod(i, n), mod(j, n), seed);
  const top = at(x, y) + (at(x + 1, y) - at(x, y)) * fx;
  const low = at(x, y + 1) + (at(x + 1, y + 1) - at(x, y + 1)) * fx;
  return top + (low - top) * fy;
}

const smooth = (t) => t * t * (3 - 2 * t);

/**
 * Rounded stones that fit together. Gives { edge, dx, dy, id }: how far the pixel is from
 * the border of its stone, where it is from its middle, and the number of the stone.
 */
export function stones(u, v, cell, seed, size = REPEAT) {
  const n = size / cell;
  const x = Math.floor(u / cell), y = Math.floor(v / cell);
  let best = { d: 1e9 }, second = 1e9;
  for (let j = y - 1; j <= y + 1; j++) {
    for (let i = x - 1; i <= x + 1; i++) {
      const a = mod(i, n), b = mod(j, n);
      const cx = (i + 0.5 + (hash2(a, b, seed) - 0.5) * 0.7 + (mod(b, 2) ? 0.25 : -0.25)) * cell;
      const cy = (j + 0.5 + (hash2(a, b, seed + 1) - 0.5) * 0.5) * cell;
      const d = Math.hypot(u + 0.5 - cx, (v + 0.5 - cy) * 1.15);
      if (d < best.d) {
        second = best.d;
        best = { d, dx: u + 0.5 - cx, dy: v + 0.5 - cy, id: b * n + a };
      } else if (d < second) second = d;
    }
  }
  return { edge: second - best.d, dx: best.dx, dy: best.dy, id: best.id };
}

/** Rows of planks. Gives the colour of a pixel. inks: [joint, base, grain, light, second base]. */
function planks(u, v, [joint, base, grain, light, other = base], { height = 8, seed = 1, length = 32 } = {}) {
  const row = Math.floor(v / height), y = v % height;
  const start = Math.floor(hash2(row, 0, seed) * 4) * 8 + (row & 1) * 12;
  const along = mod(u - start, REPEAT), x = along % length, id = Math.floor(along / length);
  if (y === height - 1 || x === 0) return joint;
  const wide = hash2(row, id, seed + 1);
  if ((x === 2 || x === length - 2) && y === Math.floor(height / 2)) return joint;
  if (y === 0) return light;
  // The grain is a few long thin lines.
  const line = hash2(row * height + y, id, seed + 2);
  const from = Math.floor(line * 97) % (length - 12) + 3, long = 5 + (Math.floor(line * 977) % 9);
  if (line < 0.42 && x >= from && x < from + long) return grain;
  return wide < 0.4 ? other : base;
}

// Slabs of several sizes that fill 64 x 64 pixels. Each one is [x, y, w, h].
const PAVING = [
  [0, 0, 32, 16], [32, 0, 16, 16], [48, 0, 16, 32], [0, 16, 16, 16], [16, 16, 32, 32],
  [0, 32, 16, 32], [48, 32, 16, 16], [48, 48, 16, 16], [16, 48, 32, 16],
];

/** Slabs of several sizes. Gives { x, y, w, h, id }: the place of a pixel in its slab. */
function paving(u, v) {
  const i = Math.floor(u / 64), j = Math.floor(v / 64), turn = Math.floor(hash2(i, j, 206) * 4);
  const a = u % 64, b = v % 64;
  // Some blocks are mirrored, so that nobody sees that they are the same.
  const fit = PAVING.map(([x, y, w, h]) => [turn & 1 ? 64 - x - w : x, turn & 2 ? 64 - y - h : y, w, h]);
  const id = fit.findIndex(([x, y, w, h]) => a >= x && b >= y && a < x + w && b < y + h);
  const [x, y, w, h] = fit[id];
  return { x: a - x, y: b - y, w, h, id: id + 9 * (i + 4 * j) };
}

/** One slab with a joint on its right and bottom sides, and light on the others. */
function slab({ x, y, w, h }, [joint, base, light]) {
  if (x === w - 1 || y === h - 1) return joint;
  // Worn corners
  if ((x === 0 || x === w - 2) && (y === 0 || y === h - 2)) return joint;
  return y === 0 || x === 0 ? light : base;
}

const bricks = (u, v, w, h) => {
  const row = Math.floor(v / h), shift = u + (row & 1) * (w / 2);
  return { x: shift % w, y: v % h, w, h, id: row * 8 + (Math.floor(shift / w) % (REPEAT / w)) };
};

const squares = (u, v, size) => ({ x: u % size, y: v % size, w: size, h: size, id: (Math.floor(u / size) + Math.floor(v / size)) & 1 });

/**
 * Puddles with soft shapes, one in some of the squares of a grid. Gives how far inside of one a
 * pixel is: 1 in its middle, 0 at its edge, and less outside.
 */
function puddle(u, v, cell, chance, seed) {
  const n = REPEAT / cell;
  const x = Math.floor(u / cell), y = Math.floor(v / cell);
  let best = -9;
  for (let j = y - 1; j <= y + 1; j++) {
    for (let i = x - 1; i <= x + 1; i++) {
      const at = (salt) => hash2(mod(i, n), mod(j, n), seed * 10 + salt);
      if (at(0) > chance) continue;
      const cx = (i + 0.2 + at(1) * 0.6) * cell, cy = (j + 0.2 + at(2) * 0.6) * cell;
      const r = cell * (0.17 + at(3) * 0.13);
      // Two round parts that flow into each other
      const one = Math.hypot(u - cx, (v - cy) * 1.7) / r;
      const two = Math.hypot(u - cx - r * (at(4) < 0.5 ? 0.8 : -0.8), (v - cy - r * 0.35) * 1.9) / (r * 0.7);
      best = Math.max(best, 1 - 1 / Math.max(0.001, 1 / Math.max(one, 0.001) ** 3 + 1 / Math.max(two, 0.001) ** 3) ** (1 / 3));
    }
  }
  return best + (noise(u, v, 8, seed) - 0.5) * 0.3;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((value) => (value + 0.5) / 16);

/** Thin veins of marble. */
function vein(u, v, seed) {
  const bend = noise(u, v, 32, seed) * 22 + noise(u, v, 8, seed + 1) * 4;
  return Math.abs(mod(u + v + bend, 32) - 16) < 0.6 && noise(u, v, 16, seed + 2) > 0.6;
}

/** Little squares of a mosaic, each one a bit different. */
function mosaic(u, v, size, [joint, ...tones], seed) {
  const x = Math.floor(u / size), y = Math.floor(v / size);
  if (u % size === size - 1 || v % size === size - 1) return joint;
  return tones[Math.floor(hash2(x, y, seed) * tones.length)];
}

/** Bricks laid in a zigzag. */
function herringbone(u, v, [joint, a, b, light]) {
  const x = Math.floor(u / 4), y = Math.floor(v / 4);
  const lying = mod(x - y, 4) < 2;
  // The first half of a brick that lies, or that stands, starts here.
  const first = lying ? mod(x - y, 4) === 0 : mod(x - y, 4) === 3;
  const px = u % 4, py = v % 4;
  const joined = lying ? py === 3 || (!first && px === 3) : px === 3 || (!first && py === 3);
  if (joined) return joint;
  if (lying ? py === 0 : px === 0) return light;
  return lying ? a : b;
}

// ---- The themes

/**
 * main and floor2 give the colour of a pixel. frame closes the places of floor2 where they end:
 * colours from the border inwards, or { ragged, edge } for moss and stones without a straight
 * border. details are small pictures for the main floor: [how often, x, y, picture].
 * wood is [joint, board, grain, light]. stone and metal are colours from dark to light.
 * carpet is [edge, trim, inner line, cloth, pattern, light of the pattern], and weave its
 * pattern: "." is cloth, "a" pattern and "b" light.
 */
const FLOORS = {
  house: {
    main: (u, v) => planks(u, v, ["d", "e", "T", "8"], { seed: 3 }),
    floor2: (u, v) => (u % 8 === 7 || v % 8 === 7 ? "8" : squares(u, v, 8).id ? "f" : "9"),
    frame: "de",
    wood: "deT8", stone: "2345", metal: "02345", carpet: "ijpjki",
    weave: `
      .......aa.......
      .......aa.......
      ......aaaa......
      .....aaaaaa.....
      ....aa.aa.aa....
      ...aa.aaaa.aa...
      ..aa.a.aa.a.aa..
      aaaaaaa..aaaaaaa
      aaaaaaa..aaaaaaa
      ..aa.a.aa.a.aa..
      ...aa.aaaa.aa...
      ....aa.aa.aa....
      .....aaaaaa.....
      ......aaaa......
      .......aa.......
      .......aa.......`,
    details: [
      [0.05, 5, 2, `
        .ddd.
        dTddT
        .TTT.`],
    ],
  },
  shop: {
    main: (u, v) => planks(u, v, ["c", "d", "S", "T"], { seed: 11 }),
    floor2: (u, v) => (u % 8 === 7 || v % 8 === 7 ? "r" : squares(u, v, 8).id ? "s" : "t"),
    frame: "bo",
    wood: "cdST", stone: "2345", metal: "02345", carpet: "rspstu",
    weave: `
      a......aa......a
      .a....a..a....a.
      ..a..a....a..a..
      ...aa......aa...
      ...aa..bb..aa...
      ..a..a....a..a..
      .a....a..a....a.
      a......aa......a
      a......aa......a
      .a....a..a....a.
      ..a..a....a..a..
      b..aa......aa..b
      b..aa......aa..b
      ..a..a....a..a..
      .a....a..a....a.
      a......aa......a`,
    details: [
      [0.05, 5, 2, `
        .ccc.
        cSccS
        .SSS.`],
    ],
  },
  cave: {
    main(u, v) {
      // Flat plates of rock. Their cracks and edges show only in some places.
      const plate = stones(u, v, 32, 21);
      const show = noise(u, v, 16, 22);
      if (plate.edge < 1.4 && show > 0.42) return "R";
      if (plate.edge < 3 && show > 0.6 && plate.dy < 0) return "S";
      const grit = hash2(u, v, 23);
      return grit < 0.008 ? "S" : grit > 0.988 ? "R" : "c";
    },
    floor2(u, v) {
      const stone = stones(u, v, 16, 24);
      if (stone.edge < 1.6) return "b";
      const light = stone.edge < 4 && (stone.dy < -3 || stone.dx < -4);
      return stone.id % 3 ? (light ? "d" : "S") : light ? "4" : "3";
    },
    frame: { ragged: 2.5, edge: "b" },
    wood: "bcSd", stone: "bRcSd", metal: "02345", carpet: "hipiji",
    weave: `
      ................
      .......aa.......
      ......a..a......
      .....a.bb.a.....
      ......a..a......
      .......aa.......
      ................
      aa............aa
      aa............aa
      ................
      .......aa.......
      ......a..a......
      .....a.bb.a.....
      ......a..a......
      .......aa.......
      ................`,
    details: [
      [0.05, 4, 5, `
        ..dd....
        .dSSR...
        .SSRR.d.
        ..bb.SRb`],
      [0.04, 3, 3, `
        b........
        .bb...b..
        ...b.b...
        ...bb....
        ..b..bb..
        .......b.`],
      [0.04, 9, 9, `
        .dd.
        dScR
        .bb.`],
    ],
  },
  oak: {
    main(u, v) {
      // The grain of living wood: long lines that swing around a few knots.
      const knot = stones(u, v, 64, 37);
      const far = Math.hypot(knot.dx, knot.dy * 1.8);
      const bend = Math.sin((u / 64) * Math.PI) * 3 + noise(u, v, 32, 33) * 9 + Math.sign(knot.dy) * 9 * Math.exp(-far / 9);
      const line = mod(Math.floor(v + bend), 8);
      const strength = noise(u, v, 16, 31);
      if (far < 3) return far < 1.6 ? "b" : "c";
      if (far < 4.4) return "S";
      if (line === 0 && strength > 0.36) return strength > 0.66 ? "c" : "S";
      if (line === 1 && strength > 0.72) return "T";
      if (line === 4 && noise(u, v, 8, 32) > 0.7) return "S";
      return "d";
    },
    floor2(u, v) {
      const value = noise(u, v, 8, 34) * 0.5 + noise(u, v, 32, 35) * 0.5 + (hash2(u, v, 36) - 0.5) * 0.16;
      const tuft = hash2(u >> 1, v, 38);
      if (tuft < 0.012) return "v";
      return value > 0.68 ? "u" : value < 0.34 ? "s" : "t";
    },
    frame: { ragged: 3.5, edge: "s", rim: "u" },
    wood: "bcSd", stone: "bcSde", metal: "bcdef", carpet: "rspstu",
    weave: `
      ................
      ...a........a...
      ..aa........aa..
      .aab...aa...baa.
      .aba..abba..aba.
      .baa...ab...aab.
      b......b.......b
      .......b........
      .......b........
      b......b.......b
      .aab...ba...baa.
      .aba..abba..aba.
      .baa...aa...aab.
      ..aa........aa..
      ...a........a...
      ................`,
    details: [
      [0.06, 3, 6, `
        ...t......
        .t.ut.t...
        .ut.utu.t.
        ..tuuvut..
        .tuuutt...
        ...tt..tt.`],
      [0.03, 9, 7, `
        .PP.
        PQPO
        .Uc.
        .Tc.`],
      [0.03, 4, 4, `
        ..n..
        .ono.
        nonnm
        .nm..`],
    ],
  },
  tide: {
    main(u, v) {
      const stone = bricks(u, v, 32, 16);
      const joint = slab(stone, ["x", "y", "y"]) === "x";
      // Puddles, with a bright line where the light meets their far side
      const wet = puddle(u, v, 64, 0.55, 41);
      if (wet > 0) {
        if (joint) return "y";
        if (wet < 0.16 && puddle(u, v - 1, 64, 0.55, 41) <= 0) return "x";
        const shine = mod(u + v * 3, 64);
        return wet > 0.3 && v % 4 === 1 && shine < 9 ? "A" : "z";
      }
      if (joint) return "x";
      if (stone.y === 0 && hash2(stone.id, 2, 45) < 0.4) return "z";
      return hash2(u, v, 43) < 0.01 ? "z" : "y";
    },
    floor2: (u, v) => mosaic(u, v, 4, ["y", "z", "z", "z", "A", "z"], 44),
    frame: "xBzy",
    wood: "bcSd", stone: "xyzAB", metal: "x3456", carpet: "CDpDEF",
    weave: `
      ...aaaaaaaaaa...
      ..aa........aa..
      .aa..aaaaaa..aa.
      aa..aa....aa..aa
      a..aa..bb..aa..a
      ..aa..bbbb..aa..
      .aa..........aa.
      aa............aa
      aaaa........aaaa
      ...aa......aa...
      aa..aa....aa..aa
      .aa..aa..aa..aa.
      b.aa..a..a..aa.b
      bb.aa......aa.bb
      ....aa....aa....
      .....aaaaaa.....`,
    details: [
      [0.03, 5, 5, `
        ..QV..
        .QPVQ.
        QPQQPV
        .OPPO.`],
      [0.03, 6, 8, `
        ..g..
        .gfg.
        gfgff
        .f.f.`],
    ],
  },
  mill: {
    main(u, v) {
      const stone = paving(u, v);
      const color = slab(stone, ["8", "f", "9"]);
      if (color !== "f") return color;
      if (hash2(u, v, 52) < 0.012) return "8";
      return hash2(stone.id, 1, 51) < 0.25 ? "9" : "f";
    },
    floor2(u, v) {
      const x = u % 16, y = v % 16;
      if (x === 15 || y === 15) return "b";
      if (x === 0 || y === 0) return "e";
      if ((x === 2 || x === 13) && (y === 2 || y === 13)) return "f";
      if ((x === 3 || x === 14) && (y === 3 || y === 14)) return "b";
      return mod(x + y, 8) === 0 && x > 3 && x < 12 && y > 3 && y < 12 ? "e" : "d";
    },
    frame: "bn",
    wood: "cdST", stone: "d8f9g", metal: "bmde9", carpet: "mnpnoq",
    weave: `
      ......a.a.......
      ...a.aaaaa.a....
      ..aaaa...aaaa...
      ...a.......a....
      .aa...aaa...aa..
      ..a..a...a..a...
      aa..a..b..a..aa.
      .a..a.bbb.a..a..
      aa..a..b..a..aa.
      ..a..a...a..a...
      .aa...aaa...aa..
      ...a.......a....
      ..aaaa...aaaa...
      ...a.aaaaa.a....
      ......a.a.......
      ...............b`,
    details: [
      [0.05, 4, 4, `
        8........
        .88...8..
        ...8.8...
        ...88....
        ..8..88..`],
      [0.02, 3, 3, `
        ...88.88...
        ..8888888..
        .888...888.
        888.....888
        .88.....88.
        888.....888
        .888...888.
        ..8888888..
        ...88.88...`],
    ],
  },
  cathedral: {
    main(u, v) {
      // Large slabs, with a small blue one where four of them meet
      const x = mod(u + 4, 32), y = mod(v + 4, 32);
      if (x < 8 && y < 8) return x === 0 || y === 0 || x === 7 || y === 7 ? "F" : x === 1 || y === 1 ? "H" : "G";
      const tile = squares(u, v, 32);
      if (u % 32 === 31 || v % 32 === 31 || u % 32 === 0 || v % 32 === 0) return u % 32 === 0 || v % 32 === 0 ? "H" : "G";
      if (vein(u, v, 61)) return tile.id ? "5" : "G";
      return tile.id ? "6" : "H";
    },
    floor2(u, v) {
      const x = Math.abs((u % 16) - 7.5), y = Math.abs((v % 16) - 7.5);
      if (x > 7 || y > 7) return "E";
      if (Math.abs(x + y - 6) < 0.6) return "E";
      if ((x < 1 || y < 1 || Math.abs(x - y) < 0.5) && x + y < 5) return "7";
      return x + y < 6 ? "F" : "G";
    },
    frame: "DH",
    wood: "3455", stone: "FG6H7", metal: "E456H", carpet: "CDpDEG",
    weave: `
      .......aa.......
      ...a...aa...a...
      ....a.abba.a....
      .a...a.aa.a...a.
      ..a...abba...a..
      ...aa..aa..aa...
      ..a.aaabbaaa.a..
      aaab.bbbbbb.baaa
      aaab.bbbbbb.baaa
      ..a.aaabbaaa.a..
      ...aa..aa..aa...
      ..a...abba...a..
      .a...a.aa.a...a.
      ....a.abba.a....
      ...a...aa...a...
      .......aa.......`,
    details: [
      [0.03, 5, 5, `
        ..7..
        ..7..
        77G77
        ..7..
        ..7..`],
    ],
  },
  tomb: {
    main(u, v) {
      const stone = paving(u, v);
      const color = slab(stone, ["d", "8", "f"]);
      // Sand has blown over the slabs. It is thinner towards its edges.
      const sand = puddle(u, v, 64, 0.6, 71) + (BAYER[(v & 3) * 4 + (u & 3)] - 0.5) * 0.7;
      if (sand > 0.35) return "f";
      if (sand > 0 && color === "d") return "e";
      if (color !== "8") return color;
      return hash2(u, v, 73) < 0.02 || hash2(stone.id, 1, 74) < 0.16 ? "e" : "8";
    },
    floor2(u, v) {
      const color = mosaic(u, v, 8, ["D", "E", "E", "E", "E", "z", "E"], 74);
      if (color === "D") return color;
      return u % 8 === 0 || v % 8 === 0 ? (color === "z" ? "A" : "F") : color;
    },
    frame: "cpn",
    wood: "cdST", stone: "de8f9", metal: "cdef9", carpet: "DEpjkp",
    weave: `
      aa............aa
      .aa....bb....aa.
      ..aa..bbbb..aa..
      ...aa..bb..aa...
      a...aa....aa...a
      aa...aa..aa...aa
      .aa...aaaa...aa.
      ..aa...aa...aa..
      b..aa......aa..b
      bb..aa....aa..bb
      b....aa..aa....b
      ......aaaa......
      .......aa.......
      aa............aa
      aaaaaaaaaaaaaaaa
      ................`,
    details: [
      [0.03, 5, 3, `
        ..ddd
        ..d.d
        ..d.d
        ddddd
        dd.dd`],
      [0.04, 4, 4, `
        d.........
        .d...dd...
        ..ddd..d..
        ...d....dd
        ..d.......`],
    ],
  },
  forge: {
    main(u, v) {
      const plate = slab(squares(u, v, 32), ["0", "2", "3"]);
      if (plate !== "2") return plate;
      const x = u % 32, y = v % 32;
      const bolt = (at) => at === 3 || at === 27;
      if (bolt(x) && bolt(y)) return "4";
      if (bolt(x - 1) && bolt(y - 1)) return "0";
      // Rust starts at the joints.
      const rust = noise(u, v, 8, 81) * 0.6 + noise(u, v, 32, 82) * 0.4 - Math.min(x, y, 30 - x, 30 - y) * 0.05;
      return rust > 0.62 ? "R" : rust > 0.57 && (u + v) & 1 ? "R" : "2";
    },
    floor2(u, v) {
      const x = u % 8, y = v % 8;
      if (u % 16 === 15 || v % 16 === 15) return "1";
      const flip = (Math.floor(u / 8) + Math.floor(v / 8)) & 1;
      return x > 1 && x < 6 && y === (flip ? x : 7 - x) ? "4" : "3";
    },
    frame: "0n1",
    wood: "abRc", stone: "01234", metal: "12345", carpet: "hinijk",
    weave: `
      .......a........
      .......aa.......
      ......aa.a......
      .....aa..aa.....
      .a...a.b..a...a.
      .aa..abbb.a..aa.
      a.a...abba..a.aa
      .a.....aa....a..
      ................
      a..............a
      aa............a.
      .a.....a.....aa.
      .aa....aa....a.b
      ..a...a.a...a.bb
      bba....aa....abb
      .aa....a.....aa.`,
    details: [
      [0.03, 5, 6, `
        i.......
        .ij..i..
        ...jni..
        ...i..i.`],
      [0.05, 4, 5, `
        ......3
        ....33.
        ..33...
        .3.....`],
    ],
  },
  opera: {
    main(u, v) {
      const tile = squares(u, v, 16);
      // Small gold diamonds where four slabs meet
      const x = Math.abs(mod(u + 8, 16) - 8), y = Math.abs(mod(v + 8, 16) - 8);
      if (x + y < 2) return x + y ? "m" : "n";
      if (tile.y === 0 && tile.x > 2 && tile.x < 14) return tile.id ? "J" : "3";
      if (vein(u, v, 91)) return tile.id ? "J" : "3";
      return tile.id ? "I" : "2";
    },
    floor2: (u, v) => herringbone(u, v, ["b", "S", "c", "d"]),
    frame: "0ob",
    wood: "bcSd", stone: "12345", metal: "bmnop", carpet: "hipijp",
    weave: `
      .......aa.......
      ......abba......
      ..aa...aa...aa..
      .a..a.a..a.a..a.
      .a.b.a....a.b.a.
      ..a.aa.aa.aa.a..
      a....a.ab.a....a
      aa...a.ba.a...aa
      ba..a..aa..a..ab
      a...a......a...a
      ....a..bb..a....
      .aa..a....a..aa.
      a..a..a..a..a..a
      .b.a...aa...a.b.
      ..a....aa....a..
      a.....a..a.....a`,
    details: [],
  },
  manor: {
    main(u, v) {
      const color = planks(v, u, ["a", "R", "c", "c", "R"], { seed: 101, length: 32 });
      // Grey dust that nobody has swept, thinner towards its edges
      const dust = puddle(u, v, 64, 0.6, 102) + (BAYER[(v & 3) * 4 + (u & 3)] - 0.5) * 0.9;
      return dust > 0.45 ? (color === "a" ? "R" : "3") : color;
    },
    floor2(u, v) {
      const tile = squares(u, v, 16);
      if (tile.x === 15 || tile.y === 15) return "1";
      if (tile.x === 0 || tile.y === 0) return tile.id ? "4" : "3";
      return vein(u, v, 104) ? "1" : tile.id ? "3" : "2";
    },
    frame: "aS",
    wood: "aRcS", stone: "12345", metal: "12345", carpet: "INYNOY",
    weave: `
      .......a........
      ......aba.......
      ..a....a....a...
      .aba.a.a.a.aba..
      ..a...aaa...a...
      ...a...a...a....
      ....a.a.a.a.....
      a....a.a.a....a.
      ba..a..b..a..ab.
      a....a.a.a....a.
      ....a.a.a.a.....
      ...a...a...a....
      ..a...aaa...a...
      .aba.a.a.a.aba..
      ..a....a....a...
      ......aba.......`,
    details: [
      [0.035, 3, 4, `
        ....aa....
        .aa1001a..
        a100000011
        .aa110a...
        ....a.....`],
      [0.02, 4, 5, `
        .6555..
        .53355.
        6555555
        .53335.
        ..5555.`],
    ],
  },
  tower: {
    main(u, v) {
      const tile = squares(u, v, 32);
      if (tile.x === 31 || tile.y === 31) return "C";
      if (tile.x === 0 || tile.y === 0) return tile.x + tile.y < 9 ? "F" : "E";
      return "D";
    },
    floor2(u, v) {
      const x = Math.abs((u % 16) - 7.5), y = Math.abs((v % 16) - 7.5);
      if (x > 7 || y > 7) return "I";
      if (x > 6 || y > 6) return "K";
      return Math.sqrt(x) + Math.sqrt(y) < 2.4 ? (x + y < 2 ? "q" : "p") : "J";
    },
    frame: "Io",
    wood: "CDDE", stone: "0CDEF", metal: "CDFGH", carpet: "IJpJKp",
    weave: `
      ................
      ....aaaaa.......
      ....a...a....b..
      ....a...a.......
      ..aaa.aaa.......
      ..aa..aa....a...
      ...........aba..
      .b..........a...
      ................
      .....b.....aa...
      ...........a.a..
      ...........a.a..
      ..a........a....
      .aba.....aaa....
      ..a......aa..b..
      ................`,
    details: [
      [0.08, 6, 5, `
        ..F..
        ..G..
        FG7GF
        ..G..
        ..F..`],
      [0.05, 2, 3, `
        G.........
        .E.....F..
        ..E..EE.E.
        ...qE...E.
        ........E.
        .........G`],
      [0.05, 4, 4, `
        ....F..
        ...E.E.
        ..E...G
        .E.....
        q......
        .E.....
        ..F....`],
      [0.1, 9, 4, "q"],
      [0.1, 4, 11, "G"],
    ],
  },
};

// Other themes can have grates or moving floors too. They use those of the caves.
const themeOf = (map, tx, ty) => FLOORS[map.theme(tx, ty)] ?? FLOORS.cave;

// ---- The other grounds

/** Which small picture lies on a tile of the main floor, or -1. */
function detailOf(theme, tx, ty) {
  let value = hash2(tx, ty, 201);
  return theme.details.findIndex(([often]) => (value -= often) < 0);
}

/**
 * How far a pixel is from the closest open side of its tile, and which side it is. open has
 * a letter for each open side (n, e, s, w) and for each open corner (1 north east, 2 south
 * east, 3 south west, 4 north west).
 */
export function border(open, x, y) {
  const end = SIZE - 1;
  let d = 99, side = "";
  const test = (letter, distance) => {
    if (open.includes(letter) && distance < d) [d, side] = [distance, letter];
  };
  test("n", y);
  test("w", x);
  test("s", end - y);
  test("e", end - x);
  test("4", Math.max(x, y));
  test("1", Math.max(end - x, y));
  test("3", Math.max(x, end - y));
  test("2", Math.max(end - x, end - y));
  return { d, side };
}

/** The open sides and corners of a tile, for border(). same tells if a neighbour belongs to it. */
export function openSides(same) {
  let open = "";
  if (!same(0, -1)) open += "n";
  if (!same(1, 0)) open += "e";
  if (!same(0, 1)) open += "s";
  if (!same(-1, 0)) open += "w";
  if (!same(1, -1)) open += "1";
  if (!same(1, 1)) open += "2";
  if (!same(-1, 1)) open += "3";
  if (!same(-1, -1)) open += "4";
  return open;
}

const draw = (color, under = null) => {
  const image = under ? under.clone() : new Image(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const c = color(x, y);
      if (c) image.set(x, y, C[c]);
    }
  }
  return image;
};

function carpet(theme, open, u, v, under) {
  const [edge, trim, line, cloth, pattern, light] = theme.carpet;
  const weave = weaveOf(theme);
  return draw((x, y) => {
    const { d, side } = border(open, x, y);
    // The two short ends have a fringe.
    if (d === 0 && (side === "n" || side === "s") && x & 1) return null;
    if (d === 0) return edge;
    if (d === 1) return trim;
    if (d === 2) return line;
    if (d === 3) return trim;
    const mark = weave[mod(v + y, weave.length)][mod(u + x, weave[0].length)];
    return mark === "a" ? pattern : mark === "b" ? light : cloth;
  }, under);
}

const weaves = new Map();
function weaveOf(theme) {
  let rows = weaves.get(theme);
  if (!rows) weaves.set(theme, (rows = theme.weave.split("\n").map((row) => row.trim()).filter((row) => row)));
  return rows;
}

/** A place of the second floor, with the border of its theme. */
function marked({ main, floor2, frame }, open, u, v) {
  return draw((x, y) => {
    const color = floor2(u + x, v + y);
    if (!open) return color;
    const { d } = border(open, x, y);
    if (typeof frame === "string") return frame[d] ?? color;
    const inside = roundness(open, x, y, d) - noise(u + x, v + y, 4, 205) * frame.ragged;
    if (inside < 0) return main(u + x, v + y);
    return inside < 1 ? frame.edge : inside < 2 && frame.rim ? frame.rim : color;
  });
}

/** How far a pixel is from the closest open side, when corners that stick out are round. */
function roundness(open, x, y, d) {
  const end = SIZE - 1, r = 10;
  const a = open.includes("w") && x < r ? r - x : open.includes("e") && end - x < r ? r - end + x : 0;
  const b = open.includes("n") && y < r ? r - y : open.includes("s") && end - y < r ? r - end + y : 0;
  return a && b ? Math.min(d, r - Math.hypot(a, b)) : d;
}

/** Steps between two low side walls. Each one has a bright edge, and its front is dark. */
function stairs({ stone }, open) {
  const top = stone[4] ?? stone[3];
  const step = [top, stone[3], stone[3], stone[2], stone[2], stone[1], stone[1], stone[0]];
  return draw((x, y) => {
    if (open.includes("w") && x < 3) return [stone[0], top, stone[1]][x];
    if (open.includes("e") && x > 12) return [stone[1], stone[3], stone[0]][x - 13];
    return step[y % 8];
  });
}

function grate({ metal }, open) {
  return draw((x, y) => {
    const { d } = border(open, x, y);
    if (d === 0) return metal[1];
    if (d === 1) return metal[3];
    const a = x % 4, b = y % 4;
    if (b === 0) return metal[a === 0 ? 3 : 2];
    if (a === 0) return metal[1];
    return b === 1 ? "0" : "1";
  });
}

const BELT = { belt_n: [0, -1], belt_s: [0, 1], belt_w: [-1, 0], belt_e: [1, 0] };
const BELT_STEPS = 8;

function belt({ metal, carpet: [, , accent] }, [dx, dy], open, step) {
  const railed = dy ? ["w", "e"] : ["n", "s"];
  return draw((x, y) => {
    // along grows in the direction of the belt, and across goes from side to side.
    const along = dy ? (dy > 0 ? y : 15 - y) : dx > 0 ? x : 15 - x;
    const across = dy ? x : y;
    if (open.includes(railed[0]) && across < 2) return metal[across ? 2 : 4];
    if (open.includes(railed[1]) && across > 13) return metal[across === 14 ? 3 : 1];
    const middle = Math.floor(Math.abs(across - 7.5));
    const arrow = mod(along + middle - step, BELT_STEPS);
    if (middle < 5 && arrow < 2) return arrow ? accent : "o";
    return mod(along - step, 4) === 0 ? "1" : "2";
  });
}

const SPIKE = `
  ...7....
  ...75...
  ..675...
  ..6753..
  ..6543..
  .665433.
  .1544310
  ..11110.`;

function spikes({ stone }) {
  const p = new Painter(SIZE, SIZE).rect(0, 0, SIZE, SIZE, stone[1]).rect(0, 0, SIZE, 1, stone[2]).rect(0, 15, SIZE, 1, stone[0]);
  for (const [x, y] of [[0, 0], [8, 0], [0, 8], [8, 8]]) p.text(SPIKE, x, y);
  return p.image;
}

function cobble({ stone }, u, v) {
  return draw((x, y) => {
    const { edge, dx, dy } = stones(u + x, v + y, 8, 211);
    if (edge < 1.2) return stone[1];
    return dy < -1.4 && dx < 1 && edge > 1.8 ? stone[3] : stone[2];
  });
}

function plaza({ stone }) {
  return draw((x, y) => {
    if (x === 15 || y === 15) return stone[1];
    if (x === 0 || y === 0) return stone[3];
    const far = Math.abs(x - 7) + Math.abs(y - 7);
    if (far === 6) return stone[1];
    if (far < 6) return far < 2 ? stone[1] : stone[3];
    return stone[2];
  });
}

// ---- The whole tile

/** The ground of a tile without the shadows of the walls. */
function plainFloor(map, tx, ty, tick) {
  const name = GROUNDS[map.ground(tx, ty)].name;
  if (name === "void") return cached("void", () => draw(() => "0"));
  const id = map.theme(tx, ty);
  const theme = themeOf(map, tx, ty);
  const u = mod(tx * SIZE, REPEAT), v = mod(ty * SIZE, REPEAT);
  const ground = map.ground(tx, ty);
  const open = () => openSides((dx, dy) => map.ground(tx + dx, ty + dy) === ground);
  const textured = (color, key) => cached(`${id}:${key}:${u}:${v}`, () => draw((x, y) => color(u + x, v + y)));

  switch (name) {
    case "floor2": {
      const sides = open();
      return cached(`${id}:floor2:${sides}:${u}:${v}`, () => marked(theme, sides, u, v));
    }
    case "wood": {
      if (id === "house" || id === "shop" || id === "manor") break; // their main floor
      return textured((x, y) => planks(x, y, [...theme.wood], { seed: 7 }), name);
    }
    case "carpet": {
      const sides = open();
      return cached(`${id}:carpet:${sides}:${u}:${v}`, () => carpet(theme, sides, u, v, textured(theme.main, "floor")));
    }
    case "stairs": {
      const sides = open();
      return cached(`${id}:stairs:${sides}`, () => stairs(theme, sides));
    }
    case "grate": {
      const sides = open();
      return cached(`${id}:grate:${sides}`, () => grate(theme, sides));
    }
    case "belt_n": case "belt_s": case "belt_w": case "belt_e": {
      const sides = open();
      const step = Math.floor(tick * 0.6) % BELT_STEPS; // as fast as it moves what stands on it
      return cached(`${id}:${name}:${sides}:${step}`, () => belt(theme, BELT[name], sides, step));
    }
    case "spikes": return cached(`${id}:spikes`, () => spikes(theme));
    case "cobble": return cached(`${id}:cobble:${u}:${v}`, () => cobble(theme, u, v));
    case "plaza": return cached(`${id}:plaza`, () => plaza(theme));
  }
  const base = textured(theme.main, "floor");
  const detail = detailOf(theme, tx, ty);
  if (detail < 0) return base;
  const [, x, y, art] = theme.details[detail];
  return cached(`${id}:floor:${u}:${v}:${detail}`, () => new Painter(base.clone()).text(art, x, y).image);
}

/**
 * The shadow that walls throw on the floor to their south and to their east. Give it any
 * picture of the ground of a tile. It returns a new one, or the same if no wall is near.
 */
export function floorShadow(image, map, tx, ty) {
  const north = isWall(map, tx, ty - 1), west = isWall(map, tx - 1, ty), corner = isWall(map, tx - 1, ty - 1);
  if (!north && !west && !corner) return image;
  image = image.clone();
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if ((north && y < 5) || (west && x < 2) || (corner && x < 2 && y < 5)) dim(image, x, y);
      if (north && y < 2) dim(image, x, y);
    }
  }
  return image;
}

function dim(image, x, y) {
  image.set(x, y, DARKER[image.get(x, y)]);
}

/**
 * The ground of a tile indoors, 16 x 16. tick only matters for the moving floors, see
 * isAnimated in walls.js.
 */
export function floorImage(map, tx, ty, tick = 0) {
  const image = plainFloor(map, tx, ty, tick);
  if (map.ground(tx, ty) === G.void) return image;
  const shadow = (isWall(map, tx, ty - 1) ? 1 : 0) + (isWall(map, tx - 1, ty) ? 2 : 0) + (isWall(map, tx - 1, ty - 1) ? 4 : 0);
  if (!shadow) return image;
  let shaded = shadows.get(image);
  if (!shaded) shadows.set(image, (shaded = []));
  return (shaded[shadow] ??= floorShadow(image, map, tx, ty));
}
const shadows = new Map();
