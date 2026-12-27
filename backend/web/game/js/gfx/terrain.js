// Draws the ground of the maps, and the flat things on it: cliffs, ledges, flowers and water.
//
// Tiles are painted once, into blocks of 16 x 16 tiles, and copied from there. What moves is
// painted as a code instead of a colour, from ANIMATED on: every frame, a small table turns the
// codes and a pattern of waves into colours, as old consoles did by changing their palette.

import { C, DARKER } from "./palette.js";
import { Image } from "./image.js";
import { clamp } from "../core/const.js";
import { hash2 } from "../core/rng.js";
import { G, V, GROUNDS, THEMES } from "../world/tiles.js";
import { at256, FLUIDS, fluidStyle, lookOf, noise, paintGround, paintRock, rockFace } from "./ground.js";
import * as walls from "./walls.js";

export { prepareTables as prepareGround } from "./ground.js";

const CHUNK = 16; // tiles in the side of a block, as in world/map.js
const REACH = 3; // how many tiles away something can change the look of a tile
const SPAN = CHUNK + REACH * 2; // tiles in the side of a block with that border
const LIMIT = 40; // blocks that are kept for each map
const SIZE = CHUNK * 16; // pixels in the side of a block
const ANIMATED = 64; // colours end below it. Codes start here

// Kinds of ground

const INDOOR = 60; // drawn by gfx/walls.js
const ANY = 61; // under a cliff or a wall: the ground of its neighbours goes on there
const ROCK = 62; // the top of a cliff
const WALLS_DRAW = new Set(["void", "floor", "floor2", "wood", "carpet", "stairs", "grate", "belt_n", "belt_s", "belt_w", "belt_e", "spikes", "plaza", "cobble"].map((name) => G[name]));

// From the lowest to the highest. A higher ground spills over the lower ones around it.
const ORDER = [];
["pit", "lava", "water", "crust", "frozen", "shallow", "mud", "quicksand", "ice", "sand", "ash", "path", "soil", "cobble", null, "grass", "snow"]
  .forEach((name, i) => { if (name) ORDER[G[name]] = i + 1; });
const HARD = 15; // the order of grounds with straight borders, such as stairs
const order = new Uint8Array(64).fill(HARD);
ORDER.forEach((value, kind) => { order[kind] = value; });
const isHard = order.map((value) => (value === HARD ? 1 : 0));
const isFluid = new Uint8Array(64);
for (const kind of FLUIDS) isFluid[kind] = 1;
const NAMES = GROUNDS.map((tile) => tile.name);

const isWall = (over) => over === V.wall || over === V.crack;

const themeNames = Object.keys(THEMES);
const themeNumber = Object.fromEntries(themeNames.map((name, i) => [name, i]));

// Blocks

const stores = new WeakMap();

class Block {
  constructor(map, cx, cy) {
    this.map = map;
    this.x = cx * CHUNK; // in tiles
    this.y = cy * CHUNK;
    this.pixels = new Uint8Array(SIZE * SIZE);
    this.done = new Uint8Array(CHUNK * CHUNK);
    this.styles = new Array(CHUNK * CHUNK).fill(null); // how to turn codes into colours, for tiles that move
    this.plants = new Array(CHUNK * CHUNK).fill(null); // what sways on a tile
    this.lively = new Uint8Array(CHUNK * CHUNK); // tiles that gfx/walls.js draws in each frame
    // What the tiles of the block were when it was painted, and those around it.
    this.grounds = new Uint8Array(SPAN * SPAN);
    this.kinds = new Uint8Array(SPAN * SPAN);
    this.overs = new Uint8Array(SPAN * SPAN);
    this.themes = new Uint8Array(SPAN * SPAN);
    for (let j = 0; j < SPAN; j++) {
      for (let i = 0; i < SPAN; i++) this.themes[j * SPAN + i] = themeNumber[map.theme(...this.#inside(i, j))] ?? 0;
    }
    this.heights = new Uint8Array(SPAN * SPAN); // of the cliffs, see storeysOf
    this.storeys = null; // the list that heights comes from
    this.revision = -1;
    this.used = 0;
  }

  #inside(i, j) {
    const x = this.x + i - REACH, y = this.y + j - REACH;
    return [Math.max(0, Math.min(this.map.w - 1, x)), Math.max(0, Math.min(this.map.h - 1, y))];
  }

  /** Read the tiles again if the map has changed, and forget the drawings that no longer fit. */
  refresh(store) {
    const { map } = this;
    let revision = 0;
    for (let y = this.y - CHUNK; y <= this.y + CHUNK; y += CHUNK) {
      for (let x = this.x - CHUNK; x <= this.x + CHUNK; x += CHUNK) if (map.inside(x, y)) revision += map.revisions[map.chunk(x, y)];
    }
    if (revision === this.revision && this.storeys === store.storeys) return;
    this.revision = revision;
    let cliffs = !store.storeys;
    for (let j = 0; j < SPAN; j++) {
      for (let i = 0; i < SPAN; i++) {
        const at = j * SPAN + i;
        const [x, y] = this.#inside(i, j);
        const ground = map.ground(x, y), over = map.over(x, y), before = this.overs[at];
        const kind = kindOf(map, x, y, THEMES[themeNames[this.themes[at]]], over);
        if (ground !== this.grounds[at] || kind !== this.kinds[at]) this.#forget(i - REACH, j - REACH, REACH);
        else if (over !== before) this.#forget(i - REACH, j - REACH, isWall(over) || isWall(before) ? 2 : 1);
        if (over !== before && (over === V.cliff || before === V.cliff) && this.storeys) cliffs = true;
        this.grounds[at] = ground;
        this.kinds[at] = kind;
        this.overs[at] = over;
      }
    }
    if (cliffs) store.storeys = storeysOf(map);
    if (this.storeys === store.storeys) return;
    this.storeys = store.storeys;
    for (let j = 0; j < SPAN; j++) {
      for (let i = 0; i < SPAN; i++) {
        const [x, y] = this.#inside(i, j);
        const height = this.storeys[y * map.w + x];
        if (height !== this.heights[j * SPAN + i]) this.#forget(i - REACH, j - REACH, REACH);
        this.heights[j * SPAN + i] = height;
      }
    }
  }

  #forget(i, j, reach) {
    for (let y = Math.max(0, j - reach); y <= Math.min(CHUNK - 1, j + reach); y++) {
      for (let x = Math.max(0, i - reach); x <= Math.min(CHUNK - 1, i + reach); x++) this.done[y * CHUNK + x] = 0;
    }
  }
}

const STOREYS = 4;

/**
 * Thick masses of cliffs rise in storeys, as mountains do: 0 is no cliff, 1 its first storey.
 * There is another one on top where there is cliff enough on all sides.
 */
function storeysOf(map) {
  const { w, h, overs } = map;
  const out = new Uint8Array(w * h);
  for (let i = 0; i < out.length; i++) if (overs[i] === V.cliff) out[i] = 1;
  const deep = (x, y, storey) => {
    for (let j = Math.max(0, y - 1); j <= Math.min(h - 1, y + 3); j++) {
      for (let i = Math.max(0, x - 1); i <= Math.min(w - 1, x + 1); i++) if (out[j * w + i] < storey) return false;
    }
    return true;
  };
  for (let storey = 1; storey < STOREYS; storey++) {
    const next = [];
    for (let y = 0; y < h; y++) {
      let run = 0;
      for (let x = 0; x <= w; x++) {
        if (x < w && deep(x, y, storey)) run++;
        else {
          // One tile alone would look like a stone that fell there.
          if (run > 1) for (let i = 1; i <= run; i++) next.push(y * w + x - i);
          run = 0;
        }
      }
    }
    for (const at of next) out[at] = storey + 1;
  }
  return out;
}

/** What is drawn on a tile: a number of G, INDOOR or ANY. */
function kindOf(map, x, y, theme, over) {
  let ground = map.ground(x, y);
  if (ground === G.bridge_h || ground === G.bridge_v) ground = underBridge(map, x, y, ground);
  if (over === V.cliff || isWall(over)) return ANY;
  if (!theme.outdoors && WALLS_DRAW.has(ground)) return INDOOR;
  if (ground === G.floor) return theme.floor;
  if (ground === G.floor2) return theme.floor === G.cobble ? G.plaza : G.cobble;
  return ground;
}

/** What a bridge goes over: the closest ground at its sides that is not a bridge, water first. */
function underBridge(map, x, y, bridge) {
  const [dx, dy] = bridge === G.bridge_h ? [0, 1] : [1, 0];
  const sides = [1, -1].map((side) => {
    let i = 1;
    while (i < 4 && map.ground(x + dx * side * i, y + dy * side * i) === bridge) i++;
    return map.ground(x + dx * side * i, y + dy * side * i);
  });
  return sides.find((ground) => isFluid[ground] || ground === G.pit || ground === G.frozen || ground === G.crust) ?? (order[sides[0]] === HARD ? G.water : sides[0]);
}

const AHEAD = 4; // tiles outside of the picture that are painted in each frame, so that walking never waits

/** Draw the tiles from x0, y0 to x1, y1, both included, at their place in the world. */
export function drawGround(screen, map, x0, y0, x1, y1, tick) {
  let store = stores.get(map);
  if (!store) stores.set(map, (store = { map, blocks: new Map(), columns: Math.ceil(map.w / CHUNK), clock: 0, storeys: null }));
  x0 = Math.max(0, x0);
  y0 = Math.max(0, y0);
  x1 = Math.min(map.w - 1, x1);
  y1 = Math.min(map.h - 1, y1);
  store.clock++;
  const plants = [];
  for (let cy = y0 >> 4; cy <= y1 >> 4; cy++) {
    for (let cx = x0 >> 4; cx <= x1 >> 4; cx++) {
      const block = blockAt(store, cx, cy);
      drawBlock(screen, block, Math.max(x0 - block.x, 0), Math.max(y0 - block.y, 0), Math.min(x1 - block.x, 15), Math.min(y1 - block.y, 15), tick, plants);
    }
  }
  for (const [list, tx, ty] of plants) for (const plant of list) drawPlant(screen, plant, tx, ty, tick);
  workAhead(store, x0, y0, x1, y1);
  while (store.blocks.size > LIMIT && dropOldest(store));
}

function blockAt(store, cx, cy) {
  const key = cy * store.columns + cx;
  let block = store.blocks.get(key);
  if (!block) store.blocks.set(key, (block = new Block(store.map, cx, cy)));
  if (block.used !== store.clock) {
    block.used = store.clock;
    block.refresh(store);
  }
  return block;
}

function workAhead(store, x0, y0, x1, y1) {
  let left = AHEAD;
  for (let y = y0 - 2; y <= y1 + 2; y++) {
    for (let x = x0 - 2; x <= x1 + 2; x++) {
      if (y >= y0 && y <= y1 && x === x0) x = x1 + 1;
      if (!store.map.inside(x, y)) continue;
      const block = blockAt(store, x >> 4, y >> 4);
      if (block.done[(y & 15) * CHUNK + (x & 15)]) continue;
      bake(block, x & 15, y & 15);
      if (!--left) return;
    }
  }
}

function dropOldest({ blocks, clock }) {
  let oldest = null, key = null;
  for (const [each, block] of blocks) if (!oldest || block.used < oldest.used) [oldest, key] = [block, each];
  return oldest.used !== clock && blocks.delete(key);
}

function drawBlock(screen, block, i0, j0, i1, j1, tick, plants) {
  const { pixels, styles, done, map } = block;
  const [left, top, right, bottom] = screen.clip;
  const ox = Math.round(screen.ox) + block.x * 16, oy = Math.round(screen.oy) + block.y * 16;
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) if (!done[j * CHUNK + i]) bake(block, i, j);
  }
  const sx0 = Math.max(left, ox + i0 * 16), sx1 = Math.min(right, ox + i1 * 16 + 16);
  const sy0 = Math.max(top, oy + j0 * 16), sy1 = Math.min(bottom, oy + j1 * 16 + 16);
  if (sx0 >= sx1 || sy0 >= sy1) return;
  const out = screen.pixels;
  for (let y = sy0; y < sy1; y++) {
    let from = (y - oy) * SIZE + sx0 - ox;
    for (let to = y * screen.w + sx0, end = to + sx1 - sx0; to < end; to++, from++) out[to] = pixels[from];
  }
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const at = j * CHUNK + i, tx = block.x + i, ty = block.y + j;
      if (block.plants[at]) plants.push([block.plants[at], tx, ty]);
      if (block.lively[at]) {
        const image = block.kinds[(j + REACH) * SPAN + i + REACH] === ANY ? walls.wallImage(map, tx, ty, tick) : walls.floorImage(map, tx, ty, tick);
        screen.image(image, tx * 16, ty * 16);
      }
      const style = styles[at];
      if (!style) continue;
      for (const each of style) each.update(tick);
      const ax = Math.max(sx0, ox + i * 16), bx = Math.min(sx1, ox + i * 16 + 16);
      const ay = Math.max(sy0, oy + j * 16), by = Math.min(sy1, oy + j * 16 + 16);
      for (let y = ay; y < by; y++) {
        let from = (y - oy) * SIZE + ax - ox;
        const row = ((y - oy) & 127) << 7;
        for (let x = ax; x < bx; x++, from++) {
          const code = pixels[from];
          if (code < ANIMATED) continue;
          const { table, pattern } = style[(code >> 6) - 1];
          out[y * screen.w + x] = table[((code & 63) << 3) | pattern[row | ((x - ox) & 127)]];
        }
      }
    }
  }
}

// Painting one tile. These buffers are used again for each tile.

const TOP = 12, SIDE = 3; // pixels around the tile whose ground is looked at
const WIDE = 16 + SIDE * 2, HIGH = 16 + TOP + SIDE;
const ground = new Uint8Array(WIDE * HIGH); // the kind of each pixel, with that border
const shore = new Float32Array(WIDE * HIGH); // how much of the land is near it, from 0 to 1
const themeAt = new Uint8Array(256); // the theme of each pixel of the tile
const textures = new Map();
const spare = [];
const weights = new Float32Array(4);
const around = new Uint8Array(4);

const SPILL = 0.41; // a higher ground needs this share of a place to cover it
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((value) => (value + 0.5) / 16 - 0.5);

function bake(block, i, j) {
  const at = j * CHUNK + i;
  const center = (j + REACH) * SPAN + i + REACH;
  const place = {
    block, center, tx: block.x + i, ty: block.y + j, wx: (block.x + i) * 16, wy: (block.y + j) * 16,
    start: (j * SIZE + i) * 16, styles: [], plants: [], depths: null,
  };
  block.done[at] = 1;
  readThemes(place);
  // Inside of a mountain, only its highest storey shows.
  const hidden = lowest(block.heights, center, 1);
  if (!hidden) {
    readGround(place);
    paintTile(place);
    paintOver(place);
    plantsOf(place);
  }
  paintCliff(place, hidden);
  for (const buffer of textures.values()) spare.push(buffer);
  textures.clear();
  block.styles[at] = place.styles.length ? place.styles : null;
  block.plants[at] = place.plants.length ? place.plants : null;
  block.lively[at] = walls.isAnimated?.(block.map, place.tx, place.ty) && (block.kinds[center] === INDOOR || block.kinds[center] === ANY && block.overs[center] !== V.cliff) ? 1 : 0;
}

/** The lowest number around a tile. */
function lowest(list, center, reach) {
  let low = 255;
  for (let y = -reach; y <= reach; y++) for (let x = -reach; x <= reach; x++) low = Math.min(low, list[center + y * SPAN + x]);
  return low;
}

/** Find the theme of each pixel. Where two themes meet, they mix in patches. */
function readThemes({ block, center, wx, wy }) {
  const { themes } = block;
  const own = themes[center];
  let same = true;
  for (let y = -2; y <= 2 && same; y++) for (let x = -2; x <= 2; x++) if (themes[center + y * SPAN + x] !== own) same = false;
  if (same) {
    themeAt.fill(own);
    return;
  }
  const a = noise.edgeX(), b = noise.edgeY();
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const n = at256(wx + x, wy + y);
      const dither = BAYER[((y & 3) << 2) | (x & 3)] * 14;
      const px = clamp(x + a[n] * 24 + dither, -32, 47), py = clamp(y + b[n] * 24 + dither, -32, 47);
      themeAt[y * 16 + x] = themes[center + (py >> 4) * SPAN + (px >> 4)];
    }
  }
}

/** Find the kind of ground of each pixel of a tile and of its border. */
function readGround(place) {
  const { block, center, wx, wy } = place;
  const { kinds, overs } = block;
  const a = noise.edgeX(), b = noise.edgeY();
  const own = kinds[center];
  let same = true;
  for (let y = -1; y <= 1 && same; y++) for (let x = -1; x <= 1; x++) if (kinds[center + y * SPAN + x] !== own) same = false;
  if (same) {
    ground.fill(own === ANY ? groundBelow(block, center) : own);
    shore.fill(0);
    return;
  }
  let pit = false; // only pits look further up
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (kinds[center + y * SPAN + x] === G.pit) pit = true;
  for (let y = pit ? -TOP : -4; y < 16 + SIDE; y++) {
    for (let x = -SIDE; x < 16 + SIDE; x++) {
      const at = (y + TOP) * WIDE + x + SIDE;
      const n = at256(wx + x, wy + y);
      const tile = kinds[center + (y >> 4) * SPAN + (x >> 4)];
      const gx = (x + a[n] * 2.6 - 8) / 16, gy = (y + b[n] * 2.6 - 8) / 16;
      const cx = Math.floor(gx), cy = Math.floor(gy);
      const u = gx - cx, v = gy - cy;
      const from = center + cy * SPAN + cx;
      const first = kinds[from];
      if (first === tile && !isHard[tile] && first === kinds[from + 1] && first === kinds[from + SPAN] && first === kinds[from + SPAN + 1]) {
        ground[at] = tile;
        shore[at] = 0;
        continue;
      }
      around[0] = first; around[1] = kinds[from + 1]; around[2] = kinds[from + SPAN]; around[3] = kinds[from + SPAN + 1];
      weights[0] = (1 - u) * (1 - v); weights[1] = u * (1 - v); weights[2] = (1 - u) * v; weights[3] = u * v;
      ground[at] = isHard[tile] && tile !== ANY ? hardOrOvergrown(tile) : highest(block, center);
      if (!isFluid[ground[at]]) continue;
      shore[at] = landShare(overs, from);
      if (x >= 0 && y >= 0 && x < 16 && y < 16) shore[at] = Math.max(shore[at], straightShore(place, x, y));
    }
  }
}

/** The ground that wins at a pixel, among the four tiles around it. */
function highest(block, center) {
  let total = 0;
  for (let i = 0; i < 4; i++) {
    if (isHard[around[i]]) continue;
    total += weights[i];
  }
  if (!total) return groundBelow(block, center);
  let best = -1, bestOrder = -1;
  for (let i = 0; i < 4; i++) {
    const kind = around[i], rank = order[kind];
    if (isHard[kind] || rank <= bestOrder) continue;
    let share = 0;
    for (let k = 0; k < 4; k++) if (!isHard[around[k]] && order[around[k]] >= rank) share += weights[k];
    if (share >= SPILL * total) {
      best = kind;
      bestOrder = rank;
    }
  }
  return best < 0 ? groundBelow(block, center) : best;
}

/** Grass and snow grow a little over the borders of paving. */
function hardOrOvergrown(kind) {
  if (kind !== G.plaza) return kind;
  for (const plant of [G.grass, G.snow]) {
    let share = 0;
    for (let i = 0; i < 4; i++) if (around[i] === plant) share += weights[i];
    if (share > 0.44) return plant;
  }
  return kind;
}

/** What landShare gives, for shores with straight borders: from the distance to the edges of the tile. */
function straightShore({ block, center }, x, y) {
  let near = 16;
  const { kinds, overs } = block;
  const look = (to, distance) => {
    const kind = kinds[to];
    if (distance < near && isHard[kind] && kind !== G.wood && overs[to] !== V.cliff) near = distance;
  };
  look(center - 1, x);
  look(center + 1, 15 - x);
  look(center - SPAN, y);
  look(center + SPAN, 15 - y);
  return near > 7 ? 0 : SPILL - (near + 0.5) / 16;
}

/** How much of the four tiles around a pixel is soft land or cliff, for the foam of the shore. */
function landShare(cliffs, from) {
  let share = 0;
  for (let i = 0; i < 4; i++) {
    const other = around[i];
    const land = isHard[other] ? cliffs[from + (i & 1) + (i >> 1) * SPAN] === V.cliff : !isFluid[other] && order[other] > order[G.shallow];
    if (land) share += weights[i];
  }
  return share;
}

/** The ground below a cliff that touches nothing else. */
function groundBelow(block, center) {
  const { map } = block;
  const x = block.x + (center % SPAN) - REACH, y = block.y + Math.floor(center / SPAN) - REACH;
  return kindOf(map, x, y, THEMES[themeNames[block.themes[center]]], V.none);
}

function textureOf(place, kind, theme) {
  const key = kind * 32 + theme;
  let buffer = textures.get(key);
  if (!buffer) {
    buffer = spare.pop() ?? new Uint8Array(256);
    const look = lookAt(theme);
    if (kind === ROCK) paintRock(buffer, look, place.wx, place.wy);
    else if (kind === INDOOR || (isHard[kind] && kind !== G.plaza)) paintHard(buffer, place, kind, look);
    else paintGround(buffer, kind, look, place.wx, place.wy);
    textures.set(key, buffer);
  }
  return buffer;
}

const looks = [];
/** The colours of a theme, by its number. */
const lookAt = (theme) => (looks[theme] ??= lookOf(themeNames[theme]));
const rampOf = (kind, look) => look[NAMES[kind]] ?? look.path;

const BANK = []; // height of the bank between the land and what flows
BANK[G.water] = 3; BANK[G.shallow] = 2; BANK[G.lava] = 3; BANK[G.mud] = 1; BANK[G.quicksand] = 1;

function paintTile(place) {
  const { block, start, wx, wy } = place;
  const { pixels } = block;
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const at = (y + TOP) * WIDE + x + SIDE;
      const kind = ground[at], rank = order[kind];
      const theme = themeAt[y * 16 + x];
      const look = lookAt(theme);
      const up = ground[at - WIDE], left = ground[at - 1];
      let colour;
      if (kind === G.pit) colour = pitColour(look, at, wx + x, wy + y);
      else if (isFluid[kind]) {
        const bank = bankColour(look, kind, at, x);
        colour = bank || codeOf(place, kind, theme, at, x, y);
      } else {
        colour = textureOf(place, kind, theme)[y * 16 + x];
        const down = ground[at + WIDE], right = ground[at + 1];
        const drop = order[down] < rank, side = order[right] < rank;
        if (kind === INDOOR || isHard[kind]) {
          if (drop || side) colour = DARKER[colour];
        } else if (kind === G.sand) {
          if (nearWater(at)) colour = look.sand[1];
        } else {
          const ramp = rampOf(kind, look);
          if (drop) colour = ramp[order[down] <= order[G.shallow] ? 0 : 1];
          else if (side) colour = ramp[1];
          else if (order[up] < rank || order[left] < rank) colour = ramp[3];
        }
        // The shadow of a higher ground.
        if ((order[up] > rank && up !== G.sand) || (order[left] > rank && left !== G.sand && !isHard[left])) colour = isHard[kind] ? DARKER[colour] : rampOf(kind, look)[1];
      }
      pixels[start + y * SIZE + x] = colour;
    }
  }
}

/** Posts that hold a deck of wood over the water, and its shadow. */
function stiltColour(look, step, x) {
  if (step > 3) return 0;
  return step === 1 ? look.wood[0] : x % 8 < 2 ? look.wood[x % 8 ? 0 : 2] : look.water[0];
}

const nearWater = (at) => {
  for (const step of [1, 2]) {
    for (const next of [at + step, at - step, at + step * WIDE, at - step * WIDE]) if (ground[next] === G.water || ground[next] === G.shallow) return true;
  }
  return false;
};

/** The earth of the bank that shows between the land in the north and the water. */
function bankColour(look, kind, at, x) {
  const high = BANK[kind];
  for (let step = 1; step <= high; step++) {
    const above = ground[at - WIDE * step];
    if (above === G.wood) return stiltColour(look, step, x);
    if (above === G.sand) return 0;
    if (order[above] > order[G.shallow] && !isFluid[above]) return look.bank[Math.max(0, 3 - step)];
  }
  return 0;
}

/** A pit shows its north wall, which gets lost in the dark. */
function pitColour(look, at, x, y) {
  for (let step = 1; step <= 11; step++) {
    if (ground[at - WIDE * step] === G.pit) continue;
    const tone = rockFace()[at256(x, y)];
    const level = (step < 3 ? 3 : step < 6 ? 2 : step < 9 ? 1 : 0) + (tone > 2 ? 0 : -1);
    return level < 0 ? C["1"] : look.rock[level];
  }
  return C["0"];
}

const fluids = [];

/** The code of a pixel that moves. It joins the kind of place with the number of its style. */
function codeOf(place, kind, theme, at, x, y) {
  const style = (fluids[kind * 32 + theme] ??= fluidStyle(kind, themeNames[theme]));
  let number = place.styles.indexOf(style);
  if (number < 0) {
    if (place.styles.length < 3) number = place.styles.push(style) - 1;
    else number = place.styles.findIndex((other) => other.kind === kind);
    if (number < 0) return rampOf(kind, lookAt(theme))[2]; // too many things flow here
  }
  const share = shore[at];
  const wx = place.wx + x, wy = place.wy + y;
  let zone;
  if (share > 0.02) zone = Math.max(0, Math.min(15, Math.floor((SPILL - share) * 16 + noise.mid()[at256(wx, wy)] * 1.5)));
  else zone = 16 + depthAt(place, x, y);
  if (style.zone) zone = style.zone(wx, wy, place.block.map, zone);
  return ANIMATED + number * 64 + zone;
}

/** 0 near the shore, 1 further in and 2 where the water is deep. */
function depthAt(place, x, y) {
  const { block, center, wx, wy } = place;
  if (!place.depths) {
    place.depths = [];
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) place.depths.push(depthOf(block, center + j * SPAN + i));
  }
  const { depths } = place;
  const right = x > 7 ? 1 : 0, low = y > 7 ? 1 : 0;
  const u = (x + 8 - right * 16) / 16, v = (y + 8 - low * 16) / 16, from = low * 3 + right;
  const depth = (depths[from] * (1 - u) + depths[from + 1] * u) * (1 - v) + (depths[from + 3] * (1 - u) + depths[from + 4] * u) * v
    + noise.edgeX()[at256(wx + x, wy + y)] * 0.22 + BAYER[((y & 3) << 2) | (x & 3)] * 0.12;
  return depth > 2.5 ? 2 : depth > 1.4 ? 1 : 0;
}

function depthOf({ kinds }, at) {
  const kind = kinds[at];
  if (kind !== G.water && kind !== G.lava) return 0;
  for (let reach = 1; reach <= 2; reach++) {
    for (let y = -reach; y <= reach; y++) {
      for (let x = -reach; x <= reach; x++) if (kinds[at + y * SPAN + x] !== kind) return reach;
    }
  }
  return 3;
}

// Grounds made by people: they keep to their tiles, with straight borders.

function paintHard(out, place, kind, look) {
  const { block, tx, ty } = place;
  const image = kind === INDOOR || kind >= G.grate ? walls.floorImage?.(block.map, tx, ty) : null;
  if (image) {
    out.set(image.data);
    return;
  }
  const same = (dx, dy) => block.map.ground(tx + dx, ty + dy) === kind;
  if (kind === G.wood) deck(out, look.wood, tx, ty, same);
  else if (kind === G.stairs) steps(out, look.rock, same);
  else if (kind === G.carpet) carpet(out, same);
  else out.fill(kind === G.void ? C["0"] : look.plaza[2]);
}

/** Boards that lie from west to east, each one with its own length and tone. */
function deck(out, ramp, tx, ty, same) {
  for (let y = 0; y < 16; y++) {
    const board = ty * 4 + (y >> 2), line = y & 3;
    const shift = Math.floor(hash2(board, 0, 301) * 40);
    for (let x = 0; x < 16; x++) {
      const wx = tx * 16 + x + shift;
      const along = wx % 40, tone = hash2(Math.floor(wx / 40), board, 302) < 0.3 ? 2 : 3;
      let colour = ramp[line === 0 && hash2(wx >> 2, board, 303) < 0.75 ? tone + 1 : line === 3 ? 1 : tone];
      if (along === 0 && line !== 3) colour = ramp[1];
      if ((along === 2 || along === 38) && line === 1) colour = ramp[2 - (tone === 2 ? 1 : 0)];
      out[y * 16 + x] = colour;
    }
  }
  for (let i = 0; i < 16; i++) {
    if (!same(-1, 0)) { out[i * 16] = ramp[0]; out[i * 16 + 1] = ramp[4]; }
    if (!same(1, 0)) { out[i * 16 + 15] = ramp[0]; out[i * 16 + 14] = ramp[2]; }
    if (!same(0, -1)) out[i] = ramp[0];
  }
}

function steps(out, ramp, same) {
  const tones = [4, 3, 3, 3, 3, 2, 1, 0];
  for (let y = 0; y < 16; y++) out.fill(ramp[tones[y & 7]], y * 16, y * 16 + 16);
  for (let y = 0; y < 16; y++) {
    if (!same(-1, 0)) { out[y * 16] = ramp[0]; out[y * 16 + 1] = ramp[3]; out[y * 16 + 2] = ramp[1]; }
    if (!same(1, 0)) { out[y * 16 + 15] = ramp[0]; out[y * 16 + 14] = ramp[2]; out[y * 16 + 13] = ramp[1]; }
  }
}

function carpet(out, same) {
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const edge = Math.min(same(-1, 0) ? 16 : x, same(1, 0) ? 16 : 15 - x, same(0, -1) ? 16 : y, same(0, 1) ? 16 : 15 - y);
      out[y * 16 + x] = edge === 0 ? C.i : edge === 1 ? C.p : edge === 2 ? C.i : ((x + y) & 7) === 0 && ((x - y) & 7) === 0 ? C.k : C.j;
    }
  }
}

// Things on the ground that do not move.

const SHADOWS = Object.entries({
  tree: 7, pine: 7, palm: 5, deadtree: 5, boulder: 7, rock: 7, pillar: 6, stump: 6, crate: 7, cactus: 5, mushroom: 6, grave: 6, post: 4, bush: 7,
}).reduce((list, [name, radius]) => { list[V[name]] = radius; return list; }, []);

function paintOver(place) {
  const { block, center, tx, ty } = place;
  const { map } = block;
  const over = block.overs[center], bridge = map.ground(tx, ty);
  const wall = (at) => isWall(block.overs[at]);
  if (!wall(center) && block.kinds[center] !== INDOOR) {
    // Walls throw a shadow to the south and to the east.
    const north = wall(center - SPAN), west = wall(center - 1);
    for (let i = 0; i < 16; i++) {
      for (let k = 0; k < 4; k++) {
        if (north && (k < 3 || i & 1)) shade(place, i, k);
        if (west && (k < 2 || (k === 2 && i & 1)) && !(north && i < 4)) shade(place, k, i);
      }
    }
  }
  if (bridge === G.bridge_h || bridge === G.bridge_v) paintBridge(place, bridge);
  if (wall(center)) {
    const image = walls.wallImage?.(map, tx, ty, 0);
    for (let i = 0; i < 256; i++) if (image?.data[i]) put(place, i & 15, i >> 4, image.data[i]);
  } else if (over === V.ledge) paintLedge(place);
  else if (over === V.rubble) paintRubble(place);
  else if (SHADOWS[over]) {
    const radius = SHADOWS[over];
    for (let y = -3; y <= 2; y++) {
      const half = Math.floor(radius * Math.sqrt(1 - (y / 3.5) ** 2));
      for (let x = -half; x < half; x++) shade(place, 8 + x, 13 + y);
    }
  }
}

const put = ({ block, start }, x, y, colour) => {
  if (x >= 0 && y >= 0 && x < 16 && y < 16) block.pixels[start + y * SIZE + x] = colour;
};
const shade = ({ block, start }, x, y) => {
  if (x < 0 || y < 0 || x > 15 || y > 15) return;
  const at = start + y * SIZE + x;
  if (block.pixels[at] < ANIMATED) block.pixels[at] = DARKER[block.pixels[at]];
};

/** Planks across, and a rope on posts along the sides that are open. */
function paintBridge(place, kind) {
  const { block, tx, ty } = place;
  const { map } = block;
  const flat = kind === G.bridge_h;
  const ramp = lookAt(block.themes[place.center]).wood;
  // a goes along the bridge and b across it.
  const dot = flat ? (a, b, colour) => put(place, a, b, colour) : (a, b, colour) => put(place, b, a, colour);
  const joined = (side) => map.ground(tx + (flat ? 0 : side), ty + (flat ? side : 0)) === kind;
  const ends = (step) => { const next = map.ground(tx + (flat ? step : 0), ty + (flat ? 0 : step)); return next !== G.bridge_h && next !== G.bridge_v; };
  const from = joined(-1) ? 0 : 2, to = joined(1) ? 15 : 13;
  const step = flat ? tx : ty;
  for (let a = 0; a < 16; a++) {
    const plank = step * 4 + (a >> 2), line = a & 3;
    const seed = hash2(plank, flat ? ty : tx, 311);
    const start = from + (from && seed < 0.3 ? 1 : 0), stop = to - (to < 15 && seed > 0.7 ? 1 : 0);
    const tone = hash2(plank, 1, 312) < 0.35 ? 2 : 3;
    for (let b = start; b <= stop; b++) dot(a, b, ramp[line === 3 ? 1 : line === 0 && (b + plank) % 7 ? Math.min(4, tone + 1) : tone]);
    if (from && line === 1) dot(a, start + 2, ramp[1]);
    if (to < 15 && line === 1) dot(a, stop - 2, ramp[1]);
    if (flat && to < 15) {
      dot(a, stop + 1, ramp[line === 3 ? 0 : 1]);
      dot(a, stop + 2, ramp[0]);
    }
  }
  // Ropes that hang between posts, at every second tile and at the ends.
  for (const [open, b] of [[from, 0], [to < 15, flat ? 13 : 14]]) {
    if (!open) continue;
    const first = ends(-1) || step % 2 === 0, last = ends(1);
    for (let a = 0; a < 16; a++) {
      const far = step % 2 === 0 ? a : 16 + a;
      const sag = flat && far > 5 && far < 27 ? 1 : 0;
      dot(a, b + sag, ramp[(a >> 1) & 1 ? 4 : 3]);
      dot(a, b + sag + 1, ramp[0]);
    }
    for (const [there, a] of [[first, 0], [last, 13]]) {
      if (!there) continue;
      for (let i = 0; i < 3; i++) {
        for (let k = -1; k < 4; k++) {
          const colour = ramp[k === -1 ? 4 : i === 0 ? 3 : i === 1 ? 2 : 0];
          if (flat) put(place, a + i, Math.max(0, b + k), colour);
          else put(place, Math.min(13, Math.max(0, b - 1)) + i, a + k, colour);
        }
      }
    }
  }
}

/** A step that faces south. It gets lower at its ends. */
function paintLedge(place) {
  const { block, center, wx, wy } = place;
  const goesOn = (over) => over === V.ledge || over === V.cliff || over === V.wall;
  const west = goesOn(block.overs[center - 1]), east = goesOn(block.overs[center + 1]);
  const wobble = noise.edgeX(), fine = noise.fine(), face = rockFace();
  for (let x = 0; x < 16; x++) {
    const look = lookAt(themeAt[8 * 16 + x]);
    const turf = rampOf(ground[(4 + TOP) * WIDE + x + SIDE], look), ramp = look.rock;
    const end = Math.min(west ? 16 : x, east ? 16 : 15 - x);
    const high = [0, 3, 5, 7, 8][end] ?? 9;
    const rim = 4 + Math.round(wobble[at256(wx + x, wy)] * 1.2);
    const hang = 1 + Math.round(fine[at256(wx + x, 77)] * 1.2);
    put(place, x, rim - 1, turf[3]);
    for (let y = 0; y < high; y++) {
      const tone = face[at256(wx + x, wy + y + 3)] + (y < 3 ? 1 : 0) - (y > 5 ? 1 : 0);
      if (y <= hang) put(place, x, rim + y, turf[y === hang ? 0 : 1]);
      else put(place, x, rim + y, ramp[y >= high - 1 ? 0 : clamp(tone, 1, 4)]);
    }
    if (!high) continue;
    shade(place, x, rim + high);
    if (end > 2) shade(place, x, rim + high + 1);
    if (end > 3 && (wx + x) & 1) shade(place, x, rim + high + 2);
  }
}

// Broken stones. Digits are tones of the rock.
const STONES = [
  ["..0000..", ".044330.", "04433220", "03332210", "01221110", ".000000."],
  [".0000.", "044330", "033220", "012210", ".0000."],
  ["..000", ".0430", "03320", "02210", ".000."],
  [".00.", "0430", "0210", ".00."],
  [".0.", "040", "020", ".0."],
  ["42", "10"],
];

function paintRubble(place) {
  const { block, center, tx, ty } = place;
  const ramp = lookAt(block.themes[center]).rock;
  // The spots go from the back to the front, with a large stone in one of them.
  const spots = [[1, 0], [9, 1], [5, 4], [0, 8], [10, 8], [5, 11], [13, 5]];
  const large = Math.floor(hash2(tx, ty, 330) * 5);
  spots.forEach(([x, y], k) => {
    const seed = hash2(tx * 9 + k, ty, 331);
    const stone = STONES[k === large ? 0 : k === (large + 2) % 5 ? 1 + (seed < 0.5 ? 1 : 0) : 3 + Math.floor(seed * 3)];
    const x0 = Math.min(16 - stone[0].length, x + Math.floor(hash2(tx * 9 + k, ty, 332) * 3)), y0 = Math.min(15 - stone.length, y + Math.floor(hash2(tx, ty * 9 + k, 333) * 3));
    for (let i = 1; i <= stone[0].length; i++) {
      shade(place, x0 + i, y0 + stone.length);
      shade(place, x0 + i, y0 + stone.length - 1);
    }
    stone.forEach((row, j) => [...row].forEach((char, i) => { if (char !== ".") put(place, x0 + i, y0 + j, ramp[char]); }));
  });
}

// Cliffs. The mass has a soft outline, and its front shows a wall as high as FACE.

const FACE = 27;
const ABOVE = 42, BELOW = 30; // pixels that are looked at to the north and the south of a tile
const ROWS = ABOVE + 16 + BELOW;
const MARGIN = 3;
const COLUMNS = 16 + MARGIN * 2;
const mass = new Uint8Array(COLUMNS * ROWS);
const foot = new Int16Array(COLUMNS * ROWS); // pixels down to the end of the mass
const tallness = new Uint8Array(COLUMNS * ROWS); // pixels of the mass from north to south

function paintCliff(place, hidden) {
  const { heights } = place.block;
  let highest = 0;
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) highest = Math.max(highest, heights[place.center + y * SPAN + x]);
  for (let storey = Math.max(1, hidden); storey <= highest; storey++) paintStorey(place, storey);
}

function paintStorey(place, storey) {
  const { block, wx, wy, start } = place;
  const { pixels } = block;
  readMass(place, storey);
  const face = rockFace();
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const at = (y + ABOVE) * COLUMNS + x + MARGIN;
      const to = start + y * SIZE + x;
      const look = lookAt(themeAt[y * 16 + x]);
      if (!mass[at]) {
        const dim = mass[at - COLUMNS] || mass[at - COLUMNS * 2] || mass[at - 1] || (mass[at - COLUMNS * 3] && (x + y) & 1) || (mass[at - 2] && (x + y) & 1);
        if (dim && pixels[to] < ANIMATED) pixels[to] = DARKER[pixels[to]];
        continue;
      }
      const down = foot[at], thick = tallness[at];
      const high = thick >= 39 ? FACE : Math.max(6, Math.round(thick * 0.69));
      const v = high - 1 - down; // pixels below the edge
      const n = at256(wx + x, wy + y);
      const ramp = look.rock;
      const turf = turfOf(look, wx + x, v, n);
      if (turf) {
        pixels[to] = turf;
        continue;
      }
      let tone;
      if (v >= 0) {
        tone = face[n] + (v < 4 ? 1 : 0) - (v > high * 0.7 ? 1 : 0);
        if (v === 0) tone = 4;
        else if (v === 1) tone = 1;
        if (!mass[at + 1]) tone = 0;
        else if (!mass[at - 1]) tone = Math.min(4, tone + 1);
        if (down === 0) tone = 0;
        if (tone <= 0 && look.glow && noise.mid()[n] > 0.25) {
          pixels[to] = look.glow[noise.fine()[n] > 0 ? 1 : 0];
          continue;
        }
      } else {
        if (look.rim && (!mass[at - COLUMNS] || !mass[at - 1])) {
          pixels[to] = look.rim[0];
          continue;
        }
        if (v >= -2 || !mass[at - COLUMNS] || !mass[at - 1]) tone = 4;
        else if (!mass[at + 1]) tone = 1;
        else {
          pixels[to] = textureOf(place, ROCK, themeAt[y * 16 + x])[y * 16 + x];
          continue;
        }
      }
      pixels[to] = ramp[clamp(tone, 0, 4)];
    }
  }
}

/** The grass or snow that grows along the edge of a cliff and hangs over it. v is how far below the edge. */
function turfOf(look, wx, v, n) {
  const ramp = look.turf;
  if (!ramp) return 0;
  const wobble = noise.edgeX()[at256(wx, 7)], fine = noise.fine()[at256(wx, 77)];
  const hang = 2 + Math.round(wobble * 1.5 + fine * 1.5), back = -5 - Math.round(wobble * 3 + fine);
  if (v > hang || v < back) return 0;
  if (v === hang) return ramp[0];
  if (v === hang - 1) return ramp[1];
  if (v === back) return ramp[1];
  return v === back + 1 || noise.fine()[n] > 0.55 ? ramp[3] : ramp[2];
}

/** Find which pixels are rock at a storey, and how far each one is from the foot of the rock. */
function readMass({ block, center, wx, wy }, storey) {
  const { heights } = block;
  const a = noise.edgeX(), b = noise.edgeY();
  const solid = (at) => (heights[at] >= storey ? 1 : 0);
  for (let j = -3; j <= 2; j++) {
    for (let i = -1; i <= 1; i++) {
      // Most tiles are all rock or all air.
      let sum = 0;
      for (let y = Math.max(-3, j - 1); y <= Math.min(3, j + 1); y++) for (let x = i - 1; x <= i + 1; x++) sum += solid(center + y * SPAN + x);
      const all = sum === (j === -3 ? 6 : 9);
      const y0 = Math.max(j * 16, -ABOVE), y1 = Math.min(j * 16 + 16, 16 + BELOW);
      const x0 = Math.max(i * 16, -MARGIN), x1 = Math.min(i * 16 + 16, 16 + MARGIN);
      for (let y = y0; y < y1; y++) {
        const row = (y + ABOVE) * COLUMNS + MARGIN;
        if (all || !sum) {
          mass.fill(all ? 1 : 0, row + x0, row + x1);
          continue;
        }
        for (let x = x0; x < x1; x++) {
          const n = at256(wx + x, wy + y + storey * 50);
          const gx = (x + a[n] * 1.8 - 8) / 16, gy = (y + b[n] * 1.5 - 8) / 16;
          const cx = Math.floor(gx), cy = Math.max(-3, Math.min(2, Math.floor(gy)));
          const u = gx - cx, v = gy - Math.floor(gy);
          const from = center + cy * SPAN + cx;
          const share = (solid(from) * (1 - u) + solid(from + 1) * u) * (1 - v) + (solid(from + SPAN) * (1 - u) + solid(from + SPAN + 1) * u) * v;
          mass[row + x] = share > 0.5 ? 1 : 0;
        }
      }
    }
  }
  for (let column = 0; column < COLUMNS; column++) {
    let end = -1;
    for (let row = ROWS - 1; row >= -1; row--) {
      const at = row * COLUMNS + column;
      if (row >= 0 && mass[at]) {
        if (end < 0) end = row === ROWS - 1 ? row + 20 : row;
        foot[at] = end - row;
      } else if (end >= 0) {
        const thick = row < 0 ? 99 : end - row;
        for (let k = Math.min(end, ROWS - 1); k > row; k--) tallness[k * COLUMNS + column] = Math.min(99, thick);
        end = -1;
      }
    }
  }
}

// Plants that bend in the wind, drawn on top in each frame. Each one has three pictures: still,
// bent a little and bent more. The upper rows move to the right, as the trees of gfx/tall.js do.

const FLOWERS = {
  daisy: ".77.../7pp7../77o7../.77.../..t.../s.tts./.stt../..s...",
  poppy: ".kkk../kkkkk./kj0kj./.jjj../..t.../s.t.s./.sts../..s...",
  buttercup: "p.p.../pqpp../poop../.oo.../..t.../.sts../..s...",
  bell: "..t.../.FGF../.FFF../.F.F../..t.../s.tt../.sts../..s...",
  tulip: "j.k.j./jkkkj./jjkjj./.jjj../..t.../s.t.s./.ttt../..s...",
  tulip_yellow: "o.p.o./opppo./oopoo./.ooo../..t.../s.t.s./.ttt../..s...",
  tulip_white: "6.7.6./67776./66766./.666../..t.../s.t.s./.ttt../..s...",
  violet: ".LL.../LMLL../KpLK../.KK.../..s.../r.ss../.rsr../..r...",
  snowdrop: "..u.../.BB.../BHHB../.B.B../..u.../r.u.../.rur../..r...",
  glowcap: "..PP../.PQQP./PQPPQO/OOPPOO/..QU../..QU../..UT..",
  hibiscus: ".PQ.P./PQPPP./PPOPP./.PPOp./..t.../s.t.s./.sts../..s...",
  sea_daisy: ".77.../7pp7../77o7../.76.../..t.../s.tt../.stt../..s...",
  iris: "L.M.L./LLMLL./.KpK../.K.K../..X.../W.X.W./.WXW../..W...",
  pitcher: ".PP.../ZYYP../ZYYO../.YYY../.XY.../W.XW../.WXW../..W...",
  edelweiss: ".7.7../77p77./.6p6../67.76./..u.../t.ut../.tut../..t...",
  gentian: "F.F.../EFFE../DEpF../.DE.../..u.../t.ut../.tut../..t...",
  gold: ".pp.../pqqp../opqo../.oo.../..u.../t.ut../.tut../..t...",
  icebell: ".GH.../GH7G../FGHF../.F.F../..z.../y.z.../.yzy../..y...",
  frostrose: ".LM.../LM7L../KLMK../.KK.../..z.../y.zy../.yzy../..y...",
  bloom: "O.P.O./PPQPP./OPpPO./.OOO../..Y.../X.Y.X./.XYX../..X...",
  sunbloom: "o.p.../oppo../nopo../.nn.../..Y.../X.YX../.XYX../..X...",
  firelily: "k.o.k./koook./jkpkj./.jkj../..c.../b.c.b./.bcb../..b...",
  emberbud: ".oo.../op7o../nopn../.nn.../..c.../b.cb../.bcb../..b...",
};
const GARDENS = {
  meadow: ["daisy", "poppy", "buttercup", "daisy", "bell"], wood: ["violet", "snowdrop", "glowcap"], coast: ["hibiscus", "sea_daisy"],
  mire: ["iris", "pitcher"], highland: ["edelweiss", "gentian", "gold"], frost: ["icebell", "frostrose"], dune: ["bloom", "sunbloom"],
  cinder: ["firelily", "emberbud"], city: ["tulip", "tulip_yellow", "tulip_white"],
};
// Tall grass, from its shadow to its tips.
const BLADES = {
  meadow: "stuvw", wood: "rstuv", coast: "stuvw", mire: "1WXYZ", highland: "tuvwq", frost: "xyzAH", dune: "cXYZ9", cinder: "0abmn", city: "rstuv",
};

const pictures = new Map();

/** The three pictures of something that bends. paint gives the still one. */
function bending(key, paint) {
  let frames = pictures.get(key);
  if (frames) return frames;
  const still = paint();
  frames = [0, 1, 2].map((bend) => {
    if (!bend) return still;
    const out = new Image(still.w, still.h);
    for (let y = 0; y < still.h; y++) {
      const shift = Math.round(bend * Math.max(0, 1 - y / (still.h * 0.75)));
      for (let x = 0; x < still.w; x++) out.set(x + shift, y, still.get(x, y));
    }
    return out;
  });
  pictures.set(key, frames);
  return frames;
}

const flowerFrames = (name) => bending(name, () => Image.parse(FLOWERS[name].split("/").map((row) => row.padEnd(8, ".")).join("\n")));

/** Three rows of pointed blades that cover a tile. The picture has two pixels more on each side. */
function grassFrames(theme, seed) {
  return bending(`grass ${theme} ${seed}`, () => {
    const image = new Image(20, 20);
    const [deep, dark, body, light, tip] = [...(BLADES[theme] ?? BLADES.wood)].map((char) => C[char]);
    for (let row = 0; row < 3; row++) {
      const bottom = [9, 14, 19][row];
      for (let k = 0; k < 4; k++) {
        const x = 2 + k * 4 + (row & 1) * 2 + (hash2(k, row, seed + 331) < 0.3 ? 1 : 0);
        const high = 7 + Math.floor(hash2(k, row, seed + 341) * 4), lean = Math.floor(hash2(k, row, seed + 351) * 3) - 1;
        for (let y = 0; y < high; y++) {
          const part = y / high, wide = y >= high - 2 ? 1 : part > 0.5 ? 2 : 3;
          const left = x + (part > 0.55 ? lean : 0) + (wide === 3 ? 0 : 1);
          for (let i = -1; i <= wide; i++) if (y || (i >= 0 && i < wide)) image.set(left + i, bottom - y, i < 0 && part > 0.4 ? image.get(left + i, bottom - y) : dark);
          for (let i = 0; i < wide; i++) image.set(left + i, bottom - y, y === high - 1 ? tip : y < 2 ? (y ? dark : deep) : i === 0 ? light : body);
        }
      }
    }
    return image;
  });
}

const LILIES = [
  "..tuuut../.tuvv.ut./tuvvv..ut/tuvvvvvut/.tuuuuut./..sssss..",
  ".tuuu./tuv.ut/tuvvut/.tuut./..ss..",
  "...Q...../.PQ7QP.../tPQpQPut./tuPPPvvut/tuvvvvvut/.tuuuuut./..sssss..",
];
const REEDS = [
  "....d....../....c...d../....c...c../..v.c...c../..v.u...c.v/v.u.u.v.u.v/v.u.u.v.u.u/u.u.t.u.t.u/.uu.t.u.tu./.tutt.u.tt./..tstut.t../..stststs../...srsrs...",
  "..d......../..c....v.../..c..d.v.../v.c..c.u..v/v.u..c.u..v/u.u..u.u.u./u.u..u.t.u./.ut.ut.t.u./.tt.tt.ttt./..tstutst../..stsrsts../...srsrs...",
];

/** Put what sways on a tile in a list, to be drawn in each frame. */
function plantsOf(place) {
  const { block, center, tx, ty, plants } = place;
  const over = block.overs[center];
  const theme = themeNames[block.themes[center]];
  if (over === V.flower) {
    const garden = GARDENS[theme] ?? GARDENS.wood;
    const main = Math.floor(hash2(tx >> 1, ty >> 1, 361) * garden.length);
    const spots = [[0, 0], [8, 1], [3, 7], [10, 8]];
    spots.forEach(([x, y], k) => {
      if (k && theme !== "city" && hash2(tx * 4 + k, ty, 362) < 0.12) return;
      const other = hash2(tx * 4 + k, ty, 363) < 0.25 ? 1 : 0;
      const jitter = (salt) => (theme === "city" ? 0 : Math.floor(hash2(tx * 4 + k, ty, salt) * 3) - 1);
      plants.push({ frames: flowerFrames(garden[(main + other) % garden.length]), dx: x + jitter(364), dy: y + jitter(365), wait: k });
    });
  } else if (over === V.tallgrass) {
    plants.push({ frames: grassFrames(theme, Math.floor(hash2(tx, ty, 366) * 4)), dx: -2, dy: -4, wait: 0 });
  } else if (over === V.reeds) {
    const kind = Math.floor(hash2(tx, ty, 367) * REEDS.length);
    plants.push({ frames: bending(`reeds ${kind}`, () => Image.parse(REEDS[kind].split("/").map((row) => row.padEnd(13, ".")).join("\n"))), dx: 1 + Math.floor(hash2(tx, ty, 368) * 3), dy: 1, wait: 0 });
  } else if (over === V.lily) {
    const kind = Math.floor(hash2(tx, ty, 369) * 3);
    const pad = (which, dx, dy, wait) => plants.push({ frames: bobbing(which), dx, dy, wait, floats: true });
    pad(kind, 1 + Math.floor(hash2(tx, ty, 370) * 3), 2 + Math.floor(hash2(tx, ty, 371) * 3), 0);
    if (hash2(tx, ty, 372) < 0.6) pad(1, 9, 10, 1);
  }
}

function bobbing(which) {
  const key = `lily ${which}`;
  if (!pictures.has(key)) pictures.set(key, [Image.parse(LILIES[which].replaceAll("/", "\n"))]);
  return pictures.get(key);
}

// Gusts roll over the land from the west, with calm between them, as in gfx/tall.js.
const GUST = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 2, 2, 2, 1, 1, 0, 0, 1, 2, 1, 1, 0, 0, 0];

function drawPlant(screen, plant, tx, ty, tick) {
  const { frames, dx, dy, wait } = plant;
  if (plant.floats) {
    screen.image(frames[0], tx * 16 + dx, ty * 16 + dy + (Math.floor(tick / 40 + wait * 0.5 + tx * 0.3) & 1));
    return;
  }
  const at = Math.floor(tick / 9 + wait * 0.7 + 1.5 - tx * 0.8 - ty * 0.3) % GUST.length;
  screen.image(frames[GUST[at < 0 ? at + GUST.length : at]], tx * 16 + dx, ty * 16 + dy);
}
