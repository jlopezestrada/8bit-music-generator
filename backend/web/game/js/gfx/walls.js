// The walls of houses, caves and dungeons.
//
// Walls are thick masses. A wall with floor to its south shows its front, which is the main
// decoration of a room. The others show their dark top, with a rim where they end.

import { C, DARKER, LIGHTER, remap } from "./palette.js";
import { Image, Painter } from "./image.js";
import { hash2 } from "../core/rng.js";
import { V, GROUNDS } from "../world/tiles.js";
import { REPEAT, border, cached, floorImage as plainFloor, isWall, openSides, stones } from "./floors.js";

export { floorShadow } from "./floors.js";

const SIZE = 16;
const ROOM = 20; // rooms are this many tiles wide, and their decoration is arranged around the middle
const CAP = 4; // rows of the top that show above the front of a low wall

// The light of a furnace on iron, and that of coloured glass on marble, in stripes
const HEAT = remap("012345R", "1hRSdeS");
const MOONLIGHT = remap("aRbcSd3452", "2334456673");
const GLASS = [["6H57GF", "QVPVPO"], ["6H57GF", "9q8qno"], ["6H57GF", "BBA7Az"], ["6H57GF", "MMLMLK"]].map(([from, to]) => remap(from, to));

const mod = (value, size) => ((value % size) + size) % size;
const themeOf = (map, tx, ty) => (map.theme(tx, ty) in WALLS ? map.theme(tx, ty) : "cave");

/** Whether a tile is a wall that shows its front. */
export function isFront(map, tx, ty) {
  return isWall(map, tx, ty) && !isWall(map, tx, ty + 1);
}

/**
 * Whether we see the top of a wall above its front, because there is floor behind it. All the
 * tiles of the same row of fronts do the same, so that their edge is one straight line.
 */
function isCapped(map, tx, ty) {
  for (const step of [-1, 1]) {
    for (let x = tx, i = 0; i < ROOM && map.inside(x, ty) && isFront(map, x, ty); x += step, i++) if (!isWall(map, x, ty - 1)) return true;
  }
  return false;
}

// ---- What decorates a wall

/**
 * The places along a wall, from the rhythm of a theme: { slot, part, turn } for each of the 20
 * columns of a room. ">" is the second half of the letter before it. Symmetric themes write
 * only the left half, and a capital letter at its end is a wide decoration in the middle.
 */
function placesOf(theme) {
  if (theme.places) return theme.places;
  const { rhythm, symmetric } = theme;
  const turns = {};
  const places = [...rhythm].map((char, i) => {
    if (char === ".") return null;
    if (char === ">") return { slot: rhythm[i - 1], part: 1, wide: true, turn: turns[rhythm[i - 1]] - 1 };
    turns[char] = (turns[char] ?? 0) + 1;
    return { slot: char, part: 0, wide: rhythm[i + 1] === ">" || (symmetric && i === ROOM / 2 - 1 && char !== char.toLowerCase()), turn: turns[char] - 1 };
  });
  if (symmetric) for (const place of [...places].reverse()) places.push(place && { ...place, part: place.wide ? 1 - place.part : 0 });
  return (theme.places = places);
}

/** Low walls, the ends of a wall and cracked ones have no room for a decoration. */
function isFree(map, tx, ty) {
  return isFront(map, tx, ty) && map.over(tx, ty) !== V.crack && isWall(map, tx - 1, ty) && isWall(map, tx + 1, ty)
    && isWall(map, tx, ty - 1) && !isCapped(map, tx, ty);
}

const NOTHING = { name: "", part: 0 };

/** What decorates a front: the name of one of the items of its theme, and which half of it. */
function decorationOf(map, tx, ty, theme) {
  const column = mod(tx, ROOM);
  const place = placesOf(theme)[column];
  if (!place || !isFree(map, tx, ty)) return NOTHING;
  if (place.wide && !isFree(map, tx + (place.part ? -1 : 1), ty)) return NOTHING;
  // The places of the same kind along a wall take turns, so that they do not repeat.
  const list = theme.slots[place.slot];
  const name = list[(Math.floor(hash2(tx - column, ty, 301) * list.length) + place.turn) % list.length];
  return { name, part: place.part };
}

/** The step of a moving decoration. */
const stepOf = (item, tick, tx) => (item?.steps ? Math.floor(tick / item.rate + (item.apart ? tx * 3 : 0)) % item.steps : 0);

/** Whether the picture of a tile changes with the tick. */
export function isAnimated(map, tx, ty) {
  if (!isWall(map, tx, ty)) return GROUNDS[map.ground(tx, ty)].push !== undefined;
  if (!isFront(map, tx, ty)) return false;
  const theme = WALLS[themeOf(map, tx, ty)];
  return theme.items[decorationOf(map, tx, ty, theme).name]?.steps > 1;
}

const moving = new WeakMap();

/**
 * Draw the tiles that move once more, over the still picture of the ground: moving floors,
 * clocks, fires. Call it each frame, after the ground, with the first and the last tile that are seen.
 */
export function drawMoving(screen, map, x0, y0, x1, y1, tick) {
  if (map.theme(x0, y0) in WALLS === false && map.theme(x1, y1) in WALLS === false) return;
  let revision = 0;
  for (const value of map.revisions) revision += value;
  let known = moving.get(map);
  if (known?.revision !== revision) {
    const tiles = [];
    for (let ty = 0; ty < map.h; ty++) for (let tx = 0; tx < map.w; tx++) if (isAnimated(map, tx, ty)) tiles.push([tx, ty]);
    moving.set(map, (known = { revision, tiles }));
  }
  for (const [tx, ty] of known.tiles) {
    if (tx < x0 || ty < y0 || tx > x1 || ty > y1) continue;
    screen.image(isWall(map, tx, ty) ? wallImage(map, tx, ty, tick) : floorImage(map, tx, ty, tick), tx * SIZE, ty * SIZE);
  }
}

// ---- The whole tile

/** The wall of a tile, 16 x 16. tick only matters where isAnimated says so. */
export function wallImage(map, tx, ty, tick = 0) {
  const id = themeOf(map, tx, ty);
  const theme = WALLS[id];
  const cracked = map.over(tx, ty) === V.crack;
  const u = mod(tx * SIZE, REPEAT), v = mod(ty * SIZE, REPEAT);
  const top = (dx, dy) => isWall(map, tx + dx, ty + dy) && !isFront(map, tx + dx, ty + dy);

  if (!isFront(map, tx, ty)) {
    const open = openSides((dx, dy) => (dy ? isWall(map, tx + dx, ty + dy) : top(dx, dy)));
    // The top of a low wall goes on into this one.
    const joins = [-1, 1].map((dx) => isFront(map, tx + dx, ty) && isCapped(map, tx + dx, ty));
    return cached(`${id}:top:${open}:${u}:${v}:${cracked}:${joins}`, () => {
      const image = topImage(theme, open, u, v);
      if (cracked) crackTop(image, theme, open);
      if (joins[0]) image.paste(topImage(theme, open.replace("w", ""), u, v).crop(0, 0, 8, CAP), 0, 0);
      if (joins[1]) image.paste(topImage(theme, open.replace("e", ""), u, v).crop(8, 0, 8, CAP), 8, 0);
      return image;
    });
  }
  const { name, part } = decorationOf(map, tx, ty, theme);
  const step = stepOf(theme.items[name], tick, tx - part);
  // Each side of a front continues (-), ends (e), or meets a wall that comes towards the player (c).
  const side = (dx) => (!isWall(map, tx + dx, ty) ? "e" : top(dx, 0) ? "c" : "-");
  const sides = side(-1) + side(1);
  const plain = name ? 0 : Math.floor(hash2(tx, ty, 302) * 8);
  const cap = isCapped(map, tx, ty) ? openSides((dx, dy) => dy > 0 || isWall(map, tx + dx, ty + dy)) : null;
  return cached(`${id}:front:${name}:${part}:${step}:${sides}:${u}:${v}:${plain}:${cracked}:${cap}`,
    () => frontImage(theme, { name, part, step, sides, u, v, plain, cracked, cap }));
}

/** The ground of a tile indoors, 16 x 16, with the light that falls on it from windows and fires. */
export function floorImage(map, tx, ty, tick = 0) {
  let image = plainFloor(map, tx, ty, tick);
  if (GROUNDS[map.ground(tx, ty)].name === "void") return image;
  for (let dy = 1; dy <= GLOW; dy++) {
    if (isWall(map, tx, ty - dy + 1)) break;
    for (let dx = -2; dx <= 1; dx++) {
      if (!isFront(map, tx + dx, ty - dy)) continue;
      const theme = WALLS[themeOf(map, tx + dx, ty - dy)];
      const { name, part } = decorationOf(map, tx + dx, ty - dy, theme);
      const glow = part === 0 && theme.items[name]?.glow;
      if (glow) image = lightUp(image, glow, -dx, dy - 1);
    }
  }
  return image;
}

const GLOW = 2; // how many tiles below a window its light reaches
const lights = new Map();

/** A new picture with the light of an item, whose left end is dx tiles to the left and dy above. */
function lightUp(image, glow, dx, dy) {
  let done = lights.get(image);
  if (!done) lights.set(image, (done = new Map()));
  const key = `${glow.id ??= ++glows}:${dx}:${dy}`;
  if (done.has(key)) return done.get(key);
  let out = image;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const table = glow.at(x + dx * SIZE, y + dy * SIZE);
      if (!table) continue;
      if (out === image) out = image.clone();
      out.set(x, y, table[image.get(x, y)]);
    }
  }
  done.set(key, out);
  return out;
}
let glows = 0;

// ---- Tops

function topImage(theme, open, u, v, thin = false) {
  const image = new Image(SIZE, SIZE);
  const { fill, rough = 0, block = 0 } = theme.top;
  const cut = (ramp) => (thin ? ramp.slice(0, 2) : ramp);
  const lit = cut(theme.top.lit), dim = cut(theme.top.dim);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      let { d, side } = border(open, x, y);
      const inner = fill(u + x, v + y);
      let color = inner;
      if (rough && d < 15) d += Math.round((wobble(u + x, v + y) - 0.5) * 2 * rough);
      const ramp = side === "e" ? dim : lit;
      if (d < 0) color = ramp[0];
      else if (d < ramp.length) {
        color = ramp[d];
        // Joints between the stones of the rim
        const along = side === "n" ? u + x : side === "e" || side === "w" ? v + y : -1;
        if (block && along >= 0 && along % block === block - 1 && d < theme.top.lit.length - 1) color = theme.top.lit[theme.top.lit.length - 2];
      }
      // Corners that stick out are a little round.
      if (corner(open, x, y)) color = ramp[0];
      image.set(x, y, C[color]);
    }
  }
  return image;
}

/** A crack that breaks the rim of a top and goes on inside of it, where it is a thin light line. */
function crackTop(image, theme, open) {
  const crack = open.includes("e") ? SIDE_CRACK.flipX() : open.includes("n") ? turned(SIDE_CRACK) : SIDE_CRACK;
  const [dark, light] = theme.crack;
  const { lit } = theme.top;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const at = crack.get(x, y);
      if (!at) continue;
      const rim = border(open, x, y).d < lit.length - 1;
      if (rim) image.set(x, y, C[at === C["0"] ? dark : light]);
      else if (at === C["0"]) image.set(x, y, C[lit[lit.length - 3]]);
    }
  }
}

/** The same picture with its rows as columns. */
function turned(image) {
  const out = new Image(image.h, image.w);
  for (let y = 0; y < image.h; y++) for (let x = 0; x < image.w; x++) out.set(y, x, image.get(x, y));
  return out;
}

function corner(open, x, y) {
  const end = SIZE - 1;
  return (open.includes("n") && ((open.includes("w") && x + y < 2) || (open.includes("e") && end - x + y < 2)));
}

/** Soft noise for rocks and roots, which repeats after 256 pixels. */
function wobble(x, y) {
  const cell = 4, n = REPEAT / cell;
  const i = Math.floor(x / cell), j = Math.floor(y / cell);
  const fx = x / cell - i, fy = y / cell - j;
  const at = (a, b) => hash2(mod(a, n), mod(b, n), 303);
  const above = at(i, j) + (at(i + 1, j) - at(i, j)) * fx;
  const below = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * fx;
  return above + (below - above) * fy;
}

// "0" is the crack and "7" the light on its edge. Themes give their own two colours.
const CRACK = Image.parse(`
  .......0........
  .......07.......
  ......007.......
  .....007........
  .....00.....0...
  ......007..07...
  .......0000.....
  ......0007......
  .0...007........
  ..0.007.........
  ...0000.........
  ...7.7007.......
  .......007......
  .......000..0...
  ......007.007...
  ......07...7....`);
const SIDE_CRACK = Image.parse(`
  ................
  7...............
  07..............
  007......0......
  0007....00..0...
  0000.7.007.0....
  000000007.0.....
  00000000000.0...
  0000.00000.00.0.
  007...0.00....0.
  07.....7.00.....
  7.........00....
  ...........0....
  ................
  ................
  ................`);

// ---- Fronts

/**
 * One front tile. Exported with WALLS so that tools can show every decoration.
 * name and part: the item and which half of it. sides: how the wall ends on the left and on
 * the right. cap: the open sides of the top that shows above a low wall, or null.
 */
export function frontImage(theme, { name = "", part = 0, step = 0, sides = "--", u = 0, v = 0, plain = 0, cracked = false, cap = null }) {
  const [west, east] = sides;
  const item = theme.items[name];
  // Wide decorations are painted whole, and cut afterwards.
  const left = part * SIZE;
  const whole = new Painter(item?.wide ? SIZE * 2 : SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < whole.w; x++) whole.px(x, y, theme.face(mod(u - left + x, REPEAT), y));
  if (item) {
    if (typeof item.art === "function") item.art(whole, step);
    else whole.text(item.art, 0, 0);
  }
  const p = item?.wide ? new Painter(whole.image.crop(left, 0, SIZE, SIZE)) : whole;
  if (!item) {
    theme.plain?.(p, plain, u);
    if (theme.corner && cap === null) {
      const art = Image.parse(theme.corner);
      if (west === "c") p.paste(art, 1, 3);
      if (east === "c") p.paste(art.flipX(), SIZE - 1 - art.w, 3);
    }
  }
  if (cracked) p.paste(u & SIZE ? CRACK.flipX() : CRACK, 0, 0, remap("07", theme.crack));

  // The ends of a wall have a post. Its colours go from the light side to the dark one.
  const [light, middle, dark] = theme.post;
  if (west === "e") p.rect(0, 1, 1, 15, light).rect(1, 1, 1, 15, middle).rect(2, 3, 1, 12, dark);
  if (east === "e") p.rect(13, 1, 1, 15, light).rect(14, 1, 1, 15, middle).rect(15, 0, 1, 16, dark);

  if (cap !== null) {
    // The upper rows move down, over the middle of the front, to make room for the top.
    p.paste(p.image.crop(0, 0, SIZE, CAP), 0, CAP);
    p.paste(topImage(theme, cap, u, v, true).crop(0, 0, SIZE, CAP), 0, 0);
  }

  const { image } = p;
  for (let y = cap === null ? 0 : CAP; y < SIZE; y++) {
    // A wall to the west throws a shadow on the front. To the east there is only a crease.
    if (west === "c") for (let x = 0; x < 2; x++) image.set(x, y, DARKER[image.get(x, y)]);
    if (east === "c") image.set(15, y, DARKER[image.get(15, y)]);
  }
  return image;
}

// ---- Light that falls on the floor

/** The light of a window: two leaning panes. from and to are its left and right ends. */
function sunlight(from, to, { table = LIGHTER, reach = 24, lean = 0.4, bar = 2 } = {}) {
  const middle = (from + to) / 2;
  return {
    at(x, y) {
      if (y < 3 || y > reach) return null;
      const along = x - y * lean;
      if (along < from || along > to || Math.abs(along - middle) < bar / 2) return null;
      return Math.abs(y - (reach + 3) / 2) < bar / 2 ? null : table;
    },
  };
}

/** The light of a fire, round and weaker at its end. cx is where it burns. */
function firelight(cx, rx, ry, table = LIGHTER) {
  return {
    at(x, y) {
      const d = ((x - cx) / rx) ** 2 + (y / ry) ** 2;
      return d > 1 ? null : table;
    },
  };
}

/** Coloured light of three high windows. */
const STAINED = {
  at(x, y) {
    const along = x - y * 0.4;
    for (const [middle, half, end] of [[5, 2.6, 14], [16, 3.6, 22], [27, 2.6, 14]]) {
      const across = Math.abs(along - middle);
      if (across < 0.6 || across > half || y < 3) continue;
      // The end is pointed, like the windows.
      if (y > end - across * 1.3 || y % 5 === 4) continue;
      return GLASS[(Math.floor(y / 5) + (along < middle ? 0 : 2) + middle) % 4];
    }
    return null;
  },
};

// ---- The themes

/** A face made of rows: colours for the first rows, a function for the middle, and the last rows. */
function face(first, middle, last) {
  const end = SIZE - last.length;
  return (u, y) => {
    const row = y < first.length ? first[y] : y >= end ? last[y - end] : null;
    if (row === null) return middle(u, y);
    return typeof row === "string" ? row[u % row.length] : row(u);
  };
}

/** A picture that hangs crooked: each column goes a bit further down than the last one. */
function crooked(p, art, y, slope) {
  const picture = Image.parse(art);
  const left = (SIZE - picture.w) >> 1;
  for (let x = 0; x < picture.w; x++) p.paste(picture.crop(x, 0, 1, picture.h), left + x, y + Math.round((x - picture.w / 2) * slope));
}

/** Teeth of a gear around a middle, turned by angle, in turns. */
function gear(p, cx, cy, r, teeth, angle, [dark, base, light, hub]) {
  for (let y = Math.floor(cy - r - 2); y <= cy + r + 2; y++) {
    for (let x = Math.floor(cx - r - 2); x <= cx + r + 2; x++) {
      const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
      const turn = mod((Math.atan2(dy, dx) / (Math.PI * 2) + angle) * teeth, 1);
      if (d > r + (turn < 0.5 ? 1.4 : 0)) continue;
      const lit = dx + dy < 0;
      const spoke = d > 1.6 && d < r - 1.4 && mod((Math.atan2(dy, dx) / (Math.PI * 2) + angle) * 4, 1) > 0.42;
      p.px(x, y, d < 1.2 ? hub : spoke ? dark : d < r - 1 ? base : lit ? light : base);
    }
  }
}

/** Fire that burns up from the row y. inks go from its edge to its heart. It has 4 steps. */
function flames(p, x, y, w, tall, f, inks = "jnoq") {
  for (let i = 0; i < w; i++) {
    const middle = Math.min(i + 1, w - i) / (w / 2);
    const lick = Math.sin(i * 1.9 + (f * Math.PI) / 2) + Math.sin(i * 0.8 - (f * Math.PI) / 2);
    const high = tall * (0.3 + middle * 0.55 + lick * 0.16);
    [...inks].forEach((ink, k) => {
      const rows = Math.round(high * (1 - (k * 0.95) / inks.length));
      if (rows > 0) p.rect(x + i, y - rows + 1, 1, rows, ink);
    });
  }
}

const BOOKS = ["ki", "jh", "FD", "ED", "vt", "us", "on", "zy", "LJ", "ec", "75"];

/** A row of books of all sizes, with some gaps. */
function books(p, x, y, w, h, seed, back = "a") {
  p.rect(x, y, w, h, back);
  for (let at = 0, i = 0; at < w; i++) {
    const roll = (salt) => hash2(i, seed, salt);
    if (roll(321) < 0.1) {
      at += 2;
      continue;
    }
    const [light, dark] = BOOKS[Math.floor(roll(322) * BOOKS.length)];
    const wide = Math.min(roll(323) < 0.45 ? 3 : 2, w - at), tall = h - Math.floor(roll(324) * 2.6);
    p.rect(x + at, y + h - tall, wide, tall, light).rect(x + at + wide - 1, y + h - tall, 1, tall, dark);
    if (wide === 3 && tall > 3) p.rect(x + at, y + h - tall + 1, 2, 1, "p");
    at += wide;
  }
}

/** Two halves of a picture that looks the same on both sides, from its left one. */
const doubled = (p, art) => p.text(art, 0, 0).mirror();

const HOUSE_WINDOW = `
  ................
  ................
  .cccccccccccccc.
  .cjkjGGddGGjkjc.
  .cjkGGHddGGGkjc.
  .cjjGHGddGGHjjc.
  .cjGHGGddGHGGjc.
  .cddddddddddddc.
  .cFGGGGddGGGGFc.
  .cccccccccccccc.
  .ggfffffffffffe.
  .cddddddddddddc.`;

/**
 * The walls of each theme:
 *   top: fill (the colour of a pixel of the dark top), lit and dim (the colours of the rim from
 *     its edge inwards, on the sides that get the light and on the one that does not), rough
 *     (how uneven the rim is) and block (the length of its stones)
 *   face: the colour of a pixel of a plain front, from u (0 to 255, along the wall) and its row
 *   plain: paints details on a plain front, from a number from 0 to 7
 *   post: light, middle and dark colour of the ends of a wall. crack: dark and light colour
 *   rhythm and slots: what decorates each place along a wall of 20 tiles, or of half of them
 *     in symmetric themes. Each letter of rhythm stands for a list of items
 *   items: the decorations. art is a picture or a function. wide ones fill two tiles. steps and
 *     rate make it move, and apart lets each one start at another moment. glow is the light
 *     that it throws on the floor
 */
export const WALLS = {
  house: {
    top: { fill: (u, v) => (v % 8 === 7 && hash2(u >> 3, v >> 3, 11) < 0.6 ? "0" : "a"), lit: "befdca", dim: "bdcca" },
    face: face(["e", "d", "b", "8", "99g9"], (u, y) => (hash2(u, y, 12) < 0.03 ? "9" : "g"), ["f", "c", "eddddddc", "eddddddc", "dccccccb", "b"]),
    post: "edb", crack: "bf",
    rhythm: ".a.pW>p.a.ba.pW>p.a.",
    slots: { W: ["view", "hearth", "view", "books"], p: ["post"], a: ["picture", "lute", "herbs", "clock"], b: ["shelf", "", "window"] },
    items: {
      view: { wide: true, glow: sunlight(7, 25), art(p) {
        p.rect(3, 1, 26, 11, "b").rect(5, 3, 22, 7, "F").rect(5, 4, 22, 3, "G").rect(5, 6, 22, 1, "H");
        p.rect(5, 7, 22, 3, "u").rect(8, 6, 6, 1, "u").rect(17, 6, 8, 1, "v").rect(16, 7, 11, 1, "v").rect(6, 8, 9, 1, "v").rect(18, 9, 6, 1, "t");
        p.rect(20, 5, 2, 2, "7").rect(20, 4, 2, 1, "j").px(9, 4, "7").px(10, 4, "7").px(11, 4, "7").px(10, 3, "7");
        p.rect(4, 2, 24, 1, "d").rect(4, 2, 1, 8, "d").rect(27, 2, 1, 8, "d").rect(15, 3, 1, 7, "e").rect(16, 3, 1, 7, "c");
        p.text("jkjkji\njkjkj\njkjj\njki\nppo\njkji\njkji", 5, 3).text("ijkjkj\n.jkjkj\n..jkjj\n...kji\n...oop\n..jkji\n..jkji", 21, 3);
        p.rect(2, 10, 28, 1, "f").rect(2, 11, 28, 1, "c").rect(3, 12, 26, 1, "b");
        p.text(".v.P\nvuvu\n.uv.\nnoon\n.mm.", 17, 6);
      } },
      hearth: { wide: true, steps: 4, rate: 7, glow: firelight(16, 17, 17), art(p, f) {
        p.rect(4, 4, 24, 12, "2");
        for (let y = 5; y < 15; y += 3) for (let x = 0; x < 5; x++) for (const side of [5, 21]) {
          if (x % 3 !== 2) p.rect(side + x + (y % 2 ? 0 : 1), y, 1, 2, x % 3 ? "4" : "5");
        }
        p.rect(10, 6, 12, 10, "2").rect(11, 5, 10, 1, "4").rect(11, 7, 10, 9, "0").rect(12, 6, 8, 1, "0");
        flames(p, 12, 13, 8, 7, f);
        p.rect(11, 13, 10, 1, "c").rect(12, 14, 9, 1, "d").px(11, 14, "f").px(20, 13, "f").rect(11, 15, 10, 1, "a");
        p.rect(2, 3, 28, 1, "f").rect(2, 4, 28, 1, "d").rect(3, 5, 26, 1, "b");
        p.text(".7.\n.6.\noOo", 5, 0).text("zAz\nzyz\n.y.", 24, 0).rect(13, 1, 5, 2, "c").rect(14, 1, 3, 2, "7").px(15, 1, "1");
      } },
      books: { wide: true, art(p) {
        p.rect(3, 1, 26, 14, "b").rect(3, 1, 26, 1, "e").rect(4, 2, 1, 12, "d").rect(27, 2, 1, 12, "c");
        books(p, 5, 3, 22, 4, 7);
        books(p, 5, 9, 22, 4, 8);
        p.rect(4, 7, 24, 1, "e").rect(4, 8, 24, 1, "c").rect(4, 13, 24, 1, "e").rect(4, 14, 24, 1, "c");
        p.rect(18, 3, 6, 4, "a").text(".77.\n7FF7\n.77.", 19, 4).rect(8, 9, 5, 4, "a").text(".o.\nopn\nnnm", 9, 10);
      } },
      window: { art: HOUSE_WINDOW },
      picture: { art: `
        ................
        ................
        .......c........
        ......c.c.......
        ...nnnnnnnnnn...
        ...oGGGGGGGGn...
        ...oGG7GGGpGn...
        ...oGGGGvvGGn...
        ...oGvvvvuvvn...
        ...ovvuuvuuun...
        ...mnnnnnnnnm...` },
      lute: { art: `
        ................
        ................
        .......b........
        .....bccddb.....
        .......dc.......
        .......dc.......
        ......cdcc......
        .....cedcdc.....
        .....cee0dc.....
        ....ceed0ddc....
        ....ceeeeddc....
        ....ceebbdcc....
        .....ccccbb.....` },
      herbs: { art: `
        ................
        ................
        ...c.......c....
        ..tut..c..tut...
        ..uvut.c..uvu...
        .tuvut.l.tuvut..
        ..uvu.jkj.uPu...
        ..tut.ijj.PtP...
        ...u...i...P....` },
      clock: { art: `
        ................
        ................
        .....bccccb.....
        ....bc7777cb....
        ....c776277c....
        ....c777277c....
        ....c772277c....
        ....c777777c....
        ....bc7777cb....
        .....bccccb.....
        ......c.pc......
        ......cp.c......
        ......cooc......` },
      shelf: { art: `
        ................
        ................
        ................
        ....jj..........
        ...jkjj.....zz..
        ...jkji.GG.zAzz.
        .FF.ij..Ed.zAzy.
        .FEejjjdeedzzzy.
        gffffffffffffffe
        cddddddddddddddc
        ..c..........c..` },
      post: { art: `
        ................
        ................
        ...bcddddddcb...
        ....bcddddcb....
        .....eedddb.....
        .....eedddb.....
        .....eedddb.....
        .....eedcdb.....
        .....eedddb.....
        .....eedddb.....
        .....edcddb.....
        .....eedddb.....
        .....eedddb.....
        .....eedddb.....
        ....eeddddcb....
        ....bbbbbbbb....` },
    },
  },

  shop: {
    top: { fill: (u, v) => (v % 8 === 7 && hash2(u >> 3, v >> 3, 21) < 0.6 ? "0" : "a"), lit: "bpdcba", dim: "bncba" },
    face: face(["p", "n", "b", "rrrrssss"], (u) => (u % 8 < 4 ? "s" : "t"), ["o", "dccccccc", "cbbbbbbb", "cbccccbb", "cbbbbbbb", "a"]),
    // Pennants hang along the wall.
    plain(p, n) {
      const colours = ["jpFj", "FjpF", "pFjp", "jFpj"][n & 3];
      p.text("gg............gg\n..ggg......ggg..\n.....gggggg.....", 0, 2);
      [[1, 3], [6, 5], [11, 4]].forEach(([x, y], i) => p.rect(x, y, 4, 1, colours[i]).rect(x, y + 1, 4, 1, colours[i]).rect(x + 1, y + 2, 2, 1, colours[i]).px(x + 1, y + 3, colours[i]));
    },
    post: "ocb", crack: "0u",
    rhythm: ".sp.W>.p.w..p.W>.ps.",
    slots: { W: ["stall", "shelves"], p: ["post"], s: ["lamp", "potions", "goods"], w: ["sign", "window", "lamp"] },
    items: {
      stall: { wide: true, art(p) {
        p.rect(2, 5, 28, 10, "a").rect(2, 5, 1, 10, "d").rect(29, 5, 1, 10, "c");
        p.text(`
          .jj.........oo.......LL...77...
          jkjj.g.fg..opon.zz..LMLJ.7667..
          jjji.gf8gf.ppnnzABz.LLKJ.7FF7..
          eeeeeeeeeeeeeeeeeeeeeeeeeeeeee
          cccccccccccccccccccccccccccccc`.replace(/e{30}/, "e".repeat(26)).replace(/c{30}/, "c".repeat(26)), 3, 8);
        p.rect(3, 13, 26, 2, "b");
        for (let x = 4; x < 28; x += 4) p.rect(x, 13, 1, 2, "c");
        for (let x = 0; x < 32; x++) {
          const red = (x >> 2) & 1, i = x & 3;
          p.rect(x, 1, 1, 5, red ? (i === 3 ? "i" : "j") : i === 3 ? "f" : "7").px(x, 1, red ? "k" : "7");
          p.px(x, 6, i === 0 || i === 3 ? "a" : red ? "i" : "f");
        }
        p.rect(0, 0, 32, 1, "p").rect(0, 5, 32, 1, "0");
        for (let x = 0; x < 32; x++) p.px(x, 5, (x >> 2) & 1 ? "i" : "f");
      } },
      shelves: { wide: true, glow: null, art(p) {
        p.rect(1, 2, 30, 13, "a").rect(1, 2, 30, 1, "f").rect(1, 2, 1, 13, "e").rect(30, 2, 1, 13, "c");
        p.text(`
          ..cc...cc....gg...........cc..
          ..77...77...gffg...ooo....76..
          .zABz.PQQO.gf00fg.opppn..LMMK.
          .zAAz.PPPO.gffffg.pppnn..LLLK.
          eeeeeeeeeeeeeeeeeeeeeeeeeeee
          cccccccccccccccccccccccccccc
          ...........cc..........cc....
          jkj..uvu..7667..Tdd...o76o...
          jji..uuu..7667.TdTcc.oppppn..
          jji.tuuut.7776.dTdcc.oppnnn..`, 2, 3);
        p.rect(2, 13, 28, 1, "e").rect(2, 14, 28, 1, "c");
      } },
      window: { art: HOUSE_WINDOW },
      potions: { art: `
        ................
        ................
        ................
        ..cc..c...cc....
        ..76..7..o76o...
        .jkjj.F.ooppoo..
        .jkji.EFooppoo.c
        eeeeeeeeeeeeeeed
        cbbbbbbbbbbbbbbb
        .zz..PP..vv..LL.
        zABzPQQPvwwvLMML
        zAAzPQPPvwvvLMLL
        eeeeeeeeeeeeeeed
        cbbbbbbbbbbbbbbb` },
      goods: { art: `
        ................
        ................
        ................
        .....g.....dd...
        .ee.ggf...deed..
        effeggfe..dbbd..
        effeffee..deed..
        eeeeeeeeeeeeeeed
        cbbbbbbbbbbbbbbb
        .jj.7777..opo...
        jkjj7FF7.oppnn..
        jjji7777.nppnn..
        eeeeeeeeeeeeeeed
        cbbbbbbbbbbbbbbb` },
      sign: { art: `
        ................
        ................
        ...c........c...
        ...c........c...
        .deeeeeeeeeeeec.
        .dgggggggggggfc.
        .dgggg0000gggfc.
        .dgggg0gg0gggfc.
        .dgg000g000ggfc.
        .dgg000g000ggfc.
        .dfffffffffffec.
        .bcccccccccccca.` },
      lamp: { steps: 2, rate: 20, apart: true, art: (p, f) => p.text(`
        ................
        ................
        .......b........
        .......b........
        ......bnb.......
        .....nooon......
        .....opqpo......
        ....nopqpon.....
        ....nop7pon.....
        .....opqpo......
        .....nooon......
        ......bnb.......`, 0, 0).rect(7, f ? 7 : 8, 1, 2, "7") },
      post: { art: `
        .....ooooooo....
        ....bnnnnnnna...
        .....bcccccba...
        ......dccba.....
        ......dccba.....
        ......dccba.....
        ......dcoba.....
        ......dooma.....
        ......dcoba.....
        ......dccba.....
        ......dccba.....
        ......dccba.....
        ......dccba.....
        .....oooonna....
        ....dccccccba...
        ....aaaaaaaaa...` },
    },
  },

  cave: {
    top: {
      fill: (u, v) => (stones(u, v, 16, 31).edge < 1.2 ? "0" : hash2(u, v, 32) < 0.02 ? "b" : "a"),
      lit: "b8dcRb", dim: "bScRb", rough: 1.1,
    },
    face(u, y) {
      const lip = Math.round(wobble(u, 0) * 2.4);
      if (y <= lip) return y === 0 ? "8" : "d";
      if (y === lip + 1) return "S";
      const rock = stones(u, y + 40, 8, 33);
      const low = y > 12;
      if (y === 15) return "a";
      if (rock.edge < 1.2) return low ? "a" : "b";
      if (rock.dy < -1.5) return low ? "S" : rock.dx < 0 ? "d" : "S";
      return rock.dy > 1.5 ? (low ? "b" : "R") : low ? "R" : "c";
    },
    post: "dcb", crack: "08",
    rhythm: ".x.W>..y.z.x.W>..yx.",
    slots: { W: ["geode", "mine", "skeleton"], x: ["roots", "gems", "gems2", ""], y: ["mushrooms", "eyes"], z: ["ammonite", "fish", "eyes", ""] },
    items: {
      geode: { wide: true, glow: firelight(16, 15, 12), art(p) {
        const crystal = (x, y, w, h, lean, [dark, base, light, white]) => {
          for (let i = 0; i < h; i++) {
            const at = Math.round(x + lean * i), half = i > h - w ? h - i : w;
            for (let j = 0; j < half; j++) {
              const c = j === 0 ? light : j === half - 1 ? dark : base;
              p.px(at + j + ((w - half) >> 1), y - i, i === h - 1 ? white : c);
            }
            if (half === w && i % 5 === 2) p.px(at + 1, y - i, white);
          }
        };
        p.ellipse(15.5, 14, 13, 3, "a");
        crystal(4, 14, 3, 6, -0.4, "JKLM");
        crystal(24, 14, 3, 7, 0.35, "JKLM");
        crystal(8, 14, 4, 9, -0.25, "yzAB");
        crystal(20, 14, 4, 8, 0.3, "yzAB");
        crystal(13, 14, 5, 12, 0, "yzAB");
        crystal(11, 14, 3, 5, -0.2, "JKLM");
        crystal(18, 14, 3, 6, 0.1, "xyzA");
        p.rect(3, 14, 26, 1, "b").rect(5, 15, 22, 1, "a");
      } },
      mine: { wide: true, steps: 2, rate: 22, glow: firelight(16, 14, 13), art(p, f) {
        // An old tunnel, closed with boards, and a lantern that somebody still fills
        p.rect(5, 4, 22, 12, "0").rect(6, 5, 20, 2, "a");
        p.line(6, 13, 25, 7, "c", 2.2).line(6, 12, 25, 6, "d").line(6, 8, 25, 14, "b", 2.2).line(6, 7, 25, 13, "S");
        p.rect(3, 2, 26, 3, "d").rect(3, 2, 26, 1, "e").rect(3, 4, 26, 1, "b").rect(9, 3, 5, 1, "c").rect(19, 3, 4, 1, "c");
        for (const x of [4, 24]) p.rect(x, 5, 4, 11, "d").rect(x, 5, 1, 11, "e").rect(x + 3, 5, 1, 11, "b").rect(x + 1, 8, 1, 4, "c").rect(x, 5, 4, 1, "a").rect(x - 1, 14, 6, 2, "c");
        p.rect(15, 5, 1, 2, "4").text("..mm..\n.mppm.\nmoqqom\nmpq7pm\nmoqqom\n.mmmm.".replace(/7/g, f ? "7" : "q"), 13, 6);
      } },
      skeleton: { wide: true, art: `
        ................................
        ................................
        ................................
        .....bbbbbb.....................
        ...bbggggffbb...................
        ..bgggfffff88b...b..b..b..b.....
        .bgf000ffffff8bbbfbbfbbfbbfb....
        .bgf000ffffffffff8ff8ff8ff8fbb..
        .bggf0ffff8ffffffffffffffffff8bb
        .b0ggfffff88bbbfbbfbbfbbfbb88888
        ..bgggfff8b..bf8bf8bf8bf8b.bbbbb
        ...b7b7b7bb..bf8bf8bf8b8b.......
        ....bbbbb8fb..bf8bf8bf8b........
        ....bfffff8b...bb.bb.bb.........
        .....bbbbbb.....................` },
      gems: { art: `
        ................
        ................
        ................
        ................
        ................
        .........zz.....
        ........zBAz....
        ........zBAy....
        ....zz..zBAy....
        ...zBAz.zBAy....
        ...zBAy.zBAyzz..
        ...zBAyzzBAzBAz.
        .zzzBAzBAzAzBAy.
        zBAzBAyBAyyzBAy.
        .yyyyyyyyyyyyyy.` },
      gems2: { art: `
        ................
        ................
        ................
        ................
        ................
        ................
        .....KK.........
        ....KMLK........
        ....KMLJ..KK....
        .KK.KMLJ.KMLK...
        KMLKKMLJ.KMLJ...
        KMLJKMLJKKMLJ...
        KMLJMLMLJKMLJK..
        KMLJMLMLJJMLJLJ.
        .JJJJJJJJJJJJJ..` },
      roots: { art: `
        ................
        ..be.....be.....
        ..bee...bee.....
        ..bed...be8.....
        ...be8...bed....
        ...bed...bbed...
        ..bed..b...be...
        ..be..be...bed..
        ..bd...bd..be...
        ...bd..bd.bed...
        ...bd..b..bd....
        ....b.....bd....
        ...........b....` },
      mushrooms: { art: `
        ................
        ................
        ................
        ................
        ................
        ................
        ................
        ................
        ......PPPP......
        .....PQPPQO.....
        .....PPPPOO..PP.
        ......0gf0..PQPO
        ..PO...gf....0g.
        .PQPO..gf....gf.
        ..gf..ggf....gf.` },
      eyes: { steps: 48, rate: 8, apart: true, art(p, f) {
        p.ellipse(7.5, 9, 6, 4.4, "b").ellipse(7.5, 9.4, 5, 3.6, "0");
        if (f === 0 || f > 30) return; // they are closed, or nobody is there
        const look = f > 16 && f < 24 ? 1 : 0;
        for (const x of [4, 9]) p.rect(x, 8, 3, 2, "p").rect(x + 1 + look, 8, 1, 2, "0");
        if (f === 12 || f === 26) p.rect(3, 8, 10, 1, "0");
      } },
      fish: { art: `
        ................
        ................
        ................
        ................
        ................
        ...bbb.b.b.b....
        ..bff8bfbfb8.bb.
        .bf0ffbfbfb8bfb.
        .bffffffffffffb.
        .bb8f8b8b8b.b8b.
        ...b88b8b8b..bb.
        ....bb.b.b......` },
      ammonite: { art: `
        ................
        ................
        ................
        ................
        .....bffffb.....
        ....bfbbbbfb....
        ...bfbffffb8b...
        ...bfbfbb8b8b...
        ...bfbfb8bb8b...
        ...bfbf8bb88b...
        ...bffbbbf88b...
        ....bfffff8b....
        ....bb8888b.....
        ......bbbb......` },
    },
  },

  oak: {
    top: {
      fill: (u, v) => (Math.abs(mod(v + wobble(u, v >> 2) * 6, 8) - 4) < 0.5 ? "b" : "a"),
      lit: "bvucba", dim: "btdcba", rough: 1,
    },
    face(u, y) {
      // Moss hangs over the edge, and ridges of bark run down below it.
      const moss = 1.4 + wobble(u, 8) * 4.4;
      if (y < moss) return y === 0 ? "v" : y < moss - 1.6 ? "u" : "t";
      if (y < moss + 1) return "b";
      if (y === 15) return "a";
      const across = u + Math.sin(y * 0.4 + Math.floor(u / 16) * 1.3) * 0.9 + (y > 12 ? (u % 16 < 8 ? 1 : -1) * (y - 12) * 0.4 : 0);
      const width = [5, 6, 5][Math.floor(mod(across, 16) / 5.4)] ?? 5;
      const x = mod(across, 16) % 5.4;
      const low = y > 13;
      if (x < 1) return low ? "a" : "b";
      if (x < 2.2) return low ? "c" : "e";
      return x > width - 1.4 ? (low ? "b" : "c") : low ? "c" : "d";
    },
    post: "edb", crack: "ae",
    rhythm: ".xr.W>.rx.g..xr.W>r.",
    slots: { W: ["harp", "tangle"], r: ["root"], g: ["door", "amber"], x: ["amber", "fungi", "vine", "carving"] },
    items: {
      harp: { wide: true, steps: 4, rate: 5, glow: firelight(16, 14, 12), art(p, f) {
        // Roots that are stretched over a hollow like the strings of a bass
        p.ellipse(15.5, 8.6, 13, 6.6, "b").ellipse(15.5, 8.4, 12.4, 6, "e").ellipse(16, 8.8, 12, 5.8, "c").ellipse(15.5, 8.8, 11, 5.2, "a");
        p.ellipse(15.5, 11.6, 7.5, 2.4, "m").ellipse(15.5, 12.2, 5, 1.6, "n").ellipse(15.5, 12.8, 2.6, 1, "o");
        for (const [i, x] of [8, 13, 18, 23].entries()) {
          const swing = (f + i) % 4 === 0 ? 1 : (f + i) % 4 === 2 ? -1 : 0;
          const top = i === 0 || i === 3 ? 5 : 3, low = i === 0 || i === 3 ? 12 : 14;
          for (let y = top; y <= low; y++) p.px(x + (y > top + 1 && y < low - 1 ? swing : 0), y, y < 7 ? "f" : y < 11 ? "p" : "q");
          p.rect(x - 1, top - 1, 3, 1, "8").px(x, top - 2, "f").rect(x - 1, low + 1, 3, 1, "d");
        }
      } },
      door: { glow: firelight(8, 7, 7), art: `
        ................
        ......uvv.......
        ....uvbbbbvu....
        ...ubnnnnnnbu...
        ...bnonnonnmb...
        ..ubnonbbonmb...
        ..ubnobppbnmbu..
        ...bnobpqbnmbu..
        ...bnonbbonmb...
        ...bnonnonpmb...
        ...bnonnonnmb...
        ...bnonnonnmb...
        ..ubnonnonnmbu..
        .uvbnonnonnmbvu.
        .t444444444443t.
        ..2222222222222.` },
      tangle: { wide: true, art: (p) => doubled(p, `
        ..eedc..........
        ..eeddc.........
        ...eeddc.....eed
        ....eeddcc.eeedd
        .....eeddddddddc
        ......bcdddddccb
        .PP...bbccccbbaa
        QPPO.bedbbbbaaaa
        .gf..eddcbaaaa22
        .gfbeddcbaaaa2..
        .bbeeddcbaaaaa..
        .beeddcbbaaaaa..
        .eeddcddcbaaaa..
        eeddccbddcbaaaa.
        eddcbbbbddccbaaa
        bbbbaaaabbbbbaaa`).rect(12, 9, 3, 2, "p").rect(17, 9, 3, 2, "p").px(13, 9, "0").px(13, 10, "0").px(18, 9, "0").px(18, 10, "0") },
      amber: { steps: 4, rate: 24, apart: true, art(p, f) {
        // Resin that glows in a hole of the bark, a bit stronger and weaker in turns
        const glow = remap("mnopq", ["mnopq", "mnppq", "mnpqq", "mnppq"][f]);
        p.paste(AMBER, 0, 0, glow);
      } },
      root: { art: `
        .....eedddc.....
        ....eeedddcb....
        ....eeddddcb....
        ....eeddddcb....
        .....eeddddcb...
        .....eeddddcb...
        ....eeddcddcb...
        ....eedcbcdcb...
        ....eeddcddcb...
        ....eedddddcb...
        ...eeddddddcb...
        ...eeddcdddccb..
        ..eeddccdddcccb.
        .eeddcbcdddcbccb
        eddccbbcddcbbbcc
        bbbbaabbbbbaaabb` },
      fungi: { art: `
        ................
        ................
        ................
        ................
        ................
        ......QPPPO.....
        .....QPPPPPO....
        .....gggffff....
        .......NNN......
        .QPPPO..........
        QPPPPPO..QPPO...
        ggggfff.QPPPPO..
        ..NNN...gggfff..
        ..........NN....` },
      vine: { art: `
        ................
        ................
        ....t......t....
        ...ut......tu...
        ...tv.....vt....
        ....tu.....tv...
        ...vt......tP...
        ..uut.....uPqP..
        ....tv......P...
        ....tuu....t....
        ...Pt......tv...
        ..PqP.....vt....
        ...P.......u....
        ....u...........` },
      carving: { art: `
        ................
        ................
        ................
        ................
        .....bccccb.....
        ....cddddddc....
        ...bddbbbbdec...
        ...cddbbbbdec...
        ...cddbeebeec...
        ...cdbbebbeec...
        ...cdbbebbeec...
        ...bddeeeeeeb...
        ....ceeeeeec....
        .....bccccb.....` },
    },
  },

  tide: {
    top: {
      fill: (u, v) => (v % 8 === 7 || (u + (v & 8 ? 8 : 0)) % 16 === 15 ? "0" : hash2(u >> 3, v >> 3, 51) < 0.1 ? "x" : "C"),
      lit: "xBAzyx", dim: "xAzyx", block: 8,
    },
    face: face(["B", "BBBA", "AzzA", "zyyz", "x"], (u, y) => {
      const row = Math.floor((y - 5) / 4), x = (u + (row & 1) * 4) % 8;
      if ((y - 5) % 4 === 3 || x === 7) return "y";
      return (y - 5) % 4 === 0 && hash2((u + (row & 1) * 4) >> 3, row, 52) < 0.35 ? "A" : "z";
    }, ["y", "x", "0"]),
    plain(p, n) {
      if (n === 1) p.text("gf\nff", 4, 10).text("gf\nff", 7, 11);
      if (n === 2) p.text(".u.\ntu.\n.tu\ntu.\n.t.", 10, 9);
    },
    post: "Bzx", crack: "0B", symmetric: true,
    rhythm: ".xW>.oq.oC",
    slots: { C: ["grand"], W: ["sea", "cascade"], o: ["organ"], q: ["shell", "porthole"], x: ["weed", "coral", "drip"] },
    items: {
      grand: { wide: true, art(p) {
        // The pipes of a great organ, over its keys
        p.rect(1, 3, 30, 12, "x");
        for (const [i, top] of [5, 4, 2, 1, 0, 0, 1, 2, 4, 5].entries()) {
          const x = 1 + i * 3;
          p.rect(x, top, 3, 12 - top, "o").rect(x, top, 1, 12 - top, "p").rect(x + 2, top, 1, 12 - top, "m").rect(x, top, 3, 1, "q").px(x + 2, top, "o");
          const mouth = 7 + Math.abs(4.5 - i) * 0.5;
          p.rect(x, mouth, 3, 1, "a").rect(x, mouth + 1, 3, 1, "q").px(x + 2, mouth + 1, "n");
        }
        p.rect(0, 11, 32, 1, "e").rect(0, 12, 32, 3, "c").rect(0, 15, 32, 1, "a").rect(0, 14, 32, 1, "b");
        p.rect(7, 12, 18, 2, "7").rect(7, 13, 18, 1, "6");
        for (let x = 8; x < 25; x += 2) if (x % 7 !== 1) p.px(x, 12, "0");
        p.text("QVQ\nPQP", 2, 12).text("QVQ\nPQP", 27, 12);
      } },
      sea: { wide: true, steps: 16, rate: 9, glow: firelight(16, 14, 11), art(p, f) {
        const inside = (x, y) => x > 3 && x < 28 && y > 2 && y < 12 && !((x < 5 || x > 26) && (y < 4 || y > 10));
        p.rect(3, 1, 26, 12, "m").rect(2, 3, 28, 8, "m").rect(3, 2, 26, 10, "o").rect(4, 1, 24, 1, "p").rect(4, 12, 24, 1, "n");
        for (let y = 2; y < 13; y++) for (let x = 3; x < 29; x++) if (inside(x, y)) p.px(x, y, y < 5 ? "E" : y < 9 ? "D" : "C");
        const put = (x, y, c) => { if (inside(x, y)) p.px(x, y, c); };
        // Light from above, weed, two fish that pass, and bubbles
        for (const x of [8, 9, 17, 24]) for (let i = 0; i < 6; i++) put(x - i, 3 + i, i < 2 ? "F" : "E");
        for (const x of [6, 7, 22, 25]) for (let i = 0; i < 5; i++) put(x + ((i + (f >> 2)) & 1), 11 - i, i & 1 ? "z" : "y");
        const swim = (at, y, [back, belly]) => { put(at, y, back); put(at + 1, y, back); put(at + 2, y, belly); put(at + 1, y + 1, belly); put(at - 1, y - 1, back); put(at - 1, y + 1, back); put(at + 1, y - 1, back); };
        swim(f * 2 - 1, 6, "op");
        swim(30 - f * 2, 9, "Qk");
        put(13, 11 - (f % 9), "G"); put(14, 11 - ((f + 4) % 9), "H");
        for (const [x, y] of [[3, 2], [28, 2], [3, 11], [28, 11], [15, 1], [15, 12]]) p.px(x, y, "q");
      } },
      cascade: { wide: true, steps: 4, rate: 6, art(p, f) {
        p.rect(4, 3, 24, 13, "B").rect(5, 4, 22, 12, "0").rect(5, 2, 22, 1, "B").rect(6, 3, 20, 1, "x");
        for (let x = 7; x < 25; x++) {
          for (let y = 4; y < 14; y++) {
            const streak = hash2(x, (y - f + 16) % 4 + (x & 1) * 4, 53);
            p.px(x, y, streak > 0.8 ? "H" : streak > 0.45 ? "G" : streak > 0.2 ? "F" : "E");
          }
        }
        for (let x = 5; x < 27; x++) p.px(x, 13 + ((x + f) & 1), "7").px(x, 15, (x + f) % 3 ? "G" : "7").px(x, 14, (x + f) & 1 ? "H" : "7");
        for (let y = 4; y < 14; y += 4) p.rect(3, y, 2, 3, "A").rect(27, y, 2, 3, "z").rect(3, y + 3, 2, 1, "y").rect(27, y + 3, 2, 1, "y");
        p.rect(13, 0, 6, 3, "A").rect(14, 1, 4, 3, "z").px(15, 2, "B");
      } },
      organ: { art: `
        .....qpn.qpn....
        .....pon.pon....
        .qpn.pon.pon.qpn
        .pon.pon.pon.pon
        .pon.pon.pon.pon
        .pon.pon.pon.pon
        .pon.pon.pon.pon
        .pan.pan.pan.pan
        .aaa.aaa.aaa.aaa
        .qqn.qqn.qqn.qqn
        .pon.pon.pon.pon
        .pon.pon.pon.pon
        eeeeeeeeeeeeeeee
        dccccccccccccccc
        cbbbbbbbbbbbbbbb
        aaaaaaaaaaaaaaaa` },
      porthole: { steps: 8, rate: 16, apart: true, art(p, f) {
        p.ellipse(7.5, 8, 6.4, 6.4, "m").ellipse(7.5, 7.8, 5.8, 5.8, "o").ellipse(7.5, 8, 4.6, 4.6, "m").ellipse(7.5, 8, 4, 4, "D");
        for (let x = 4; x < 12; x++) p.rect(x, 6, 1, 1, (x + f) & 2 ? "F" : "E").rect(x, 7, 1, 1, "E").rect(x, 8, 1, 1, "E");
        p.ellipse(5, 5.5, 1, 0.5, "G");
        const x = [4, 5, 6, 7, 8, 7, 6, 5][f], left = f > 3;
        p.rect(x, 9, 2, 1, "o").px(left ? x + 2 : x - 1, 8, "n").px(left ? x + 2 : x - 1, 10, "n").px(left ? x : x + 1, 9, "p");
        for (const [i, j] of [[2, 3], [13, 3], [2, 13], [13, 13]]) p.px(i, j, "p");
      } },
      shell: { art: `
        ................
        ................
        ................
        ......QVVQ......
        ....QVPVVPVQ....
        ...QPVPVVPVPQ...
        ..QVPVPVVPVPVP..
        ..QVPVPVVPVPVP..
        ..QVVPVPPVPVPP..
        ...QVPVPPVPVP...
        ....QVPVVPPP....
        .....QVPPPO.....
        ....QPPOOPPO....
        .....OOOOOO.....` },
      weed: { art: `
        ................
        ................
        ................
        ................
        ............u...
        ...v........uv..
        ..vu.......vu...
        ...uv......tu...
        ...tu...v...tu..
        ..vu...vu..vu...
        ...uv...uv..t...
        ...tu..vu...tu..
        ..ut....tu.ut...
        ..tu...ut...tu..
        ...tt..tt..tt...` },
      drip: { steps: 6, rate: 10, apart: true, art(p, f) {
        p.text(`
          ....6555553.....
          ....5333332.....
          .....x000x......
          .....x000x......
          ......xxx.......`, 0, 4);
        p.rect(6, 7, 2, 7, "F").rect(6, 7, 1, 7, "G").rect(5, 14, 4, 1, "G").rect(4, 15, 6, 1, "F");
        for (let y = 8 + (f % 3); y < 14; y += 3) p.px(7, y, "7").px(6, y - 1, "7");
        p.px(f < 3 ? 4 : 9, 13 - (f % 3), "H");
      } },
      coral: { art: `
        ................
        ................
        ................
        ................
        ................
        ....P...........
        ..P.P....Q......
        ..P.PP...P..Q...
        ..PPP..Q.PP.P...
        ...PO..P.O..PQ..
        ...POP.PPO.PP...
        ...POO..OP.O....
        ....PO..OPOO....
        ....PPOOPOO.....
        ....OOOOOO......` },
    },
  },

  mill: {
    top: {
      fill: (u, v) => (v % 16 === 15 || (u + (v & 16 ? 16 : 0)) % 32 === 31 ? "0" : hash2(u >> 4, v >> 4, 61) < 0.3 ? "b" : "a"),
      lit: "cg98da", dim: "c98da", block: 16,
    },
    face: face(["e", "d", "c", "b", "8"], (u, y) => {
      const row = y < 9 ? 0 : 1, x = (u + row * 8) % 16;
      if (y === 8 || x === 15) return "e";
      return y === 5 || y === 9 || x === 0 ? "9" : hash2(u, y, 62) < 0.03 ? "8" : "f";
    }, ["e", "d", "c", "a"]),
    post: "edb", crack: "bg", symmetric: true,
    rhythm: ".gpW>p.g.C",
    slots: { C: ["music"], W: ["windmill", "works"], p: ["post"], g: ["gauge", "gears", "window", "pipe"] },
    items: {
      works: { wide: true, steps: 16, rate: 5, art(p, f) {
        // An open case, with wheels that turn each other
        p.rect(1, 2, 30, 12, "c").rect(1, 2, 30, 1, "d").rect(2, 3, 28, 10, "a").rect(2, 3, 28, 1, "0").rect(1, 13, 30, 1, "g").rect(30, 3, 1, 10, "9");
        gear(p, 25, 9, 1.9, 6, -f / 48 + 0.1, "2456");
        gear(p, 9.5, 8, 3.6, 8, f / 64, "mopq");
        gear(p, 18, 7, 2.6, 6, -f / 48 + 0.04, "bdef");
        for (const [x, y] of [[2, 3], [29, 3], [2, 12], [29, 12]]) p.px(x, y, "o");
      } },
      windmill: { wide: true, steps: 4, rate: 9, glow: sunlight(7, 25), art(p, f) {
        p.rect(4, 1, 24, 12, "b").rect(5, 2, 22, 10, "d").rect(6, 3, 20, 8, "F").rect(6, 4, 20, 6, "G").rect(6, 7, 20, 1, "H");
        p.rect(6, 9, 20, 2, "v").rect(8, 8, 6, 1, "v").rect(6, 10, 7, 1, "u").rect(23, 8, 3, 1, "v").rect(22, 10, 4, 1, "u");
        p.rect(7, 4, 4, 1, "7").rect(8, 3, 2, 1, "7").px(24, 4, "7").px(25, 4, "7");
        // The mill on the hill outside. Its sails have four positions in a quarter of a turn.
        p.rect(18, 6, 3, 4, "7").rect(20, 6, 1, 4, "5").rect(18, 5, 3, 1, "j").px(19, 9, "c");
        const sail = [[[1, 0], [2, 0], [3, 0], [4, 0]], [[1, 0], [2, 1], [3, 1], [4, 2]], [[1, 1], [2, 2], [3, 3]], [[0, 1], [1, 2], [1, 3], [2, 4]]][f];
        for (let [x, y] of sail) {
          for (let i = 0; i < 4; i++) {
            if (y > -4 && y < 5) p.px(19 + x, 6 + y, "c");
            [x, y] = [-y, x];
          }
        }
        p.px(19, 6, "e").rect(14, 3, 1, 8, "e").rect(15, 3, 1, 8, "c").rect(3, 11, 26, 1, "g").rect(3, 12, 26, 1, "c");
      } },
      music: { wide: true, steps: 14, rate: 6, art(p, f) {
        // The roll of a music box, whose pins pluck its comb
        p.rect(2, 2, 28, 12, "c").rect(2, 2, 28, 1, "d").rect(3, 3, 26, 10, "a").rect(2, 13, 28, 1, "g");
        const shades = ["p", "q", "p", "o", "o", "n", "m"];
        shades.forEach((ink, i) => p.rect(5, 3 + i, 22, 1, ink));
        p.rect(4, 4, 1, 5, "4").rect(27, 4, 1, 5, "3").rect(3, 5, 1, 3, "5").rect(28, 5, 1, 3, "4");
        for (let x = 6; x < 26; x += 2) {
          const pin = (Math.floor(hash2(x, 3, 63) * 14) + f) % 14;
          if (pin < 7) p.px(x, 3 + pin, "7").px(x, 3 + Math.min(6, pin + 1), "m");
          const plucked = pin === 6 || pin === 7;
          p.rect(x, plucked ? 11 : 10, 1, plucked ? 2 : 3, plucked ? "7" : "5").rect(x + 1, 10, 1, 3, "2");
        }
        p.rect(4, 12, 24, 1, "3");
      } },
      gears: { steps: 8, rate: 6, art(p, f) {
        p.rect(1, 3, 14, 10, "c").rect(2, 4, 12, 8, "a").rect(1, 12, 14, 1, "f").rect(14, 4, 1, 8, "9");
        gear(p, 6, 8, 3.6, 8, f / 64, "mopa");
        gear(p, 11.5, 6, 1.6, 6, -f / 48 + 0.05, "bdeb");
        p.rect(1, 3, 14, 1, "c");
      } },
      gauge: { steps: 6, rate: 9, apart: true, art(p, f) {
        p.rect(7, 2, 2, 11, "n").rect(7, 2, 1, 11, "p").rect(6, 12, 4, 1, "o");
        p.ellipse(7.5, 7, 5, 5, "m").ellipse(7.5, 7, 4.5, 4.5, "o").ellipse(7.5, 7, 3.5, 3.5, "7").rect(5, 9, 6, 1, "6");
        p.px(5, 5, "3").px(7, 4, "3").px(10, 5, "j").px(10, 7, "j");
        const [x, y] = [[5, 6], [6, 5], [7, 5], [8, 5], [7, 5], [6, 5]][f];
        p.line(7, 8, x, y, "j").px(7, 8, "0");
      } },
      pipe: { art: `
        ...pon..........
        ...pon..........
        ...pon..........
        ..qpoom.........
        ..poonm.........
        ...pon..........
        ...pon.....qom..
        ...poopppppqom..
        ...noooooooqomqp
        ....nnnnnnnpomoo
        ...........pomnn
        ...........pon..
        ..........qpoom.
        ..........poonm.
        ...........pon..
        ...........nnm..` },
      window: { art: `
        ................
        .....bbbbbb.....
        ....b8GGGG8b....
        ...b8GGHGGG8b...
        ..b8GGHccGGG8b..
        ..b8GHGccGHG8b..
        ..b8HGGccHGG8b..
        ..b8cccccccc8b..
        ..b8GGHccGGG8b..
        ..b8FHGccGGF8b..
        ..b8FFFccFFF8b..
        ..bggggggggggb..
        ..ceeeeeeeeeec..` },
      drum: { steps: 8, rate: 8, art(p, f) {
        // The roll of a music box, whose pins move past its comb.
        p.rect(1, 4, 14, 9, "b").rect(2, 5, 12, 7, "a");
        p.rect(2, 5, 9, 1, "p").rect(2, 6, 9, 3, "o").rect(2, 9, 9, 2, "n").rect(2, 11, 9, 1, "m");
        for (let x = 3; x < 11; x += 2) p.px(x, 5 + ((Math.floor(hash2(x, 1, 63) * 8) + f) % 8), "7");
        for (let y = 5; y < 12; y += 2) p.rect(11, y, 3, 1, "5");
        p.rect(1, 12, 14, 1, "e").rect(1, 4, 1, 9, "d");
      } },
      post: { art: `
        ................
        ...bedddddddb...
        ....bedddddb....
        ....bedddddb....
        .....eddddb.....
        .....eddddb.....
        .....edcddb.....
        .....eddddb.....
        .....eddddb.....
        ....53333332....
        ....42222221....
        .....eddcdb.....
        .....eddddb.....
        .....eddddb.....
        ....eedddddb....
        ....bbbbbbbb....` },
    },
  },

  cathedral: {
    top: {
      fill: (u, v) => (hash2(u, v, 71) < 0.012 ? "E" : (u % 16 === 15 || v % 16 === 15 ? "C" : "D")),
      lit: "E7HGFD", dim: "EHGFD", block: 16,
    },
    face: face(["7", "H", "E", "F"], () => "G", ["GGGGGGGF", "H", "F", "D"]),
    // Blind arches, and ice that hangs from the edge
    plain(p, n) {
      p.text(`
        .......HH.......
        ......HEEH......
        .....HEEFFH.....
        ....HEEFFFFH....
        ...HEEFFFFFFH...
        ...HEFFFFFFFH...
        ...HEFFFFFFFH...
        ...HEFFFFFFGH...
        ...HEFFFFFGGH...
        ...HEFFFFGGHH...`, 0, 3);
      const drops = [[0, 3], [2, 5], [4, 1], [11, 2], [13, 4], [15, 1]].map(([x, long], i) => [x, ((long + n * (i + 1)) % 5) + 1]);
      for (const [x, long] of drops) p.rect(x, 2, 1, long, "7").rect(x + 1, 2, 1, Math.max(1, long - 2), "H");
    },
    post: "76F", crack: "D7", symmetric: true,
    rhythm: ".cW>c.w.cC",
    slots: { C: ["rose"], W: ["triptych", "bells", "triptych"], c: ["column"], w: ["banner", "glass2", "glass"] },
    items: {
      triptych: { wide: true, glow: STAINED, art: (p) => doubled(p, `
        ................
        ...............1
        ..............1p
        ....11.......1op
        ...1LL1.....1jpq
        ..1LMML1....1kjp
        ..1KMMK1....1PQo
        ..1JLLJ1....1OPQ
        ..111111....1111
        ..1EGFE1....1EFG
        ..1DFGE1....1DEH
        ..1zAzy1....1uvF
        ..1yzzy1....1tuv
        ..111111....1111
        .7777777777777777`) },
      rose: { wide: true, glow: STAINED, art(p) {
        // Eight petals around a star, and a ring of blue and green
        const inner = "jpjpjpjp", outer = "EzFzEzFz";
        p.ellipse(15.5, 7.8, 7.8, 7.4, "7").ellipse(15.7, 8.2, 7.4, 6.9, "5").ellipse(15.5, 8, 6.9, 6.6, "1");
        for (let y = 1; y < 15; y++) {
          for (let x = 8; x < 24; x++) {
            const dx = x - 15.5, dy = (y - 8) * 1.04, d = Math.hypot(dx, dy);
            if (d > 6.1) continue;
            const turn = mod(Math.atan2(dy, dx) / (Math.PI * 2) * 8 + 0.5, 8), side = Math.abs((turn % 1) - 0.5);
            if (d < 1.7) p.px(x, y, d < 1 ? "7" : "q");
            else if (d > 2.4 && side < 0.36 && Math.abs(d - 4.4) > 0.35) p.px(x, y, (d < 4.4 ? inner : outer)[Math.floor(turn)]);
          }
        }
        for (const x of [3, 26]) p.rect(x, 5, 3, 8, "1").rect(x, 6, 3, 3, "F").rect(x, 10, 3, 2, "L").px(x + 1, 4, "1").px(x + 1, 6, "H").px(x + 1, 11, "M").rect(x - 1, 13, 5, 1, "7");
      } },
      bells: { wide: true, steps: 8, rate: 8, art(p, f) {
        p.rect(1, 1, 30, 13, "7").rect(1, 1, 30, 1, "H").rect(30, 2, 1, 12, "5").rect(1, 14, 30, 1, "F");
        for (const [i, x] of [3, 12, 21].entries()) {
          p.rect(x, 4, 8, 9, "D").rect(x + 1, 3, 6, 1, "D").rect(x + 2, 2, 4, 1, "D").rect(x, 4, 1, 9, "C").px(x + 1, 3, "C").rect(x + 2, 2, 4, 1, "C");
          p.rect(x + 8, 3, 1, 10, "6").rect(x - 1, 13, 10, 1, "H").rect(x, 12, 8, 1, "E").rect(x + 1, 4, 6, 1, "c");
          // Each bell swings a bit later than the last one, and its clapper is slower.
          const lean = [0, 1, 1, 1, 0, -1, -1, -1][(f + i * 2) % 8];
          p.rect(x + 3, 5, 2, 1, "p").rect(x + 2 + Math.min(0, lean), 6, 4 + Math.abs(lean), 2, "o").rect(x + 1 + lean, 8, 6, 2, "o");
          p.rect(x + 3 + lean, 6, 1, 4, "q").rect(x + 2 + lean, 8, 1, 2, "p").rect(x + 6 + lean, 8, 1, 2, "m").rect(x + 1 + lean, 9, 6, 1, "n");
          p.rect(x + 3 - lean, 10, 2, 1, "7");
        }
      } },
      column: { art: `
        ................
        ..7777777776F...
        ...H6666665F....
        ....7766655.....
        .....76655F.....
        .....76655F.....
        .....76655F.....
        .....76655F.....
        .....76655F.....
        .....76655F.....
        .....76655F.....
        .....76655F.....
        ....7766655F....
        ...776666655F...
        ...766666655F...
        ...55555555ED...` },
      glass: { art: `
        ................
        .......11.......
        ......1pp1......
        .....1pqqp1.....
        ....1Epqqop1....
        ...1FE1po1EF1...
        ...1EE1111ED1...
        ...1Ljj11vvK1...
        ...1Ljki1wvK1...
        ...1111111111...
        ...1FkjPOuvE1...
        ...1EEjOuuED1...
        ...1DEEuuEDD1...
        ...1111111111...
        ..77777777776...` },
      glass2: { art: `
        ................
        .......11.......
        ......1FF1......
        .....1FGGF1.....
        ....1EG77GE1....
        ...1DEG77GED1...
        ...1DLG77GLD1...
        ...1LMMGGMML1...
        ...1KLM11MLK1...
        ...1111111111...
        ...1PPQ11QPP1...
        ...1OPP11PPO1...
        ...1NOO11OON1...
        ...1111111111...
        ..77777777776...` },
      banner: { art: `
        ................
        ................
        ..pooooooooooon.
        ...DEEEEEEEED...
        ...DEEEppEEED...
        ...DEEpppoEED...
        ...DEEpppoEED...
        ...DEppppooED...
        ...DEooooooED...
        ...DEEE77EEED...
        ...DEEEEEEEED...
        ...DEEEDDEEED...
        ...pDDp..pDDp...
        ....pp....pp....` },
    },
  },

  tomb: {
    top: {
      fill: (u, v) => (v % 16 === 15 || (u + (v & 16 ? 8 : 0)) % 16 === 15 ? "a" : hash2(u, v, 81) < 0.03 ? "a" : "b"),
      lit: "cg98db", dim: "c98db", block: 8,
    },
    face: face(["g", "9", "EEffjjff", "c"], (u, y) => {
      if (y === 4 || y === 11) return "e";
      return hash2(u, y, 82) < 0.03 ? "e" : y === 5 ? "9" : "f";
    }, ["EEED", "DDDC", "e", "b"]),
    plain: (p, n, u) => p.paste(GLYPHS[(n + (u >> 4)) % 4], 1, 5).paste(GLYPHS[4 + ((n + (u >> 5)) % 4)], 9, 5),
    post: "9eb", crack: "bg", symmetric: true,
    rhythm: ".cW>c.g.cC",
    slots: { C: ["wings"], W: ["harper", "boat"], c: ["column"], g: ["king", "niche", "scarab"] },
    items: {
      boat: { wide: true, art(p) {
        // The boat that carries the sun through the night
        p.rect(1, 2, 30, 12, "d").rect(2, 3, 28, 10, "g").rect(2, 3, 28, 1, "9");
        p.text(`
          .............ppp............
          o...........pqqqp..........o
          oo..nn....zz.ppp.......d..oo
          .o.nTTn..zTTz....TT....dd.o.
          .oo.77....77.c...77..d.d.oo.
          ..oo77TT..77Tc...77Tcdd.oo..
          ...ooooooooooocoooooocooo...
          ....mnnnnnnnnncnnnnnncnm....
          EFEEFEEEFEEEFEcEFEEEFEcFEEEF
          DEDDEDDDEDDDEDDDEDDDEDDDEDDD`, 2, 3);
      } },
      wings: { wide: true, art: (p) => doubled(p, `
        ................
        ................
        .............jnn
        EEEF........jnoo
        DEFFGG......nopq
        .DEEFFGGG..nopqq
        ..DDEEFFGGFnopqp
        ...xzzEEEFFnoppo
        ....xxzzEEEnooon
        ......jjjzzDnnnn
        ........iijj.pmm
        ..........ii.po.
        .............o..`) },
      harper: { wide: true, art(p) {
        // A picture of a fox who plays for a queen
        p.rect(1, 2, 30, 12, "d").rect(2, 3, 28, 10, "g").rect(2, 3, 28, 1, "9").rect(2, 12, 28, 1, "E");
        p.text(`
          ..n...................pp....
          .nnn.....pp....d.....zEEz...
          ..nTn....c.p...d.d...zTTz...
          ..77....cj..p..dd....zTTz...
          TT77.d.c.jj..p.......z77z.d.
          ..77TTTcjjjj.p..d.d...77TTT.
          ..EE...cj.jjjp...dd...EE..d.
          .EEEE..cccccccp......EEEE...
          .T..T...............EEEEEE..`, 2, 3);
      } },
      column: { art: `
        ...EpjpEpjpE....
        ...ggggggfed....
        ....EEFEEED.....
        ....pjppjpo.....
        ....tuuutts.....
        .....99ffed.....
        .....99ffed.....
        .....99ffed.....
        .....99ffed.....
        .....99ffed.....
        .....99ffed.....
        .....jjjjii.....
        .....99ffed.....
        ....EEEEEEDD....
        ...99ffffeeed...
        ...cccccccccb...` },
      niche: { steps: 3, rate: 8, apart: true, art(p, f) {
        p.text(`
          ....dddddddd....
          ...daaaaaaaad...
          ..daaaaaaaaaad..
          ..daaaaaaaaaad..
          ..daaaaaaaaaad..
          ..daaaaaaaaaad..
          ..daaaaaaaaaad..
          ..daaoppooaaad..
          ..daaannnaaaad..
          ..9gggggggggg9..`, 0, 3);
        p.rect(6, 7, 3, 3, "n").rect(6, 8, 3, 2, "o").rect(7, 8, 1, 2, "q").px([6, 7, 8][f], 6, "o").px([7, 7, 6][f], 5, "n");
      } },
      scarab: { art: `
        ................
        ................
        ................
        .......jj.......
        FF....jkkj....FF
        EFFG...jj...GFFE
        DEFFG.nppn.GFFED
        .DEFFnpqppnFFED.
        .zzEEnpmmonEEzz.
        ..zzznpommnzzz..
        ....znoomonz....
        ......nmmn......` },
      king: { art: `
        ......onno......
        .....oppppn.....
        ...npEppppEpn...
        ..nEpooppoopEn..
        ..EpEpqqppoEpD..
        ..pEoqpppponEm..
        ..EpD0qpp0nDpD..
        ..pEoppoponnEm..
        ..EpoqpoopnnpD..
        .npEEopmmnnDEpn.
        .EEpEnooonnEpED.
        .ppEpE.EDnEpEpm.
        .EE.pE.pm.Ep.DD.
        .......DD.......` },
    },
  },

  forge: {
    top: {
      fill: (u, v) => (hash2(u, v, 91) < 0.02 ? "1" : "0"),
      lit: "0543210", dim: "043210", block: 16,
    },
    face: face(["5", "4", "2", "0"], (u, y) => {
      const x = u % 16;
      if (x === 15) return "0";
      if (x === 0) return "3";
      if ((x === 2 || x === 12) && (y === 5 || y === 9)) return "5";
      if ((x === 3 || x === 13) && (y === 6 || y === 10)) return "0";
      return y === 4 ? "3" : "2";
    }, ["1", "nnonnoon", "ijjiijij", "h", "0"]),
    post: "431", crack: "0o", symmetric: true,
    rhythm: ".pW>p.t.pC",
    slots: { C: ["smelter"], W: ["bellows", "hammer"], p: ["pipes"], t: ["ladle", "tools", "chain", "vent"] },
    items: {
      hammer: { wide: true, steps: 8, rate: 7, glow: firelight(16, 13, 12, HEAT), art(p, f) {
        // A great hammer that beats a glowing bar
        const y = [5, 6, 5, 4, 3, 2, 2, 2][f];
        for (const x of [5, 24]) p.rect(x - 1, 1, 5, 15, "0").rect(x, 1, 3, 15, "4").rect(x, 1, 1, 15, "5").rect(x + 2, 1, 1, 15, "2").rect(x - 1, 14, 5, 2, "3");
        p.rect(8, 3, 16, 10, "1").rect(4, 1, 25, 2, "3").rect(4, 1, 25, 1, "5").rect(4, 3, 25, 1, "0");
        p.rect(14, 3, 4, y, "5").rect(17, 3, 1, y, "3").rect(10, y, 12, 5, "0").rect(11, y, 10, 4, "4").rect(11, y, 10, 1, "6").rect(11, y + 3, 10, 1, "2").rect(20, y, 1, 4, "3");
        p.rect(9, 12, 14, 1, "5").rect(10, 13, 12, 1, "3").rect(12, 14, 8, 1, "2").rect(9, 15, 14, 1, "4").rect(12, 11, 8, 1, f < 3 ? "q" : "o").rect(12, 11, 1, 1, "n").rect(19, 11, 1, 1, "n");
        if (f === 1 || f === 2) for (const [x, h] of [[9, 9], [22, 9], [8, 11], [23, 11]]) p.px(x + (x < 16 ? 1 - f : f - 1), h - f + 1, "p");
      } },
      smelter: { wide: true, steps: 4, rate: 6, glow: firelight(16, 20, 22, HEAT), art(p, f) {
        // The mouth of the great furnace
        p.poly([[3, 16], [5, 4], [9, 1], [23, 1], [27, 4], [29, 16]], "0").poly([[4, 16], [6, 5], [10, 2], [22, 2], [26, 5], [28, 16]], "3");
        p.poly([[4, 16], [6, 5], [10, 2], [12, 2], [8, 6], [7, 16]], "4").poly([[25, 16], [23, 6], [21, 2], [22, 2], [26, 5], [28, 16]], "2").rect(10, 2, 12, 1, "5");
        p.ellipse(15.5, 13, 8.4, 9, "0").ellipse(15.5, 13.4, 7.4, 8.2, "h");
        flames(p, 9, 14, 14, 10, f, "ijnopq");
        for (const x of [11, 15, 19]) p.rect(x, 5, 1, 10, "0");
        p.rect(8, 9, 15, 1, "0").rect(8, 14, 16, 1, "o").rect(7, 15, 18, 1, "n");
        for (const [x, y] of [[6, 7], [6, 12], [25, 7], [25, 12], [12, 3], [19, 3]]) p.px(x, y, "6").px(x + 1, y + 1, "1");
      } },
      bellows: { wide: true, steps: 4, rate: 12, glow: firelight(7, 9, 10, HEAT), art(p, f) {
        const open = [0, 1, 2, 1][f];
        p.rect(2, 3, 11, 13, "0").rect(3, 4, 9, 12, "3").rect(3, 4, 9, 1, "5").rect(3, 5, 1, 10, "4").rect(4, 6, 7, 9, "0").rect(5, 5, 5, 1, "0");
        flames(p, 5, 14, 5, open === 0 ? 9 : 6, f, "jnoq");
        p.rect(4, 15, 7, 1, "o");
        // Its leather opens and closes, and blows into the fire.
        p.rect(12, 9, 6, 2, "5").rect(12, 10, 6, 1, "3").rect(17, 7, 13, 6, "0");
        for (let x = 18; x < 29; x++) {
          const half = Math.min(4, 1 + Math.floor(((x - 17) * (open + 1.6)) / 9)), fold = x % 3;
          p.rect(x, 10 - half, 1, half * 2, fold === 0 ? "b" : fold === 1 ? "T" : "S").px(x, 9 - half, "e").px(x, 10 + half, "c");
        }
        p.rect(29, 9 - open - 1, 1, 4 + open * 2, "e").rect(30, 8 - open, 1, 2, "d").rect(17, 14, 13, 1, "4").rect(19, 14, 1, 2, "3").rect(27, 14, 1, 2, "3");
      } },
      ladle: { steps: 4, rate: 6, glow: firelight(8, 9, 10, HEAT), art(p, f) {
        // Molten metal that runs from a pipe into the channel
        p.rect(4, 2, 8, 3, "0").rect(5, 2, 6, 2, "4").rect(5, 2, 6, 1, "5").rect(6, 4, 4, 2, "3").rect(6, 5, 4, 1, "0");
        for (let y = 5; y < 13; y++) p.rect(7, y, 2, 1, (y - f + 8) % 4 === 0 ? "q" : "p").px(6, y, "n").px(9, y, "n");
        p.rect(4, 12, 8, 1, "p").rect(5, 11, 6, 1, "o").rect(3, 13, 10, 1, "o").rect(6, 12, 4, 1, "q").px(3 + f * 3, 10 - (f & 1), "p");
      } },
      furnace: { steps: 6, rate: 7, apart: true, art(p, f) {
        p.rect(1, 3, 14, 13, "0").rect(2, 4, 12, 12, "3").rect(2, 4, 12, 1, "4").rect(3, 6, 10, 9, "1").rect(4, 5, 8, 1, "1").rect(4, 7, 8, 8, "h").rect(5, 6, 6, 1, "h");
        const tall = [3, 5, 7, 6, 4, 6, 5, 3];
        for (let i = 0; i < 8; i++) {
          const h = tall[(i + f * 3) % 8] * 0.6 + tall[i] * 0.5;
          p.rect(4 + i, 15 - h, 1, h, "j");
          if (h > 2) p.rect(4 + i, 16 - h, 1, h - 1, "n");
          if (h > 3) p.rect(4 + i, 17.5 - h, 1, h - 2.5, "o");
          if (h > 4) p.rect(4 + i, 14, 1, 1, "q");
        }
        for (const x of [5, 8, 11]) p.rect(x, 6, 1, 9, "0");
        p.rect(2, 15, 12, 1, "o");
      } },
      vent: { steps: 4, rate: 14, apart: true, art(p, f) {
        p.rect(2, 4, 12, 8, "0").rect(3, 5, 10, 6, "h");
        for (let y = 5; y < 11; y += 2) p.rect(3, y, 10, 1, ["j", "n", "o", "n"][(f + (y >> 1)) % 4]);
        for (let y = 6; y < 11; y += 2) p.rect(3, y, 10, 1, "3");
        p.rect(2, 11, 12, 1, "4");
      } },
      pipes: { art: `
        ..TdSc...TdSc...
        ..TdSc...TdSc...
        ..TdSc...TdSc...
        ..TdSc...TdSc...
        .54332..54332...
        .43221..43221...
        ..TdSc...TdSc...
        ..TdSc...TdSc...
        ..TdSc...TdSc...
        ..TdSc...TdSc...
        .54332..54332...
        .43221..43221...
        ..TdSc...TdSc...
        ..TdSc...TdSc...
        ..dSca...dSca...
        ..0000...0000...` },
      tools: { art: `
        ................
        ................
        ................
        ................
        .55555555555554.
        ..1..1...1..11..
        ..d.565..5.5..5.
        ..d.565..5.5..5.
        ..d..d...4.4..4.
        ..d..d....4...4.
        .7665d...4.4.565
        .6554d...4.4.565
        .5443.........4.` },
      chain: { art: `
        ...6.......6....
        ...4.......4....
        ...6.......6....
        ...4.......4....
        ...6.......6....
        ...4......6.6...
        ...6......5.4...
        ...4......4.4...
        ..663......4....
        .6...4..........
        .5...4..........
        .54.44..........
        ..444...........` },
    },
  },

  opera: {
    top: {
      fill: (u, v) => (v % 16 === 15 ? "0" : hash2(u >> 2, v, 101) < 0.08 ? "0" : "a"),
      lit: "apocba", dim: "ancba",
    },
    face: face(["q", "p", "m", "a"], (u, y) => {
      const x = u % 16;
      if (x === 0 || x === 15) return "a";
      if (x === 1 || y === 4) return "c";
      if (x === 3 || x === 12) return y > 5 && y < 11 ? (x === 3 ? "a" : "d") : "b";
      if (y === 6 || y === 10) return x > 3 && x < 12 ? (y === 6 ? "a" : "d") : "b";
      return x > 3 && x < 12 && y > 6 && y < 10 ? "c" : "b";
    }, ["p", "m", "b", "0"]),
    post: "pnb", crack: "0f", symmetric: true,
    rhythm: ".cW>c.m.cC",
    slots: { C: ["fermata"], W: ["stage"], c: ["curtain"], m: ["masks", "mirror", "lights"] },
    items: {
      stage: { wide: true, art: (p) => doubled(p, `
        qqqqqqqqqqqqqqqq
        pppppppppppppppp
        mmmmmmmmmmmmmmmm
        onKLLKLMLKLKJIII
        onKLLKLLKJJI0000
        onKLKKLKJI000000
        onKLKKJJ0000011.
        onKLKJ00000011GG
        onLKJ00000011111
        qqqqqqqqqqqqqqqq
        onjkjjjjpjjjkjjj
        onijkjjppojkjjji
        onijpkjjojjpkjjp
        ooppnppnnppnpppn
        mmmmmmmmmmmmmmmm
        0000000000000000`).rect(9, 7, 1, 1, "0").text(`
          .111..
          1U1U1.
          .1GG1.`, 9, 6).text(`
          ..vv..
          .7777.
          .0770.`, 16, 6).rect(15, 6, 1, 3, "0") },
      fermata: { wide: true, art(p) {
        // The sign of the Maestro, in gold
        p.rect(2, 3, 28, 9, "a").rect(3, 4, 26, 7, "J").rect(3, 4, 26, 1, "I").rect(3, 10, 26, 1, "K");
        for (let x = 5; x < 28; x += 4) p.px(x, 6, "K").px(x + 2, 8, "K");
        p.ellipse(15.5, 11, 8, 8, "m").ellipse(15.5, 10.7, 7.6, 7.7, "o").ellipse(15.3, 10.5, 7, 7.2, "p").ellipse(15.5, 11.2, 5.4, 5.8, "I");
        p.rect(3, 11, 26, 1, "p").rect(2, 12, 28, 4, "b").rect(2, 12, 28, 1, "m").rect(2, 15, 28, 1, "0").rect(7, 10, 17, 1, "I");
        p.rect(15, 7, 2, 4, "o").rect(14, 8, 4, 2, "o").rect(15, 8, 1, 1, "q").rect(16, 9, 2, 1, "n").rect(14, 7, 1, 1, "I").rect(17, 7, 1, 1, "I");
        p.rect(1, 3, 1, 10, "o").rect(30, 3, 1, 10, "n");
      } },
      curtain: { art: `
        qqqqqqqqqqqqqqqq
        pppppppppppppppp
        mmmmmmmmmmmmmmmm
        IJKKLKJIIJKLKKJI
        IJKLLKJIIJKLLKJI
        IJKLLKJIIJKLLKJI
        IJKLMKJIIJKLMKJI
        IJKLMKJIIJKLMKJI
        IJKLMKJIIJKLMKJI
        IJKLMKJIIJKLMKJI
        IJKLLKJIIJKLLKJI
        IJKKLKJIIJKKLKJI
        IJJKKKJIIJJKKKJI
        nopqpponnopqppon
        momomomomomomomo
        IIIIIIIIIIIIIIII` },
      box: { art: `
        qqqqqqqqqqqqqqqq
        pppppppppppppppp
        mmmmmmmmmmmmmmmm
        KKLKJ0000000JKLK
        KLK0000000000JLK
        LJ000000000000KL
        J00000000000000K
        J00000000000000J
        qqqqqqqqqqqqqqqp
        iijkjjiiijjkjjii
        ijjkjjjijjjkjjji
        iijpjjiiijjpjjii
        pponnppponnppnnn
        mmmmmmmmmmmmmmmm
        bbbbbbbbbbbbbbbb
        0000000000000000` },
      masks: { art: `
        ................
        ................
        ................
        .qpppo..........
        qpppppo..76665..
        q00p00o.7666665.
        qpppppo.7006005.
        p0ppp0o.7666665.
        pp000po.7660665.
        .pppoo..7606065.
        ..poo....66665..
        ...n......555...` },
      mirror: { art: `
        ................
        ................
        .......qp.......
        .....qpppoo.....
        ....qoGGHGon....
        ...qoGGHGGGon...
        ...poGHGGFGon...
        ...poHGGFFGon...
        ...poGGFFGFon...
        ....onGFGFnm....
        .....onnnnm.....
        .......om.......` },
      lights: { steps: 3, rate: 9, apart: true, art(p, f) {
        p.text(`
          ...7...7...7....
          ...6...6...6....
          ..qpo.qpo.qpo...
          ...oo..p..on....
          ....oppopon.....
          .......o........
          ......qpo.......
          .....qpppo......`, 0, 6);
        for (const [i, x] of [3, 7, 11].entries()) p.px(x, 4, "p").px(x, 5, "q").px(x + ((f + i) % 3) - 1, 4 + ((f + i) & 1), "o");
      } },
    },
  },

  manor: {
    top: {
      fill: (u, v) => (u % 8 === 7 && hash2(u >> 3, v >> 4, 111) < 0.7 ? "0" : "1"),
      lit: "aSRba1", dim: "aRba1",
    },
    face: face(["S", "R", "a", "W"], (u, y) => {
      // Faded paper with a pattern of leaves
      const x = u % 8, row = (y - 4) % 6, shift = (x + (Math.floor((y - 4) / 6) & 1) * 4) % 8;
      if (row < 5 && FLEUR[row][shift] === "#") return "Y";
      return "X";
    }, ["S", "a", "RbbbbbbR", "Rbbbbbbb", "b", "0"]),
    plain(p, n) {
      // The paper is torn or stained.
      if (n === 1) p.text("..W.WW...\n.WaSSSWW.\nWSSaaaSSZ\nWaaSSSaaZ\n.SSSaaSZ.\n.WZaaZZ..\n...ZZ....", 4, 4);
      if (n === 3) p.text("W\nW\nW\nW\nW", 11, 4).text("W\nW\nW", 6, 4);
    },
    corner: `
      5555555.5
      5.5..5.5.
      55.55.5..
      5.5..5...
      5..55....
      55.5.....
      5.5......
      .5.......
      5........`,
    post: "SRa", crack: "0Z",
    rhythm: ".pcW>.t.p.cp.tcW>.p.",
    slots: { W: ["moon", "family", "relics"], p: ["portrait", "castle", "portrait2"], c: ["candle"], t: ["clock", "trophy", "window"] },
    items: {
      moon: { wide: true, steps: 48, rate: 6, glow: sunlight(7, 25, { table: MOONLIGHT }), art(p, f) {
        // Now and then there is lightning behind the dead tree.
        const flash = f === 20 || f === 22 || f === 23, sky = flash ? "G" : "C";
        p.rect(4, 1, 24, 12, "a").rect(5, 2, 22, 10, "S").rect(6, 3, 20, 8, sky);
        if (!flash) p.ellipse(20, 5.6, 2.6, 2.4, "q").px(21, 5, "p").px(19, 7, "p").rect(7, 4, 5, 1, "D").rect(9, 5, 5, 1, "D").px(8, 7, "G").px(16, 4, "G");
        p.line(10, 10, 11, 5, "0").line(11, 7, 14, 4, "0").line(11, 7, 8, 5, "0").px(13, 5, "0").px(15, 6, "0").rect(6, 10, 20, 1, "0").rect(9, 9, 3, 1, "0").rect(19, 9, 2, 1, "0").rect(23, 8, 1, 2, "0").px(20, 8, "0");
        p.rect(16, 3, 1, 8, "S").rect(6, 7, 20, 1, "R").rect(17, 4, 3, 1, flash ? "7" : "F").px(18, 5, "F");
        const wind = (f >> 3) & 1;
        p.text(`
          NONONO
          NONON.
          NONO..
          INON..
          INO...
          NO.O..
          N..N..`, 5, 2).text(`
          ONONON
          .NONON
          ..NONN
          ..ONNI
          ...ONI
          ..O.ON`, 21 - 0, 2);
        p.px(9 + wind, 7, "N").px(22 - wind, 8, "N");
        p.rect(3, 11, 26, 1, "S").rect(3, 12, 26, 1, "a").rect(3, 1, 26, 1, "c");
      } },
      family: { wide: true, art(p) {
        // Three owners of the house. One of them has been painted over.
        p.rect(3, 2, 26, 11, "a").rect(4, 2, 24, 10, "m").rect(4, 2, 24, 1, "o").rect(4, 2, 1, 10, "n").rect(5, 3, 22, 8, "2").rect(5, 3, 22, 1, "1").rect(15, 2, 2, 1, "p");
        p.text(`
          ..111...........N.N...
          ..111....444....NNN...
          .11111..40404..N656N..
          ..656...44444..N606N..
          .60606..45554..N656N..
          ..656..4444444..PPP...
          .11j11.44444444PPPPP..
          1111111444444.OPPPPPO.`, 5, 3);
        p.line(11, 4, 19, 9, "1").line(12, 9, 19, 4, "1");
      } },
      relics: { wide: true, art(p) {
        p.rect(3, 1, 26, 14, "a").rect(3, 1, 26, 1, "S").rect(4, 2, 1, 12, "R").rect(27, 2, 1, 12, "b");
        books(p, 5, 3, 22, 4, 17, "0");
        books(p, 5, 9, 22, 4, 21, "0");
        p.rect(4, 7, 24, 1, "S").rect(4, 8, 24, 1, "b").rect(4, 13, 24, 1, "S").rect(4, 14, 24, 1, "b");
        p.rect(7, 9, 6, 4, "0").text(".666.\n60605\n66665\n.656.", 7, 9).rect(18, 3, 6, 4, "0").text(".AA.\nABzA\n.zz.\n.cc.", 19, 3);
        p.text("5555555\n5.5.5\n55.5\n5.5\n55\n5", 5, 2);
      } },
      portrait: { steps: 40, rate: 8, apart: true, art(p, f) {
        // Its eyes follow the player, and sometimes they close.
        const look = f > 20 ? 1 : 0, open = f !== 0 && f !== 20;
        crooked(p, `
          mnnnnnnnnm
          n22222222n
          n25122152n
          n25522552n
          n25555552n
          n${["25555552", "2p55p552", "25p55p52"][open ? 1 + look : 0]}n
          n25555552n
          n255k5552n
          n22555522n
          mmmmmmmmmm`, 3, 0.13);
      } },
      portrait2: { art: (p) => crooked(p, `
          mnnnnnnnnm
          n11NNNN11n
          n1NNNNNN1n
          n1NVUUUN1n
          n1N0UU0N1n
          n1NUUUUN1n
          n11UjjU11n
          n1OPPOOO1n
          mmmmmmmmmm`, 3, -0.13) },
      castle: { art: (p) => crooked(p, `
          mnnnnnnnnm
          nCCCCCqqCn
          nCCCCCqqCn
          nC1CCCCCCn
          n111CC1CCn
          n1p11111Cn
          n11p1p111n
          n33333333n
          mmmmmmmmmm`, 3, 0.18) },
      candle: { steps: 3, rate: 10, apart: true, art(p, f) {
        p.ellipse(7, 5, 4, 2.4, "Y").rect(0, 3, SIZE, 1, "W");
        p.text(`
          ......B7B.......
          .......7........
          .......7........
          .......6........
          .....65556......
          .......3........
          .....435........
          .....3..........`, 0, 4);
        p.rect(6 + (f === 1), 3, 1 + (f !== 1), 1, "A").px(7 + (f === 2), 2, "A").px(7, 4, "7");
      } },
      clock: { steps: 4, rate: 15, art(p, f) {
        p.text(`
          ......cSSc......
          ....cSSSSSRa....
          ....SR6776Ra....
          ....S670766a....
          ....S670076a....
          ....SR6776Ra....
          ....cSSSSRba....
          .....S0000a.....
          .....S0000a.....
          .....S0000a.....
          .....S0000a.....
          .....S0000a.....
          .....SRRRba.....
          ....SSSSRRba....
          ....000000000...`, 0, 1);
        const x = [6, 7, 8, 7][f];
        p.rect(7, 8, 1, 2, "Y").px(x, 10, "p").px(x, 11, "o");
      } },
      window: { art: `
        ................
        .....aaaaaa.....
        ....aCCCCCCa....
        ...aCCCCCqqCa...
        ...aCC7CqqCCa...
        ..aSCCCCqqqCCa..
        ..abSSSSCCqqCa..
        ..aCbbbSSSSSCa..
        ..aCCC7CbbbSSS..
        ..aCCCSSSSSbba..
        ..SSSSSbbbbCCa..
        ..abbbCCCCCCCa..
        .SSSSSSSSSSSSSR.` },
      trophy: { art: `
        ................
        ................
        .5...5....5...5.
        .6.5.6....6.5.6.
        ..56.6....6.65..
        ...556....655...
        .....56SS65.....
        ...cSSTddTSSc...
        .....STddSS.....
        .....S0dS0b.....
        ......SSSb......
        ......b00b......
        .......bb.......` },
    },
  },

  tower: {
    top: {
      fill: (u, v) => (hash2(u, v, 121) < 0.006 ? "F" : hash2(u, v, 122) < 0.01 ? "D" : "0"),
      lit: "CGFEDC", dim: "CFEDC", block: 16,
    },
    // The five lines of a stave run around the whole room.
    face: face(["G", "F", "D", "0"], (u, y) => {
      if (y % 2 === 0 && y > 3 && y < 13) return "E";
      return hash2(u, y, 123) < 0.012 ? "F" : "C";
    }, ["D", "C", "0"]),
    plain(p, n, u) {
      const at = Math.floor(hash2(u, n, 124) * 4) + 5;
      p.paste(NOTES[(n + (u >> 4)) % NOTES.length], 4, at - 1);
    },
    post: "GED", crack: "0H",
    rhythm: ".kb.W>b..s.m.b.W>.b.",
    slots: { W: ["moons", "orrery"], b: ["bar"], s: ["star", "comet"], m: ["planet", "moon"], k: ["clef"] },
    items: {
      moons: { wide: true, steps: 16, rate: 14, glow: firelight(16, 15, 13), art(p, f) {
        // A great round window. A cloud passes in front of the moon.
        p.rect(3, 1, 26, 13, "0").rect(4, 1, 24, 13, "o").rect(3, 3, 26, 9, "o").rect(4, 1, 24, 1, "q").rect(4, 13, 24, 1, "n");
        const inside = (x, y) => x > 3 && x < 28 && y > 1 && y < 13 && !((x < 5 || x > 26) && (y < 3 || y > 11));
        for (let y = 2; y < 13; y++) for (let x = 4; x < 28; x++) if (inside(x, y)) p.px(x, y, y < 5 ? "C" : y < 10 ? "D" : "E");
        p.ellipse(18, 7, 4.6, 4.4, "p").ellipse(17.4, 6.4, 3.8, 3.6, "q").px(16, 6, "p").px(19, 5, "p").rect(18, 8, 2, 1, "p").px(15, 8, "o").px(20, 9, "o");
        for (const [i, [x, y]] of [[6, 4], [9, 7], [12, 3], [25, 4], [24, 8], [7, 10]].entries()) p.px(x, y, (f + i * 5) % 16 < 3 ? "7" : (f + i * 5) % 16 < 8 ? "G" : "F");
        const at = f < 8 ? f : 15 - f;
        for (const [x, y, w] of [[2, 11, 9], [4, 10, 5], [13, 11, 13], [16, 10, 6], [18, 9, 3]]) for (let i = 0; i < w; i++) if (inside(x + i + (at >> 1), y)) p.px(x + i + (at >> 1), y, y === 11 ? "F" : "G");
        for (let i = 4; i < 28; i++) if (inside(i, 12)) p.px(i, 12, "F");
      } },
      orrery: { wide: true, steps: 24, rate: 5, art(p, f) {
        // Planets of brass that go around a small sun
        p.rect(2, 3, 28, 10, "0").rect(3, 3, 26, 10, "C").rect(2, 2, 28, 1, "o").rect(2, 13, 28, 1, "n").rect(2, 3, 1, 10, "p").rect(29, 3, 1, 10, "m");
        const orbits = [[5, 1.8, 1, "k"], [8.5, 3, -1, "A"], [12, 4.2, 1, "L"]];
        for (const [rx, ry] of orbits) for (let i = 0; i < 64; i++) p.px(15.5 + Math.cos(i / 10.2) * rx, 8 + Math.sin(i / 10.2) * ry, "m");
        const planet = ([rx, ry, way, ink], i) => {
          const angle = ((way * f) / 24 + i * 0.37) * Math.PI * 2;
          return { x: Math.round(15.5 + Math.cos(angle) * rx), y: Math.round(8 + Math.sin(angle) * ry), front: Math.sin(angle) > 0, ink };
        };
        const planets = orbits.map(planet);
        const show = ({ x, y, ink }) => p.rect(x, y, 2, 2, ink).px(x, y, "7").px(x + 1, y + 1, DARKER[C[ink]]);
        planets.filter(({ front }) => !front).forEach(show);
        p.ellipse(15.5, 7.6, 2.2, 2.2, "o").ellipse(15.5, 7.4, 1.6, 1.6, "p").rect(15, 6, 1, 1, "7").rect(15, 10, 2, 3, "n").rect(13, 12, 6, 1, "o");
        planets.filter(({ front }) => front).forEach(show);
      } },
      clef: { art: `
        ................
        .......qp.......
        ......qp.p......
        ......p..p......
        ......p.po......
        ......ppo.......
        .....ppo........
        ....pp.p........
        ...pp.pppo......
        ...po.pp.po.....
        ...po.p.p.o.....
        ....po.p.po.....
        .....ooopo......
        ........p.......
        .....po.o.......
        ......oo........` },
      bar: { art: `
        ....HGGGGGFE....
        .....FFFFFE.....
        .....qpppo......
        ......GFED......
        ......GFED......
        ......GFED......
        ......GFED......
        ......GFED......
        ......GFED......
        ......GFED......
        ......GFED......
        ......GFED......
        .....qpppo......
        .....GFFFED.....
        ....GFFFFFED....
        ....00000000....` },
      star: { steps: 8, rate: 12, apart: true, art(p, f) {
        const r = [1, 1, 2, 3, 4, 3, 2, 1][f];
        p.line(8 - r, 8, 8 + r, 8, "p").line(8, 8 - r, 8, 8 + r, "p");
        if (r > 2) p.rect(7, 7, 3, 3, "q");
        p.px(8, 8, "7").px(2, 5, f < 4 ? "G" : "E").px(13, 11, f < 4 ? "E" : "G");
      } },
      moon: { art: `
        ................
        ......HGGG......
        ....HGDDDDGF....
        ...HDDDqqDDDF...
        ...GDDqpDDDDF...
        ..GDDqqpDDFDDF..
        ..GDDqqpDDDDDF..
        ..GD7qqppDDpDE..
        ..GDDqqqppppDE..
        ..GDDDqqqppDDE..
        ...FDDDDDDD7E...
        ...FDD7DDDDDE...
        ....FEDDDDEE....
        .....FFEEEE.....` },
      planet: { art: `
        ................
        ................
        ................
        .....MMLL.......
        ....MLLLLK..qp..
        ...MLLLLKLKqpp..
        ...LLLLLLLppo...
        ...LMMLLppoKJ...
        ...LLLpppoKKJ...
        ..qpppooLKKKJ...
        .qpoooKLKKKJ....
        .ppo.KKKKKJ.....
        ......JJJJ......` },
      comet: { steps: 24, rate: 5, apart: true, art(p, f) {
        if (f > 8) return;
        const x = f * 2 - 1, y = 3 + f;
        p.px(x - 3, y - 2, "E").px(x - 2, y - 1, "F").px(x - 1, y - 1, "G").px(x, y, "7").px(x + 1, y, "q");
      } },
    },
  },
};

const AMBER = Image.parse(`
  ................
  ................
  .....cccccc.....
  ....cbbbbbbc....
  ...cbmnnnnmbe...
  ...cbnoooonbe...
  ..cbmnoppponbe..
  ..cbnoppqqpobe..
  ..cbnopqqqpobe..
  ..cbmopppqpnbe..
  ...cbnoppoobe...
  ...cbmnoonmbe...
  ....cbmnombe....
  .....cbnnbe.....
  ......emme......
  .......mm.......`);

const FLEUR = ["...#....", ".#.#.#..", "..###...", "...#....", "..#.#..."];

// Signs for the walls of the tomb
const GLYPHS = [`
  ..dddd
  ..d..d
  ..d..d
  dddddd
  dd.dd.`, `
  .dddd.
  d.EE.d
  ddEEdd
  ..d.d.
  .d...d`, `
  .dd...
  ddd..d
  ..dddd
  ..ddd.
  ..d.d.`, `
  .EEE..
  .E.E..
  .EEE..
  EEEEE.
  ..E...
  ..E...`, `
  .d...d
  d.d.d.
  .......
  .d...d
  d.d.d.`, `
  d.....
  ddddd.
  dd.d.d
  d.d.dd
  .ddddd`, `
  ..jj..
  .jkkj.
  .jkkj.
  ..jj..
  dddddd`, `
  .d.d..
  ..d...
  EddddE
  .dddd.
  EddddE
  ..dd..`].map((art) => Image.parse(art));

// Notes for the walls of the tower
const NOTES = [`
  ...p.
  ...p.
  ...p.
  ...p.
  .qpp.
  qppo.
  .oo..`, `
  ..ppppp.
  ..poooo.
  ..p...p.
  ..p...p.
  qpp.qpp.
  ppo.ppo.`, `
  ...pp.
  ...p.p
  ...p.p
  ...p..
  .qpp..
  qppo..
  .oo...`, `
  ...p.
  ...p.
  ...p.
  ...p.
  .qpp.
  q..o.
  .oo..`].map((art) => Image.parse(art));
