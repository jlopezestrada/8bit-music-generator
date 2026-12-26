// Paints large maps with code. A map is split into regions, and each one has a function that
// paints it with a Builder, in tiles counted from the region's own left top corner.

import { Rng, hash2 } from "../core/rng.js";
import { G, V, GROUNDS, OVERS, TILE_CHARS, THEMES } from "./tiles.js";
import { GameMap, addMap } from "./map.js";
import { PROPS } from "./props.js";

/**
 * Add a map made of regions.
 * @param {object} options id, name, w, h, theme, music, outdoors, dungeonId... and
 *   regions: [{ id, name, x, y, w, h, theme, music, duskMusic, weather, tint, seal, paint(b) }]
 *   gates: [{ id, x, y, w, h }] in tiles of the map: openings that seal() leaves free
 */
export function defineLand(options) {
  addMap(options.id, options, () => {
    const map = new GameMap(options.id, options.w, options.h, options);
    map.regions = options.regions;
    map.regionGrid = new Uint8Array(options.w * options.h);
    options.regions.forEach((region, i) => {
      for (let y = region.y; y < region.y + region.h; y++) for (let x = region.x; x < region.x + region.w; x++) map.regionGrid[y * map.w + x] = i;
    });
    for (const region of options.regions) {
      const builder = new Builder(map, region, options.gates ?? []);
      builder.fill(0, 0, region.w, region.h, GROUNDS[THEMES[region.theme].floor].name);
      region.paint?.(builder);
    }
    return map;
  });
}

export class Builder {
  constructor(map, region, gates = []) {
    this.map = map;
    this.region = region;
    this.gates = gates;
    this.x0 = region.x;
    this.y0 = region.y;
    this.w = region.w;
    this.h = region.h;
    this.rng = new Rng(region.x * 1000 + region.y + 7);
  }

  // Tiles. A tile is the name of a ground or of something on it ("water", "tree"), a character of
  // tiles.js, or { ground, over } with names. A ground clears what was on it.

  #parse(tile) {
    if (typeof tile === "object") return { ground: tile.ground === undefined ? undefined : G[tile.ground], over: tile.over === undefined ? undefined : V[tile.over] };
    if (tile in G) return { ground: G[tile], over: V.none };
    if (tile in V) return { over: V[tile] };
    const found = TILE_CHARS[tile];
    if (!found) throw new Error(`${this.region.id}: there is no tile called ${tile}`);
    return found[0] === "ground" ? { ground: found[1], over: V.none } : { over: found[1] };
  }

  /** Put a tile. Places outside of the region are ignored. */
  set(x, y, tile) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this;
    const { ground, over } = this.#parse(tile);
    const at = (this.y0 + y) * this.map.w + this.x0 + x;
    if (ground !== undefined) this.map.grounds[at] = ground;
    if (over !== undefined) this.map.overs[at] = over;
    return this;
  }

  /** The names of what is on a tile: { ground, over }. */
  get(x, y) {
    return { ground: GROUNDS[this.map.ground(this.x0 + x, this.y0 + y)].name, over: OVERS[this.map.over(this.x0 + x, this.y0 + y)].name };
  }

  /** Whether somebody could stand on a tile. */
  isFree(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return false;
    const ground = GROUNDS[this.map.ground(this.x0 + x, this.y0 + y)], over = OVERS[this.map.over(this.x0 + x, this.y0 + y)];
    return !over.solid && !ground.solid && !ground.deep && !ground.fall && !ground.burn && !this.#taken(x, y);
  }

  /** Whether an object or a building is on a tile. */
  #taken(x, y) {
    const tx = this.x0 + x, ty = this.y0 + y;
    return this.map.objects.some((object) => {
      if (object.type !== "prop") return Math.round(object.x) === tx && Math.round(object.y) === ty;
      const prop = PROPS[object.prop];
      return prop && tx >= object.x && ty >= object.y && tx < object.x + prop.w && ty <= object.y + prop.h;
    });
  }

  fill(x, y, w, h, tile) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, tile);
    return this;
  }

  /** The edge of a rectangle. */
  frame(x, y, w, h, tile) {
    return this.fill(x, y, w, 1, tile).fill(x, y + h - 1, w, 1, tile).fill(x, y, 1, h, tile).fill(x + w - 1, y, 1, h, tile);
  }

  /** Take away what stands on the ground. */
  clear(x, y, w, h) {
    return this.fill(x, y, w, h, "none");
  }

  /** An ellipse. rough, from 0 to 1, makes its edge uneven, like that of a lake. */
  blob(cx, cy, rx, ry, tile, rough = 0.25) {
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) {
      for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
        const angle = Math.atan2(y - cy, x - cx);
        const bumps = Math.sin(angle * 3 + cx) * 0.5 + Math.sin(angle * 5 + cy) * 0.3 + Math.sin(angle * 2 - cx) * 0.4;
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 + bumps * rough) this.set(x, y, tile);
      }
    }
    return this;
  }

  /** A filled polygon, from a list of [x, y]. */
  area(points, tile) {
    const ys = points.map((point) => point[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const cuts = [];
      points.forEach(([x0, y0], i) => {
        const [x1, y1] = points[(i + 1) % points.length];
        if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) cuts.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
      });
      cuts.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i += 2) for (let x = Math.round(cuts[i]); x <= Math.round(cuts[i + 1]); x++) this.set(x, y, tile);
    }
    return this;
  }

  /**
   * A line through some points, such as a road or a river. width is in tiles. winding, from 0
   * to 1, bends it a little.
   */
  path(points, tile, width = 2, winding = 0) {
    for (let i = 0; i + 1 < points.length; i++) {
      const [x0, y0] = points[i], [x1, y1] = points[i + 1];
      const steps = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2) || 1;
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        const bend = Math.sin(t * Math.PI * 2 + i) * Math.sin(t * Math.PI) * winding * 3;
        const long = Math.hypot(x1 - x0, y1 - y0) || 1;
        const x = x0 + (x1 - x0) * t - ((y1 - y0) / long) * bend, y = y0 + (y1 - y0) * t + ((x1 - x0) / long) * bend;
        const from = -Math.floor((width - 1) / 2);
        for (let j = 0; j < width; j++) for (let m = 0; m < width; m++) this.set(Math.round(x) + from + m, Math.round(y) + from + j, tile);
      }
    }
    return this;
  }

  /** Put a tile on some free places of an area. chance is from 0 to 1, and on is the ground it needs. */
  scatter(x, y, w, h, tile, chance, { on = null, salt = 0 } = {}) {
    for (let j = y; j < y + h; j++) {
      for (let i = x; i < x + w; i++) {
        const { ground, over } = i >= 0 && j >= 0 && i < this.w && j < this.h ? this.get(i, j) : {};
        if (over !== "none" || (on && ground !== on) || (!on && ["path", "bridge_h", "bridge_v", "water", "stairs"].includes(ground))) continue;
        if (hash2(this.x0 + i, this.y0 + j, salt + 17) < chance && !this.#taken(i, j)) this.set(i, j, tile);
      }
    }
    return this;
  }

  /** Fill an area with trees, but leave roads, water and buildings as they are. holes is the share of gaps. */
  forest(x, y, w, h, tile = "tree", holes = 0) {
    return this.scatter(x, y, w, h, tile, 1 - holes, { salt: 5 });
  }

  /**
   * High ground: a cliff around an area, whose inside can be walked. stairs is a list of
   * [x, y, width] of places on its south edge where stairs go up.
   */
  plateau(x, y, w, h, { ground = null, stairs = [] } = {}) {
    if (ground) this.fill(x, y, w, h, ground);
    else this.clear(x, y, w, h);
    this.fill(x, y, w, 1, "cliff").fill(x, y, 1, h, "cliff").fill(x + w - 1, y, 1, h, "cliff").fill(x, y + h - 2, w, 2, "cliff");
    for (const [sx, sy, width = 2] of stairs) this.fill(sx, sy, width, 2, "stairs");
    return this;
  }

  /**
   * Draw with characters: those of tiles.js, and those of a legend for objects, as in
   * defineRooms. A space leaves the tile as it is.
   */
  rows(x, y, text, legend = {}) {
    const lines = text.replace(/^\n/, "").replace(/\n\s*$/, "").split("\n");
    const indent = Math.min(...lines.filter((line) => line.trim()).map((line) => line.length - line.trimStart().length));
    lines.forEach((line, j) => {
      [...line.slice(indent)].forEach((char, i) => {
        if (char === " ") return;
        if (char in legend) {
          const { ground, over, type, ...rest } = legend[char];
          if (ground) this.set(x + i, y + j, ground);
          this.set(x + i, y + j, over ?? "none");
          if (type) this.object(type, x + i, y + j, rest);
        } else if (char === ".") {
          this.set(x + i, y + j, GROUNDS[THEMES[this.region.theme].floor].name);
        } else {
          this.set(x + i, y + j, char);
        }
      });
    });
    return this;
  }

  // Things

  object(type, x, y, props = {}) {
    this.map.objects.push({ type, ...props, x: this.x0 + x, y: this.y0 + y });
    return this;
  }

  /** A building or another large thing: see world/props.js. It clears the ground under it. */
  prop(name, x, y, props = {}) {
    const prop = PROPS[name];
    if (!prop) throw new Error(`${this.region.id}: there is no prop called ${name}`);
    this.clear(x, y, prop.w, prop.h);
    return this.object("prop", x, y, { ...props, prop: name });
  }

  /**
   * A building with a way in. to is the map inside, whose own way out goes to the spot
   * "door:<name>" of this map. name is the same as to by default.
   */
  building(name, x, y, { to, spot = "start", door = to, when, open, text, ...props } = {}) {
    this.prop(name, x, y, { when, ...props });
    const { solid } = PROPS[name];
    const row = solid.findIndex((line) => line.includes("D"));
    if (row < 0) throw new Error(`${this.region.id}: ${name} has no door`);
    const column = solid[row].indexOf("D"), wide = solid[row].split("D").length - 1;
    this.object("doorway", x + column, y + row, { to, spot, w: wide, when, open, text });
    this.spot(`door:${door}`, x + column + (wide - 1) / 2, y + row + 1, "down");
    return this;
  }

  /**
   * Tiles that change once a condition is true, such as a bridge that comes down. Options:
   * undo (goes back when it is not true any more), sound.
   */
  change(when, x, y, w, h, tile, options = {}) {
    const { ground, over } = this.#parse(tile);
    this.map.changes.push({ ...options, when, x: this.x0 + x, y: this.y0 + y, w, h, tile: { ground, over } });
    return this;
  }

  /** A named place, for ways that lead here. */
  spot(name, x, y, dir = "down") {
    if (name in this.map.spots) throw new Error(`The map ${this.map.id} has two spots called ${name}`);
    this.map.spots[name] = { x: this.x0 + x, y: this.y0 + y, dir };
    return this;
  }

  /** Spread enemies, or other things, over the free tiles of an area. */
  foes(type, x, y, w, h, count, props = {}) {
    let left = count;
    for (let i = 0; i < count * 40 && left > 0; i++) {
      const tx = this.rng.int(x, x + w - 1), ty = this.rng.int(y, y + h - 1);
      if (!this.isFree(tx, ty) || !this.isFree(tx + 1, ty) || !this.isFree(tx, ty + 1)) continue;
      this.object(type, tx, ty, props);
      left--;
    }
    return this;
  }

  // Borders

  /**
   * Close the edges of the region with something solid, a few tiles deep, except at its gates.
   * tile is what it is made of. sides are the ones to close, "nsew" by default. ground is what
   * the gates get, so that they look like a road.
   */
  seal(tile = "tree", { depth = 2, sides = "nsew", ground = "path" } = {}) {
    const inGate = (x, y) => this.gates.some((gate) => {
      const gx = this.x0 + x, gy = this.y0 + y;
      return gx >= gate.x && gy >= gate.y && gx < gate.x + gate.w && gy < gate.y + gate.h;
    });
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const uneven = hash2(this.x0 + (x >> 1), this.y0 + (y >> 1), 3) < 0.4 ? 1 : 0;
        const near = (sides.includes("n") && y < depth + uneven) || (sides.includes("s") && y >= this.h - depth - uneven)
          || (sides.includes("w") && x < depth + uneven) || (sides.includes("e") && x >= this.w - depth - uneven);
        if (inGate(x, y)) this.set(x, y, ground);
        else if (near) this.set(x, y, tile);
      }
    }
    return this;
  }

  /** A gate of this region by its id, in tiles of the region: { x, y, w, h }. */
  gate(id) {
    const gate = this.gates.find((one) => one.id === id);
    if (!gate) throw new Error(`There is no gate called ${id}`);
    return { ...gate, x: gate.x - this.x0, y: gate.y - this.y0 };
  }
}

