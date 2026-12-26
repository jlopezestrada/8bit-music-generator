// Things on the ground that stand up, such as trees.

import { clamp } from "../core/const.js";
import { hash2 } from "../core/rng.js";
import { THEMES, V } from "../world/tiles.js";
import { Image, Painter } from "./image.js";
import { C, remap } from "./palette.js";

// ---------------------------------------------------------------- helpers

const kept = new Map();
/** What make returns, kept for the next time. */
function keep(key, make) {
  let value = kept.get(key);
  if (value === undefined) kept.set(key, (value = make()));
  return value;
}

/** A colour of a ramp by its place, which can be too low or too high. */
const tone = (ramp, at) => ramp[clamp(Math.floor(at), 0, ramp.length - 1)];

function picture(w, h, paint) {
  const p = new Painter(w, h);
  paint(p);
  return p.image;
}

/** Pick one of a list of [weight, ...] with a number from 0 to 1. */
function pick(list, value) {
  const all = list.reduce((sum, [weight]) => sum + weight, 0);
  let at = value * all;
  return Math.max(0, list.findIndex(([weight]) => (at -= weight) < 0));
}

// ---------------------------------------------------------------- how leaves are drawn

/**
 * Paint the crown of a tree or a bush. Each clump is a ball of leaves [x, y, rx, ry], and
 * later ones lie in front. Colours go from the darkest to the lightest.
 *   line: the outline, [shaded side, lit side]
 *   ruffle: how wavy the light is, gap: how dark it is between clumps
 *   leaves: how many small leaves to show, from 0 to 1, bias: more light or less
 *   tips: leaves that stick out at the top, as [x, direction]
 */
function foliage(p, clumps, ramp, { seed = 1, line = "rs", ruffle = 0.45, gap = 0.85, leaves = 0.45, own = 0.6, bias = 0, tips = [] } = {}) {
  const { w, h } = p;
  const left = Math.min(...clumps.map(([x, , rx]) => x - rx)), right = Math.max(...clumps.map(([x, , rx]) => x + rx));
  const top = Math.min(...clumps.map(([, y, , ry]) => y - ry)), bottom = Math.max(...clumps.map(([, y, , ry]) => y + ry));
  const light = new Float32Array(w * h), owner = new Uint8Array(w * h);
  clumps.forEach(([cx, cy, rx, ry], i) => {
    const phase = hash2(i, seed, 5) * 6.28, lobes = Math.max(5, Math.round((rx + ry) * 0.7));
    for (let y = Math.max(0, Math.floor(cy - ry - 1)); y < Math.min(h, cy + ry + 1); y++) {
      for (let x = Math.max(0, Math.floor(cx - rx - 1)); x < Math.min(w, cx + rx + 1); x++) {
        const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, d = Math.hypot(nx, ny);
        const wave = Math.abs(Math.sin((Math.atan2(ny, nx) * lobes) / 2 + phase));
        if (d > 0.84 + 0.18 * wave) continue;
        const ball = -0.5 * nx - 0.78 * ny + 0.35 * Math.sqrt(Math.max(0, 1 - d * d)) - 0.1;
        const gx = (2 * x - left - right) / (right - left), gy = (2 * y - top - bottom) / (bottom - top);
        light[y * w + x] = ball * own + (-0.4 * gx - 0.7 * gy) * (1 - own) + (wave - 0.6) * ruffle * d + bias;
        owner[y * w + x] = i + 1;
      }
    }
  });
  const out = new Image(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const me = owner[y * w + x];
      if (!me) continue;
      const covered = (dx, dy) => x + dx >= 0 && x + dx < w && y + dy < h && owner[(y + dy) * w + x + dx] > me;
      let value = light[y * w + x] + leaf(x, y, seed, leaves);
      if (covered(0, 1) || covered(1, 0) || covered(-1, 0)) value -= gap;
      else if (covered(0, 2) || covered(1, 1) || covered(2, 0) || covered(-1, 1)) value -= gap / 2;
      out.set(x, y, C[tone(ramp, (value * 0.5 + 0.5) * ramp.length)]);
    }
  }
  tidy(out);
  for (const [x, side] of tips) {
    let y = 0;
    while (y < h && !out.get(x, y)) y++;
    out.set(x, y - 1, C[ramp.at(-1)]);
    out.set(x + side, y - 1, C[ramp.at(-2)]);
    out.set(x + side, y - 2, C[ramp.at(-1)]);
  }
  edge(out, line);
  p.paste(out, 0, 0);
}

const LEAF = [[0, 1, 1, 0], [1, 1, -1, 0], [0, -1, 0, 0]];
function leaf(x, y, seed, chance) {
  const row = Math.floor(y / 3), at = x + (row & 1) * 2, column = at >> 2;
  if (hash2(column, row, seed) >= chance) return 0;
  const side = hash2(column, row, seed + 9) < 0.5 ? 3 - (at & 3) : at & 3;
  return LEAF[y % 3][side] * 0.28;
}

/** Pixels without a neighbour of the same colour look like dirt, so they take the most common one. */
function tidy(image) {
  const before = image.clone();
  for (let y = 0; y < image.h; y++) {
    for (let x = 0; x < image.w; x++) {
      const colour = before.get(x, y);
      if (!colour) continue;
      const near = [before.get(x, y - 1), before.get(x - 1, y), before.get(x + 1, y), before.get(x, y + 1)].filter(Boolean);
      if (!near.length || near.includes(colour)) continue;
      const count = (other) => near.filter((c) => c === other).length;
      image.set(x, y, near.reduce((best, c) => (count(c) > count(best) ? c : best)));
    }
  }
}

/** An outline of two colours: the first one on the shaded side, the second one on the lit side. */
function edge(image, [dark, lit]) {
  const before = image.clone();
  for (let y = 0; y < image.h; y++) {
    for (let x = 0; x < image.w; x++) {
      if (before.get(x, y)) continue;
      if (before.get(x - 1, y) || before.get(x, y - 1)) image.set(x, y, C[dark]);
      else if (before.get(x + 1, y) || before.get(x, y + 1)) image.set(x, y, C[lit]);
    }
  }
}

/**
 * Paint a trunk along some points [x, y, width], from the top to the ground. It spreads into
 * roots at its foot, and is dark below the leaves.
 */
function trunk(p, points, ramp, { flare = 2.5, line = "0", shade = 4, bark = 0.25 } = {}) {
  const { w, h } = p, layer = new Painter(w, h);
  const y0 = points[0][1], y1 = points.at(-1)[1];
  for (let y = y0; y < y1; y++) {
    const at = Math.max(1, points.findIndex((point) => point[1] > y));
    const [ax, ay, aw] = points[at - 1], [bx, by, bw] = points[at];
    const t = (y - ay) / (by - ay);
    const foot = Math.max(0, (y - y1 + 6) / 5);
    const half = (aw + (bw - aw) * t) / 2 + flare * foot * foot;
    const cx = ax + (bx - ax) * t;
    const from = Math.round(cx - half), to = Math.round(cx + half);
    for (let x = from; x < to; x++) {
      const u = (x + 0.5 - from) / (to - from);
      let light = u < 0.22 ? 3 : u < 0.55 ? 2 : u < 0.8 ? 1 : 0;
      if (y < y0 + shade) light -= 1;
      if (hash2(x, y >> 2, 71) < bark) light -= 1;
      // The gaps between the roots.
      const gap = flare > 1 && to - from > 7 && (x === from + 3 || x === to - 4);
      if (gap && y === y1 - 1) continue;
      layer.px(x, y, gap && y > y1 - 4 ? ramp[0] : tone(ramp, light));
    }
  }
  p.paste(layer.outline(line).image, 0, 0);
}

/** Put small things on the leaves, away from each other: put(x, y, i) for up to count places. */
function scatter(p, count, seed, inside, put) {
  const places = [];
  for (let i = 0; i < 400 && places.length < count; i++) {
    const x = Math.floor(hash2(i, 1, seed) * p.w), y = Math.floor(hash2(i, 2, seed) * p.h);
    if (!inside(x, y) || places.some(([px, py]) => Math.hypot(px - x, py - y) < 5)) continue;
    places.push([x, y]);
  }
  places.forEach(([x, y], i) => put(x, y, i));
}

// ---------------------------------------------------------------- wind

/**
 * The pictures of something that bends in the wind: standing still, a little and more. Its
 * upper rows move to the right by up to reach pixels.
 */
function windy(image, reach = 2) {
  return Array.from({ length: reach + 1 }, (_, step) => {
    const out = new Image(image.w + reach, image.h);
    for (let y = 0; y < image.h; y++) {
      const shift = Math.round(step * Math.max(0, 1 - y / (image.h * 0.72)));
      for (let x = 0; x < image.w; x++) out.set(x + shift, y, image.get(x, y));
    }
    return out;
  });
}

// Gusts roll over the land from the west, with calm between them.
const GUST = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 2, 2, 2, 1, 1, 0, 0, 1, 2, 1, 1, 0, 0, 0];
function wind(tx, ty, tick) {
  const at = Math.floor(tick / 9 + hash2(tx, ty, 31) * 3 - tx * 0.8 - ty * 0.3) % GUST.length;
  return GUST[at < 0 ? at + GUST.length : at];
}

// ---------------------------------------------------------------- trees

const TREE_W = 34, TREE_H = 36; // two pixels more than the crown, for the wind
const MID = 17;

const CROSS = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]];
/** Whether a place and those around it are leaves, above the trunk. */
const onLeaves = (p, bottom) => (x, y) => y < bottom && CROSS.every(([dx, dy]) => p.image.get(x + dx, y + dy));

/** Round fruit, two pixels wide. Colours: shine, light, middle, dark. */
function fruit(p, colours, count, seed, bottom = 24) {
  scatter(p, count, seed, onLeaves(p, bottom), (x, y) => {
    p.px(x, y, colours[0]).px(x + 1, y, colours[2]).px(x, y + 1, colours[2]).px(x + 1, y + 1, colours[3]);
  });
}

/** Flowers of five pixels, and some buds. */
function blossoms(p, [petal, heart, shade], count, seed, bottom = 24) {
  scatter(p, count, seed, onLeaves(p, bottom), (x, y, i) => {
    if (i % 3 === 2) p.px(x, y, petal).px(x + 1, y, petal).px(x, y + 1, shade);
    else p.px(x, y - 1, petal).px(x - 1, y, petal).px(x + 1, y, petal).px(x, y + 1, shade).px(x, y, heart);
  });
}

// Shapes of crowns, as clumps for foliage().
const ROUND = [[17, 8, 8, 6.5], [9, 12, 6.5, 6], [25, 12.5, 6.5, 6], [17, 15, 8, 6.5], [8.5, 19, 6, 5], [25.5, 19.5, 5.5, 5], [17, 21.5, 7.5, 5]];
const WIDE = [[13, 8, 7.5, 6.5], [22, 9, 7, 6], [8, 15.5, 5.5, 5.5], [26, 16, 5.5, 5.5], [16.5, 16, 7.5, 6.5], [11, 21, 6, 4.5], [22, 21.5, 6.5, 4.5]];
const TOWER = [[17, 7, 6.5, 6], [10, 11.5, 6.5, 5.5], [24, 11.5, 6.5, 5.5], [17, 14.5, 7, 5.5], [8.5, 18, 6, 5], [25.5, 18.5, 6, 5], [16.5, 21.5, 8, 5]];
const BIG = [[17, 7, 8.5, 6], [9, 10.5, 7, 6], [25.5, 11, 6.5, 6], [16, 14, 7, 6], [6.5, 17.5, 4.8, 5.5], [27.5, 18, 4.8, 5.5], [22, 19, 7, 6], [11, 20.5, 7, 5.5]];

/** A tree with a trunk and a crown. more paints on top of it. */
const leafy = (clumps, ramp, options = {}, more = null) => (p) => {
  trunk(p, options.stem ?? [[MID, 22, 5], [MID, 36, 6]], options.bark ?? "bcde", options.trunk);
  foliage(p, clumps, ramp, options);
  more?.(p);
};
const woody = (clumps, ramp, line, seed, more) =>
  leafy(clumps, ramp, { seed, line, stem: [[MID, 22, 8], [MID, 28, 7], [MID, 36, 9]], bark: "abcd", trunk: { flare: 3 }, bias: -0.08 }, more);

function coastTree(shape, colour) {
  const crown = shape === 1
    ? [[14, 9, 7, 6], [22, 10, 7, 5.5], [9, 14, 6, 5], [16, 15, 7, 5.5], [24.5, 16, 6, 5], [12, 19.5, 6, 4], [20.5, 20, 6, 4]]
    : [[13, 9, 7, 5.5], [21, 8, 7, 5.5], [8, 14, 5.5, 5], [26, 13, 5.5, 5], [16, 15, 8, 5.5], [22, 19, 6, 4.5]];
  const stem = shape === 1 ? [[15, 19, 4], [16, 27, 4], [20, 36, 5]] : [[18, 19, 4], [17, 27, 4], [13, 36, 5]];
  const options = { seed: shape * 7 - 3, bark: "cdef", stem };
  if (colour === "teal") return leafy(crown, "syzAB", { ...options, line: "xy" });
  return leafy(crown, "tuvwq", { ...options, line: "st", bias: -0.12 }, (p) => blossoms(p, "PqO", 6, shape + 1));
}

function mireTree(kind) {
  const at = (x) => (kind === 1 ? x : TREE_W - x);
  const clumps = [[14, 8, 7.5, 5], [23, 9.5, 6.5, 5], [8, 13, 5.5, 4.5], [18, 14.5, 7.5, 4.8], [26, 16, 5, 4]].map(([x, y, rx, ry]) => [at(x), y, rx, ry]);
  return (p) => {
    trunk(p, [[at(20), 13, 4], [at(13), 21, 5], [at(19), 28, 6], [at(17), 36, 7]], "aIbc", { flare: 3, bark: 0.35 });
    // A bare branch, and moss on the side of the trunk.
    p.line(at(20), 25, at(25), 21, "0", 3).line(at(20), 25, at(25), 21, "b").px(at(26), 20, "0").px(at(26), 19, "0");
    foliage(p, clumps, "WXYZ", { seed: kind * 5, line: "1r", bias: -0.1 });
    p.px(at(15), 30, "u").px(at(15), 31, "t").px(at(16), 31, "u").px(at(16), 32, "t").px(at(14), 33, "t").px(at(15), 33, "s");
    // Moss hangs down from the crown.
    for (let i = 0; i < 9; i++) {
      const x = 5 + i * 3 + Math.round(hash2(i, kind, 3));
      let y = 30;
      while (y > 0 && !p.image.get(x, y)) y--;
      if (y < 11 || y > 23) continue;
      const length = 3 + Math.floor(hash2(i, kind, 4) * 6);
      for (let j = 0; j < length; j++) {
        p.px(x, y + j, j === length - 1 ? "s" : j < 2 ? "t" : "u");
        if (j < length - 2) p.px(x + 1, y + j, "s");
      }
    }
  };
}

function highlandTree(kind) {
  // The wind always blows from the west, so the crown streams to the east.
  const crown = kind === 1
    ? [[21, 11.5, 6.5, 3.6], [13, 13.5, 5.5, 4.6], [25.5, 14.5, 5.5, 2.8], [18, 16, 6.5, 4], [10, 18, 3.8, 3.2], [23, 19, 5.5, 2.8]]
    : [[17, 12.5, 6, 4], [23.5, 14, 5.5, 3], [11, 16.5, 5, 4], [18, 17.5, 6.5, 3.6], [25.5, 18.5, 4.8, 2.4]];
  const options = { seed: kind * 9, line: kind === 1 ? "rs" : "aW", bark: "abcd", stem: [[18, 18, 3], [14, 26, 4], [13, 36, 4]] };
  return leafy(crown, kind === 1 ? "stuvw" : "WXYwq", options);
}

const frostTree = (clumps, ramp, line, seed) => leafy(clumps, ramp, { seed, line, bark: "abcd", bias: 0.18, leaves: 0.3 }, (p) => {
  // Snow on the roots, and icicles below the crown.
  p.px(12, 34, "7").px(13, 34, "7").px(13, 33, "H").px(20, 34, "H").px(21, 34, "G");
  for (const [x, length] of [[9, 3], [13, 2], [23, 3], [27, 2]]) {
    let y = 30;
    while (y > 0 && !p.image.get(x, y)) y--;
    for (let j = 1; j <= length; j++) p.px(x, y + j - 1, j === length ? "F" : "H");
  }
});

function duneTree(kind) {
  // An acacia: a flat crown on a forked trunk.
  const crown = kind === 1
    ? [[17, 11, 9, 4.6], [8, 13.5, 6, 3.6], [26, 14, 6, 3.6], [17, 15, 9, 3.6]]
    : [[12, 8.5, 7.5, 4], [23, 13, 8, 4], [8, 12, 5.5, 3], [25, 16.5, 5.5, 3]];
  return (p) => {
    const fork = new Painter(TREE_W, TREE_H);
    fork.line(16, 26, 11, 15, "c", 3).line(17, 26, 23, 16, "c", 3).line(16, 26, 10, 15, "e").line(17, 25, 22, 16, "d").outline("0");
    p.paste(fork.image, 0, 0);
    trunk(p, [[17, 24, 4], [kind === 1 ? 16 : 18, 36, 5]], "bcde", { shade: 0 });
    foliage(p, crown, "WXYZg", { seed: kind * 4, line: "aW", bias: 0.05 });
  };
}

// The embers glow and fade, so this tree has its own pictures instead of the wind.
const EMBERS = ["jnp", "ijn", "hij"];
const cinderTree = (kind, step) => (p) => {
  const at = (x) => (kind === 1 ? x : TREE_W - x);
  trunk(p, [[at(18), 16, 4], [at(16), 25, 5], [at(17), 36, 6]], "0112", { flare: 2.5 });
  const clumps = [[14, 8, 7, 5.5], [22, 10, 6.5, 5.5], [9, 14, 5.5, 5], [17, 16, 7.5, 5.5], [25.5, 17, 5, 4.5]];
  foliage(p, clumps.map(([x, y, rx, ry]) => [at(x), y, rx, ry]), "0h123", { seed: kind * 7, line: "00", leaves: 0.6, bias: -0.05 });
  scatter(p, 7, kind, onLeaves(p, 22), (x, y, i) => {
    const [dark, middle, bright] = EMBERS[(i + step) % 3];
    if (i % 3) p.px(x, y, middle).px(x + 1, y, dark);
    else p.px(x, y, bright).px(x + 1, y, middle).px(x, y + 1, middle).px(x - 1, y, dark).px(x + 1, y + 1, dark);
  });
  [[16, 24], [15, 25], [15, 26], [16, 27], [17, 28], [17, 29], [16, 31], [16, 32], [18, 33]].forEach(([x, y], i) => p.px(at(x), y, EMBERS[(step + (i >> 1)) % 3][1]));
};

const cityTree = (clumps, ramp, line = "rs", pot = false) => (p) => {
  trunk(p, [[MID, 21, 3], [MID, 34, 3]], "bcde", { flare: 0 });
  foliage(p, clumps, ramp, { seed: 5, line, leaves: 0.6 });
  if (pot) {
    p.poly([[11, 28], [23, 28], [21, 36], [13, 36]], "0").poly([[12, 29], [22, 29], [20, 35], [14, 35]], "n").rect(13, 30, 2, 5, "o")
      .rect(19, 30, 2, 3, "m").rect(18, 33, 2, 2, "m");
    p.rect(10, 26, 14, 4, "0").rect(11, 27, 12, 2, "o").rect(11, 27, 12, 1, "p").rect(19, 28, 4, 1, "n").rect(14, 26, 6, 1, "a")
      .rect(16, 24, 2, 3, "d").px(16, 24, "e").px(16, 25, "e");
    return;
  }
  // A ring of pale stone around some earth.
  p.ellipse(16.5, 32.5, 6.5, 3, "1").ellipse(16.5, 32, 5.6, 2.4, "5").ellipse(16.5, 32, 5, 1.6, "6").ellipse(16.5, 32, 3.6, 1.2, "b");
  p.rect(15, 28, 1, 4, "e").rect(16, 28, 1, 4, "d").rect(17, 28, 1, 4, "c").rect(18, 28, 1, 4, "0").rect(14, 28, 1, 4, "0");
};

/** A small tree that grows between large ones. */
const SMALL = [[17, 15, 6, 5], [12, 20, 5, 4.5], [22, 20.5, 5, 4.5], [17, 23.5, 6, 4]];
const young = (ramp, line, bark = "bcde") =>
  leafy(SMALL, ramp, { seed: 2, line, bark, stem: [[MID, 25, 3], [MID, 36, 4]], trunk: { flare: 1.5 }, bias: -0.1 });

/**
 * The trees of each theme, in groves of the same colours: [how often, [how often, how to
 * paint it]...]. An array of painters is an animation, and the others bend in the wind.
 */
const TREES = {
  meadow: [[1,
    [5, leafy(ROUND, "stuvw", { seed: 3 })],
    [5, leafy(WIDE, "stuvw", { seed: 8 })],
    [4, leafy(TOWER, "stuvw", { seed: 5 })],
    [1.5, leafy(ROUND, "stuvw", { seed: 21 }, (p) => fruit(p, "lkji", 7, 4))],
    [1.5, leafy(WIDE, "stuvw", { seed: 13 }, (p) => blossoms(p, "7qQ", 9, 6))],
    [0.4, leafy(TOWER, "NOPQV", { seed: 9, line: "IN" })],
  ]],
  wood: [
    [3, [4, woody(BIG, "rstu", "0r", 4)], [4, woody(TOWER, "rstu", "0r", 7)], [2, woody(WIDE, "rstuv", "0r", 2)]],
    [2, [3, woody(BIG, "rxyz", "0x", 12)], [3, woody(ROUND, "xsyz", "0x", 15)], [2, woody(TOWER, "rstu", "0r", 9)]],
  ],
  coast: [
    [1, [1, coastTree(1, "teal")], [1, coastTree(2, "teal")]],
    [1, [1, coastTree(1, "lime")], [1, coastTree(2, "lime")]],
  ],
  mire: [[1, [1, mireTree(1)], [1, mireTree(2)]]],
  highland: [[1, [1, highlandTree(1)], [1, highlandTree(2)]]],
  frost: [[1, [1, frostTree(ROUND, "xEG7", "CD", 6)], [1, frostTree(TOWER, "xyGH7", "Cx", 5)]]],
  dune: [[1, [1, duneTree(1)], [1, duneTree(2)]]],
  cinder: [[1, [1, [0, 1, 2].map((step) => cinderTree(1, step))], [1, [0, 1, 2].map((step) => cinderTree(2, step))]]],
  city: [[1,
    [3, cityTree([[17, 12.5, 11.5, 11]], "stuvw")],
    [3, cityTree([[17, 6.5, 6, 5.5], [17, 16, 9.5, 8]], "stuvw")],
    [1, cityTree([[17, 12.5, 11.5, 11]], "NOPQV", "IN")],
  ]],
  // In houses.
  potted: [[1, [3, cityTree([[17, 13, 9, 9]], "stuvw", "rs", true)], [2, cityTree([[17, 7, 5, 5], [17, 16, 8, 7]], "stuvw", "rs", true)]]],
};
const YOUNG = { meadow: young("stuvw", "rs"), wood: young("rstu", "0r", "abcd"), coast: young("stuvw", "rs", "cdef"), frost: young("xyGH7", "Cx", "abcd") };
// The dark leaves that show between the trees of a forest: colours, outline, and whether it is a tall one.
const SHADE = {
  meadow: ["rsst", "0r", true], wood: ["0rrs", "0r", true], coast: ["rsst", "rs", true], frost: ["CxyE", "Cx", true],
  mire: ["1WWX", "1W"], highland: ["rstu", "rs"], dune: ["aWWX", "aW"], cinder: ["0h12", "0a"], city: ["rsst", "0r", true], potted: ["rsst", "0r", true],
};

// The plants of dungeons and houses are those of a region that is like them.
const LIKE = {
  house: "city", shop: "city", tower: "city", opera: "city", cave: "wood", oak: "wood", tide: "coast", mill: "highland", cathedral: "frost",
    tomb: "dune", forge: "cinder", manor: "mire",
};
/** Near the border of two regions, the plants of both mix. */
function plantTheme(map, tx, ty) {
  const x = tx + Math.round(hash2(tx, ty, 41) * 4 - 2), y = ty + Math.round(hash2(tx, ty, 42) * 4 - 2);
  const theme = map.inside(x, y) ? map.theme(x, y) : map.theme(tx, ty);
  return TREES[theme] ? theme : LIKE[theme] ?? "meadow";
}

const isTree = (map, tx, ty) => map.over(tx, ty) === V.tree;

function tree(map, tx, ty, tick) {
  let theme = plantTheme(map, tx, ty);
  if (theme === "city" && !THEMES[map.theme(tx, ty)]?.outdoors) theme = "potted";
  const inside = isTree(map, tx - 1, ty) && isTree(map, tx + 1, ty);
  // In a forest, every second tree makes room for the crowns of the others.
  if (inside && (tx + ty) & 1) {
    if (ty < map.h - 1 && isTree(map, tx, ty + 1) && isTree(map, tx - 1, ty + 1) && isTree(map, tx + 1, ty + 1)) {
      const [ramp, line, high] = SHADE[theme];
      const clumps = high ? [[11, 7, 6, 6], [7, 13, 5, 5], [15, 13.5, 5, 5]] : [[11, 11, 6, 5], [6, 15, 5, 4], [15.5, 15, 5, 4]];
      const image = keep(`shade ${theme}`, () => picture(22, 22, (p) => foliage(p, clumps, ramp, { line })));
      return { image, dx: -3, dy: -14 };
    }
    if (YOUNG[theme]) {
      const frames = keep(`young ${theme}`, () => windy(picture(TREE_W, TREE_H, YOUNG[theme]), 1));
      return { image: frames[Math.min(1, wind(tx, ty, tick))], dx: 8 - MID, dy: 16 - TREE_H };
    }
  }
  const groves = TREES[theme];
  const grove = pick(groves, hash2(Math.floor(tx / 5 + hash2(tx, ty, 14) * 0.6), Math.floor(ty / 4 + hash2(tx, ty, 15) * 0.6), 13));
  const list = groves[grove].slice(1);
  const kind = pick(list, hash2(tx, ty, 11));
  const { frames, glows } = keep(`tree ${theme} ${grove} ${kind}`, () => treeFrames(list[kind][1]));
  const step = glows ? Math.floor(tick / 16 + hash2(tx, ty, 16) * 3) % frames.length : wind(tx, ty, tick);
  // No two trees of a forest stand in line.
  const right = Math.round((hash2(tx, ty, 12) - 0.5) * (inside ? 3 : 2));
  const up = inside && isTree(map, tx, ty + 1) ? Math.round(hash2(tx, ty, 17) * 3) : 0;
  return { image: frames[step], dx: 8 - MID + right, dy: 16 - TREE_H - up };
}

function treeFrames(make) {
  const glows = Array.isArray(make);
  return { glows, frames: glows ? make.map((paint) => picture(TREE_W, TREE_H, paint)) : windy(picture(TREE_W, TREE_H, make)) };
}

// ---------------------------------------------------------------- pines

/** A pine: skirts of needles [top, bottom, half its width], from the highest to the lowest. */
function pine(p, skirts, ramp, { line = "0r", snow = null, stem = "abcd", seed = 1, embers = null } = {}) {
  const cx = MID;
  trunk(p, [[cx, 28, 5], [cx, 36, 5]], stem, { flare: 1.6, shade: 5 });
  const out = new Image(p.w, p.h);
  for (let i = skirts.length - 1; i >= 0; i--) {
    const [top, bottom, half] = skirts[i];
    const layer = new Image(p.w, p.h);
    for (let x = Math.floor(cx - half); x <= Math.ceil(cx + half); x++) {
      const u = (x + 0.5 - cx) / half;
      // The needles end in points, lower in the middle than at the sides.
      const points = [0, 1.6, 2.4, 1][(((x + i * 2 + seed) % 4) + 4) % 4];
      const low = bottom - 3 * u * u - points;
      for (let y = top; y <= low; y++) {
        const t = (y - top) / (bottom - top);
        if (Math.abs(x + 0.5 - cx) > half * t ** 0.9 + 0.6) continue;
        const streak = hash2(x + (y >> 1), i, seed) * 0.5 - 0.25;
        const light = -0.75 * u + 0.45 * t - 0.25 + streak + (low - y < 1.2 ? 0.25 : 0);
        let colour = tone(ramp, (light * 0.5 + 0.5) * ramp.length);
        if (snow) {
          const depth = -u * 0.5 + 0.35 - Math.abs(t - 0.45) * 0.9 + hash2(x >> 1, i, seed + 3) * 0.35;
          if (depth > 0.32) colour = snow[2];
          else if (depth > 0.16) colour = snow[1];
          else if (depth > 0.08) colour = snow[0];
        }
        layer.set(x, y, C[colour]);
      }
    }
    // The shadow that a skirt throws on the one below.
    if (i < skirts.length - 1) {
      for (let y = p.h - 1; y > 1; y--) {
        for (let x = 0; x < p.w; x++) {
          if (out.get(x, y) && !layer.get(x, y) && (layer.get(x, y - 1) || layer.get(x, y - 2))) out.set(x, y, C[layer.get(x, y - 1) ? line[0] : ramp[0]]);
        }
      }
    }
    out.paste(layer, 0, 0);
  }
  tidy(out);
  edge(out, line);
  p.paste(out, 0, 0);
  if (embers) scatter(p, 8, seed, onLeaves(p, 30), (x, y, i) => p.px(x, y, embers[i % 2 ? 1 : 2]).px(x + 1, y, embers[0]));
}

const TALL_PINE = [[0, 11, 6], [6, 18, 9], [12, 25, 11.5], [18, 32, 13.5]];
const STOUT_PINE = [[4, 15, 7.5], [10, 23, 11], [17, 32, 14]];
const SLIM_PINE = [[1, 9, 4.5], [6, 15, 6.5], [11, 21, 8], [16, 27, 9.5], [21, 32, 10.5]];
const PINE_LOOKS = {
  meadow: ["rstuv", { line: "0r" }],
  wood: ["0rsyz", { line: "0r" }],
  coast: ["rstuv", { line: "0r" }],
  mire: ["1WXYZ", { line: "01" }],
  highland: ["rstuv", { line: "0r" }],
  frost: ["Cxyz", { line: "CC", snow: "FH7" }],
  dune: ["WXYZg", { line: "aW" }],
  cinder: ["0a123", { line: "00", stem: "0112", embers: "jnp" }],
  city: ["rstuv", { line: "0r" }],
};
function pineTile(map, tx, ty, tick) {
  const theme = plantTheme(map, tx, ty);
  const kind = Math.floor(hash2(tx, ty, 18) * 3);
  const frames = keep(`pine ${theme} ${kind}`, () => {
    const [ramp, options] = PINE_LOOKS[theme];
    return windy(picture(TREE_W, TREE_H, (p) => pine(p, [TALL_PINE, STOUT_PINE, SLIM_PINE][kind], ramp, { ...options, seed: kind + 1 })));
  });
  return { image: frames[wind(tx, ty, tick)], dx: 8 - MID + Math.round(hash2(tx, ty, 12) * 2 - 1), dy: 16 - TREE_H };
}

// ---------------------------------------------------------------- palms

/** A leaf of a palm, from the top of the trunk along a curve to its tip. */
function frond(p, [x0, y0], [mx, my], [x1, y1], ramp, line) {
  const layer = new Painter(p.w, p.h);
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, a = (1 - t) ** 2, b = 2 * t * (1 - t), c = t * t;
    const x = Math.round(a * x0 + b * mx + c * x1), y = Math.round(a * y0 + b * my + c * y1);
    const length = Math.round(1 + 4.2 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12)) - ((x & 1) ? 1.4 : 0));
    for (let j = 0; j < Math.max(1, length); j++) {
      if (layer.image.get(x, y + j) && j > 0) continue;
      layer.px(x, y + j, ramp[j === 0 ? 3 : j === 1 ? 2 : j < length - 1 ? 1 : 0]);
    }
  }
  edge(layer.image, line);
  p.paste(layer.image, 0, 0);
}

function palm(p, kind, ramp, { line = "0r", nuts = "edcb", sway = 0 } = {}) {
  const top = [[16, 12], [20, 11], [14, 13]][kind], foot = [[18, 36], [14, 36], [17, 36]][kind];
  // The trunk has a ring every three rows.
  const bark = new Painter(p.w, p.h);
  for (let y = top[1]; y < foot[1]; y++) {
    const t = (y - top[1]) / (foot[1] - top[1]);
    const x = top[0] + (foot[0] - top[0]) * t ** 1.8 + Math.sin(t * Math.PI) * [2, -2.5, 1.5][kind];
    const wide = y > foot[1] - 3 ? 6 : 4, from = Math.round(x - wide / 2);
    for (let i = 0; i < wide; i++) bark.px(from + i, y, (y - top[1]) % 3 === 2 ? "bccb"[Math.min(i, 3)] : i === 0 ? "f" : i < wide / 2 ? "e" : i < wide - 1 ? "d" : "c");
  }
  p.paste(bark.outline("0").image, 0, 0);
  const [x, y] = top;
  // Each leaf: the point that its curve bends towards, and its tip. The first ones are at the back.
  for (const [mx, my, dx, dy] of [[-3, -9, -8, -8], [4, -10, 9, -7], [-9, -9, -14, 0], [10, -8, 14, 1], [-7, -3, -11, 9], [8, -3, 11, 9], [-1, -4, -2, 9]]) {
    frond(p, [x, y], [x + mx, y + my], [x + dx + sway, y + dy], ramp, line);
  }
  for (const [nx, ny] of [[-3, 1], [2, 1], [0, 3]]) {
    p.rect(x + nx - 1, y + ny, 4, 3, "0").rect(x + nx, y + ny - 1, 2, 5, "0").rect(x + nx, y + ny, 2, 3, nuts[2]).px(x + nx, y + ny, nuts[0])
      .px(x + nx + 1, y + ny, nuts[1]).px(x + nx + 1, y + ny + 2, nuts[3]);
  }
}

function palmTile(map, tx, ty, tick) {
  const theme = map.theme(tx, ty) === "dune" ? "dune" : "coast";
  const kind = Math.floor(hash2(tx, ty, 19) * 3);
  const frames = keep(`palm ${theme} ${kind}`, () => [0, 1, 2].map((sway) => picture(TREE_W, TREE_H, (p) =>
    palm(p, kind, theme === "dune" ? "sXYZ" : "stuw", { line: theme === "dune" ? "aW" : "rs", nuts: theme === "dune" ? "ponm" : "edcb", sway }))));
  return { image: frames[wind(tx, ty, tick)], dx: 8 - 17, dy: 16 - TREE_H };
}

// ---------------------------------------------------------------- dead trees

// Branches as lines [x0, y0, x1, y1, width]. The trunk is added below them.
const BRANCHES = [
  [[17, 24, 10, 17, 3], [10, 17, 5, 15, 2], [5, 15, 2, 11, 1], [9, 16, 9, 10, 1], [9, 11, 6, 7, 1], [18, 23, 24, 17, 3], [24, 17, 28, 9, 2],
    [26, 14, 31, 13, 1], [28, 9, 27, 4, 1], [17, 20, 16, 11, 2], [16, 11, 19, 4, 1], [16, 12, 13, 7, 1]],
  [[18, 24, 24, 18, 3], [24, 18, 30, 17, 2], [30, 17, 32, 12, 1], [26, 17, 25, 11, 1], [16, 22, 13, 13, 3], [13, 13, 16, 6, 2], [15, 8, 21, 4, 1],
    [16, 6, 14, 1, 1], [13, 14, 6, 11, 2], [6, 11, 3, 6, 1], [8, 11, 9, 6, 1]],
];
const DEAD_LOOKS = {
  meadow: ["bcde", "0"], wood: ["abcd", "0"], coast: ["def9", "a"], mire: ["aIbc", "0"], highland: ["1345", "0"], frost: ["1234", "C"],
    dune: ["de9g", "a"], cinder: ["0012", "0"], city: ["abcd", "0"],
};
function deadTree(p, kind, theme) {
  const [ramp, line] = DEAD_LOOKS[theme];
  const layer = new Painter(p.w, p.h);
  for (const [x0, y0, x1, y1, width] of BRANCHES[kind]) layer.line(x0, y0, x1, y1, ramp[2], width);
  // Light on the left and top of each branch, and shadow on the other side.
  const before = layer.image.clone();
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      if (!before.get(x, y)) continue;
      if (!before.get(x - 1, y) && before.get(x + 1, y)) layer.px(x, y, ramp[3]);
      else if (!before.get(x + 1, y) && before.get(x - 1, y)) layer.px(x, y, ramp[1]);
    }
  }
  p.paste(layer.outline(line).image, 0, 0);
  trunk(p, [[MID, 19, 4], [MID + (kind ? 1 : -1), 27, 6], [MID, 36, 7]], ramp, { flare: 3, line, shade: 0, bark: 0.3 });
  // A hollow that looks like a sad eye.
  p.rect(15, 26, 3, 4, "0").px(15, 26, ramp[1]).px(17, 29, ramp[1]).px(18, 27, ramp[3]);
  if (theme === "frost") {
    const bare = p.image.clone();
    for (let x = 0; x < p.w; x++) {
      for (let y = 1; y < 32; y++) {
        if (!bare.get(x, y) || bare.get(x, y - 1) || hash2(x, y, 5) >= 0.8) continue;
        p.px(x, y, "7").px(x, y - 1, bare.get(x - 1, y - 1) || bare.get(x + 1, y - 1) ? "H" : ".");
      }
    }
  }
  if (theme === "mire" || theme === "wood") {
    for (const [x, length] of [[7, 5], [11, 4], [22, 6], [27, 5], [29, 3]]) {
      let y = 4;
      while (y < 24 && !(p.image.get(x, y) && !p.image.get(x, y + 1))) y++;
      for (let j = 1; j <= length && y < 24; j++) p.px(x, y + j, j === length ? "s" : j & 1 ? "u" : "t");
    }
    p.px(19, 30, "u").px(20, 31, "u").px(20, 30, "v").px(19, 31, "t").px(20, 32, "t").px(21, 32, "s");
  }
  if (theme === "cinder") {
    for (const [x, y] of [[16, 21], [16, 22], [17, 23], [18, 25], [16, 31], [17, 32], [17, 33], [10, 16], [24, 15]]) p.px(x, y, (x + y) % 3 ? "n" : "p");
  }
}
function deadTile(map, tx, ty) {
  const theme = plantTheme(map, tx, ty), kind = Math.floor(hash2(tx, ty, 20) * 4);
  const image = keep(`dead ${theme} ${kind}`, () => {
    const one = picture(TREE_W, TREE_H, (p) => deadTree(p, kind >> 1, theme));
    return kind & 1 ? one.flipX() : one;
  });
  return { image, dx: 8 - 17, dy: 16 - TREE_H };
}

// ---------------------------------------------------------------- bushes

const BUSH = [[8.5, 6, 4.5, 4], [14.5, 6.4, 4.2, 4], [5, 9.5, 4, 4], [11, 9.5, 4.8, 4], [17.4, 10, 3.6, 4], [7.5, 13.2, 4.5, 3.6], [14.5, 13.4, 4.5, 3.6]];
const BUSH_LOOKS = {
  meadow: { ramp: "stuvw", line: "0r", more: ["", "ljjh", "7pQ"] },
  wood: { ramp: "rstuv", line: "0r", more: ["", "GFED", "MqL"] },
  coast: { ramp: "syzAB", line: "xy", more: ["", "qpon", "QqP"] },
  mire: { ramp: "rsXYZ", line: "1r", more: ["", "MLKJ", "MLK"] },
  highland: { ramp: "stuvw", line: "0r", more: ["", "MLKJ", "LMK"] },
  frost: { ramp: "xyGH7", line: "Cx", more: ["", "ljjh", ""] },
  dune: { ramp: "aXYZg", line: "aW", more: ["", "poom", "qpo"] },
  cinder: { ramp: "0a123", line: "00", more: ["ponj", "ponj", "jih"] },
  city: { ramp: "stuvw", line: "0r", more: ["", "7pQ", "QqP"] },
};
function bush(p, theme, kind) {
  const { ramp, line, more } = BUSH_LOOKS[theme];
  if (theme === "city") foliage(p, [[11, 9.5, 8.5, 7.5]], ramp, { seed: 4, line, leaves: 0.8 });
  else {
    // Some leaves stick out, so that nobody takes it for a stone.
    const tips = theme === "frost" ? [] : [[[5, -1], [11, 1], [17, 1]], [[4, -1], [12, -1], [16, 1]], [[7, -1], [13, 1], [18, 1]]][kind];
    foliage(p, BUSH, ramp, { seed: kind * 3 + 3, line, leaves: 0.2, ruffle: 0.8, gap: 0.8, bias: 0.12, tips });
  }
  if (more[kind].length === 4) fruit(p, more[kind], 5, 3, 15);
  if (more[kind].length === 3) blossoms(p, more[kind], 5, 5, 15);
}
function bushTile(map, tx, ty, tick) {
  const theme = plantTheme(map, tx, ty), kind = pick([[5], [1.5], [1.5]], hash2(tx, ty, 21));
  const frames = keep(`bush ${theme} ${kind}`, () => windy(picture(22, 18, (p) => bush(p, theme, kind)), 1));
  return { image: frames[Math.min(1, wind(tx, ty, tick))], dx: -3, dy: -2 };
}

// ---------------------------------------------------------------- stones

// Colours of the stone of each place, from dark to light.
const STONE = {
  meadow: "23456", wood: "12345", coast: "23456", mire: "1WX45", highland: "34567", frost: "3456H", dune: "bcdef", cinder: "0a234", city: "34567",
  house: "23456", shop: "23456", cave: "12345", oak: "abcde", tide: "xy345", mill: "23456", cathedral: "34567", tomb: "bcdef", forge: "0a234",
    opera: "I2345", manor: "1I345", tower: "12345",
};
const stone = (map, tx, ty) => STONE[map.theme(tx, ty)] ?? STONE.cave;
const MOSSY = { meadow: "tuv", wood: "stu", mire: "sXY", highland: "tuv", oak: "stu" };

/** Moss or snow lies on the top of a stone, down to a wavy edge. */
function cover(p, [dark, middle, light], depth, seed) {
  const bare = p.image.clone();
  for (let x = 0; x < p.w; x++) {
    let top = 0;
    while (top < p.h && !bare.get(x, top)) top++;
    if (top > p.h * 0.55) continue;
    const down = top + 1 + Math.round(depth * (0.5 + hash2(x >> 1, seed, 8) * 0.8));
    for (let y = top + 1; y <= down && y < p.h - 2; y++) if (bare.get(x + 1, y) && bare.get(x - 1, y)) p.px(x, y, y === down ? dark : y < top + 2 ? light : middle);
  }
}

/** A stone made of flat faces, which breaks along its cracks. */
function boulder(p, ramp, theme, kind) {
  const corners = [[5, 5], [10, 1], [15, 2], [19, 7], [20, 14], [17, 20], [4, 20], [1, 15], [1, 9]];
  const shape = new Painter(p.w, p.h).poly(corners, "7").image;
  const faces = [[6, 6], [12, 4], [17, 8], [4, 12], [11, 10], [17, 14], [7, 17], [13, 18]].map(([x, y], i) => {
    const nx = (x - 10.5) / 10, ny = (y - 11) / 10;
    return [x + hash2(i, kind, 1) * 2 - 1, y + hash2(i, kind, 2) * 2 - 1, clamp(Math.floor(2.7 - nx * 1.7 - ny * 2.3), 0, 4)];
  });
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      if (!shape.get(x, y)) continue;
      const order = faces.map(([fx, fy, tone]) => [Math.hypot(fx - x, fy - y), tone]).sort((a, b) => a[0] - b[0]);
      let light = order[0][1];
      if (order[1][0] - order[0][0] < 0.9 && order[1][1] !== light) light = Math.max(light, order[1][1]) + (y < 12 ? 1 : 0); // the lit edge of a face
      p.px(x, y, tone(ramp, light));
    }
  }
  tidy(p.image);
  if (theme === "frost") cover(p, "GH7", 3, kind);
  const [heart, glow] = theme === "cinder" || theme === "forge" ? "oj" : ["0", ramp[4]];
  const inShape = (x, y, colour) => shape.get(x, y) && p.px(x, y, colour);
  const along = ([x0, y0], [x1, y1], put) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= steps; i++) put(Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps));
  };
  const crack = (points) => {
    for (let i = 1; i < points.length; i++) along(points[i - 1], points[i], (x, y) => inShape(x + 1, y + 1, glow));
    for (let i = 1; i < points.length; i++) along(points[i - 1], points[i], (x, y) => inShape(x, y, heart));
  };
  const paths = [
    [[[10, 1], [9, 5], [12, 8], [9, 12], [11, 16], [10, 20]], [[12, 8], [16, 10], [18, 14]], [[9, 12], [5, 13], [3, 17]]],
    [[[13, 1], [12, 6], [8, 8], [10, 12], [7, 16], [8, 20]], [[8, 8], [4, 9], [1, 12]], [[10, 12], [15, 13], [17, 18]]],
  ][kind];
  paths.forEach(crack);
  along(paths[0][1], paths[0][2], (x, y) => { inShape(x, y, heart); inShape(x - 1, y, heart); });
  p.outline("0");
  // Crumbs at its foot.
  p.px(1, 20, ramp[3]).px(0, 20, "0").px(1, 19, "0").px(20, 20, ramp[2]).px(21, 20, "0").px(20, 19, "0");
}

/** A heavy round stone. */
function rock(p, ramp, theme, kind) {
  p.ball(9.5, 9, 8.6, 7.6, ramp[0] + ramp);
  // A flat foot, some pits, and a shine.
  p.rect(0, 16, 20, 3, ".");
  p.rect(5, 15, 9, 1, ramp[0]);
  const pits = kind ? [[12, 7], [7, 11], [14, 11]] : [[13, 6], [10, 12], [5, 9]];
  for (const [x, y] of pits) p.px(x, y, ramp[1]).px(x + 1, y, ramp[0]).px(x + 1, y + 1, ramp[3]).px(x, y + 1, ramp[2]);
  p.px(5, 4, "7").px(6, 3, "7").px(5, 5, ramp[4]).px(7, 3, ramp[4]);
  if (MOSSY[theme]) cover(p, MOSSY[theme], kind ? 2.2 : 1.2, kind + 3);
  if (theme === "frost") cover(p, "GH7", 3.5, kind);
  p.outline("0");
}

const stoneTile = (name, w, h, paint) => (map, tx, ty) => {
  const theme = map.theme(tx, ty), kind = hash2(tx, ty, 22) < 0.5 ? 0 : 1;
  const image = keep(`${name} ${theme} ${kind}`, () => picture(w, h, (p) => paint(p, stone(map, tx, ty), theme, kind)));
  return { image, dx: 8 - (w >> 1), dy: 16 - h };
};

// ---------------------------------------------------------------- hedges and fences

const N = 1, E = 2, S = 4, W = 8;
/** Which sides have the same thing, as a sum of N, E, S and W. */
function joins(map, tx, ty, same) {
  return (same(map.over(tx, ty - 1)) && N) | (same(map.over(tx + 1, ty)) && E) | (same(map.over(tx, ty + 1)) && S) | (same(map.over(tx - 1, ty)) && W);
}

const HEDGE_LOOKS = {
  meadow: ["stuvw", "7pQ"], wood: ["rstuv", "MqL"], coast: ["stuvw", "PqO"], mire: ["rWXYZ", "MLK"], highland: ["stuvw", "LMK"], frost: ["xyGH7", ""],
  dune: ["aWXYZ", "qpo"], cinder: ["0a123", "npj"], city: ["rstuv", "QqP"], opera: ["rstuv", "PQO"], manor: ["rsWXY", "KLJ"],
};
/** A clipped hedge: a flat top that lies 10 pixels above the ground, and its front. */
function hedge(p, theme, sides, kind) {
  const [ramp, flowers] = HEDGE_LOOKS[theme] ?? HEDGE_LOOKS.city;
  const left = sides & W ? 0 : 1, right = sides & E ? 16 : 15, top = sides & N ? 0 : 1, bottom = sides & S ? 26 : 25;
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      const front = y >= 16 && !(sides & S);
      // Tufts of leaves, in rows like the tiles of a roof.
      const row = Math.floor(y / 4), at = x + (row & 1) * 3 + kind * 16, u = ((at % 6) + 6) % 6, v = y % 4;
      const tuft = [[0, 1, 1, 1, 0, -1], [1, 1, 0, 0, 0, -1], [0, 0, 0, 0, -1, -1], [-1, 0, 0, -1, -1, 0]][v][u];
      let light = (front ? 1.5 - (y - 16) * 0.1 : 2.4) + tuft * 0.75 + hash2(x >> 1, y >> 1, 7 + kind) * 0.5;
      if (!front && !(sides & N) && y < top + 2) light += 1;
      if (!front && !(sides & W) && x < left + 2) light += 0.8;
      if (!(sides & E) && x > right - 3) light -= 0.9;
      if (!(sides & S) && y > 12) {
        // The rim of the top hangs over the front in small waves.
        const rim = 15 + [0, 1, 1, 0, 1, 2, 1, 0][(x + kind * 3) & 7];
        if (y <= rim) light = y > rim - 2 ? 3.6 : light + 0.5;
        else if (y <= rim + 2) light = 0.4;
      }
      p.px(x, y, tone(ramp, light));
    }
  }
  // Round corners.
  const round = (x, y, dx) => p.px(x, y, ".").px(x + dx, y, ".").px(x, y + 1, ".");
  if (!(sides & N) && !(sides & W)) round(left, top, 1);
  if (!(sides & N) && !(sides & E)) round(right - 1, top, -1);
  if (!(sides & S) && !(sides & W)) p.px(left, 24, ".");
  if (!(sides & S) && !(sides & E)) p.px(right - 1, 24, ".");
  if (flowers && kind === 2) {
    for (const [x, y] of sides & S ? [[4, 5], [11, 9]] : [[4, 5], [11, 9], [6, 20]]) {
      p.px(x, y - 1, flowers[0]).px(x - 1, y, flowers[0]).px(x + 1, y, flowers[0]).px(x, y, flowers[1]).px(x, y + 1, flowers[2]);
    }
  }
  const line = ramp[0] === "0" ? "0" : "r", image = p.image.clone();
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      if (image.get(x, y)) continue;
      const full = (dx, dy) => image.get(x + dx, y + dy);
      if (full(1, 0) || full(-1, 0) || full(0, 1) || full(0, -1)) p.px(x, y, full(0, -1) || full(-1, 0) ? "0" : line);
    }
  }
}
function hedgeTile(map, tx, ty) {
  const theme = map.theme(tx, ty), sides = joins(map, tx, ty, (over) => over === V.hedge), kind = Math.floor(hash2(tx, ty, 23) * 3.4) % 3;
  return { image: keep(`hedge ${theme} ${sides} ${kind}`, () => picture(16, 26, (p) => hedge(p, theme, sides, kind))), dx: 0, dy: -10 };
}

// How the fence of each place is made: its kind, colours from dark to light, and what is on its top.
const FENCE_LOOKS = {
  meadow: ["wood", "bcdef"], wood: ["wood", "abcde", "stu"], coast: ["rope", "cdef9"], mire: ["wood", "aabcd", "sXY"], highland: ["wood", "bcdef"],
    frost: ["wood", "abcde", "GH7"],
  dune: ["rope", "bcdef"], cinder: ["iron", "01h34", "j"], city: ["iron", "01235", "p"], house: ["wood", "bcdef"], cave: ["wood", "abcde"],
    oak: ["wood", "abcde"], tide: ["rope", "bcdef"],
  mill: ["wood", "bcdef"], cathedral: ["iron", "12356", "p"], tomb: ["rope", "bcdef"], forge: ["iron", "01h34", "o"], opera: ["iron", "IJnop", "p"],
    manor: ["iron", "01235", "5"], tower: ["iron", "01235", "p"], shop: ["wood", "bcdef"],
};
/** Fences: a post in the middle of the tile, and rails to its neighbours. */
function fence(p, [style, ramp, top], sides, beam) {
  const alone = !sides;
  const west = sides & W || alone, east = sides & E || alone;
  const from = sides & W ? 0 : 2, to = sides & E ? 16 : 14;
  if (style === "iron") {
    const bar = (x) => p.rect(x, 5, 1, 13, ramp[4]).rect(x + 1, 5, 1, 13, "0").rect(x - 1, 3, 3, 2, "0").px(x, 2, "0").px(x, 3, top).px(x, 4, ramp[3]);
    if (sides & N) p.rect(6, 0, 1, 6, "0").rect(7, 0, 1, 6, ramp[4]).rect(8, 0, 1, 6, ramp[2]).rect(9, 0, 1, 6, "0");
    if (west || east) {
      const a = west ? from : 7, b = east ? to : 9;
      for (const y of [6, 14]) p.rect(a, y, b - a, 1, ramp[4]).rect(a, y + 1, b - a, 1, ramp[1]).rect(a, y + 2, b - a, 1, "0");
    }
    if (west) bar(3);
    if (east) bar(12);
    // The post, with a round knob.
    p.rect(5, 6, 6, 12, "0").rect(6, 6, 1, 12, ramp[4]).rect(7, 6, 2, 12, ramp[3]).rect(9, 6, 1, 12, ramp[1]).rect(5, 15, 6, 3, "0")
      .rect(6, 15, 3, 2, ramp[4]).rect(9, 15, 1, 2, ramp[2]);
    p.rect(6, 1, 4, 6, "0").rect(5, 2, 6, 3, "0").rect(6, 2, 4, 3, top).rect(7, 1, 2, 5, top).px(7, 2, "7").px(9, 4, ramp[2]).px(8, 5, ramp[2]).px(7, 0, "0").px(8, 0, "0");
    return;
  }
  if (sides & N) {
    p.rect(5, 0, 6, 6, "0").rect(6, 0, 1, 6, ramp[4]).rect(7, 0, 2, 6, ramp[3]).rect(9, 0, 1, 6, ramp[1]);
    if (style === "rope") p.rect(5, 0, 6, 6, ".").rect(6, 0, 4, 6, "0").rect(7, 0, 1, 6, "9").rect(8, 0, 1, 6, "8").px(8, 1, "d").px(7, 3, "d").px(8, 5, "d");
  }
  if (beam && style === "wood") {
    // Every second tile of a fence from north to south has no post.
    p.rect(5, 0, 6, 18, "0").rect(6, 0, 1, 18, ramp[3]).rect(7, 0, 1, 18, ramp[2]).rect(8, 0, 2, 18, ramp[1]).rect(7, 4, 1, 3, ramp[1]).rect(7, 11, 1, 2, ramp[1]);
    if (top === "GH7") p.rect(6, 0, 1, 18, top[2]).rect(7, 0, 1, 18, top[1]).px(7, 6, ramp[2]).px(7, 7, ramp[2]).px(7, 13, ramp[2]);
    return;
  }
  if (style === "rope") {
    const rope = (x, y) => p.px(x, y - 1, "0").px(x, y, (x + y) % 3 ? "9" : "d").px(x, y + 1, (x + y) % 3 ? "8" : "c").px(x, y + 2, "0");
    for (let x = from; x < to; x++) {
      if ((x < 8 && !west) || (x >= 8 && !east)) continue;
      const far = Math.abs(x + 0.5 - 8);
      rope(x, alone ? 7 + Math.round(far) : 12 - Math.round((8 - far) ** 2 / 13)); // it hangs lowest halfway to the next post
    }
  } else {
    for (const y of [6, 11]) {
      const a = west ? from : 8, b = east ? to : 8;
      if (a === b) continue;
      p.rect(a, y, b - a, 4, "0").rect(a, y + 1, b - a, 1, ramp[4]).rect(a, y + 2, b - a, 1, ramp[2]);
      for (let x = a; x < b; x++) if (hash2(x, y, sides) < 0.2) p.px(x, y + 1, ramp[3]);
      if (!(sides & W) && west) p.rect(a, y, 1, 4, "0");
      if (!(sides & E) && east) p.rect(b - 1, y, 1, 4, "0");
    }
  }
  // The post, with a cut top that catches the light.
  p.rect(5, 3, 6, 15, "0").rect(6, 2, 4, 1, "0").rect(6, 3, 4, 2, ramp[4]).rect(6, 5, 1, 13, ramp[4]).rect(7, 5, 1, 13, ramp[3])
    .rect(8, 5, 1, 13, ramp[2]).rect(9, 5, 1, 13, ramp[1]);
  p.px(9, 4, ramp[3]).px(6, 4, "g").px(7, 9, ramp[2]).px(7, 10, ramp[2]).px(8, 14, ramp[1]).px(7, 15, ramp[2]);
  if (style === "wood") p.px(8, 7, "0").px(8, 12, "0"); // nails
  if (style === "rope") p.rect(5, 6, 6, 1, "0").rect(6, 7, 4, 1, "9").rect(6, 8, 4, 1, "8").rect(5, 9, 6, 1, "0").px(7, 7, "d").px(9, 7, "d").px(6, 8, "d").px(8, 8, "d");
  if (top === "GH7") {
    p.rect(5, 1, 6, 3, top[2]).rect(5, 3, 6, 1, top[0]).rect(6, 0, 4, 1, "4").px(4, 2, "4").px(11, 2, "4").px(5, 1, "4").px(10, 1, "4");
    for (let x = from; x < to; x++) {
      if ((x >= 5 || !west) && (x <= 10 || !east)) continue;
      p.px(x, 6, hash2(x, 1, 2) < 0.75 ? top[2] : top[1]).px(x, 7, hash2(x, 2, 2) < 0.4 ? top[1] : ramp[4]).px(x, 5, "4");
    }
  } else if (top) p.px(6, 3, top[2]).px(7, 3, top[2]).px(8, 3, top[1]).px(6, 4, top[1]).px(6, 5, top[0]).px(9, 16, top[1]).px(9, 17, top[0]).px(8, 17, top[1]);
}
const fenceLike = (over) => over === V.fence || over === V.wall || over === V.cliff;
function fenceTile(map, tx, ty) {
  const theme = map.theme(tx, ty), sides = joins(map, tx, ty, (over) => over === V.fence);
  // A fence that ends at a wall reaches it.
  const ends = (fenceLike(map.over(tx + 1, ty)) && E) | (fenceLike(map.over(tx - 1, ty)) && W);
  const beam = (sides | ends) === (N | S) && (ty & 1) === 1;
  const image = keep(`fence ${theme} ${sides | ends} ${beam}`, () => picture(16, 18, (p) => fence(p, FENCE_LOOKS[theme] ?? FENCE_LOOKS.meadow, sides | ends, beam)));
  return { image, dx: 0, dy: -2 };
}

// ---------------------------------------------------------------- things of the wild

/** A tree that was cut, with the rings of its years. */
function stump(p, theme, kind) {
  const [bark, wood, top] = { frost: ["abcd", "def", "GH7"], cinder: ["0112", "233", null], mire: ["aIbc", "cde", "sXY"],
    wood: ["abcd", "def", "stu"], dune: ["bcde", "efg"] }[theme] ?? ["bcde", "efg"];
  trunk(p, [[10, 5, 13], [10, 17, 13]], bark, { flare: 2.4, shade: 0, bark: 0.35 });
  p.ellipse(9.5, 5, 7.4, 3.9, "0").ellipse(9.5, 5, 6.5, 3.2, wood[1]).ellipse(9.5, 5, 5, 2.4, wood[2]).ellipse(9.5, 5, 3.6, 1.7, wood[0])
    .ellipse(9.5, 5, 2.8, 1.2, wood[2]).ellipse(9.5, 5, 1, 0.3, wood[0]);
  p.line(10, 5, 14, 7, wood[0]).px(3, 5, wood[0]).px(16, 5, wood[0]);
  if (kind === 1) {
    // A small mushroom grows on it.
    p.rect(14, 11, 2, 3, "V").rect(12, 8, 6, 3, "P").rect(13, 7, 4, 1, "Q").px(13, 9, "V").px(16, 8, "V").rect(12, 10, 6, 1, "O")
      .rect(11, 8, 1, 3, "0").rect(18, 8, 1, 3, "0").rect(12, 7, 1, 1, "0").rect(17, 7, 1, 1, "0").rect(13, 6, 4, 1, "0").rect(12, 11, 2, 1, "0")
      .rect(16, 11, 2, 1, "0").rect(13, 12, 1, 2, "0").rect(16, 12, 1, 2, "0");
  } else if (kind === 2) {
    // A young shoot.
    p.px(9, 4, "t").px(9, 3, "u").px(9, 2, "u").px(8, 1, "v").px(7, 1, "v").px(7, 2, "u").px(10, 0, "w").px(11, 0, "v").px(10, 1, "v").px(11, 1, "u");
  }
  if (top === "GH7") {
    p.ellipse(9.5, 4.4, 6.5, 3, "7").ellipse(9.5, 6, 6.2, 1.8, "H").ellipse(9, 4, 4.6, 1.8, "7").px(5, 9, "H").px(6, 9, "H").px(6, 10, "G").px(13, 9, "G");
    for (let x = 3; x < 17; x++) for (let y = 1; y < 6; y++) if (p.image.get(x, y) && !p.image.get(x, y - 1)) p.px(x, y - 1, "3");
  } else if (theme === "cinder") {
    p.px(6, 9, "n").px(6, 10, "p").px(7, 11, "n").px(7, 12, "j").px(12, 5, "j").px(11, 6, "n").px(13, 13, "n").px(13, 14, "j");
  } else if (top) p.px(4, 9, top[2]).px(5, 9, top[2]).px(4, 10, top[1]).px(5, 10, top[1]).px(5, 11, top[1]).px(5, 12, top[0]).px(3, 7, top[2]).px(4, 7, top[2]).px(5, 8, top[1]);
}

const CAPS = {
  meadow: ["hijk", "7"], wood: ["NOPQ", "V"], coast: ["mnop", "q"], mire: ["IJKL", "q"], highland: ["hijk", "7"], frost: ["CDEF", "H"],
    dune: ["bcde", "g"], cinder: ["hijn", "p"], city: ["hijk", "7"],
  oak: ["NOPQ", "V"], cave: ["xyzA", "B"], tide: ["xyzA", "B"], tomb: ["mnop", "q"], forge: ["hijn", "p"], manor: ["IJKL", "q"],
};
/** A mushroom as large as a chair. */
function toadstool(p, theme, kind) {
  const [cap, dots] = CAPS[theme] ?? CAPS.wood;
  const one = (cx, foot, w, h, tall) => {
    const layer = new Painter(p.w, p.h);
    const top = foot - tall - h;
    // The stalk, with a skirt.
    layer.rect(cx - 2, foot - tall - 1, 4, tall + 1, "U").rect(cx - 2, foot - tall - 1, 1, tall + 1, "V")
      .rect(cx + 1, foot - tall - 1, 1, tall + 1, "T").rect(cx - 3, foot - 2, 1, 2, "V").rect(cx + 2, foot - 2, 1, 2, "T")
      .rect(cx - 2, foot - tall, 4, 1, "S");
    // The cap: a dome with a dark rim below.
    for (let y = top; y <= top + h; y++) {
      const v = (y - top) / h, half = v < 0.75 ? w * Math.sqrt(1 - (1 - v / 0.75) ** 2) : w * (1 - (v - 0.75) * 0.9);
      for (let x = Math.round(cx - half); x < Math.round(cx + half); x++) {
        const u = (x + 0.5 - cx) / w, light = 0.95 - v * 0.75 - u * 0.45 - (u > 0.6 ? 0.2 : 0);
        layer.px(x, y, v > 0.82 ? cap[0] : tone(cap, light * 3.6));
      }
    }
    const spots = w > 6 ? [[-4, 0.36, 2], [1, 0.16, 2], [4, 0.52, 2], [-1, 0.58, 1], [-7, 0.62, 1]] : [[-2, 0.3, 1], [2, 0.5, 1]];
    for (const [dx, v, size] of spots) layer.rect(cx + dx, top + Math.round(v * h), size, size, dots)
      .px(cx + dx + size - 1, top + Math.round(v * h) + size - 1, size > 1 ? cap[3] : dots);
    p.paste(layer.outline("0").image, 0, 0);
  };
  if (kind === 0) one(11, 21, 9, 11, 8);
  else if (kind === 1) { one(15, 19, 5, 7, 6); one(8, 21, 7, 9, 5); } else { one(7, 18, 5, 7, 8); one(13, 21, 7, 8, 5); }
}

/** A cactus. The ribs of its body catch the light. */
function cactus(p, kind) {
  const body = new Painter(p.w, p.h);
  const rib = "wvuvuts";
  const column = (x, top, bottom, w) => {
    for (let i = 0; i < w; i++) {
      const cut = i === 0 || i === w - 1 ? (w > 5 ? 3 : 1) : w > 5 && (i === 1 || i === w - 2) ? 1 : 0;
      body.rect(x + i, top + cut, 1, bottom - top - cut, w > 5 ? rib[Math.floor((i * 7) / w)] : "vuts"[i]);
    }
  };
  if (kind === 0) {
    column(8, 4, 28, 8);
    column(2, 11, 18, 4);
    column(18, 8, 15, 4);
    body.rect(3, 17, 5, 3, "t").rect(4, 17, 4, 1, "v").rect(5, 18, 3, 1, "u").px(2, 17, "v").px(3, 17, "u").px(3, 19, "s");
    body.rect(16, 14, 5, 3, "s").rect(16, 14, 4, 1, "u").rect(16, 15, 3, 1, "t").px(21, 14, "s").px(20, 16, ".");
  } else if (kind === 1) {
    p.ball(11.5, 18.5, 9, 8.4, "rstuv");
    for (const x of [5, 8, 11, 14, 17]) {
      for (let y = 10; y < 27; y++) {
        const wide = 0.75 + 0.3 * Math.sin(((y - 10) / 17) * Math.PI); // the grooves follow the ball
        if (p.image.get(x, y) && p.image.get(x, y - 1)) p.px(Math.round(11.5 + (x - 11.5) * wide), y, y < 16 ? "u" : "t");
      }
    }
    body.paste(p.image, 0, 0);
  } else {
    // Prickly pears: flat pads that grow out of each other.
    for (const [x, y, rx, ry] of [[12, 21.5, 5, 6], [5.5, 14, 3.8, 5.4], [18, 12.5, 4, 5.8], [11.5, 8.5, 3.6, 5]]) {
      const pad = new Painter(p.w, p.h).ball(x, y, rx, ry, "stuvw");
      pad.outline("r");
      body.paste(pad.image, 0, 0);
    }
  }
  p.paste(body.image, 0, 0).outline("0");
  const spikes = [
    [[10, 8], [13, 11], [10, 15], [13, 19], [10, 23], [13, 25], [3, 14], [19, 11]],
    [[7, 14], [11, 13], [15, 14], [9, 18], [14, 18], [6, 20], [17, 20], [11, 23]],
    [[10, 19], [14, 22], [11, 25], [5, 12], [7, 16], [16, 11], [18, 15], [11, 7]],
  ][kind];
  for (const [x, y] of spikes) p.px(x, y, "g").px(x + 1, y + 1, "s");
  const outer = [[[6, 9], [17, 21], [6, 24], [0, 14], [23, 11], [17, 7]], [[1, 14], [22, 14], [0, 20], [23, 20]], [[0, 12], [22, 11], [6, 23], [19, 22]]][kind];
  for (const [x, y] of outer) p.px(x, y, "g");
  const flower = (x, y) => p.rect(x - 2, y - 1, 5, 3, "0").rect(x - 1, y - 2, 3, 5, "0").rect(x - 1, y, 3, 1, "P").rect(x, y - 1, 1, 3, "P")
    .px(x, y, "p").px(x - 1, y - 1, "Q").px(x + 1, y - 1, "P").px(x - 1, y + 1, "O").px(x + 1, y + 1, "O");
  if (kind === 0) flower(12, 3);
  if (kind === 1) flower(11, 9);
  if (kind === 2) for (const [x, y] of [[12, 3], [15, 7], [19, 6], [5, 8]]) p.rect(x - 1, y - 1, 3, 3, "0").px(x, y, "P").px(x, y - 1, "Q").px(x + 1, y, "O");
}

/** Old stones with music on them. */
function grave(p, ramp, theme, kind) {
  // Earth in front.
  p.ellipse(9.5, 20, 8.6, 2.6, "0").ellipse(9.5, 20, 7.8, 1.9, theme === "frost" ? "H" : "b").ellipse(8.5, 19.6, 5.6, 1.1, theme === "frost" ? "7" : "c");
  const shape = new Painter(p.w, p.h);
  if (kind === 0) shape.ellipse(9.5, 8, 6.5, 6.5, "7").rect(3, 8, 14, 12, "7");
  else if (kind === 1) shape.poly([[4, 19], [4, 6], [7, 2], [12, 2], [15, 6], [15, 19]], "7").rect(2, 16, 16, 4, "7");
  else shape.poly([[3, 20], [3, 7], [6, 8], [8, 5], [11, 9], [13, 7], [16, 11], [16, 20]], "7");
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      if (!shape.image.get(x, y)) continue;
      const edgeLit = !shape.image.get(x - 1, y) || !shape.image.get(x, y - 1), edgeDark = !shape.image.get(x + 1, y) || !shape.image.get(x + 2, y);
      const pit = hash2(x, y, kind + 60);
      p.px(x, y, edgeLit ? ramp[4] : edgeDark ? ramp[1] : pit < 0.06 ? ramp[2] : pit > 0.95 ? ramp[4] : ramp[3]);
    }
  }
  if (kind === 1) p.rect(2, 16, 16, 1, ramp[4]).rect(2, 17, 16, 3, ramp[2]).rect(4, 15, 12, 1, ramp[1]);
  // A note, or a rest for who has fallen silent.
  const carve = [
    [[8, 6], [9, 6], [10, 6], [11, 6], [12, 6], [8, 7], [12, 7], [8, 8], [12, 8], [8, 9], [12, 9], [7, 10], [8, 10], [11, 10], [12, 10], [7, 11], [8, 11], [11, 11], [12, 11]],
    [[8, 5], [9, 6], [10, 7], [9, 8], [8, 9], [9, 10], [10, 11], [9, 11], [8, 11], [8, 12], [9, 13]],
    [[5, 11], [6, 11], [7, 11], [8, 11], [5, 13], [6, 13], [7, 13]],
  ][kind];
  for (const [x, y] of carve) p.px(x + 1, y + 1, ramp[4]);
  for (const [x, y] of carve) p.px(x, y, ramp[0]);
  if (kind === 2) p.px(12, 10, "0").px(12, 11, "0").px(13, 12, "0").px(12, 13, "0").px(12, 14, "0").px(13, 15, ramp[1]);
  p.outline("0");
  const moss = MOSSY[theme];
  if (theme === "frost") cover(p, "GH7", 2.5, kind);
  else if (moss || theme === "manor") {
    const [dark, middle, light] = moss ?? "stu";
    p.px(4, 15, middle).px(5, 16, light).px(4, 16, light).px(4, 17, middle).px(5, 17, middle).px(6, 17, dark).px(5, 18, dark).px(4, 18, middle)
      .px(14, 6 + kind * 3, middle).px(14, 7 + kind * 3, dark);
  }
}

// ---------------------------------------------------------------- posts and pillars

// The golden lyre that the Harp Hook grabs. It looks the same everywhere.
const LYRE = `
  .00.........00.
  0qp0.......0pn0
  0pp0.......0pn0
  0pq000000000on0
  0pqppppppppoon0
  .0p117171711n0.
  .0p117171711n0.
  .0p117171711n0.
  .0qp1717171on0.
  ..0qp71717on0..
  ...0qpppoon0...
  ....0pooon0....
  .....00000.....`;
const POSTS = {
  // [colours of the shaft, kind]
  wood: ["abcde", "log"], oak: ["abcde", "log"], meadow: ["bcdef", "log"], coast: ["bcdef", "log"], tide: ["xy345", "stone"], mire: ["aabcd", "log"],
    frost: ["34567", "stone"], highland: ["34567", "stone"],
  dune: ["bcdef", "stone"], tomb: ["bcdef", "stone"], cinder: ["01234", "stone"], forge: ["01234", "stone"], cathedral: ["34567", "stone"],
    opera: ["IJKLM", "stone"], city: ["34567", "stone"],
};
function post(p, theme, glint) {
  const [ramp, kind] = POSTS[theme] ?? ["12345", "stone"];
  const x = 5, y = 12;
  if (kind === "log") {
    p.rect(x - 1, y, 8, 16, "0").rect(x, y, 1, 16, ramp[4]).rect(x + 1, y, 2, 16, ramp[3]).rect(x + 3, y, 2, 16, ramp[2]).rect(x + 5, y, 1, 16, ramp[1]);
    p.px(x + 2, y + 6, ramp[1]).px(x + 2, y + 7, ramp[1]).px(x + 4, y + 10, ramp[0]).px(x + 1, y + 12, ramp[2]).px(x + 1, y + 13, ramp[2]);
    p.rect(x - 2, 25, 10, 3, "0").rect(x - 1, 25, 8, 2, ramp[2]).rect(x - 1, 25, 3, 1, ramp[4]).rect(x + 4, 25, 3, 2, ramp[1]).rect(x - 1, 27, 8, 1, ramp[0]);
    p.rect(x, y + 3, 6, 1, "p").rect(x, y + 4, 6, 1, "n").px(x, y + 3, "q").px(x + 5, y + 3, "n").rect(x, y + 5, 6, 1, ramp[0]);
  } else {
    p.rect(x - 1, y, 8, 13, "0").rect(x, y, 1, 13, ramp[4]).rect(x + 1, y, 3, 13, ramp[3]).rect(x + 4, y, 1, 13, ramp[2]).rect(x + 5, y, 1, 13, ramp[1]);
    p.rect(x + 2, y + 5, 1, 6, ramp[2]).rect(x + 3, y + 5, 1, 6, ramp[4]);
    p.rect(x - 3, 24, 12, 4, "0").rect(x - 2, 24, 10, 1, ramp[4]).rect(x - 2, 25, 10, 1, ramp[3]).rect(x - 2, 26, 10, 1, ramp[2])
      .rect(x + 5, 25, 3, 2, ramp[1]).rect(x - 1, 23, 8, 1, ramp[2]);
    p.rect(x - 1, y + 2, 8, 3, "0").rect(x, y + 2, 6, 1, "p").rect(x, y + 3, 6, 1, "n").px(x, y + 2, "q");
  }
  p.text(LYRE, 0, 0);
  // Now and then a spark runs over the gold.
  const at = [null, [2, 1], [3, 8], [10, 10]][glint];
  if (at) p.px(at[0], at[1], "7").px(at[0] - 1, at[1], "7").px(at[0] + 1, at[1], "7").px(at[0], at[1] - 1, "7").px(at[0], at[1] + 1, "7");
}
function postTile(map, tx, ty, tick) {
  const theme = map.theme(tx, ty);
  const frames = keep(`post ${theme}`, () => [0, 1, 2, 3].map((glint) => picture(16, 28, (p) => post(p, theme, glint))));
  const step = Math.floor(tick / 5 + hash2(tx, ty, 25) * 24) % 24;
  return { image: frames[step < 4 ? step : 0], dx: 0, dy: -12 };
}

/** The shaft of a pillar: a round column with light from the left. */
function column(p, x, y, w, h, ramp, { flutes = false } = {}) {
  for (let i = 0; i < w; i++) {
    const u = (i + 0.5) / w;
    let light = u < 0.12 ? 3 : u < 0.34 ? 4 : u < 0.56 ? 3 : u < 0.78 ? 2 : 1;
    if (flutes && i % 3 === 2 && i < w - 1) light -= 1;
    p.rect(x + i, y, 1, h, ramp[light]);
  }
}
/** A flat round stone, such as the foot of a pillar. */
function slab(p, x, y, w, h, ramp) {
  p.rect(x, y, w, h, ramp[2]).rect(x, y, w, 1, ramp[4]).rect(x, y + 1, 2, h - 1, ramp[3]).rect(x + w - 3, y + 1, 3, h - 1, ramp[1]).rect(x, y + h - 1, w, 1, ramp[1]);
}

/** Pillars stand 34 pixels tall, 20 wide. Each place builds them in its own way. */
const PILLARS = {
  oak(p) {
    trunk(p, [[10, 3, 12], [9, 12, 9], [11, 20, 9], [10, 34, 12]], "abcd", { flare: 3.4, shade: 3, bark: 0.4 });
    // Two roots wind around it, and small mushrooms grow on them.
    for (const [phase, light, dark] of [[3.1, "d", "c"], [0, "e", "d"]]) {
      const at = (y) => Math.round(9 + Math.sin(y / 4.6 + phase) * 5.2);
      for (let y = 4; y < 31; y++) p.rect(at(y) - 1, y, 5, 1, "0");
      for (let y = 4; y < 31; y++) p.px(at(y), y, light).px(at(y) + 1, y, light).px(at(y) + 2, y, dark);
    }
    p.rect(3, 0, 14, 4, "b").rect(3, 0, 14, 1, "d").rect(3, 3, 14, 1, "a");
    for (const [x, y] of [[2, 18], [15, 25]]) p.rect(x, y - 1, 3, 1, "Q").rect(x - 1, y, 5, 1, "P").rect(x - 1, y + 1, 5, 1, "O").rect(x + 1, y + 2, 1, 2, "V");
    p.px(9, 27, "u").px(10, 27, "u").px(9, 28, "t").px(10, 29, "t").px(11, 28, "u");
  },
  tide(p, r) {
    column(p, 5, 5, 10, 23, r);
    for (const y of [9, 17, 25]) p.rect(5, y, 10, 1, r[0]).rect(5, y + 1, 10, 1, r[3]);
    slab(p, 2, 1, 16, 4, r); slab(p, 3, 5, 14, 2, r); slab(p, 2, 28, 16, 5, r);
    // Coral, a starfish and weed.
    p.line(5, 27, 4, 21, "P", 2).line(5, 24, 2, 20, "P").px(2, 19, "Q").px(4, 20, "Q").px(4, 23, "O").px(5, 26, "O");
    p.px(12, 13, "o").px(11, 14, "o").px(12, 14, "p").px(13, 14, "o").px(11, 15, "n").px(13, 15, "n").px(12, 15, "o");
    p.px(14, 27, "u").px(15, 26, "v").px(14, 25, "u").px(15, 24, "u").px(14, 23, "v").px(15, 27, "t");
  },
  mill(p) {
    column(p, 5, 4, 10, 25, "bcdef");
    for (const y of [4, 24]) p.rect(4, y, 12, 4, "n").rect(4, y, 12, 1, "p").rect(4, y + 3, 12, 1, "m").px(5, y + 1, "q").px(5, y + 2, "0")
      .px(14, y + 2, "0").px(9, y + 2, "0");
    slab(p, 2, 0, 16, 4, "bcdef"); slab(p, 2, 28, 16, 5, "23456");
    // A gear.
    for (const [dx, dy] of [[0, -5], [0, 5], [-5, 0], [5, 0], [-4, -4], [4, 4], [-4, 4], [4, -4]]) p.rect(9 + dx, 15 + dy, 2, 2, "o");
    p.ellipse(10, 16, 4.6, 4.6, "m").ellipse(10, 16, 4, 4, "o").ellipse(9.4, 15.4, 3, 3, "p").ellipse(10, 16, 1.7, 1.7, "m").px(10, 16, "0").px(8, 13, "q").px(7, 14, "q");
  },
  cathedral(p, r) {
    column(p, 5, 6, 10, 22, r, { flutes: true });
    slab(p, 2, 0, 16, 3, r); slab(p, 3, 3, 14, 2, r); p.rect(4, 5, 12, 2, "p").rect(4, 6, 12, 1, "n").px(5, 5, "q");
    slab(p, 4, 27, 12, 2, r); slab(p, 2, 29, 16, 4, r);
    p.px(5, 28, "G").px(3, 30, "H").px(13, 8, "G");
  },
  tomb(p, r) {
    column(p, 4, 5, 12, 23, r);
    slab(p, 2, 0, 16, 5, r); slab(p, 2, 28, 16, 5, r);
    p.rect(2, 2, 16, 1, "z").rect(4, 2, 2, 1, "p").rect(9, 2, 2, 1, "p").rect(14, 2, 2, 1, "p");
    // Signs in bands: an eye, waves and a note.
    p.rect(4, 13, 12, 1, r[1]).rect(4, 20, 12, 1, r[1]).rect(4, 7, 12, 1, r[1]);
    for (const [x, y] of [[7, 10], [8, 9], [9, 9], [10, 9], [11, 10], [8, 11], [9, 11], [10, 11]]) p.px(x, y, r[0]);
    p.px(9, 10, "z");
    for (let x = 5; x < 15; x++) p.px(x, 16 + ((x >> 1) & 1), r[0]).px(x, 18 + ((x >> 1) & 1), "z");
    for (const [x, y] of [[8, 22], [9, 22], [10, 22], [11, 22], [8, 23], [11, 23], [8, 24], [11, 24], [7, 25], [8, 25], [10, 25], [11, 25]]) p.px(x, y, r[0]);
  },
  forge(p) {
    column(p, 4, 4, 12, 25, "01234");
    slab(p, 2, 0, 16, 4, "01234"); slab(p, 2, 28, 16, 5, "01234");
    for (const y of [6, 24]) p.rect(3, y, 14, 3, "2").rect(3, y, 14, 1, "4").rect(3, y + 2, 14, 1, "0").px(5, y + 1, "5").px(9, y + 1, "5").px(13, y + 1, "4");
    // The glow of a furnace behind bars.
    p.rect(6, 11, 8, 11, "0").rect(7, 12, 6, 9, "j").rect(7, 15, 6, 6, "n").rect(8, 17, 4, 4, "o").rect(9, 19, 2, 2, "p").rect(9, 11, 1, 11, "1")
      .rect(12, 11, 1, 11, "1").rect(6, 14, 8, 1, "1").rect(6, 18, 8, 1, "1");
  },
  opera(p) {
    column(p, 5, 6, 10, 22, "IJKLM", { flutes: true });
    // A golden ribbon turns around it.
    for (let i = 0; i < 10; i++) for (const y of [10, 19]) p.px(5 + i, y + Math.round(i * 0.45), i < 4 ? "q" : i < 7 ? "p" : "n")
      .px(5 + i, y + 1 + Math.round(i * 0.45), i < 6 ? "o" : "m");
    slab(p, 2, 0, 16, 3, "mnopq"); slab(p, 4, 3, 12, 3, "mnopq"); p.px(3, 3, "o").px(16, 3, "n").px(3, 4, "n").px(16, 4, "m");
    slab(p, 4, 27, 12, 2, "mnopq"); slab(p, 2, 29, 16, 4, "IJKLM");
  },
  house(p) {
    column(p, 6, 6, 8, 22, "bcdef");
    slab(p, 2, 0, 16, 4, "bcdef"); slab(p, 4, 4, 12, 2, "bcdef"); slab(p, 3, 28, 14, 5, "bcdef");
    p.px(9, 11, "c").px(9, 12, "c").px(12, 19, "b").px(12, 20, "b").px(8, 23, "d").px(8, 24, "d");
  },
  manor(p) {
    column(p, 6, 5, 8, 24, "aIbcd");
    for (const y of [10, 20]) p.rect(5, y, 10, 3, "c").rect(5, y, 10, 1, "d").rect(5, y + 2, 10, 1, "a");
    slab(p, 2, 0, 16, 4, "abcde"); slab(p, 4, 4, 12, 2, "abcde"); slab(p, 2, 28, 16, 5, "abcde");
    p.rect(8, 14, 4, 5, "0").rect(9, 13, 2, 7, "0").rect(9, 14, 2, 5, "K").px(9, 14, "M").px(9, 15, "L"); // an amethyst
  },
  cave(p, r) {
    // Two stones that have grown towards each other.
    p.poly([[3, 0], [17, 0], [13, 9], [12, 16], [13, 22], [18, 33], [2, 33], [7, 23], [8, 15], [6, 8]], r[2]);
    for (let y = 0; y < 34; y++) {
      const row = [];
      for (let x = 0; x < 20; x++) if (p.image.get(x, y)) row.push(x);
      row.forEach((x, i) => {
        const u = (i + 0.5) / row.length, light = u < 0.2 ? 4 : u < 0.5 ? 3 : u < 0.75 ? 2 : 1;
        p.px(x, y, tone(r, light - (hash2(x, y >> 1, 9) < 0.18 ? 1 : 0) - (y < 2 ? 1 : 0)));
      });
    }
    for (const y of [7, 13, 19, 25, 29]) for (let x = 3; x < 17; x++) if (p.image.get(x, y) && hash2(x, y, 2) < 0.7) p.px(x, y + ((x >> 2) & 1), r[1]);
  },
  tower(p) {
    column(p, 5, 5, 10, 23, "CDEFG", { flutes: true });
    slab(p, 2, 0, 16, 3, "34567"); slab(p, 4, 3, 12, 3, "mnopq"); slab(p, 4, 27, 12, 2, "mnopq"); slab(p, 2, 29, 16, 4, "34567");
    for (const [x, y] of [[9, 10], [7, 16], [11, 20], [8, 24], [12, 13]]) p.px(x, y, "q");
  },
  // Outdoors they are what is left of an old hall. Plants climb on them.
  ruin(p, r, theme) {
    column(p, 5, 6, 10, 22, r, { flutes: true });
    slab(p, 2, 1, 16, 3, r); slab(p, 4, 4, 12, 2, r); slab(p, 2, 28, 16, 5, r);
    p.rect(13, 0, 6, 3, ".").rect(15, 3, 4, 1, ".").px(12, 1, r[1]).px(13, 3, r[4]);
    p.line(11, 9, 9, 13, r[0]).line(9, 13, 11, 16, r[0]).px(6, 22, r[1]).px(7, 23, r[1]);
    const vine = { mire: "sXY", dune: "WXY", frost: "GH7", cinder: "hij", coast: "tuv" }[theme] ?? "tuv";
    for (let i = 0; i < 22; i++) {
      const x = 7 + Math.round(Math.sin(i * 0.55) * 3), y = 31 - i;
      p.px(x, y, vine[0]);
      if (i % 3 === 0) p.px(x - 1, y, vine[2]).px(x - 1, y - 1, vine[1]).px(x, y - 1, vine[1]);
      if (i % 3 === 1) p.px(x + 1, y, vine[1]).px(x + 2, y, vine[0]);
    }
  },
};
function pillarTile(map, tx, ty) {
  const theme = map.theme(tx, ty);
  const image = keep(`pillar ${theme}`, () => picture(20, 34, (p) => {
    const like = { shop: "house", city: "cathedral" }[theme] ?? theme;
    (PILLARS[like] ?? PILLARS.ruin)(p, STONE[theme], theme);
    p.outline("0");
  }));
  return { image, dx: -2, dy: 16 - 34 };
}

// ---------------------------------------------------------------- crates

function crate(p, theme, kind) {
  const ramp = { forge: "01234", cinder: "abcde", manor: "aabcd", mire: "aabcd", frost: "bcdef", opera: "IJKLM", oak: "abcde", wood: "abcde" }[theme] ?? "bcdef";
  const metal = { opera: "mopq", forge: "hjno", tide: "yzAB" }[theme] ?? "2456";
  if (kind === 0) {
    // The lid, seen from above, and the front with its frame.
    p.rect(1, 1, 16, 6, ramp[4]).rect(1, 6, 16, 1, ramp[3]);
    for (const y of [2, 4]) p.rect(3, y, 12, 1, ramp[3]);
    p.rect(1, 1, 2, 6, ramp[4]).rect(15, 1, 2, 6, ramp[3]).px(2, 3, ramp[2]).px(15, 3, ramp[1]).rect(1, 1, 16, 1, "g");
    p.rect(1, 7, 16, 12, ramp[2]);
    for (const y of [10, 13, 16]) p.rect(3, y, 12, 1, ramp[1]);
    for (let i = 0; i < 9; i++) p.rect(4 + i, 16 - i, 2, 1, ramp[3]).px(5 + i, 17 - i, ramp[0]).px(4 + i, 15 - i, ramp[4]);
    p.rect(1, 7, 16, 2, ramp[3]).rect(1, 9, 16, 1, ramp[0]).rect(1, 17, 16, 2, ramp[2]).rect(1, 17, 16, 1, ramp[3]).rect(1, 7, 2, 12, ramp[3])
      .rect(15, 7, 2, 12, ramp[2]).rect(1, 7, 1, 12, ramp[4]).rect(16, 7, 1, 12, ramp[1]).rect(1, 7, 16, 1, ramp[4]);
    for (const [x, y] of [[1, 7], [15, 7], [1, 17], [15, 17]]) p.rect(x, y, 2, 2, metal[1]).px(x, y, metal[3]).px(x + 1, y + 1, metal[0]);
  } else {
    // A barrel.
    for (let y = 4; y < 19; y++) {
      const half = 6.2 + 1.9 * Math.sin(((y - 4) / 14) * Math.PI);
      for (let x = Math.round(9 - half); x < Math.round(9 + half); x++) {
        const u = (x + 0.5 - 9 + half) / (half * 2);
        p.px(x, y, ramp[u < 0.12 ? 3 : u < 0.36 ? 4 : u < 0.6 ? 3 : u < 0.82 ? 2 : 1]);
        if (y === 8 || y === 15) p.px(x, y, metal[u < 0.4 ? 3 : u < 0.7 ? 2 : 1]);
        if (y === 9 || y === 16) p.px(x, y, metal[u < 0.4 ? 1 : 0]);
      }
    }
    for (const x of [6, 9, 12]) p.rect(x, 10, 1, 5, ramp[1]).rect(x, 5, 1, 3, ramp[1]).rect(x, 17, 1, 2, ramp[1]);
    // The rim, and the lid a little lower inside of it.
    p.ellipse(8.5, 4.9, 6.3, 2.8, ramp[1]).ellipse(8.5, 4, 6.3, 2.9, ramp[4]).ellipse(8.5, 3.9, 5, 2, ramp[1]).ellipse(8.5, 4.3, 4.6, 1.5, ramp[3])
      .rect(7, 3, 1, 3, ramp[2]).rect(10, 3, 1, 3, ramp[2]).px(12, 4, ramp[2]).px(12, 5, ramp[2]);
  }
  p.outline("0");
  if (theme === "frost") cover(p, "GH7", 1.5, kind);
}

// ---------------------------------------------------------------- things in the way

/** A web that fills the way, with threads to every side. */
function web(p, kind) {
  const cx = 8, cy = 10;
  const ends = [[0, 1], [8, 0], [15, 1], [16, 10], [15, 18], [8, 19], [0, 18], [-1, 10]];
  const strands = (dx, dy, spoke, thread, knot) => {
    const ring = (r, i) => [cx + (ends[i % 8][0] - cx) * r, cy + (ends[i % 8][1] - cy) * r];
    for (const r of [0.45, 0.86]) {
      for (let i = 0; i < 8; i++) {
        // The threads between two spokes hang towards the middle.
        const [ax, ay] = ring(r, i), [bx, by] = ring(r, i + 1);
        const mx = ((ax + bx) / 2) * 0.84 + cx * 0.16, my = ((ay + by) / 2) * 0.84 + cy * 0.16;
        p.line(ax + dx, ay + dy, mx + dx, my + dy, thread).line(mx + dx, my + dy, bx + dx, by + dy, thread);
      }
    }
    for (let i = 0; i < 8; i++) {
      p.line(cx + dx, cy + dy, ends[i][0] + dx, ends[i][1] + dy, spoke);
      for (const r of [0.45, 0.86]) p.px(ring(r, i)[0] + dx, ring(r, i)[1] + dy, knot);
    }
  };
  strands(1, 1, "2", "2", "2");
  strands(0, 0, "7", "6", "7");
  if (kind === 1) {
    // Its owner is at home.
    p.rect(10, 5, 4, 4, "0").rect(11, 4, 2, 6, "0").px(9, 4, "0").px(9, 9, "0").px(14, 4, "0").px(14, 9, "0").px(8, 6, "0").px(15, 6, "0")
      .px(11, 5, "K").px(11, 6, "k").px(13, 6, "k").px(12, 5, "J");
  } else if (kind === 2) p.rect(3, 12, 3, 4, "0").rect(4, 11, 1, 6, "0").rect(3, 13, 3, 1, "7").rect(4, 12, 1, 4, "7").px(3, 14, "6").px(5, 15, "5"); // something wrapped up
}

const THORNS = {
  frost: ["1234", "H", "G"], dune: ["bcde", "g", "p"], cinder: ["ahij", "p", "o"], mire: ["IJKL", "Z", "M"], manor: ["IJKL", "7", "Q"],
    opera: ["INOP", "q", "Q"], tide: ["xyzA", "7", "Q"],
};
/** Thick, twisted stems with long thorns. */
function thorns(p, theme, kind) {
  const [ramp, tip, rose] = THORNS[theme] ?? ["aNbS", "g", "P"];
  const flip = (x) => (kind ? 19 - x : x);
  const stems = [
    [[0, 19], [2, 9], [8, 4], [14, 7], [15, 14]], [[19, 19], [18, 8], [11, 11], [5, 13], [4, 19]],
    [[1, 13], [6, 17], [13, 16], [19, 10]], [[4, 19], [9, 10], [16, 2]],
  ];
  stems.forEach((points, k) => {
    const layer = new Painter(p.w, p.h), spots = [];
    for (let i = 0; i < 60; i++) {
      // A smooth curve through the points.
      const at = (i / 60) * (points.length - 1), j = Math.floor(at), t = at - j;
      const [a, b, c, d] = [points[Math.max(0, j - 1)], points[j], points[j + 1], points[Math.min(points.length - 1, j + 2)]];
      const curve = (n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3);
      spots.push([flip(curve(0)), curve(1)]);
    }
    for (const [x, y] of spots) layer.rect(x - 1, y - 1, 3, 3, ramp[1]);
    for (const [x, y] of spots) layer.px(x, y, ramp[2]);
    for (const [x, y] of spots) layer.px(x - 1, y - 1, ramp[3]);
    layer.outline(ramp[0]);
    for (let i = 6; i < 58; i += 11) {
      const [x, y] = spots[i], [x2, y2] = spots[i + 1], side = (i + k) & 1 ? 1 : -1, length = Math.hypot(x2 - x, y2 - y) || 1;
      const nx = (-(y2 - y) / length) * side, ny = ((x2 - x) / length) * side;
      layer.px(x + nx * 2, y + ny * 2, tip).px(x + nx * 3, y + ny * 3, tip);
    }
    p.paste(layer.image, 0, 0);
  });
  for (const [x, y] of [[6, 6], [14, 12]]) p.rect(flip(x) - 1, y - 1, 3, 3, ramp[0]).px(flip(x), y, rose).px(flip(x) - 1, y - 1, rose).px(flip(x), y - 1, rose);
}

/** Crystals of black ice. A gleam wanders over them. */
function blackIce(p, kind, gleam) {
  const shards = [
    [[[1, 28], [0, 15], [3, 9], [6, 14], [7, 28]], [[5, 28], [5, 6], [9, 0], [13, 6], [13, 28]], [[11, 28], [12, 13], [15, 8], [18, 13], [17, 28]],
      [[3, 28], [4, 19], [7, 15], [10, 19], [10, 28]], [[9, 28], [10, 22], [13, 18], [15, 22], [15, 28]]],
    [[[11, 28], [11, 10], [15, 4], [18, 11], [17, 28]], [[0, 28], [1, 8], [5, 2], [9, 8], [8, 28]], [[6, 28], [7, 13], [10, 9], [13, 13], [13, 28]],
      [[1, 28], [2, 21], [4, 17], [7, 21], [7, 28]], [[9, 28], [9, 21], [12, 16], [16, 21], [15, 28]]],
  ][kind];
  shards.forEach((points, i) => {
    const layer = new Painter(p.w, p.h);
    const [, , [tip, top]] = points;
    layer.poly(points, "1");
    for (let y = 0; y < p.h; y++) {
      for (let x = 0; x < p.w; x++) {
        if (!layer.image.get(x, y)) continue;
        const ridge = tip + (y - top) * 0.06;
        const band = (x + y + i * 5) % 28;
        let colour = x < ridge - 0.5 ? "C" : x < ridge + 0.5 ? "K" : "0";
        if (x < ridge && (y - top) % 9 === 5) colour = "J";
        if (gleam !== null && band >= gleam * 5 && band < gleam * 5 + 3) colour = x < ridge ? "F" : "D";
        layer.px(x, y, colour);
      }
    }
    // The left edge shines, and the tip is white.
    for (let y = top; y < 28; y++) {
      let x = 0;
      while (x < p.w && !layer.image.get(x, y)) x++;
      if (x < p.w) layer.px(x, y, y < top + 6 ? "M" : y < top + 14 ? "L" : "K");
    }
    layer.px(tip, top, "7").px(tip, top + 1, "7");
    p.paste(layer.outline("0").image, 0, 0);
  });
}
function iceTile(map, tx, ty, tick) {
  const kind = (tx + ty) & 1;
  const frames = keep(`ice ${kind}`, () => [null, 0, 1, 2, 3, 4, 5].map((gleam) => picture(19, 28, (p) => blackIce(p, kind, gleam))));
  const step = (Math.floor(tick / 6) + tx * 2 + ty * 3) % 30;
  return { image: frames[step < 7 ? step : 0], dx: -1, dy: -12 };
}

// ---------------------------------------------------------------- furniture

const WOOD_OF = {
  house: "bcdef", shop: "bcdef", manor: "aabcd", opera: "abcde", cathedral: "abcde", mill: "bcdef", forge: "01234", tomb: "bcdef", tide: "xy89g",
    oak: "abcde", cave: "abcde", tower: "12345", cinder: "0abcd", frost: "abcde",
};
const CLOTH = { opera: "ijk", manor: "IJK", cathedral: "EGH", shop: "stu", tower: "CDE" };

/** A table of any size: tables next to each other join. */
function table(p, theme, sides, thing) {
  const ramp = WOOD_OF[theme] ?? "bcdef";
  const left = sides & W ? 0 : 1, right = sides & E ? 16 : 15, top = sides & N ? 0 : 1;
  if (!(sides & S)) {
    // The front: an edge, then the legs with the dark between them.
    p.rect(left, 16, right - left, 7, "0").rect(left, 16, right - left, 1, ramp[2]).rect(left, 17, right - left, 1, ramp[1]);
    if (!(sides & W)) p.rect(2, 18, 3, 5, ramp[2]).rect(2, 18, 1, 5, ramp[3]).rect(4, 18, 1, 5, ramp[1]);
    if (!(sides & E)) p.rect(11, 18, 3, 5, ramp[1]).rect(11, 18, 1, 5, ramp[2]);
    p.rect(sides & W ? 0 : 5, 18, (sides & E ? 16 : 11) - (sides & W ? 0 : 5), 4, ".");
  }
  const low = sides & S ? 23 : 16;
  p.rect(left, top, right - left, low - top, ramp[3]);
  for (let y = 4; y < low; y += 5) p.rect(left, y, right - left, 1, ramp[2]);
  for (let y = top; y < low; y++) for (let x = left; x < right; x++) if (hash2(x >> 2, y, 51) < 0.12) p.px(x, y, y % 5 === 4 ? ramp[2] : ramp[4]);
  if (!(sides & N)) p.rect(left, 1, right - left, 1, ramp[4]);
  if (!(sides & W)) p.rect(1, top, 1, low - top, ramp[4]);
  if (!(sides & S)) p.rect(left, 15, right - left, 1, ramp[4]);
  const cloth = CLOTH[theme];
  if (cloth) {
    // A cloth that covers all but the free edges.
    const x0 = sides & W ? 0 : 3, x1 = sides & E ? 16 : 13, y0 = sides & N ? 0 : 3, y1 = sides & S ? 23 : 13;
    p.rect(x0, y0, x1 - x0, y1 - y0, cloth[1]);
    if (!(sides & N)) p.rect(x0, y0, x1 - x0, 1, cloth[2]);
    if (!(sides & W)) p.rect(x0, y0, 1, y1 - y0, cloth[2]);
    if (!(sides & S)) p.rect(x0, y1 - 1, x1 - x0, 1, cloth[0]);
    if (!(sides & E)) p.rect(x1 - 1, y0, 1, y1 - y0, cloth[0]);
  }
  // The outline follows only the free sides.
  if (!(sides & N)) p.rect(left, 0, right - left, 1, "0");
  if (!(sides & W)) p.rect(0, top, 1, sides & S ? 23 : 17, "0").rect(1, 18, 1, sides & S ? 0 : 5, "0");
  if (!(sides & E)) p.rect(15, top, 1, sides & S ? 23 : 17, "0").rect(14, 18, 1, sides & S ? 0 : 5, "0");
  if (thing) p.text(thing, 4, 4);
}
const ON_TABLES = [
  null, null,
  `
  ..000...
  .07770..
  .076770.
  .0766070
  .06660..
  ..000...`, // a cup
  `
  .000000.
  07707770
  07107170
  07707170
  06706160
  .000000.`, // an open book of songs
  `
  ...0....
  ..0q0...
  ..0o0...
  ..070...
  ..060...
  .0pnm0..
  ..000...`, // a candle
  `
  .00000..
  0feeed0.
  0fefed0.
  0eeddc0.
  .00000..`, // a loaf
  `
  ..00.00.
  .0tu0kj0
  .0uv0ji0
  0eeeeec0
  .0dddc0.
  ..0000..`, // fruit
];
function tableTile(map, tx, ty) {
  const theme = map.theme(tx, ty), sides = joins(map, tx, ty, (over) => over === V.table);
  const thing = Math.floor(hash2(tx, ty, 26) * ON_TABLES.length);
  return { image: keep(`table ${theme} ${sides} ${thing}`, () => picture(16, 23, (p) => table(p, theme, sides, ON_TABLES[thing]))), dx: 0, dy: -7 };
}

/** Shelves full of things. They join to the sides. */
function shelf(p, theme, sides, kind) {
  const ramp = WOOD_OF[theme] ?? "bcdef";
  const left = sides & W ? 0 : 2, right = sides & E ? 16 : 14;
  p.rect(0, 0, 16, 30, "0").rect(0, 1, 16, 3, ramp[3]).rect(0, 1, 16, 1, ramp[4]).rect(0, 4, 16, 1, ramp[1]);
  p.rect(left, 5, right - left, 23, "1");
  const rows = [[5, 12], [13, 20], [21, 28]];
  rows.forEach(([top, foot], row) => {
    p.rect(left, foot - 1, right - left, 1, ramp[3]).rect(left, foot, right - left, 1, ramp[1]).rect(left, top, right - left, 1, "0");
    let x = left;
    const kindOfRow = theme === "shop" ? (row + kind) % 3 : theme === "forge" || theme === "mill" ? 1 + ((row + kind) & 1) : (row + kind) % 4 === 3 ? 1 : 0;
    let i = 0;
    while (x < right) {
      const dice = hash2(i, row + kind * 3, 53), colours = ["ijk", "DEF", "stu", "mno", "JKL", "567", "yzA"][Math.floor(hash2(i, row + kind * 3, 54) * 7)];
      if (kindOfRow === 0) {
        // Books, some leaning or missing.
        const w = dice < 0.3 ? 1 : dice < 0.75 ? 2 : 3, h = 4 + Math.floor(hash2(i, row, 55) * 3);
        if (dice > 0.92) { x += 2; i++; continue; }
        const wide = Math.min(w, right - x);
        p.rect(x, foot - 1 - h, wide, h, colours[1]).rect(x, foot - 1 - h, 1, h, wide > 1 ? colours[2] : colours[1]);
        if (h > 4) p.rect(x, foot + 1 - h, wide, 1, hash2(i, row, 56) < 0.5 ? "p" : colours[0]);
        x += wide;
      } else {
        // Jars, bottles and boxes.
        if (x + 4 > right) break;
        if (dice < 0.4) p.rect(x, foot - 5, 3, 4, colours[1]).rect(x, foot - 5, 1, 4, colours[2]).rect(x, foot - 6, 3, 1, "e").px(x + 2, foot - 2, colours[0]);
        else if (dice < 0.75) p.rect(x + 1, foot - 7, 1, 2, "H").rect(x, foot - 5, 3, 4, colours[1]).px(x, foot - 4, "7")
          .px(x + 2, foot - 2, colours[0]).px(x, foot - 5, "1").px(x + 2, foot - 5, "1");
        else p.rect(x, foot - 4, 4, 3, "d").rect(x, foot - 4, 4, 1, "f").px(x + 1, foot - 3, "b").px(x + 2, foot - 3, "b");
        x += 4;
      }
      i++;
    }
  });
  p.rect(0, 28, 16, 2, ramp[1]).rect(0, 28, 16, 1, ramp[2]).rect(0, 29, 16, 1, "0");
  if (!(sides & W)) p.rect(0, 0, 1, 30, "0").rect(1, 1, 1, 28, ramp[4]);
  if (!(sides & E)) p.rect(15, 0, 1, 30, "0").rect(14, 1, 1, 28, ramp[1]);
}
function shelfTile(map, tx, ty) {
  const theme = map.theme(tx, ty), sides = joins(map, tx, ty, (over) => over === V.shelf) & (E | W), kind = Math.floor(hash2(tx, ty, 27) * 5);
  return { image: keep(`shelf ${theme} ${sides} ${kind}`, () => picture(16, 30, (p) => shelf(p, theme, sides, kind))), dx: 0, dy: -14 };
}

// ---------------------------------------------------------------- which one it is

const wild = (name, w, h, kinds, paint) => (map, tx, ty) => {
  const theme = map.theme(tx, ty), kind = pick(kinds.map((weight) => [weight]), hash2(tx, ty, 24));
  const image = keep(`${name} ${theme} ${kind}`, () => picture(w, h, (p) => paint(p, theme, kind)));
  return { image, dx: 8 - (w >> 1), dy: 16 - h };
};

const LOOKS = {
  [V.tree]: tree, [V.pine]: pineTile, [V.palm]: palmTile, [V.deadtree]: deadTile, [V.bush]: bushTile,
  [V.boulder]: stoneTile("boulder", 22, 21, boulder), [V.rock]: stoneTile("rock", 20, 18, rock),
  [V.hedge]: hedgeTile, [V.fence]: fenceTile,
  [V.stump]: wild("stump", 20, 17, [3, 1, 1], (p, theme, kind) => stump(p, LIKE[theme] ?? theme, kind)),
  [V.mushroom]: wild("mushroom", 22, 22, [2, 1, 1], toadstool),
  [V.cactus]: wild("cactus", 24, 28, [2, 1, 1], (p, theme, kind) => cactus(p, kind)),
  [V.web]: wild("web", 16, 20, [3, 1, 1], (p, theme, kind) => web(p, kind)), [V.thorns]: wild("thorns", 20, 20, [1, 1], thorns),
  [V.blackice]: iceTile, [V.table]: tableTile, [V.shelf]: shelfTile, [V.post]: postTile, [V.pillar]: pillarTile,
  [V.crate]: wild("crate", 18, 20, [3, 1], crate),
  [V.grave]: wild("grave", 20, 23, [2, 2, 1], (p, theme, kind) => grave(p, STONE[theme], theme, kind)),
};

/**
 * The picture of what stands on a tile, or null. dx and dy are where its left top corner
 * goes, from the left top corner of the tile.
 */
export function tallTile(map, tx, ty, tick) {
  const look = LOOKS[map.over(tx, ty)];
  return look ? look(map, tx, ty, tick) : null;
}

/**
 * What flies around when the thing on a tile breaks, or null: a sprite of sprites/nature.js,
 * and the table that gives it the colours of the place. Ask before the tile changes.
 */
export function tileBits(map, tx, ty) {
  const over = map.over(tx, ty), plant = plantTheme(map, tx, ty);
  if (over === V.bush || over === V.tallgrass) {
    if (plant === "frost") return { sprite: "snow_bits", table: null };
    return { sprite: over === V.bush ? "bush_bits" : "grass_bits", table: remap("stuvw", BUSH_LOOKS[plant].ramp) };
  }
  if (over === V.boulder || over === V.rock) return { sprite: "rock_bits", table: remap("23456", stone(map, tx, ty)) };
  return over === V.crate ? { sprite: "pot_bits", table: null } : null;
}
