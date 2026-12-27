// Tools to draw buildings and other large things: materials, roofs, windows, doors, leaves
// and rocks. Every function paints on a Painter, and most of them take a ramp, which is a
// text of colours from the darkest to the lightest.

import { C, DARKER, LIGHTER } from "../gfx/palette.js";
import { Image, Painter } from "../gfx/image.js";
import { defineSprite } from "../gfx/sprite.js";
import { hash2 } from "../core/rng.js";

export const pick = (ramp, level) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(level)))];
const mod = (a, b) => ((a % b) + b) % b;

/**
 * Add the sprite of a building. draw(p) paints it. It is called twice: the frame "night" is
 * the same with p.night set, and then its windows and lamps are lit.
 */
export function building(name, size, draw, more = {}) {
  defineSprite(name, {
    size,
    frames: {
      day: draw,
      night: (p) => { p.night = true; draw(p); },
    },
    ...more,
  });
}

/** Paint something on a layer of its own, put a line around it, and lay it over the rest. */
export function part(p, draw, line = "0") {
  const layer = new Painter(p.w, p.h);
  layer.night = p.night;
  draw(layer);
  if (line) outline(layer.image, C[line]);
  return lay(p, layer.image);
}

// The same as Painter.outline and Painter.paste, but fast, because a large building has more
// than a hundred parts and must not stop the game when it is first seen.
function outline({ w, h, data }, colour) {
  const before = data.slice();
  for (let at = 0, y = 0; y < h; y++) {
    for (let x = 0; x < w; x++, at++) {
      if (before[at]) continue;
      if ((x > 0 && before[at - 1]) || (x < w - 1 && before[at + 1]) || (y > 0 && before[at - w]) || (y < h - 1 && before[at + w])) data[at] = colour;
    }
  }
}

function lay(p, { data }) {
  const to = p.image.data;
  for (let at = 0; at < data.length; at++) if (data[at]) to[at] = data[at];
  return p;
}

/** A drawing moved to another place. It is used to put a door on the middle of a tile. */
export function moved(dx, dy, draw) {
  return (p) => {
    const layer = new Painter(p.w, p.h);
    layer.night = p.night;
    draw(layer);
    p.paste(layer.image, dx, dy);
  };
}

/** Fill a box with a texture: paint(x, y) gives the colour, with x and y from the box's corner. */
export function box(p, x, y, w, h, paint) {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const colour = typeof paint === "string" ? paint : paint(i, j);
      if (colour) p.px(x + i, y + j, colour);
    }
  }
  return p;
}

/** Fill a polygon with a texture. x and y are those of the picture. */
export function patch(p, points, paint) {
  const mask = new Painter(p.w, p.h).poly(points, "7").image.data;
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      if (!mask[y * p.w + x]) continue;
      const colour = typeof paint === "string" ? paint : paint(x, y);
      if (colour) p.px(x, y, colour);
    }
  }
  return p;
}

/** Make what is already painted in a box darker (steps above 0) or lighter (below 0). */
export function dim(p, x, y, w, h, steps = 1, test = null) {
  const table = steps > 0 ? DARKER : LIGHTER;
  for (let j = y; j < y + h; j++) {
    for (let i = x; i < x + w; i++) {
      let colour = p.image.get(i, j);
      if (!colour || (test && !test(i, j))) continue;
      for (let n = Math.abs(steps); n > 0; n--) colour = table[colour];
      p.image.set(i, j, colour);
    }
  }
  return p;
}

/** Mirror a drawing made by draw(p) around the column cx, so that both halves are the same. */
export function twice(p, cx, draw) {
  const layer = new Painter(p.w, p.h);
  layer.night = p.night;
  draw(layer);
  lay(p, layer.image);
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      const colour = layer.image.get(x, y);
      if (colour) p.image.set(Math.round(2 * cx) - 1 - x, y, colour);
    }
  }
  return p;
}

// Materials. Each one gives a function of x and y.

/** Round roof tiles. The ramp has five colours: gaps, shadow, tile, light and shine. */
export function tiles(ramp, { w = 6, h = 5, seed = 1, light = () => 0 } = {}) {
  return (x, y) => {
    const row = Math.floor(y / h), v = y - row * h;
    const shifted = x + (row & 1 ? w >> 1 : 0) + 600;
    const column = Math.floor(shifted / w), u = shifted - column * w;
    const odd = hash2(column, row, seed);
    const tone = (odd < 0.09 ? -1 : odd > 0.93 ? 1 : 0) + light(x, y);
    if (v === 0) return pick(ramp, 1 + Math.min(0, tone));
    if (v === h - 1) return u === 0 ? ramp[0] : pick(ramp, (u === w - 1 ? 2 : 3) + Math.min(0, tone));
    if (u === 0) return pick(ramp, 1 + tone * 0.5);
    return pick(ramp, (v === h - 2 && u < 3 ? 3 : 2) + tone);
  };
}

/** Straw. Strands of different lengths in thick layers. */
export function straw(ramp, { h = 9, seed = 1, light = () => 0 } = {}) {
  return (x, y) => {
    const wave = Math.floor(hash2(x >> 1, 3, seed) * 3);
    const row = Math.floor((y + wave) / h), v = y + wave - row * h;
    const strand = hash2(x, row, seed);
    const tone = light(x, y);
    if (v === 0) return pick(ramp, 0 + Math.max(0, tone));
    if (v === 1) return pick(ramp, 1 + tone);
    if (v >= h - 2) return pick(ramp, (strand < 0.3 ? 2 : 4) + tone);
    return pick(ramp, (strand < 0.22 ? 1 : strand < 0.62 ? 2 : 3) + tone);
  };
}

/** Upright planks. The ramp has four colours: gaps, shadow, wood and light. */
export function planks(ramp, { w = 5, seed = 1, nails = true } = {}) {
  return (x, y) => {
    const board = Math.floor(x / w), u = x - board * w;
    if (u === w - 1) return ramp[0];
    const grain = hash2(board * 7 + u, Math.floor((y + hash2(board, 0, seed) * 40) / 7), seed);
    const tone = hash2(board, 1, seed) < 0.3 ? 1 : 2;
    if (nails && u === (w >> 1) - 1 && y === 2) return ramp[0];
    if (u === 0) return pick(ramp, tone + 1);
    return pick(ramp, grain < 0.12 ? tone - 1 : tone);
  };
}

/** Boards or logs that lie, one above the other. */
export function logs(ramp, { h = 6, seed = 1 } = {}) {
  const last = ramp.length - 1;
  return (x, y) => {
    const row = Math.floor(y / h), v = y - row * h;
    if (v === h - 1) return ramp[0];
    const level = last - Math.round((v / (h - 2)) * (last - 1));
    const grain = hash2(Math.floor((x + row * 13) / 6), row * 5 + v, seed);
    return pick(ramp, level - (grain < 0.12 && v > 0 ? 1 : 0));
  };
}

/** Bricks or cut stones. The ramp has four colours: gaps, shadow, stone and light. */
export function bricks(ramp, { w = 8, h = 5, seed = 1, plain = 0 } = {}) {
  return (x, y) => {
    const row = Math.floor(y / h), v = y - row * h;
    const shifted = x + (row & 1 ? w >> 1 : 0) + 800;
    const column = Math.floor(shifted / w), u = shifted - column * w;
    const odd = hash2(column, row, seed);
    if (odd < plain) return ramp[2];
    if (v === h - 1 || u === w - 1) return ramp[0];
    const tone = odd < 0.2 ? 1 : 2;
    if (v === 0 && u < w - 2) return pick(ramp, tone + 1);
    if (v === h - 2 && w > 5) return pick(ramp, tone - (h > 4 ? 1 : 0));
    return ramp[tone];
  };
}

/** Rough stones of many sizes. The ramp has four or five colours, and the first one fills the gaps. */
export function rubble(ramp, { size = 7, seed = 1, light = () => 0 } = {}) {
  const spot = (cx, cy) => [(cx + 0.2 + hash2(cx, cy, seed) * 0.6) * size, (cy + 0.25 + hash2(cx, cy, seed + 9) * 0.5) * size * 0.75];
  return (x, y) => {
    let first = 1e9, second = 1e9, home = null;
    const gx = Math.floor(x / size), gy = Math.floor(y / (size * 0.75));
    for (let cy = gy - 1; cy <= gy + 1; cy++) {
      for (let cx = gx - 1; cx <= gx + 1; cx++) {
        const [sx, sy] = spot(cx, cy);
        const d = Math.hypot(x - sx, (y - sy) * 1.3);
        if (d < first) {
          second = first;
          first = d;
          home = [cx, cy, x - sx, y - sy];
        } else if (d < second) second = d;
      }
    }
    if (second - first < 1.1) return ramp[0];
    const [cx, cy, dx, dy] = home;
    const tone = (hash2(cx, cy, seed + 4) < 0.35 ? 1 : 2) + light(x, y);
    return pick(ramp, dx + dy * 1.4 < -size * 0.28 ? tone + 1 : dx + dy * 1.4 > size * 0.34 ? tone - 0.5 : tone);
  };
}

/** Smooth plaster, a little darker below the roof and at the ground. */
export function plaster(ramp, w, h, { eave = 4, seed = 1 } = {}) {
  const [low, mid, top] = ramp;
  return (x, y) => {
    if (y < eave - 1) return low;
    if (y === eave - 1) return (x & 1) ? low : mid;
    if (x >= w - 2) return mid;
    if (hash2(x >> 2, y >> 1, seed) < 0.035) return mid;
    if (y >= h - 3 && hash2(x >> 1, y, seed) < 0.4) return mid;
    return top;
  };
}

/** Light on something round that stands, such as a column or a tower, from its left to its right. */
export function round(ramp, w, { at = 0.32 } = {}) {
  const last = ramp.length - 1;
  return (x) => {
    const t = (x + 0.5) / w;
    const d = t < at ? (at - t) / at : (t - at) / (1 - at);
    return pick(ramp, Math.round(last * (1 - (t < at ? d * 0.45 : d ** 1.35))));
  };
}

// Roofs

/**
 * A roof whose slope looks at the player. top and bottom are its widths, and curve above 1
 * makes its sides bend outwards at the bottom. sag bends its ridge down in the middle.
 */
export function slope(p, { cx, y, top, bottom, h, curve = 1.5, sag = 1, ramp, texture, w = 6, course = 5, seed = 1, ridge = true, lip = true }) {
  const light = (x, j) => (j < h * 0.3 && x < cx + top * 0.2 ? 0.6 : j > h * 0.86 || x > cx + bottom * 0.36 ? -0.5 : 0);
  const fill = texture ?? tiles(ramp, { w, h: course, seed, light: (x, j) => light(x, j) });
  return part(p, (q) => {
    const half = (j) => top / 2 + ((bottom - top) / 2) * (j / (h - 1)) ** curve;
    const dip = (x) => Math.round(sag * Math.max(0, 1 - ((x - cx + 0.5) / (top / 2)) ** 2));
    for (let j = 0; j < h; j++) {
      const reach = half(j);
      for (let x = Math.round(cx - reach); x < Math.round(cx + reach); x++) {
        if (j < dip(x)) continue;
        // The lowest course hangs over the edge, one round tile next to the other.
        if (lip && j === h - 1 && mod(x + (Math.floor(j / course) & 1 ? w >> 1 : 0), w) === 0) continue;
        q.px(x, y + j, fill(x, j));
      }
    }
    if (ridge) {
      for (let x = Math.round(cx - top / 2) - 1; x < cx + top / 2 + 1; x++) {
        const up = y + dip(x) - 1, joint = mod(x - Math.round(cx), 6) === 0;
        q.px(x, up, joint ? ramp[1] : ramp[4]).px(x, up + 1, joint ? ramp[0] : ramp[3]).px(x, up + 2, ramp[1]).px(x, up + 3, ramp[0]);
      }
    }
  });
}

/**
 * A roof whose gable looks at the player: two slopes that go back from a pointed front.
 * half is its width on each side, rise how high the point is over the ends, and depth how
 * far it goes back. profile(t) can give another shape than a point: how far down the roof
 * is, from 0 to 1, at each place t from the ridge (0) to the end (1). Returns the function that gives the lowest row of the roof at a column.
 */
export function gable(p, { cx, y, half, rise, depth, ramp, trim = "bcde", curve = 1.25, profile = null, w = 6, course = 5, edge = 4, seed = 1, texture }) {
  const shape = profile ?? ((t) => 1 - (1 - t) ** curve);
  const line = (x) => y + Math.round(rise * shape(Math.min(1, Math.abs(x + 0.5 - cx) / half)));
  const left = texture ?? tiles(ramp, { w: course + 1, h: w, seed, light: () => 0 });
  part(p, (q) => {
    for (let x = Math.round(cx - half); x < Math.round(cx + half); x++) {
      const far = Math.floor(Math.abs(x + 0.5 - cx)), start = line(x);
      const right = x >= cx;
      for (let j = 0; j < depth; j++) {
        // The courses run along the ridge, so the texture is turned a quarter.
        const colour = left(j, far);
        const level = ramp.indexOf(colour);
        q.px(x, start + j, level < 0 ? colour : pick(ramp, level + (right ? -0.6 : 0.35) + (right && level > 1 ? -0.4 : 0)));
      }
      if (far < 2) for (let j = 0; j < depth; j++) q.px(x, start + j, mod(j, 6) === 5 ? ramp[1] : right ? ramp[3] : ramp[4]);
      for (let j = 0; j < edge; j++) q.px(x, start + depth + j, j === 0 ? trim[3] : j === edge - 1 ? trim[1] : j === 1 ? trim[2] : trim[right ? 1 : 2]);
      q.px(x, start + depth - 1, ramp[0]);
    }
  });
  return (x) => line(x) + depth + edge;
}

/** The wall below a gable, from the roof down to the row bottom. */
export function gableWall(p, under, x0, x1, bottom, paint) {
  for (let x = x0; x < x1; x++) {
    for (let y = under(x) - 2; y < bottom; y++) p.px(x, y, typeof paint === "string" ? paint : paint(x - x0, y - under(x) + 2, y));
  }
  return p;
}

/** A pointed round roof, such as that of a tower. */
export function cone(p, { cx, y, r, h, ramp, curve = 1.35, course = 5, w = 6, seed = 1, bulge = 3 }) {
  const fill = tiles(ramp, { w, h: course, seed });
  return part(p, (q) => {
    for (let x = Math.floor(cx - r); x < cx + r; x++) {
      const side = (x + 0.5 - cx) / r;
      for (let j = 0; j < h + bulge; j++) {
        const reach = r * Math.min(1, j / (h - 1)) ** curve;
        const across = (x + 0.5 - cx) / Math.max(reach, 0.8);
        if (Math.abs(across) > 1) continue;
        const drop = Math.sqrt(Math.max(0, 1 - side * side)) * bulge;
        if (j > h - 1 + drop) continue;
        const bent = j - Math.sqrt(Math.max(0, 1 - across * across)) * bulge * Math.min(1, j / h);
        const colour = fill(Math.round(Math.asin(across) * reach * 1.1), Math.floor(bent + course));
        const level = ramp.indexOf(colour);
        q.px(x, y + j, pick(ramp, level + (across < -0.25 ? 0.7 : across > 0.45 ? -1 : 0)));
      }
    }
  });
}

/** A round roof, lit like a ball. ribs is how many slices it has: each one is a little round too. */
export function dome(p, { cx, y, r, h, ramp, ribs = 5, line = "0" }) {
  return part(p, (q) => {
    for (let j = 0; j < h; j++) {
      const t = 1 - (j + 0.5) / h, wide = Math.sqrt(1 - t * t), reach = r * wide;
      for (let x = Math.round(cx - reach); x < Math.round(cx + reach); x++) {
        const across = Math.max(-0.999, Math.min(0.999, (x + 0.5 - cx) / reach));
        const slice = (Math.asin(across) / Math.PI + 0.5) * ribs, f = slice - Math.floor(slice);
        const step = ribs / (Math.PI * reach * Math.sqrt(1 - across * across));
        const seam = ribs && x > cx - reach + 1 && x < cx + reach - 2 && f < step;
        const level = shine(across * wide * 0.96, -t * 0.9) * (ramp.length + 0.5) - 0.15;
        q.px(x, y + j, pick(ramp, level + (ribs ? (0.45 - f) * 0.9 : 0) - (seam ? 1.4 : 0)));
      }
    }
  }, line);
}

// Parts of houses

/** The colours of glass, from dark to light. Lamps shine behind it at night. */
export const glass = (p) => (p.night ? "nopq7" : "DEFGH");

/**
 * A window. shutters is a ramp of three colours, box is the colours of the flowers below it,
 * and arch rounds its top.
 */
export function pane(p, x, y, w, h, { frame = "b", rim = "e", shutters = null, box: flowers = null, arch = false, bars = true, sill = true, seed = 1 } = {}) {
  if (shutters) {
    for (const [sx, lit] of [[x - 5, 0], [x + w, 0]]) {
      p.rect(sx, y, 5, h, shutters[0]);
      for (let j = 1; j < h - 1; j++) p.rect(sx + 1, y + j, 3, 1, shutters[(j & 1 ? 2 : 1) - lit]);
    }
  }
  p.rect(x, y, w, h, frame);
  const inner = [x + 1, y + 1, w - 2, h - 2];
  p.rect(...inner, rim);
  const colours = glass(p);
  for (let j = 0; j < h - 4; j++) {
    for (let i = 0; i < w - 4; i++) {
      const shine = mod(i + j, 9);
      p.px(x + 2 + i, y + 2 + j, j === 0 || i === 0 ? colours[0] : shine === 4 || shine === 5 ? colours[3] : j > (h - 4) * 0.6 ? colours[2] : colours[1]);
    }
  }
  if (bars) {
    if (w > 7) p.rect(x + (w >> 1) - (w & 1 ? 0 : 1), y + 1, w & 1 ? 1 : 2, h - 2, rim);
    if (h > 8) p.rect(x + 1, y + (h >> 1), w - 2, 1, rim);
  }
  if (arch) {
    const back = arch === true ? null : arch;
    const corners = w >= 10 ? [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2]] : [[0, 0], [1, 0], [0, 1]];
    for (const [i, j] of corners) for (const px of [x + i, x + w - 1 - i]) p.px(px, y + j, back ?? "0");
    const curve = w >= 10 ? [[3, 1], [2, 1], [1, 2], [1, 3]] : [[2, 1], [1, 2]];
    for (const [i, j] of curve) for (const px of [x + i, x + w - 1 - i]) p.px(px, y + j, frame);
    if (w >= 10) for (const px of [x + 3, x + w - 4, x + 2, x + w - 3]) p.px(px, y + (px === x + 3 || px === x + w - 4 ? 0 : 1), frame);
  }
  if (flowers) flowerBox(p, x - 2, y + h - 1, w + 4, flowers, seed);
  else if (sill) p.rect(x - 1, y + h - 1, w + 2, 1, rim).rect(x - 1, y + h, w + 2, 1, frame);
  return p;
}

export function flowerBox(p, x, y, w, colours, seed = 1) {
  p.rect(x, y + 1, w, 4, "a").rect(x + 1, y + 2, w - 2, 1, "e").rect(x + 1, y + 3, w - 2, 1, "c");
  for (let i = 0; i < w; i++) {
    const tall = hash2(i, 1, seed) < 0.5 ? 1 : 2;
    p.rect(x + i, y + 1 - tall, 1, tall, i & 1 ? "t" : "u");
    if (i % 3 === 1) p.px(x + i, y - tall, colours[Math.floor(hash2(i, 2, seed) * colours.length)]).px(x + i + 1, y - tall, colours[Math.floor(hash2(i, 2, seed) * colours.length)]);
  }
  return p;
}

/**
 * A door that is 16 wide with its frame. kind is "round" (a round top), "flat" or "double".
 * It stands on the row y + h - 1.
 */
export function door(p, x, y, h, { w = 16, ramp = "abcde", frame = "bcde", kind = "round", knob = "p", pane: window = false, step = "2456", seed = 3 } = {}) {
  const roundness = kind === "round" ? Math.min(6, w >> 1) : kind === "arch" ? w >> 1 : 1;
  const inside = (i, j, inset) => {
    const left = inset, right = w - 1 - inset, r = roundness - inset;
    if (i < left || i > right || j < inset) return false;
    if (r <= 0 || j >= r + inset) return true;
    const dx = i < left + r ? left + r - i - 0.5 : i > right - r ? i - (right - r) - 0.5 : 0;
    const dy = r + inset - j - 0.5;
    return dx <= 0 ? true : dx * dx + dy * dy <= r * r + 0.5;
  };
  const board = planks(ramp, { w: 4, seed, nails: false });
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      if (!inside(i, j, 0)) continue;
      if (!inside(i, j, 1)) p.px(x + i, y + j, frame[0]);
      else if (!inside(i, j, 2)) p.px(x + i, y + j, i < w / 2 || j < 3 ? frame[3] : frame[2]);
      else if (!inside(i, j, 3)) p.px(x + i, y + j, ramp[0]);
      else p.px(x + i, y + j, j < 5 ? pick(ramp, ramp.indexOf(board(i - 3, j)) - 1) : board(i - 3, j));
    }
  }
  if (kind === "double" || w > 20) p.rect(x + (w >> 1) - 1, y + 3, 2, h - 3, ramp[0]);
  if (window) {
    const colours = glass(p), wx = x + (w >> 1) - 3, wy = y + 5;
    p.rect(wx, wy, 6, 5, ramp[0]).rect(wx + 1, wy + 1, 4, 3, colours[2]).rect(wx + 1, wy + 1, 2, 1, colours[4]).rect(wx + 1, wy + 3, 4, 1, colours[1]);
  } else {
    // Two straps of iron hold the boards
    const edge = x + 3, long = w > 20 ? 6 : 5;
    for (const row of [Math.round(h * 0.34), h - 7]) p.rect(edge, y + row, long, 1, "4").px(edge, y + row, "6").rect(edge, y + row + 1, long, 1, ramp[0]);
  }
  if (knob) p.rect(x + w - 6, y + Math.round(h * 0.6), 2, 2, knob).px(x + w - 5, y + Math.round(h * 0.6) + 1, "n");
  if (step) p.rect(x - 1, y + h - 2, w + 2, 2, step[0]).rect(x, y + h - 2, w, 1, step[3]).rect(x, y + h - 1, w, 1, step[1]);
  return p;
}

export function chimney(p, x, y, w, h, { ramp = "bcde", cap = "2345", seed = 5 } = {}) {
  return part(p, (q) => {
    box(q, x, y + 3, w, h - 3, bricks(ramp, { w: 6, h: 4, seed }));
    dim(q, x + w - 2, y + 3, 2, h - 3, 1);
    q.rect(x - 1, y, w + 2, 4, cap[2]).rect(x - 1, y, w + 2, 1, cap[3]).rect(x - 1, y + 3, w + 2, 1, cap[1]);
    q.rect(x + 1, y, w - 2, 2, "0").rect(x + 1, y + 1, w - 2, 1, "2");
  });
}

/** A row of large stones at the foot of a wall. */
export function footing(p, x, y, w, h, { ramp = "2345", size = 7, seed = 2 } = {}) {
  let at = 0;
  p.rect(x, y, w, h, ramp[0]);
  while (at < w) {
    const wide = Math.min(w - at, size - 1 + Math.floor(hash2(at, y, seed) * 4));
    if (wide > 1) {
      p.rect(x + at, y + 1, wide - 1, h - 1, ramp[2]).rect(x + at, y + 1, wide - 1, 1, ramp[3]).rect(x + at, y + h - 1, wide - 1, 1, ramp[1]);
      p.px(x + at + wide - 2, y + 1, ramp[2]);
    }
    at += wide;
  }
  return p;
}

/** A beam of wood, lying or standing. */
export function beam(p, x, y, w, h, ramp = "bcde") {
  p.rect(x, y, w, h, ramp[1]);
  if (w >= h) p.rect(x, y, w, 1, ramp[2]).rect(x, y + h - 1, w, 1, ramp[0]);
  else p.rect(x, y, 1, h, ramp[2]).rect(x + w - 1, y, 1, h, ramp[0]);
  return p;
}

/** Ivy that climbs on what is painted already, around some points: [x, y, radius]. */
export function ivy(p, spots, { ramp = "rstuv", seed = 1, flowers = null } = {}) {
  const tuft = [];
  for (const [cx, cy, r] of spots) {
    for (let gy = -Math.ceil(r / 2); gy <= r / 2; gy++) {
      for (let gx = -Math.ceil(r / 3); gx <= r / 3; gx++) {
        const x = Math.round(cx + gx * 3 + (gy & 1) * 1.5 + hash2(gx + cx, gy, seed) - 0.5), y = Math.round(cy + gy * 2);
        const d = Math.hypot(x - cx, y - cy) / r;
        if (d > 0.62 + hash2(x, y, seed) * 0.42) continue;
        tuft.push([x, y, 2.7 - ((y - cy) / r) * 0.9 - ((x - cx) / r) * 0.7 + (hash2(x, y, seed + 2) - 0.5) * 0.9]);
      }
    }
  }
  const leaf = (x, y, colour) => p.image.get(x, y) && p.px(x, y, colour);
  tuft.sort((a, b) => a[1] - b[1]);
  for (const [x, y, level] of tuft) {
    for (let i = -1; i < 3; i++) leaf(x + i, y + 2, pick(ramp, level - 2.2));
    for (let i = -1; i < 3; i++) for (let j = 0; j < 2; j++) leaf(x + i, y + j, pick(ramp, level - (i === 2 ? 0.9 : 0)));
    leaf(x, y - 1, pick(ramp, level + 0.4));
    leaf(x, y, pick(ramp, level + 1));
    leaf(x - 1, y, pick(ramp, level + 0.6));
    if (flowers && hash2(x, y, seed + 5) < 0.14) {
      const colour = flowers[(x + y) % flowers.length];
      for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) leaf(x + i, y + j, colour);
    }
  }
  return p;
}

/** Striped cloth over a stall. Its lower edge ends in round flaps. */
export function awning(p, x, y, w, h, { ramps = ["ijk", "567"], stripe = 6, slant = 3 } = {}) {
  return part(p, (q) => {
    for (let j = 0; j < h; j++) {
      const out = Math.round((slant * j) / h);
      for (let i = -out; i < w + out; i++) {
        const t = ((i + out) / (w + out * 2)) * w;
        const band = Math.floor(t / stripe), u = t - band * stripe;
        const ramp = ramps[band & 1];
        const flap = h - 4;
        if (j >= flap && ((j === h - 1 && (u < 1.5 || u >= stripe - 1.5)) || (j === h - 2 && u < 0.8))) continue;
        q.px(x + i, y + j, j === 0 ? ramp[2] : j === flap - 1 || j === h - 1 ? ramp[0] : j >= flap ? ramp[1] : j < h * 0.4 ? ramp[2] : ramp[1]);
      }
    }
  });
}

/** A bell. size is its width: 7 to about 40. */
export function bell(p, cx, y, size, ramp = "mnopq", { clapper = true, tilt = 0 } = {}) {
  const h = Math.round(size * 1.05), r = size / 2;
  return part(p, (q) => {
    if (clapper) q.ellipse(cx - 0.5 - tilt * 1.5, y + h, Math.max(1, r * 0.2), Math.max(1, r * 0.2), ramp[0]);
    for (let j = 0; j < h; j++) {
      const t = j / (h - 1);
      const reach = t < 0.2 ? r * 0.62 * Math.sqrt(1 - ((0.2 - t) / 0.2) ** 2 * 0.75) : t < 0.72 ? r * (0.62 + (t - 0.2) * 0.22) : r * (0.735 + ((t - 0.72) / 0.28) ** 1.6 * 0.265);
      const lean = Math.round(tilt * (t - 0.2) * r * -0.5);
      for (let x = Math.round(cx - reach); x < Math.round(cx + reach); x++) {
        const across = (x + 0.5 - cx) / reach;
        const light = 0.86 - Math.abs(across + 0.38) * 0.62 - (across > 0.3 ? 0.12 : 0);
        const ring = Math.abs(t - 0.72) < 0.5 / h + 0.01 || Math.abs(t - 0.26) < 0.5 / h;
        q.px(x + lean, y + j, pick(ramp, light * ramp.length - (ring ? 1 : 0) - (j === h - 1 ? 0.8 : 0)));
      }
    }
    q.rect(cx - Math.max(1, size * 0.09), y - Math.max(1, size * 0.1), Math.max(2, size * 0.18), Math.max(1, size * 0.12), ramp[1]);
  });
}

/** A round column with a base and a head. */
export function column(p, x, y, w, h, { ramp = "34567", head = 4, base = 4, flutes = true } = {}) {
  const shade = round(ramp, w), wide = round(ramp, w + 4);
  box(p, x, y + head, w, h - head - base, (i) => {
    const colour = shade(i);
    return flutes && w > 6 && i % 3 === 2 && i < w - 1 ? pick(ramp, ramp.indexOf(colour) - 1) : colour;
  });
  p.rect(x, y + head, w, 1, ramp[0]);
  box(p, x - 2, y, w + 4, head, (i, j) => (j === head - 1 ? pick(ramp, ramp.indexOf(wide(i)) - 1) : wide(i)));
  box(p, x - 2, y + h - base, w + 4, base, (i, j) => (j === 1 ? pick(ramp, ramp.indexOf(wide(i)) - 1) : wide(i)));
  return p;
}

// Things that grow, and rocks

/**
 * Leaves of a tree or a bush. blobs are round masses: [x, y, rx, ry]. They are covered with
 * small tufts, each with its own light and shadow.
 */
export function leaves(p, blobs, ramp, { tuft = 5, seed = 1, line = "0", flowers = null } = {}) {
  const light = (x, y) => {
    let best = null;
    for (const [cx, cy, rx, ry] of blobs) {
      const nx = (x - cx) / rx, ny = (y - cy) / ry, d = nx * nx + ny * ny;
      if (d < 1 && (!best || Math.sqrt(1 - d) * Math.min(rx, ry) > best.z)) best = { z: Math.sqrt(1 - d) * Math.min(rx, ry), level: 0.5 - nx * 0.28 - ny * 0.46 + Math.sqrt(1 - d) * 0.12 };
    }
    return best;
  };
  return part(p, (q) => {
    for (const [cx, cy, rx, ry] of blobs) q.ellipse(cx, cy, rx - 1, ry - 1, ramp[1]);
    const spots = [];
    for (let gy = 0; gy < p.h / (tuft * 0.8); gy++) {
      for (let gx = 0; gx < p.w / (tuft * 1.3); gx++) {
        const x = (gx + (gy & 1) / 2 + (hash2(gx, gy, seed) - 0.5) * 0.7) * tuft * 1.3;
        const y = (gy + (hash2(gx, gy, seed + 1) - 0.5) * 0.7) * tuft * 0.8;
        const found = light(x, y);
        if (found) spots.push([x, y, found.level + (hash2(gx, gy, seed + 2) - 0.5) * 0.16]);
      }
    }
    // From below to above, so that each tuft hangs over the one under it.
    spots.sort((a, b) => b[1] - a[1]);
    for (const [x, y, level] of spots) {
      const at = level * ramp.length, r = tuft * (0.8 + hash2(Math.round(x), Math.round(y), seed) * 0.35);
      for (let j = Math.floor(-r * 0.85); j <= r * 0.85; j++) {
        for (let i = Math.floor(-r); i <= r; i++) {
          const nx = i / r, ny = j / (r * 0.85), d = nx * nx + ny * ny;
          if (d > 1) continue;
          const low = d > 0.62 && ny > 0.1 + nx * -0.35;
          const shine = Math.hypot(nx + 0.12, ny - 0.18) < 0.42;
          q.px(x + i, y + j, pick(ramp, at + (low ? -1 : shine ? 0.55 : 0)));
        }
      }
      if (flowers && hash2(Math.round(x), Math.round(y), seed + 5) < 0.1) q.rect(x - 1, y - 1, 2, 2, flowers[Math.round(x) % flowers.length]);
    }
  }, line);
}

/** How bright a point of a ball is, from 0 to 1. nx and ny go from -1 to 1 around its middle. */
export function shine(nx, ny) {
  const d = Math.min(1, nx * nx + ny * ny);
  return (-nx * 0.55 - ny * 0.75 + Math.sqrt(1 - d) * 0.65 + 0.55) / 1.75;
}

/**
 * Rock with flat faces inside an outline given by points. The light depends on where in the
 * rock a face is: lighter to the top and the left.
 */
export function crag(p, points, ramp, { size = 11, seed = 1, line = "0", flat = 0.75 } = {}) {
  const xs = points.map((point) => point[0]), ys = points.map((point) => point[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
  const cell = (cx, cy) => [(cx + 0.15 + hash2(cx, cy, seed) * 0.7) * size, (cy + 0.15 + hash2(cx, cy, seed + 7) * 0.7) * size * flat];
  return part(p, (q) => patch(q, points, (x, y) => {
    const gx = Math.floor(x / size), gy = Math.floor(y / (size * flat));
    let first = 1e9, second = 1e9, home = [0, 0], other = [0, 0];
    for (let cy = gy - 1; cy <= gy + 1; cy++) {
      for (let cx = gx - 1; cx <= gx + 1; cx++) {
        const [sx, sy] = cell(cx, cy);
        const d = Math.abs(x - sx) * 0.8 + Math.abs(y - sy) + Math.max(Math.abs(x - sx), Math.abs(y - sy)) * 0.4;
        if (d < first) {
          second = first;
          other = home;
          first = d;
          home = [sx, sy, cx, cy];
        } else if (d < second) {
          second = d;
          other = [sx, sy];
        }
      }
    }
    const nx = (x - x0) / w, ny = (y - y0) / h;
    const level = (0.86 - nx * 0.28 - ny * 0.5 + (hash2(home[2], home[3], seed + 3) - 0.5) * 0.42) * ramp.length;
    if (second - first < 1.6) return pick(ramp, home[0] + home[1] * 1.3 < other[0] + other[1] * 1.3 ? level - 1.4 : level + 1);
    return pick(ramp, level);
  }), line);
}

/** A thick line that gets thinner, for roots, branches and horns. points are [x, y, radius]. */
export function limb(p, points, ramp, { line = null, bark = 0, seed = 1 } = {}) {
  const most = Math.max(...points.map((point) => point[2])) + 1;
  const xs = points.map((point) => point[0]), ys = points.map((point) => point[1]);
  const draw = (q) => {
    for (let y = Math.floor(Math.min(...ys) - most); y <= Math.max(...ys) + most; y++) {
      for (let x = Math.floor(Math.min(...xs) - most); x <= Math.max(...xs) + most; x++) {
        let best = null, along = 0;
        for (let n = 0; n + 1 < points.length; n++) {
          const [ax, ay, ar] = points[n], [bx, by, br] = points[n + 1];
          const dx = bx - ax, dy = by - ay, long = Math.hypot(dx, dy) || 1;
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (long * long)));
          const r = ar + (br - ar) * t + 0.2, nx = (x - ax - dx * t) / r, ny = (y - ay - dy * t) / r;
          const d = Math.hypot(nx, ny);
          if (d <= 1 && (!best || d < best.d)) best = { d, nx, ny, r, side: Math.sign(nx * dy - ny * dx) * d, at: along + long * t };
          along += long;
        }
        if (!best) continue;
        const { nx, ny, side, r, at } = best;
        const crease = bark && hash2(Math.round(side * r * 0.7), Math.floor((at + Math.round(side * 3) * 5) / 9), seed) < bark;
        q.px(x, y, pick(ramp, (0.56 - nx * 0.36 - ny * 0.42) * ramp.length - (crease ? 1 : 0)));
      }
    }
  };
  if (!line) {
    draw(p);
    return p;
  }
  return part(p, draw, line);
}

/** Tufts of grass or flowers at the foot of things. */
export function tufts(p, x, y, w, { ramp = "stuv", seed = 1, chance = 0.5 } = {}) {
  for (let i = 0; i < w; i++) {
    const value = hash2(x + i, y, seed);
    if (value > chance) continue;
    const tall = 1 + Math.floor((value / chance) * 3);
    for (let j = 0; j < tall; j++) p.px(x + i, y - j, pick(ramp, j + 1 + (i & 1)));
  }
  return p;
}

/** Paint small pictures written as text, with a line around them. */
export function stamp(p, x, y, rows, line = null) {
  return line ? part(p, (q) => q.text(rows, x, y), line) : p.text(rows, x, y);
}

/** A copy of a drawing of its own size, to put it on others: canvas(w, h, draw). */
export function canvas(w, h, draw) {
  const q = new Painter(w, h);
  draw(q);
  return q.image;
}

export { Image, Painter, defineSprite, hash2, C };
