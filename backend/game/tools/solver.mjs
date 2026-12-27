// Finds out what the player can reach, and in which order, without playing: it floods the
// maps with what they can do, takes what is there, and starts again with it.
//
//   node game/tools/solve.mjs oak --have fork          one map
//   node game/tools/solve.mjs                          the whole game, from its start
//
// It knows walls, water, gaps, doors, keys, the logic of rooms, tools, hooks and moving floors. It
// believes that puzzles with blocks can be solved. What a conversation gives must be written
// next to it in the map: { type: "npc", talk: "otter", needs: ["item:pearl"], gives: ["flippers"], sets: ["met_otter"] }.

import { newState } from "../../web/game/js/core/state.js";
import "../../web/game/js/game.js";
import { GROUNDS, OVERS, G, V } from "../../web/game/js/world/tiles.js";
import { loadMap, hasMap, listExits } from "../../web/game/js/world/map.js";
import { PROPS } from "../../web/game/js/world/props.js";
import { check, give } from "../../web/game/js/world/progress.js";
import { ITEMS } from "../../web/game/js/data/items.js";
import { MELODIES } from "../../web/game/js/world/melodies.js";

const HOOK_TILES = 7;
const THROW_TILES = 6; // of the Cymbal, which flies a bit more
const WAYS = [[0, -1], [0, 1], [-1, 0], [1, 0]];
const SOLID_THINGS = new Set(["npc", "sign", "chest", "torch", "decor", "crystal", "lever", "shrine", "songstone", "sprout", "rock", "echo_statue", "tone_stone", "mirror", "beam_source", "beam_target", "cannon", "fan"]);

/** Whether an object is in the way for good. */
function isInTheWay(object) {
  if (!SOLID_THINGS.has(object.type)) return false;
  if (object.type === "decor") return object.solid ?? object.layer !== "floor";
  if (object.type === "sign") return object.solid ?? !object.invisible;
  if (object.type === "torch") return object.sprite !== "wall_torch";
  return object.solid ?? true;
}

/** The signals that can be turned on. It answers like the Map of the real world. */
class Signals extends Set {
  get(name) {
    return this.has(name);
  }
}

export class Solver {
  /**
   * @param {object} options state (changes to a new game), within ({ map, x, y, w, h }: stay in that part of a
   *   map, such as one region of the world), and only (maps that can be visited; all by default).
   */
  constructor({ state = {}, log = null, within = null, only = null } = {}) {
    this.within = within;
    this.only = only;
    this.state = { ...newState(), ...state };
    this.world = {
      state: this.state, player: { heal() {} }, map: null,
      game: { event() {} }, audio: { voices() {}, jingle() {} }, sound() {}, weather: {}, signals: null,
    };
    this.places = new Map(); // by map: { map, reached, starts, ... }
    this.taken = new Set();
    this.found = []; // { step, map, x, y, what }
    this.step = 0;
    this.log = log;
    this.problems = new Set();
  }

  can(when) {
    try {
      return check(this.world, when);
    } catch {
      return true; // a condition that needs the real world
    }
  }

  get fork() { return this.state.fork > 0; }
  has(tool) { return this.state.tools.includes(tool); }

  // Places

  open(id) {
    if (this.places.has(id)) return this.places.get(id);
    if (this.only && !this.only.includes(id)) return null;
    if (!hasMap(id)) {
      this.problems.add(`There is no map called ${id}`);
      return null;
    }
    const map = loadMap(id);
    const place = {
      id, map, reached: new Uint8Array(map.w * map.h), edge: [], blocked: new Uint8Array(map.w * map.h),
      opened: new Set(), shown: new Set(), signals: new Signals(), doors: new Map(), keysUsed: 0, lit: false,
    };
    for (const object of map.objects) {
      if (object.type === "door") for (const at of this.#doorTiles(map, object)) place.doors.set(at, object);
      if (object.type === "platform") this.#platform(place, object);
      // Machines that carry the player over a gap, or that are a floor from time to time
      if (object.type === "crumble" || (object.type === "beat_block" && object.floor)) this.#platform(place, { ...object, path: [], size: object.size ?? 1 });
      if (object.type === "spin_gear") this.#platform(place, { ...object, path: [], size: object.size ?? 3, x: object.x - ((object.size ?? 3) - 1) / 2, y: object.y - ((object.size ?? 3) - 1) / 2 });
    }
    this.places.set(id, place);
    this.#layProps(place);
    return place;
  }

  #layProps(place) {
    const { map } = place;
    place.blocked.fill(0);
    for (const object of map.objects) {
      if (object.type !== "prop" || !this.can(object.when)) continue;
      const prop = PROPS[object.prop];
      if (!prop) {
        this.problems.add(`${map.id}: there is no prop called ${object.prop}`);
        continue;
      }
      for (let y = 0; y < prop.h; y++) for (let x = 0; x < prop.w; x++) if ((prop.solid?.[y]?.[x] ?? "#") === "#" && map.inside(object.x + x, object.y + y)) place.blocked[(object.y + y) * map.w + object.x + x] = 1;
    }
    for (const object of map.objects) {
      if (isInTheWay(object) && this.#isThere(place, object) && !(object.type === "rock" && (this.state.gear.gloves || this.has("drum")))) {
        const at = Math.round(object.y) * map.w + Math.round(object.x);
        if (map.inside(Math.round(object.x), Math.round(object.y))) place.blocked[at] = 2;
      }
    }
  }

  #isThere(place, object) {
    if (!this.can(object.when)) return false;
    return !object.hidden || place.shown.has(`${object.room ?? ""}/${object.id}`);
  }

  #doorTiles(map, { side, x, y }) {
    const across = side === "n" || side === "s";
    const tx = Math.floor(x), ty = Math.floor(y);
    return [ty * map.w + tx, across ? ty * map.w + tx + 1 : (ty + 1) * map.w + tx];
  }

  /** The tiles that a moving floor passes over can be crossed. */
  #platform(place, object) {
    const { map } = place;
    const size = object.size ?? 2;
    place.floats ??= new Set();
    const points = [[0, 0], ...(object.path ?? [])];
    points.forEach(([x0, y0], i) => {
      const [x1, y1] = points[(i + 1) % points.length];
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1) * 2;
      for (let k = 0; k <= steps; k++) {
        const x = object.x + x0 + ((x1 - x0) * k) / steps, y = object.y + y0 + ((y1 - y0) * k) / steps;
        for (let j = 0; j < size; j++) for (let m = 0; m < size; m++) place.floats.add((Math.round(y) + j) * map.w + Math.round(x) + m);
      }
    });
  }

  /** Whether the player can be on a tile. */
  stands(place, x, y) {
    const { map } = place;
    if (!map.inside(x, y)) return false;
    if (this.within && map.id === this.within.map && (x < this.within.x || y < this.within.y || x >= this.within.x + this.within.w || y >= this.within.y + this.within.h)) return false;
    const at = y * map.w + x;
    if (place.blocked[at]) return false;
    const over = OVERS[map.overs[at]], ground = GROUNDS[map.grounds[at]];
    if (over.solid && !this.#breaks(over)) return false;
    if (ground.solid) return false;
    if (place.floats?.has(at)) return true;
    if (ground.deep) return ground.burn ? this.has("chime") : Boolean(this.state.gear.flippers) || this.has("chime");
    if (ground.fall) return false;
    const door = place.doors.get(at);
    if (door && !this.#doorOpen(place, door)) return false;
    return true;
  }

  #breaks(over) {
    return (over.cut && this.fork) || (over.blast && this.has("drum")) || (over.light && (this.has("lamp") || this.has("horn")))
      || (over.lift === "gloves" && this.state.gear.gloves) || (over.melt && this.has("horn"));
  }

  #doorOpen(place, door) {
    if (door.kind === "oneway" || place.opened.has(door.flag) || this.state.flags[door.flag]) return true;
    if (door.kind === "crack") return this.has("drum");
    if (door.kind === "boss") return Boolean(this.state.dungeon[this.#dungeon(place)]?.bossKey);
    return false;
  }

  #dungeon({ map }) {
    return map.options.dungeonId ?? map.id;
  }

  // Walking

  start(id, where) {
    const place = this.open(id);
    if (!place) return false;
    const spot = typeof where === "string" ? place.map.spots[where] : where;
    if (!spot) {
      this.problems.add(`${id} has no spot called ${where}`);
      return false;
    }
    return this.#reach(place, Math.floor(spot.x + 0.001), Math.floor(spot.y + 0.001), true);
  }

  #reach(place, x, y, force = false) {
    const at = y * place.map.w + x;
    if (!place.map.inside(x, y) || place.reached[at] || (!force && !this.stands(place, x, y))) return false;
    place.reached[at] = 1;
    place.edge.push([x, y]);
    this.moved = true;
    return true;
  }

  #flood(place) {
    const { map } = place;
    // Everything is looked at again, because what can be crossed has changed.
    place.edge = [];
    for (let at = 0; at < place.reached.length; at++) if (place.reached[at]) place.edge.push([at % map.w, Math.floor(at / map.w)]);
    while (place.edge.length) {
      const [x, y] = place.edge.pop();
      const over = OVERS[map.over(x, y)];
      for (const [dx, dy] of WAYS) {
        // Ledges are only jumped down.
        if (dy === 1 && OVERS[map.over(x, y + 1)].hop && map.inside(x, y + 1)) {
          let to = y + 1;
          while (map.inside(x, to) && OVERS[map.over(x, to)].hop) to++;
          this.#reach(place, x, to);
          continue;
        }
        if (over.hop) continue;
        this.#reach(place, x + dx, y + dy);
      }
      if (this.has("hook")) for (const way of WAYS) this.#hook(place, x, y, way);
    }
  }

  #hook(place, x, y, [dx, dy]) {
    const { map } = place;
    for (let i = 1; i <= HOOK_TILES; i++) {
      const tx = x + dx * i, ty = y + dy * i;
      if (!map.inside(tx, ty)) return;
      const over = OVERS[map.over(tx, ty)];
      const chest = map.objects.some((object) => object.type === "chest" && Math.round(object.x) === tx && Math.round(object.y) === ty && this.#isThere(place, object));
      if (over.catch || chest) {
        if (i > 1) this.#reach(place, tx - dx, ty - dy);
        return;
      }
      if (this.#stopsShots(place, tx, ty)) return;
    }
  }

  #stopsShots(place, tx, ty) {
    const { map } = place;
    const at = ty * map.w + tx;
    const over = OVERS[map.overs[at]], ground = GROUNDS[map.grounds[at]];
    const door = place.doors.get(at);
    return place.blocked[at] === 1 || (over.solid && !over.fly) || ground.solid || Boolean(door && !this.#doorOpen(place, door));
  }

  /** Whether the player gets next to a thing, or, with far, can throw something at it. */
  touches(place, object, far = false) {
    const { map } = place;
    const x = Math.round(object.x), y = Math.round(object.y);
    const reach = object.reach ?? 1;
    for (const [dx, dy] of [[0, 0], ...WAYS]) for (let i = 1; i <= (dy === 1 ? reach : 1); i++) if (map.inside(x + dx * i, y + dy * i) && place.reached[(y + dy * i) * map.w + x + dx * i]) return true;
    if (!far) return false;
    for (const [dx, dy] of WAYS) {
      for (let i = 1; i <= THROW_TILES; i++) {
        const tx = x + dx * i, ty = y + dy * i;
        if (!map.inside(tx, ty) || this.#stopsShots(place, tx, ty)) break;
        if (place.reached[ty * map.w + tx]) return true;
      }
    }
    return false;
  }

  /** Whether the player steps on some tile of an area. */
  #stepsOn(place, { x, y, w = 1, h = 1 }) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (place.map.inside(Math.round(x) + i, Math.round(y) + j) && place.reached[(Math.round(y) + j) * place.map.w + Math.round(x) + i]) return true;
    return false;
  }

  // Taking things

  #take(place, object, items, name = object.type) {
    const id = `${place.id}:${name}:${object.x},${object.y}`;
    if (this.taken.has(id)) return;
    this.taken.add(id);
    this.moved = true;
    for (const item of items) {
      this.world.map = place.map;
      if (!ITEMS[item.split(":")[0]]) {
        this.problems.add(`${place.id}: there is no item called ${item}`);
        continue;
      }
      give(this.world, item, object.count ?? 1);
      this.found.push({ step: this.step, map: place.id, room: object.room ?? place.map.region(object.x, object.y)?.id ?? "", x: object.x, y: object.y, what: item, from: name });
    }
    if (!items.length) this.found.push({ step: this.step, map: place.id, room: object.room ?? "", x: object.x, y: object.y, what: `(${name})`, from: name });
  }

  #signal(place, room, name) {
    const key = name.startsWith("map:") ? name : `${room ?? ""}/${name}`;
    if (place.signals.has(key)) return;
    place.signals.add(key);
    this.moved = true;
  }

  #setFlag(name) {
    if (this.state.flags[name]) return;
    this.state.flags[name] = true;
    this.moved = true;
  }

  #things(place) {
    const { map } = place;
    this.world.signals = place.signals;
    if (this.state.melodies.includes("rain")) this.#signal(place, "", "map:rain");
    for (const object of map.objects) {
      const { type, room } = object;
      if (type === "prop" || type === "door" || !this.#isThere(place, object)) continue;
      const signals = (kind) => {
        this.#signal(place, room, object.signal ?? `${kind}:${object.id}`);
        if (object.flag) this.#setFlag(object.flag);
      };
      const fits = !object.needs || [object.needs].flat().every((need) => this.can(need));
      if (object.gives || object.sets) {
        if (fits && (this.touches(place, object) || this.#stepsOn(place, object))) {
          for (const flag of [object.sets ?? []].flat()) this.#setFlag(flag);
          this.#take(place, object, [object.gives ?? []].flat(), type === "npc" ? object.who ?? "npc" : type);
        }
      }
      if (type === "chest" && this.touches(place, object)) {
        this.#take(place, object, object.item ? [object.item] : []);
        if (object.id) this.#signal(place, room, `open:${object.id}`);
        if (object.flag) this.#setFlag(object.flag);
      } else if (type === "item" && this.touches(place, object, this.has("cymbal") || this.has("hook"))) {
        this.#take(place, object, [object.item]);
        if (object.flag) this.#setFlag(object.flag);
      } else if (type === "glint" && this.touches(place, object)) {
        this.#take(place, object, object.item ? [object.item] : []);
        if (object.flag) this.#setFlag(object.flag);
      } else if (type === "pot" || type === "rock") {
        const can = this.touches(place, object) && (type === "pot" || this.state.gear.gloves || this.has("drum"));
        if (can) {
          if (object.item) this.#take(place, object, [object.item]);
          if (object.under) this.#show(place, room, object.under);
          if (object.id) this.#signal(place, room, `pot:${object.id}`);
        }
      } else if (type === "cricket" && this.touches(place, object)) {
        this.#take(place, object, ["cricket"]);
      } else if (type === "songstone" && this.touches(place, object)) {
        this.#take(place, object, [`melody_${object.melody}`]);
        if (!MELODIES[object.melody]) this.problems.add(`${place.id}: there is no melody called ${object.melody}`);
      } else if (type === "sprout" && this.state.melodies.includes("rain") && this.touches(place, object)) {
        if (object.item) this.#take(place, object, [object.item]);
        for (const [dx, dy, tile] of object.tiles ?? []) this.#setTile(place, object.x + dx, object.y + dy, tile);
      } else if (type === "crystal" && (this.touches(place, object) && this.fork || (this.has("cymbal") && this.touches(place, object, true)))) {
        signals("switch");
      } else if (type === "lever" && (this.touches(place, object) || ((this.has("cymbal") || this.has("hook")) && this.touches(place, object, true)))) {
        signals("switch");
      } else if (type === "plate") {
        const heavy = this.has("mirror") || map.objects.some((other) => other.type === "block" && other.room === room);
        if (object.heavy ? heavy : this.touches(place, object)) signals("plate");
      } else if (type === "beam_target" && object.id) {
        if (this.#stepsOnRoom(place, room)) this.#signal(place, room, `beam:${object.id}`);
      } else if (type === "echo_statue" && object.id) {
        if (this.fork && this.touches(place, object)) this.#signal(place, room, `song:${object.id}`);
      } else if (type === "mirror" && object.id) {
        if (this.touches(place, object)) for (const way of ["se", "sw", "nw", "ne"]) this.#signal(place, room, `face:${object.id}:${way}`);
      } else if (type === "bounce_shroom") {
        if (this.#stepsOn(place, object)) this.#bounce(place, object);
      } else if (type === "torch" && object.id) {
        if (object.lit || (this.has("lamp") && this.touches(place, object, true)) || (this.has("horn") && this.touches(place, object))) signals("torch");
      } else if (type === "block" && object.id && this.touches(place, object)) {
        this.#signal(place, room, `block:${object.id}`);
        this.#signal(place, room, `sunk:${object.id}`);
      } else if ((type === "warp" || type === "doorway" || type === "beam") && this.can(object.open)) {
        if (this.#stepsOn(place, object) || (object.press && this.touches(place, object))) this.start(object.to, object.spot ?? "start");
      } else if (object.reward && this.#stepsOnRoom(place, room) && this.fork) {
        this.#setFlag(`boss:${object.id ?? type}`);
        this.#take(place, object, object.reward);
        if (object.exit) this.start(object.exit.to, object.exit.spot ?? "start");
      }
    }
    for (const extra of [map.options.gives ?? []].flat()) {
      const fits = !extra.needs || [extra.needs].flat().every((need) => this.can(need));
      if (!fits) continue;
      for (const flag of [extra.sets ?? []].flat()) this.#setFlag(flag);
      if (extra.gives) this.#take(place, { x: 0, y: 0 }, [extra.gives].flat(), `scene ${extra.name ?? ""}`);
      if (extra.to) this.start(extra.to, extra.spot ?? "start");
    }
  }

  /** Where a mushroom throws the player to. */
  #bounce(place, { x, y, dir = "up", tiles = 4 }) {
    const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir] ?? [0, -1];
    this.#reach(place, Math.round(x) + dx * tiles, Math.round(y) + dy * tiles);
  }

  #stepsOnRoom(place, id) {
    const room = place.map.rooms.find((one) => one.id === id);
    return room ? this.#stepsOn(place, room) : true;
  }

  #setTile(place, x, y, tile) {
    place.map.set(Math.round(x), Math.round(y), {
      ground: typeof tile.ground === "string" ? G[tile.ground] : tile.ground,
      over: typeof tile.over === "string" ? V[tile.over] : tile.over,
    });
  }

  #show(place, room, id) {
    const key = `${room ?? ""}/${id}`;
    if (place.shown.has(key)) return;
    place.shown.add(key);
    this.moved = true;
  }

  // Rooms

  #changes(place) {
    const { map } = place;
    this.world.signals = place.signals;
    for (const [i, change] of [...map.changes, ...(map.options.changes ?? [])].entries()) {
      if (place.opened.has(`change:${i}`) || !this.can(change.when)) continue;
      place.opened.add(`change:${i}`);
      this.moved = true;
      const room = change.room ? map.rooms.find(({ id }) => id === change.room) : null;
      const x0 = (room?.x ?? 0) + (change.x ?? 0), y0 = (room?.y ?? 0) + (change.y ?? 0);
      const w = change.w ?? (change.x === undefined ? room?.w ?? map.w : 1), h = change.h ?? (change.y === undefined ? room?.h ?? map.h : 1);
      for (let y = y0; y < y0 + h; y++) {
        for (let x = x0; x < x0 + w; x++) {
          const tile = change.swap ? { ground: change.swap[map.groundTile(x, y).name], over: change.swap[map.overTile(x, y).name] } : change.tile;
          // What can be undone only counts where it opens a way.
          if (tile.ground === undefined && tile.over === undefined) continue;
          if (change.undo && place.reached[y * map.w + x]) continue;
          this.#setTile(place, x, y, tile);
        }
      }
    }
  }

  #logic(place) {
    const { map } = place;
    for (const room of map.rooms) {
      if (!this.#stepsOn(place, room)) continue;
      (room.logic ?? []).forEach((rule, i) => {
        const key = `${room.id}#${i}`;
        if (place.opened.has(key)) return;
        if (![rule.when].flat().every((signal) => this.#isOn(place, room, signal))) return;
        place.opened.add(key);
        this.moved = true;
        // What only lasts while a plate is held down needs something to hold it.
        if (rule.keep === false && [rule.when].flat().some((signal) => signal.startsWith("plate:")) && [rule.do].flat().some((action) => action.open)) {
          const holds = this.has("mirror") || map.objects.some((object) => object.room === room.id && ["block", "rock"].includes(object.type))
            || map.objects.some((object) => object.room === room.id && object.type === "plate" && object.stay);
          if (!holds) this.problems.add(`${place.id}, room ${room.id}: a plate opens a door only while it is down, and nothing can hold it`);
        }
        for (const action of [rule.do].flat()) {
          for (const side of [action.open ?? []].flat()) {
            const doors = map.objects.filter((object) => object.type === "door" && object.room === room.id && (object.side === side || object.id === side));
            if (!doors.length) this.problems.add(`${place.id}, room ${room.id}: its logic opens ${side}, but there is no door there`);
            for (const door of doors) place.opened.add(door.flag);
          }
          for (const id of [action.show ?? []].flat()) {
            if (!map.objects.some((object) => object.id === id && (!object.room || object.room === room.id))) this.problems.add(`${place.id}, room ${room.id}: its logic shows ${id}, which does not exist`);
            this.#show(place, room.id, id);
          }
          if (action.flag) this.#setFlag(action.flag);
          if (action.signal) this.#signal(place, room.id, action.signal);
          for (const [x, y, w, h, tile] of action.tiles ?? []) for (let j = 0; j < h; j++) for (let k = 0; k < w; k++) this.#setTile(place, room.x + x + k, room.y + y + j, tile);
        }
      });
    }
  }

  #isOn(place, room, signal) {
    if (signal.startsWith("!")) return true;
    this.world.signals = place.signals;
    if (signal.startsWith("?")) return this.can(signal.slice(1));
    if (signal === "clear") return this.fork;
    return place.signals.has(signal.startsWith("map:") ? signal : `${room.id}/${signal}`);
  }

  /** Open one locked door for which there is a key. */
  #useKey(place) {
    const id = this.#dungeon(place);
    if (!((this.state.keys[id] ?? 0) - (this.keysUsed?.[id] ?? 0) > 0)) return false;
    for (const door of new Set(place.doors.values())) {
      if (door.kind !== "key" || place.opened.has(door.flag) || !this.#besideDoor(place, door)) continue;
      place.opened.add(door.flag);
      (this.keysUsed ??= {})[id] = (this.keysUsed[id] ?? 0) + 1;
      this.found.push({ step: this.step, map: place.id, room: door.room, x: door.x, y: door.y, what: `opens the locked door ${door.side}`, from: "door" });
      return true;
    }
    return false;
  }

  #besideDoor(place, door) {
    return this.#doorTiles(place.map, door).some((at) => WAYS.some(([dx, dy]) => place.reached[at + dy * place.map.w + dx]));
  }

  /** Do everything that can be done. */
  run(limit = 400) {
    for (this.step = 1; this.step < limit; this.step++) {
      this.moved = false;
      for (const place of [...this.places.values()]) {
        this.#layProps(place);
        this.#flood(place);
      }
      for (const place of [...this.places.values()]) {
        this.#things(place);
        this.#logic(place);
        this.#changes(place);
      }
      if (this.moved) continue;
      if (![...this.places.values()].some((place) => this.#useKey(place))) break;
    }
    return this;
  }

  /** What was not reached in the maps that were visited. */
  missed() {
    const list = [];
    for (const place of this.places.values()) {
      const { map } = place;
      for (const object of map.objects) {
        const { type, room } = object;
        const where = { map: place.id, room: room ?? map.region(object.x, object.y)?.id ?? "", x: object.x, y: object.y };
        if (["chest", "item", "glint", "cricket", "songstone", "sprout"].includes(type) || object.reward || object.gives) {
          const what = [object.item ?? object.reward ?? object.gives ?? object.melody ?? type].flat().join(", ");
          const names = [type, object.who ?? "npc"];
          if (type === "sprout" && !object.item) continue;
          if (!names.some((name) => this.taken.has(`${place.id}:${name}:${object.x},${object.y}`))) list.push({ ...where, what: `${type}: ${what}` });
        } else if (type === "door" && !["oneway", "crack"].includes(object.kind) && !this.#doorOpen(place, object)) {
          list.push({ ...where, what: `door ${object.side} (${object.kind})` });
        } else if (["npc", "shrine", "warp", "doorway", "sign"].includes(type) && this.can(object.when)) {
          if (!this.touches(place, object) && !this.#stepsOn(place, object)) list.push({ ...where, what: `${type} ${object.who ?? object.to ?? object.bell ?? ""}` });
        }
      }
      for (const room of map.rooms) if (!this.#stepsOn(place, room)) list.push({ map: place.id, room: room.id, x: room.x, y: room.y, what: "the whole room" });
    }
    return list;
  }

  /**
   * Whether the player can use the small keys of a dungeon in an order that leaves them
   * stuck. Returns a text that explains it, or null. It starts from what this solver could do at the
   * beginning, so make it with the tools that the player has at the entrance.
   */
  static keysTrap(id, spot, state) {
    const queue = [[]], seen = new Set([""]);
    while (queue.length) {
      const opened = queue.shift();
      const solver = new Solver({ state: structuredClone({ ...newState(), ...state }) });
      solver.start(id, spot);
      const place = solver.places.get(id);
      if (!place) return `There is no way into ${id}`;
      for (const flag of opened) place.opened.add(flag);
      solver.#runWithoutKeys();
      const dungeon = solver.#dungeon(place);
      const keys = (solver.state.keys[dungeon] ?? 0) - opened.length;
      const next = [...new Set([...place.doors.values()].filter((door) => door.kind === "key" && !opened.includes(door.flag) && solver.#besideDoor(place, door)).map((door) => door.flag))];
      if (next.length && keys <= 0) return `After opening ${opened.join(", ") || "nothing"}, there is no key left for ${next.join(", ")}`;
      for (const flag of next) {
        const set = [...opened, flag].sort();
        if (!seen.has(set.join("|"))) {
          seen.add(set.join("|"));
          queue.push(set);
        }
      }
    }
    return null;
  }

  #runWithoutKeys() {
    for (this.step = 1; this.step < 200; this.step++) {
      this.moved = false;
      for (const place of [...this.places.values()]) {
        this.#layProps(place);
        this.#flood(place);
      }
      for (const place of [...this.places.values()]) {
        this.#things(place);
        this.#logic(place);
        this.#changes(place);
      }
      if (!this.moved) return;
    }
  }
}

export { listExits };
