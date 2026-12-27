// Maps: their tiles, the rooms they are split into, and what is in them.
//
// There are two ways to write a map. defineRooms makes a dungeon or a house from rooms
// drawn with characters. defineLand makes a large place, such as the world, with a
// function that paints it (see builder.js).

import { TILE, ROOM_W, ROOM_H, OPPOSITE } from "../core/const.js";
import { G, V, GROUNDS, OVERS, TILE_CHARS, THEMES } from "./tiles.js";

const CHUNK = 16; // gfx/terrain.js keeps drawings of blocks of this many tiles

const maps = new Map();

export function mapIds() {
  return [...maps.keys()];
}

export function hasMap(id) {
  return maps.has(id);
}

/** A fresh copy of a map. Changes to it, such as cut bushes, do not reach the original. */
export function loadMap(id) {
  const definition = maps.get(id);
  if (!definition) throw new Error(`There is no map called ${id}`);
  definition.compiled ??= withExtras(definition.compile());
  return definition.compiled.copy();
}

const extras = new Map(); // by map: lists of objects that others add to it

/**
 * Put more objects into a map that another file makes, such as people and triggers of the story.
 * Each one is like those of the map itself, and its place is one of:
 *   x, y: tiles of the map
 *   room, x, y: tiles of a room
 *   at, dx, dy: the name of a spot, and tiles from there
 */
export function addObjects(mapId, list) {
  if (!extras.has(mapId)) extras.set(mapId, []);
  extras.get(mapId).push(...list);
  const definition = maps.get(mapId);
  if (definition) definition.compiled = null;
}

function withExtras(map) {
  for (const { at, dx = 0, dy = 0, ...object } of extras.get(map.id) ?? []) {
    const from = at ? map.spots[at] : object.room ? map.rooms.find(({ id }) => id === object.room) : { x: 0, y: 0 };
    if (!from) throw new Error(`Map ${map.id}: there is no ${at ? `spot called ${at}` : `room called ${object.room}`} for a ${object.type}`);
    map.objects.push({ ...object, x: from.x + (at ? dx : object.x), y: from.y + (at ? dy : object.y) });
  }
  return map;
}

/** The options of a map, such as its name, without loading its tiles. */
export function mapInfo(id) {
  const definition = maps.get(id);
  if (!definition) throw new Error(`There is no map called ${id}`);
  return definition.options;
}

export function addMap(id, options, compile) {
  if (maps.has(id)) throw new Error(`There are two maps called ${id}`);
  maps.set(id, { options, compile });
}

export class GameMap {
  constructor(id, w, h, options = {}) {
    this.id = id;
    this.w = w; // in tiles
    this.h = h;
    this.options = options;
    this.name = options.name ?? id;
    this.baseTheme = options.theme ?? "cave";
    this.grounds = new Uint8Array(w * h);
    this.overs = new Uint8Array(w * h);
    this.objects = []; // { type, x, y, ... } in tiles. x and y are the tile, or its middle with decimals
    this.rooms = []; // { id, x, y, w, h, ... } in tiles
    this.regions = []; // { id, x, y, w, h, name, theme, music, weather } in tiles. The first one that holds a place wins
    this.spots = {}; // named places: { x, y, dir }
    this.changes = []; // tiles that change once something is true: see World
    this.revisions = new Uint16Array(Math.ceil(w / CHUNK) * Math.ceil(h / CHUNK));
    this.regionGrid = null;
  }

  copy() {
    const copy = new GameMap(this.id, this.w, this.h, this.options);
    copy.grounds.set(this.grounds);
    copy.overs.set(this.overs);
    copy.objects = this.objects.map((object) => ({ ...object }));
    copy.rooms = this.rooms;
    copy.regions = this.regions;
    copy.spots = this.spots;
    copy.changes = this.changes;
    copy.regionGrid = this.regionGrid;
    return copy;
  }

  inside(tx, ty) {
    return tx >= 0 && ty >= 0 && tx < this.w && ty < this.h;
  }

  /** The number of the ground of a tile. Outside of the map, that of its closest tile. */
  ground(tx, ty) {
    tx = tx < 0 ? 0 : tx >= this.w ? this.w - 1 : tx;
    ty = ty < 0 ? 0 : ty >= this.h ? this.h - 1 : ty;
    return this.grounds[ty * this.w + tx];
  }

  over(tx, ty) {
    tx = tx < 0 ? 0 : tx >= this.w ? this.w - 1 : tx;
    ty = ty < 0 ? 0 : ty >= this.h ? this.h - 1 : ty;
    return this.overs[ty * this.w + tx];
  }

  groundTile(tx, ty) {
    return GROUNDS[this.ground(tx, ty)];
  }

  overTile(tx, ty) {
    return OVERS[this.over(tx, ty)];
  }

  /** Change a tile. ground and over are numbers of G and V, and are optional. */
  set(tx, ty, { ground, over }) {
    if (!this.inside(tx, ty)) return;
    const at = ty * this.w + tx;
    if (ground !== undefined) this.grounds[at] = ground;
    if (over !== undefined) this.overs[at] = over;
    // Its neighbours can look different too.
    for (const y of [ty - 1, ty + 1]) for (const x of [tx - 1, tx + 1]) if (this.inside(x, y)) this.revisions[this.chunk(x, y)]++;
    this.revisions[this.chunk(tx, ty)]++;
  }

  chunk(tx, ty) {
    return Math.floor(ty / CHUNK) * Math.ceil(this.w / CHUNK) + Math.floor(tx / CHUNK);
  }

  region(tx, ty) {
    tx = Math.floor(tx);
    ty = Math.floor(ty);
    if (this.regionGrid && this.inside(tx, ty)) return this.regions[this.regionGrid[ty * this.w + tx]] ?? null;
    return this.regions.find(({ x, y, w, h }) => tx >= x && ty >= y && tx < x + w && ty < y + h) ?? null;
  }

  theme(tx, ty) {
    return this.regions.length ? this.region(tx, ty)?.theme ?? this.baseTheme : this.baseTheme;
  }

  room(tx, ty) {
    return this.rooms.find(({ x, y, w, h }) => tx >= x && ty >= y && tx < x + w && ty < y + h) ?? null;
  }
}

/**
 * Add a map made of rooms.
 *
 * @param {object} options
 *   id, name, theme, music, dark (0 to 1, how dark it is without lamps), dungeon (true for
 *   the ones with keys and a map), and floor (a ground name for ".", the one of the theme by default)
 *   rooms: { name: room }. Each room has:
 *     at: [column, row] in the grid of rooms, where each one is 20 x 10 tiles
 *     size: [columns, rows] for larger rooms, [1, 1] by default
 *     tiles: text with a character per tile. Symbols and capital letters are the tiles of
 *       tiles.js. Small letters and digits are the objects of the legend
 *     legend: { a: { type: "mumble" }, b: { type: "chest", item: "key", ground: "path" } }
 *       An object stands on the usual floor, or on the ground given by "ground" or "over"
 *     objects: more objects, with x and y in tiles of the room
 *     exits: { n: "open", e: "key", s: "shut", w: "crack" }. The sides that lead to the next
 *       room, whose own exit must be there too. The opening is cut into the wall. Kinds:
 *         open, key, boss, shut (opens with logic), crack (a drum opens it), oneway
 *         (can only be left this way), or { kind, at, flag }, where at is the tile of the
 *         opening from the left or the top, for rooms larger than one screen
 *     logic: see world/logic.js
 *     name, music, dark, safe: options of the room
 *   spots: { name: [room, x, y, dir] }: places to arrive at
 *   changes: tiles that change once something is true: see World in world.js
 *   legend: objects that every room can use
 */
export function defineRooms(options) {
  addMap(options.id, options, () => compileRooms(options));
}

function compileRooms(options) {
  const { id, rooms } = options;
  const fail = (room, text) => { throw new Error(`Map ${id}, room ${room}: ${text}`); };
  const cells = Object.values(rooms).map(({ at, size = [1, 1] }) => [at[0] + size[0], at[1] + size[1]]);
  const map = new GameMap(id, Math.max(...cells.map((cell) => cell[0])) * ROOM_W, Math.max(...cells.map((cell) => cell[1])) * ROOM_H, options);
  const theme = THEMES[map.baseTheme];
  if (!theme) throw new Error(`Map ${id}: there is no theme called ${map.baseTheme}`);
  const floor = options.floor ? G[options.floor] : theme.floor;
  map.grounds.fill(G.void);
  map.overs.fill(V.wall);

  for (const [name, room] of Object.entries(rooms)) {
    const [columns, rows] = room.size ?? [1, 1];
    const area = { ...room, id: name, x: room.at[0] * ROOM_W, y: room.at[1] * ROOM_H, w: columns * ROOM_W, h: rows * ROOM_H };
    delete area.tiles;
    delete area.objects;
    if (map.rooms.some((other) => area.x < other.x + other.w && other.x < area.x + area.w && area.y < other.y + other.h && other.y < area.y + area.h)) {
      fail(name, "it lies over another room");
    }
    map.rooms.push(area);
    const lines = room.tiles.split("\n").map((line) => line.trim()).filter((line) => line);
    if (lines.length !== area.h) fail(name, `it has ${lines.length} rows of tiles, and needs ${area.h}`);
    lines.forEach((line, y) => {
      if (line.length !== area.w) fail(name, `row ${y + 1} has ${line.length} tiles, and needs ${area.w}: ${line}`);
      [...line].forEach((char, x) => {
        const at = (area.y + y) * map.w + area.x + x;
        map.grounds[at] = floor;
        map.overs[at] = V.none;
        const tile = TILE_CHARS[char];
        if (tile) {
          (tile[0] === "ground" ? map.grounds : map.overs)[at] = tile[1];
          return;
        }
        const object = room.legend?.[char] ?? options.legend?.[char];
        if (!object) fail(name, `"${char}" in row ${y + 1} is not a tile and is not in the legend`);
        const { ground, over, ...rest } = object;
        if (ground) map.grounds[at] = G[ground] ?? fail(name, `there is no ground called ${ground}`);
        if (over) map.overs[at] = V[over] ?? fail(name, `there is nothing called ${over} to put on the ground`);
        if (rest.type) map.objects.push({ ...rest, room: name, x: area.x + x, y: area.y + y });
      });
    });
    for (const object of room.objects ?? []) map.objects.push({ ...object, room: name, x: area.x + object.x, y: area.y + object.y });
  }

  for (const room of map.rooms) cutExits(map, room, floor, fail);
  for (const [name, [room, x, y, dir = "down"]] of Object.entries(options.spots ?? {})) {
    const area = map.rooms.find((other) => other.id === room);
    if (!area) throw new Error(`Map ${id}: the spot ${name} is in a room called ${room}, which does not exist`);
    map.spots[name] = { x: area.x + x, y: area.y + y, dir };
  }
  return map;
}

/** Cut the openings of a room into its walls, and put doors in them. */
function cutExits(map, room, floor, fail) {
  for (const exit of listExits(room)) {
    const { side, kind, at } = exit;
    // The first tile outside of the room, at the opening.
    const [ox, oy] = side === "n" ? [at, -1] : side === "s" ? [at, room.h] : side === "w" ? [-1, at] : [room.w, at];
    const next = map.room(room.x + ox, room.y + oy);
    if (!next) fail(room.id, `its exit ${side} leads nowhere`);
    const back = listExits(next).find((other) => other.side === OPPOSITE[side] && samePlace(room, exit, next, other));
    if (!back) fail(room.id, `its exit ${side} leads to ${next.id}, which has no exit back`);

    const across = side === "n" || side === "s";
    for (let i = 0; i < 2; i++) {
      const tx = room.x + (across ? at + i : side === "w" ? 0 : room.w - 1);
      const ty = room.y + (across ? (side === "n" ? 0 : room.h - 1) : at + i);
      map.grounds[ty * map.w + tx] = floor;
      map.overs[ty * map.w + tx] = V.none;
    }
    if (kind === "open") continue;
    map.objects.push({
      type: "door", kind, side, room: room.id, id: exit.id ?? side,
      // The two sides of a door open together.
      flag: exit.flag ?? back.flag ?? `door:${map.id}:${[room.id, next.id].sort().join("-")}`,
      x: room.x + (across ? at + 0.5 : side === "w" ? 0 : room.w - 1),
      y: room.y + (across ? (side === "n" ? 0 : room.h - 1) : at + 0.5),
    });
  }
}

/** The exits of a room as { side, kind, at }, with their default place in the middle. */
export function listExits(room) {
  const exits = [];
  for (const [key, value] of Object.entries(room.exits ?? {})) {
    const side = key[0]; // "n", or "n2" for a second one on the same side
    const exit = typeof value === "string" ? { kind: value } : { kind: "open", ...value };
    exits.push({ ...exit, side, at: exit.at ?? (side === "n" || side === "s" ? 9 : 4) });
  }
  return exits;
}

function samePlace(room, exit, next, other) {
  return exit.side === "n" || exit.side === "s" ? room.x + exit.at === next.x + other.at : room.y + exit.at === next.y + other.at;
}

/** The middle of a tile, in pixels. */
export const center = (tile) => (tile + 0.5) * TILE;
