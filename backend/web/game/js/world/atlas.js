// The maps on paper: small pictures of the world and of dungeons, and where bells, dungeons and
// the player are on them. The menu and the melody of Homecoming draw with this.

import { hash2 } from "../core/rng.js";
import { C } from "../gfx/palette.js";
import { Image } from "../gfx/image.js";
import { ITEMS } from "../data/items.js";
import { OVERS, THEMES } from "./tiles.js";
import { PROPS } from "./props.js";
import { hasMap, listExits, loadMap, mapIds, mapInfo } from "./map.js";
import { check, SQUARE } from "./progress.js";

export const WORLD = "world";

// Colours. Each thing has three tones, from dark to light, and some regions have their own.

const FLOORS = {
  meadow: "uvw", wood: "stu", coast: "89g", mire: "XYZ", highland: "vwZ", frost: "H77", dune: "e99", cinder: "233", city: "556",
  house: "cde", shop: "cde", cave: "344", oak: "bcd", tide: "yzz", mill: "cdd", cathedral: "FGG", tomb: "889", forge: "233",
  opera: "JKK", manor: "233", tower: "CDD",
};
const GRASS = { ...FLOORS, coast: "uvw", dune: "YZZ", city: "uvw" };
const GROUND_TONES = {
  void: "000", path: "e8f", sand: "89g", snow: "H77", ice: "FGH", ash: "233", mud: "RRS", shallow: "zAA", water: "DEE", lava: "jno",
  pit: "001", cobble: "556", plaza: "667", wood: "cde", carpet: "ijj", soil: "bcd", bridge_h: "cde", bridge_v: "cde", stairs: "566",
  grate: "234", belt_n: "345", belt_s: "345", belt_w: "345", belt_e: "345", frozen: "FGH", crust: "233", quicksand: "d88", spikes: "345",
};
const PATHS = { frost: "567", cinder: "344", mire: "cdd", city: "667", dune: "8fg" };
const WATERS = { mire: "xyy", frost: "EFF", cinder: "CDD" };
const CLIFFS = { meadow: "cde", wood: "bcd", coast: "cd8", mire: "WWX", highland: "456", frost: "456", dune: "mde", cinder: "011", city: "345" };
const WALLS = { house: "abb", shop: "abb", oak: "aab", tide: "xxy", cathedral: "DDE", tomb: "cdd", forge: "0hi", opera: "0II", manor: "011", tower: "00C", mill: "bbc", cave: "122" };
const TREES = { meadow: "stu", wood: "rst", mire: "1WX", frost: "s67", highland: "stu", cinder: "ab2", dune: "tuv", coast: "stu", city: "stu" };
const OVER_TONES = {
  pine: "rst", palm: "tuv", deadtree: "bb3", bush: "stu", boulder: "345", rock: "234", hedge: "stu", fence: "cde", cactus: "tuu", grave: "345",
  pillar: "456", crate: "cde", stump: "cde", mushroom: "jkl", web: "566", thorns: "NOO", post: "cde", ledge: "cd8", reeds: "tuu", lily: "uvv",
  blackice: "CCD", table: "cde", shelf: "bcd", rubble: "344",
};
const ROOFS = { meadow: "ijk", wood: "NOP", coast: "yzA", mire: "JKL", highland: "mno", frost: "DEF", dune: "mno", cinder: "hij", city: "DEF" };

const tallOvers = new Set(OVERS.filter((tile) => tile.tall).map((tile) => tile.id));

/** The colour of a part of a tile. fx and fy go from 0 to 1 within the tile. */
function colourAt(map, tx, ty, fx, fy, flat) {
  const ground = map.groundTile(tx, ty), over = map.overTile(tx, ty), theme = map.theme(tx, ty);
  const grain = hash2(tx * 4 + Math.floor(fx * 4), ty * 4 + Math.floor(fy * 4), 5);
  const same = (dx, dy) => map.over(tx + dx, ty + dy) === over.id;
  if (over.name === "wall" || over.name === "crack") {
    const tones = WALLS[theme] ?? "122";
    return tones[!same(0, 1) ? 0 : !same(0, -1) || !same(-1, 0) ? 2 : 1];
  }
  if (over.name === "cliff") return (CLIFFS[theme] ?? "345")[!same(0, 1) ? 0 : !same(0, -1) || !same(-1, 0) ? 2 : 1];
  if (over.name === "flower" && grain > 0.55) return "PpM7"[Math.floor(hash2(tx, ty, 3) * 4)];
  if (over.name === "tallgrass") return (GRASS[theme] ?? "stu")[0];
  const tones = over.name === "tree" ? TREES[theme] ?? "stu" : over.name === "pine" && theme === "frost" ? "s67" : OVER_TONES[over.name];
  if (tones) {
    // Tall things are lit from the top left, also as a group.
    if (!flat) return tones[fx + fy < 0.4 ? 2 : fx + fy > 0.9 ? 0 : 1];
    if (!tallOvers.has(over.id)) return tones[1];
    return tones[!same(0, 1) ? 0 : !same(0, -1) ? 2 : (tx + ty) & 1 ? 1 : grain > 0.5 ? 2 : 0];
  }
  if (ground.name === "water" || ground.name === "lava") {
    const shore = map.ground(tx, ty - 1) !== ground.id && fy < 0.5;
    const water = ground.name === "water" ? WATERS[theme] ?? GROUND_TONES.water : GROUND_TONES.lava;
    return shore ? (ground.name === "water" ? "F" : "p") : water[grain > 0.93 ? 2 : grain < 0.12 ? 0 : 1];
  }
  const floor = ground.name === "floor" || ground.name === "floor2" ? FLOORS[theme] : ground.name === "grass" ? GRASS[theme]
    : ground.name === "path" ? PATHS[theme] ?? GROUND_TONES.path : GROUND_TONES[ground.name];
  const rough = THEMES[theme]?.outdoors ? 0.1 : 0.03;
  return (floor ?? "345")[ground.name === "floor2" ? 0 : grain > 1 - rough ? 2 : grain < rough ? 0 : 1];
}

/** Paint a part of a map, with zoom pixels for each tile. */
function paint(map, zoom, x0 = 0, y0 = 0, w = map.w, h = map.h) {
  const image = new Image(w * zoom, h * zoom);
  for (let y = 0; y < image.h; y++) {
    for (let x = 0; x < image.w; x++) {
      const tx = Math.floor(x / zoom), ty = Math.floor(y / zoom);
      image.data[y * image.w + x] = C[colourAt(map, x0 + tx, y0 + ty, x / zoom - tx, y / zoom - ty, zoom === 1)];
    }
  }
  return image;
}

/** Houses, towers and other large things, as small roofs. */
function paintProps(map, image, zoom) {
  for (const { type, prop: name, x, y } of map.objects) {
    const prop = type === "prop" ? PROPS[name] : null;
    if (!prop || prop.w * prop.h < 3) continue;
    const theme = map.theme(x, y), door = prop.solid?.findIndex((line) => line.includes("D")) ?? -1;
    const [dark, mid, light] = ROOFS[theme] ?? "ijk";
    const put = (px, py, char) => image.set(px, py, C[char]);
    const left = x * zoom, right = (x + prop.w) * zoom, top = (y - (door >= 0 ? 1 : 0)) * zoom, bottom = (y + prop.h) * zoom;
    for (let py = top; py < bottom; py++) {
      for (let px = left; px < right; px++) {
        const tile = prop.solid?.[Math.floor(py / zoom) - y]?.[Math.floor(px / zoom) - x];
        if (tile === "." || (!tile && py >= y * zoom && prop.solid)) continue;
        if (door < 0) put(px, py, px === left || py === top ? "6" : py === bottom - 1 ? "3" : "5");
        else if (py >= bottom - zoom) put(px, py, tile === "D" ? "a" : px === right - 1 ? "8" : "g");
        else put(px, py, py === top ? light : py === bottom - zoom - 1 || px === right - 1 ? dark : mid);
      }
    }
  }
}

const pictures = new Map(); // of the whole world, by zoom

/** The whole world as a picture, with zoom pixels for each tile. */
export function worldPicture(zoom = 1) {
  if (!pictures.has(zoom)) {
    const map = loadMap(WORLD);
    const image = paint(map, zoom);
    paintProps(map, image, zoom);
    pictures.set(zoom, image);
  }
  return pictures.get(zoom);
}

/** Smooth random numbers from 0 to 1, for edges of torn paper. */
function smooth(x, y, size, salt) {
  const gx = Math.floor(x / size), gy = Math.floor(y / size), u = x / size - gx, v = y / size - gy;
  const top = hash2(gx, gy, salt) * (1 - u) + hash2(gx + 1, gy, salt) * u;
  return top * (1 - v) + (hash2(gx, gy + 1, salt) * (1 - u) + hash2(gx + 1, gy + 1, salt) * u) * v;
}

export const isSeen = (state, tx, ty) => Boolean(state.visited.squares?.[`${Math.floor(tx / SQUARE)},${Math.floor(ty / SQUARE)}`]);

const views = new Map(); // the last picture for each zoom

/**
 * The world as the player knows it: what was seen in colour, and parchment for the rest.
 * Returns { image, clouds: [[x, y, kind]] }, where the clouds lie over the unknown parts.
 */
export function mapView(state, zoom = 1) {
  const known = Object.keys(state.visited.squares ?? {}).sort().join(" ");
  const last = views.get(zoom);
  if (last?.known === known) return last;
  const world = worldPicture(zoom), { w, h } = world;
  const seen = (x, y) => {
    const dx = (smooth(x / zoom, y / zoom, 4, 1) - 0.5) * 5, dy = (smooth(x / zoom, y / zoom, 4, 2) - 0.5) * 5;
    return isSeen(state, Math.min(w / zoom - 1, Math.max(0, x / zoom + dx)), Math.min(h / zoom - 1, Math.max(0, y / zoom + dy)));
  };
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) mask[y * w + x] = seen(x, y) ? 1 : 0;
  const image = new Image(w, h);
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : mask[y * w + x]);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const near = at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1);
      const stain = smooth(x / zoom, y / zoom, 22, 7), grain = hash2(x, y, 8);
      if (at(x, y)) image.data[y * w + x] = at(x - 1, y) === 0 || at(x, y - 1) === 0 || at(x + 1, y) === 0 || at(x, y + 1) === 0 ? C.c : world.data[y * w + x];
      else image.data[y * w + x] = near > 0 ? C["8"] : stain + grain * 0.24 > 0.78 ? C["9"] : grain > 0.985 ? C["9"] : C.g;
    }
  }
  const clouds = [];
  for (let y = 0; y < h / zoom / SQUARE - 1; y += 2) {
    for (let x = 0; x < w / zoom / SQUARE - 2; x += 3) {
      const free = [0, 1, 2].every((i) => [0, 1].every((j) => !isSeen(state, (x + i) * SQUARE, (y + j) * SQUARE)));
      if (free && hash2(x, y, 31) < 0.62) {
        clouds.push([(x + 0.7 + hash2(x, y, 32) * 1.4) * SQUARE * zoom, (y + 0.7 + hash2(x, y, 33) * 0.8) * SQUARE * zoom, Math.floor(hash2(x, y, 34) * 3)]);
      }
    }
  }
  const view = { known, image, clouds };
  views.set(zoom, view);
  return view;
}

// Places

let bells = null, doors = null;

/** Every way from the world into another map, as { to, x, y }. */
function listDoors() {
  doors ??= hasMap(WORLD) ? loadMap(WORLD).objects.filter((object) => object.to && object.to !== WORLD && ["doorway", "warp"].includes(object.type))
    .map(({ to, x, y, w = 1 }) => ({ to, x: x + (w - 1) / 2, y })) : [];
  return doors;
}

/** Where a map is on the world, as a tile. null if there is no way in from the world. */
export function mapPlace(id) {
  return listDoors().find((door) => door.to === id) ?? null;
}

/** Where the player is on the world, as a tile, also from inside of a house. null if nobody knows. */
export function playerPlace(world) {
  return world.map.id === WORLD ? { x: world.player.tx, y: world.player.ty } : mapPlace(world.map.id);
}

/** The dungeons with a way in from the world: { id, name, x, y }. */
export function listDungeons() {
  const found = new Map();
  for (const { to, x, y } of listDoors()) {
    if (hasMap(to) && mapInfo(to).dungeon && !found.has(to)) found.set(to, { id: to, name: mapInfo(to).name, x, y });
  }
  return [...found.values()];
}

/**
 * Every bell shrine of the game: { bell, name, map, x, y, dir, place }. x, y and dir are where
 * Homecoming puts the player, and place is the tile of the world where the bell is drawn.
 */
export function listBells() {
  if (bells) return bells;
  bells = [];
  for (const id of mapIds()) {
    const map = loadMap(id);
    for (const { type, bell, name, x, y } of map.objects) {
      if (type !== "shrine" || !bell) continue;
      const tx = Math.floor(x), ty = Math.floor(y);
      const free = ([dx, dy]) => {
        const ground = map.groundTile(tx + dx, ty + dy);
        return map.inside(tx + dx, ty + dy) && !ground.solid && !ground.deep && !ground.fall && !ground.burn && !map.overTile(tx + dx, ty + dy).solid;
      };
      const [dx, dy] = [[0, 2], [0, 1], [2, 1], [-2, 1], [2, 0], [-2, 0], [0, -1]].find(free) ?? [0, 2];
      bells.push({
        bell, name: name ?? map.region(tx, ty)?.name ?? map.name, map: id, x: tx + dx, y: ty + dy,
        dir: dy > 0 ? "up" : dx < 0 ? "right" : dx > 0 ? "left" : "down", place: id === WORLD ? { x: tx, y: ty } : mapPlace(id),
      });
    }
  }
  return bells;
}

/** The bells that the player has rung, in the order of the world: from the west to the east. */
export function rungBells(state) {
  return listBells().filter(({ bell }) => state.bells.includes(bell)).sort((a, b) => (a.place?.x ?? 999) - (b.place?.x ?? 999));
}

/** How many bells there are on the world. */
export const bellCount = (state) => Math.max(state.bells.length, listBells().filter(({ map }) => map === WORLD).length);

/** The regions that the player has visited, with their place on the world. */
export function seenRegions(state) {
  return hasMap(WORLD) ? (mapInfo(WORLD).regions ?? []).filter(({ id }) => state.visited.regions?.includes(id)) : [];
}

// Dungeons

const roomPictures = new Map();

/** A room as a small picture, with zoom pixels for each tile. */
export function roomPicture(map, room, zoom = 1) {
  const key = `${map.id}:${room.id}:${zoom}`;
  if (!roomPictures.has(key)) roomPictures.set(key, paint(loadMap(map.id), zoom, room.x, room.y, room.w, room.h));
  return roomPictures.get(key);
}

/** The exits of a room that the player may know: { side, kind, at, open }. Weak walls stay a secret until they are open. */
export function knownExits(map, room, state) {
  return listExits(room).map((exit) => {
    const door = map.objects.find((object) => object.type === "door" && object.room === room.id && object.side === exit.side && object.id === (exit.id ?? exit.side));
    return { ...exit, open: exit.kind === "open" || exit.kind === "oneway" || Boolean(door && state.flags[door.flag]) };
  }).filter(({ kind, open }) => kind !== "crack" || open);
}

/** The chests that are still closed: { x, y, big } in tiles of the map. */
export function closedChests(world, map = world.map) {
  return map.objects.filter((object) => object.type === "chest" && object.item)
    .filter(({ flag, x, y }) => !world.state.flags[flag ?? `chest:${map.id}:${Math.floor(x)},${Math.floor(y)}`])
    .map(({ x, y, big, item }) => ({ x, y, big: big ?? ITEMS[item.split(":")[0]]?.kind === "bosskey" }));
}

/** The room of the guardian: the one whose fight gives a Voice, or else the one behind the great door. */
export function guardianRoom(map) {
  const guardian = map.objects.find(({ reward }) => reward && [reward].flat().some((item) => /^(voice_|heart_full)/.test(item)));
  if (guardian) return map.room(Math.floor(guardian.x), Math.floor(guardian.y));
  const behind = map.rooms.filter((room) => listExits(room).some(({ kind }) => kind === "boss"));
  return behind.sort((a, b) => listExits(a).length - listExits(b).length)[0] ?? null;
}

/** Whether a guardian has not been freed yet. */
export function guardianWaits(world, map = world.map) {
  const guardian = map.objects.find(({ reward, when }) => reward && when && [reward].flat().some((item) => /^(voice_|heart_full)/.test(item)));
  return guardian ? check(world, guardian.when) : false;
}
