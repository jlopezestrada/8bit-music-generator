// The place where the game happens: one map at a time, with everything that moves in it.

import { TILE, VIEW_W, PLAY_H, HUD_H, clamp, lerp } from "../core/const.js";
import { Rng, hash2 } from "../core/rng.js";
import { tr } from "../core/i18n.js";
import { hasSprite, animLength, getSprite, getFrame } from "../gfx/sprite.js";
import { drawGround } from "../gfx/terrain.js";
import { tallTile } from "../gfx/tall.js";
import { create, hasKind } from "../entity/entity.js";
import { Player } from "../entity/player.js";
import { Cutscene } from "./cutscene.js";
import { RoomLogic } from "./logic.js";
import { Weather } from "./weather.js";
import { G, V, GROUNDS, OVERS } from "./tiles.js";
import { loadMap, mapInfo, listExits } from "./map.js";
import { PROPS } from "./props.js";
import { drop } from "./loot.js";
import * as progress from "./progress.js";

const SLIDE_TICKS = 32; // how long the view takes to go from one room to the next
const WARP_TICKS = 18;
const SPAWN_MARGIN = 40; // pixels outside of the picture where things of a large map appear
const DESPAWN_MARGIN = 200;
const ROAM_LIMIT = 24 * TILE; // rooms larger than this only keep what is close to the picture
const CELL = 8; // tiles of each square of the index of objects
const INNER_BEAT = 30; // ticks of a beat while there is no music, so that nothing stands still

export class World {
  /**
   * @param {object} game Has state (the saved game), audio, input, settings, and
   *   event(name, data), which tells the scenes about things such as a shop that opens.
   */
  constructor(game) {
    this.game = game;
    this.rng = new Rng((game.seed ?? Date.now()) & 0xffffffff); // tests give a seed
    this.entities = [];
    this.effects = []; // pictures that play once
    this.bits = []; // small particles
    this.scripts = []; // cutscenes that are running
    this.dialog = null; // the text box: see cutscene.js
    this.age = 0;
    this.frozenTicks = 0; // a short stop when something is hit
    this.shakeTicks = 0;
    this.shakeSize = 0;
    this.flashTicks = 0;
    this.camera = { x: 0, y: 0 };
    this.cameraTarget = null; // { x, y } to look at instead of the player
    this.slide = null; // the change from one room to the next
    this.warping = null; // the change from one map to another
    this.fade = 0; // 0 is clear, 1 is black
    this.fadeTarget = 0;
    this.beat = { count: 0, phase: 0, tempo: 120, playing: false };
    this.beatTick = false; // true in the tick of each beat
    this.weather = new Weather(this);
    this.banner = null; // the name of a place, when the player arrives
    this.player = new Player(this, 0, 0);
    this.decoy = null; // the echo of the player
    this.solids = [];
    this.platforms = [];
    this.map = null;
    this.room = null;
    this.region = null;
    this.boss = null; // the large enemy whose life bar is on the screen
    this.rainTicks = 0; // how long the Rain Song still works
  }

  get state() { return this.game.state; }
  get settings() { return this.game.settings; }
  get audio() { return this.game.audio; }
  get input() { return this.game.input; }

  // Maps and rooms

  /**
   * Go to a map at once.
   * @param {string} id
   * @param {string|object} where The name of a spot of the map, or { x, y, dir } in tiles.
   */
  load(id, where = "start") {
    const changed = this.map?.id !== id;
    this.map = loadMap(id);
    this.entities = [];
    this.effects = [];
    this.bits = [];
    this.decoy = null;
    this.signals = new Map(); // what the switches of the rooms say
    this.cleared = new Set(); // things that do not come back until the map is left
    this.slide = null;
    this.cameraTarget = null;
    this.boss = null;
    this.songOverride = null;
    this.#placeProps();
    this.#restoreTiles();
    this.changes = (this.map.changes ?? []).concat(this.map.options.changes ?? []).map((change) => ({ ...change, on: false, before: null }));
    this.#tickChanges(true);
    this.#indexObjects();
    this.live = this.map.objects.filter((object) => object.live);
    this.map.options.onLoad?.(this);

    const spot = typeof where === "string" ? this.map.spots[where] : where;
    if (!spot) throw new Error(`The map ${id} has no spot called ${where}`);
    this.player.place((spot.x + 0.5) * TILE, (spot.y + 0.5) * TILE, spot.dir ?? this.player.dir);
    this.region = null;
    this.room = null;
    this.#enterRoom(this.map.room(spot.x, spot.y), changed);
    this.#updateRegion(true);
    this.#snapCamera();
    this.#stream(true);
    this.#listSolids();
    this.player.safeSpot = { x: this.player.x, y: this.player.y };
  }

  /**
   * Fade out, go to a map, and fade in.
   * @param {object} options sound, then (a function called on arrival), colour of the fade.
   */
  warp(id, where = "start", options = {}) {
    if (this.warping) return;
    this.warping = { id, where, ticks: 0, loaded: false, ...options };
    if (options.sound !== null) this.sound(options.sound ?? "door_open");
  }

  #tickWarp() {
    const warp = this.warping;
    warp.ticks++;
    if (!warp.loaded) {
      this.fade = warp.ticks / WARP_TICKS;
      if (warp.ticks < WARP_TICKS) return;
      warp.loaded = true;
      warp.ticks = 0;
      this.load(warp.id, warp.where);
      this.remember(warp.id, warp.where);
      warp.then?.(this);
    } else {
      this.fade = 1 - warp.ticks / WARP_TICKS;
      if (warp.ticks >= WARP_TICKS) {
        this.fade = 0;
        this.warping = null;
      }
    }
  }

  /** Save where the game goes on after losing, and the whole game. */
  remember(map = this.map.id, where = null) {
    const place = typeof where === "string" ? { spot: where }
      : { x: Math.floor((where?.x ?? this.player.tx) * 100) / 100, y: Math.floor((where?.y ?? this.player.ty) * 100) / 100, dir: where?.dir ?? this.player.dir };
    this.state.where = { map, ...place };
    this.game.event("save");
  }

  /** Room of the map as pixels: { left, top, right, bottom }. */
  get bounds() {
    const { x, y, w, h } = this.room ?? { x: 0, y: 0, w: this.map.w, h: this.map.h };
    return { left: x * TILE, top: y * TILE, right: (x + w) * TILE, bottom: (y + h) * TILE };
  }

  #enterRoom(room, first = false) {
    this.logic?.leave();
    this.room = room;
    this.entities = this.entities.filter((entity) => entity.keepRoom);
    this.effects = [];
    this.spawned = new Set(); // objects of the map that are in the world now
    this.logic = new RoomLogic(this, room);
    if (room) {
      const seen = (this.state.visited[this.map.id] ??= []);
      if (!seen.includes(room.id)) seen.push(room.id);
    }
    if (!this.#large) for (const object of this.map.objects) if (!object.room || object.room === room?.id) this.#spawnObject(object);
    this.logic.enter();
    this.map.options.onEnter?.(this, room, first);
    room?.onEnter?.(this, room, first);
    this.#updateMusic();
    this.pathField = null;
  }

  /** Close every way out of the room with lines of music, until unsealRoom(). */
  sealRoom() {
    const { room } = this;
    if (!room || this.all("seal").length) return;
    for (const { side, at } of listExits(room)) {
      const across = side === "n" || side === "s";
      const x = room.x + (across ? at + 1 : side === "w" ? 0.5 : room.w - 0.5);
      const y = room.y + (across ? (side === "n" ? 0.5 : room.h - 0.5) : at + 1);
      this.spawn("seal", x * TILE, y * TILE, { w: across ? 32 : 16, h: across ? 16 : 32 });
    }
    this.sound("door_shut");
  }

  unsealRoom() {
    for (const seal of this.all("seal")) seal.remove();
  }

  /** Whether the room is so large that only what is close to the picture exists. */
  get #large() {
    const { left, top, right, bottom } = this.bounds;
    return right - left > ROAM_LIMIT * 2 || bottom - top > ROAM_LIMIT * 2;
  }

  #indexObjects() {
    this.index = new Map();
    for (const object of this.map.objects) {
      if (object.type === "prop") continue;
      const key = `${Math.floor(object.x / CELL)},${Math.floor(object.y / CELL)}`;
      if (!this.index.has(key)) this.index.set(key, []);
      this.index.get(key).push(object);
    }
  }

  /** On large maps, bring in what gets close to the picture, and take out what is far. */
  #stream(all = false) {
    if (!this.#large) return;
    const { x, y } = this.camera;
    const margin = SPAWN_MARGIN;
    const cell = CELL * TILE;
    for (let cy = Math.floor((y - margin) / cell); cy <= (y + PLAY_H + margin) / cell; cy++) {
      for (let cx = Math.floor((x - margin) / cell); cx <= (x + VIEW_W + margin) / cell; cx++) {
        for (const object of this.index.get(`${cx},${cy}`) ?? []) {
          if (this.spawned.has(object)) continue;
          const px = (object.x + 0.5) * TILE, py = (object.y + 0.5) * TILE;
          if (px < x - margin || px > x + VIEW_W + margin || py < y - margin || py > y + PLAY_H + margin) continue;
          this.#spawnObject(object);
        }
      }
    }
    if (this.age % 30) return;
    for (const entity of this.entities) {
      // Enemies that others have brought in go away for good.
      const stray = !entity.object && entity.team === "foe" && !entity.boss;
      if ((!entity.object && !stray) || entity.keep || this.sees(entity, DESPAWN_MARGIN)) continue;
      entity.dead = true;
      if (entity.object) this.spawned.delete(entity.object);
    }
  }

  /**
   * Things usually look at their condition (when) only when they come into the world. Those with
   * live: true come and go at the moment when it changes, also in front of the player.
   */
  #tickLive() {
    for (const object of this.live) {
      if (object.room && object.room !== this.room?.id) continue;
      const now = progress.check(this, object.when);
      const x = (object.x + 0.5) * TILE, y = (object.y + 0.5) * TILE;
      if (object.type === "prop") {
        const placed = this.props.find((one) => one.object === object);
        if (Boolean(placed) === now) continue;
        if (now) this.addProp(object);
        else this.#liftProp(placed);
        if (this.sees({ x, y })) this.fx("poof", x, y + TILE / 2);
        continue;
      }
      const there = this.entities.find((entity) => entity.object === object && !entity.dead);
      if (now && !there && !this.cleared.has(object) && !object.hidden && (!this.#large || this.sees({ x, y }, SPAWN_MARGIN))) {
        this.spawned.delete(object);
        this.#spawnObject(object);
      } else if (!now && there) {
        there.dead = true;
        this.spawned.delete(object);
      } else continue;
      if (this.sees({ x, y })) this.fx("poof", x, y + TILE / 2);
    }
  }

  #spawnObject(object, force = false) {
    if (object.type === "prop" || (this.spawned.has(object) && !force)) return null;
    this.spawned.add(object);
    if (this.cleared.has(object)) return null;
    if (!force && (object.hidden || !progress.check(this, object.when))) return null;
    const entity = this.spawn(object.type, (object.x + 0.5) * TILE, (object.y + 0.5) * TILE, object);
    entity.object = object;
    return entity;
  }

  /** Bring in hidden objects of the room by their id. */
  reveal(id) {
    const found = [];
    for (const object of this.map.objects) {
      if (object.id !== id || (object.room && object.room !== this.room?.id)) continue;
      if (this.entities.some((entity) => entity.object === object && !entity.dead)) continue;
      const entity = this.#spawnObject(object, true);
      if (entity) found.push(entity);
    }
    return found;
  }

  /** Add something to the world. x and y are pixels, for the middle of its box. */
  spawn(type, x, y, props = {}) {
    const entity = create(this, type, x, y, props);
    this.entities.push(entity);
    entity.onSpawn();
    return entity;
  }

  /** The thing with an id, or undefined. */
  find(id) {
    return id === "player" ? this.player : this.entities.find((entity) => entity.id === id && !entity.dead);
  }

  all(type) {
    return this.entities.filter((entity) => entity.type === type && !entity.dead);
  }

  get foes() {
    return this.entities.filter((entity) => entity.team === "foe" && entity.counts && !entity.dead);
  }

  /** Start to slide to the next room if the player has left this one. */
  #tickRooms() {
    if (!this.map.rooms.length || !this.room) return;
    const { player } = this;
    if (this.slide) {
      const { from, to, start, end } = this.slide;
      const t = ++this.slide.ticks / SLIDE_TICKS;
      this.camera.x = lerp(from.x, to.x, t);
      this.camera.y = lerp(from.y, to.y, t);
      player.x = lerp(start.x, end.x, t);
      player.y = lerp(start.y, end.y, t);
      if (t >= 1) {
        const { old } = this.slide;
        this.slide = null;
        this.entities = this.entities.filter((entity) => !old.has(entity) || entity.keepRoom);
        player.safeSpot = { x: player.x, y: player.y };
        this.logic.arrive();
      }
      return;
    }
    const { left, top, right, bottom } = this.bounds;
    if (player.x >= left && player.x < right && player.y >= top && player.y < bottom) return;
    const next = this.map.room(player.tx, player.ty);
    if (!next || next === this.room) {
      player.x = clamp(player.x, left + 1, right - 1);
      player.y = clamp(player.y, top + 1, bottom - 1);
      return;
    }
    const dx = player.x < left ? -1 : player.x >= right ? 1 : 0;
    const dy = dx ? 0 : player.y < top ? -1 : 1;
    const old = new Set(this.entities);
    const start = { x: player.x, y: player.y };
    const from = { ...this.camera };
    this.#enterRoom(next);
    // Both rooms are drawn while the view slides, so the old things stay for a moment.
    for (const entity of old) if (!this.entities.includes(entity)) this.entities.push(entity);
    const end = { x: start.x + dx * 22, y: start.y + dy * 22 };
    const to = this.#cameraFor(end);
    this.slide = { from, to, start, end, ticks: 0, old };
    this.decoy = null;
  }

  #updateRegion(first = false) {
    const region = this.map.region(this.player.tx, this.player.ty);
    if (!region || region === this.region) return;
    this.region = region;
    const seen = (this.state.visited.regions ??= []);
    if (!seen.includes(region.id)) seen.push(region.id);
    if (region.name) this.showBanner(region.name);
    this.#updateMusic();
    this.map.options.onRegion?.(this, region, first);
  }

  showBanner(text) {
    this.banner = { text: tr(text), ticks: 0 };
  }

  /** Play the song of this place. */
  #updateMusic() {
    const song = this.songHere();
    if (song !== undefined && !this.songOverride) this.audio.music(song);
  }

  /** Play the song of this place again, after something such as the time of day has changed. */
  refreshMusic() {
    this.#updateMusic();
  }

  songHere() {
    const dusk = this.state.sky !== "day" && this.region?.dusk !== false && isOutdoors(this.map);
    return this.room?.music ?? (dusk ? this.region?.duskMusic ?? this.map.options.duskMusic : undefined) ?? this.region?.music ?? this.map.options.music;
  }

  /** Play another song, for a boss or a scene, until playSong(null). */
  playSong(id, options) {
    this.songOverride = id;
    if (id) this.audio.music(id, options);
    else this.#updateMusic();
  }

  // Tiles

  #placeProps() {
    const { map } = this;
    this.blocked = new Uint8Array(map.w * map.h);
    this.props = [];
    for (const object of map.objects) {
      if (object.type !== "prop" || !progress.check(this, object.when)) continue;
      this.addProp(object);
    }
  }

  addProp(object) {
    const { map } = this;
    const prop = PROPS[object.prop];
    if (!prop) throw new Error(`There is no prop called ${object.prop}`);
    for (let y = 0; y < prop.h; y++) {
      for (let x = 0; x < prop.w; x++) {
        const mark = prop.solid?.[y]?.[x] ?? "#";
        if (mark === "#" && map.inside(object.x + x, object.y + y)) this.blocked[(object.y + y) * map.w + object.x + x] = 1;
      }
    }
    const placed = {
      object, prop, sprite: object.sprite ?? prop.sprite ?? object.prop, x: (object.x + prop.w / 2) * TILE, bottom: (object.y + prop.h) * TILE,
      frame: object.frame ?? null, seed: Math.floor(hash2(object.x, object.y) * 60),
    };
    this.props.push(placed);
    return placed;
  }

  removeProp(id) {
    for (const placed of this.props.filter(({ object }) => object.id === id)) this.#liftProp(placed);
  }

  #liftProp(placed) {
    const { object, prop } = placed;
    for (let y = 0; y < prop.h; y++) for (let x = 0; x < prop.w; x++) if (this.map.inside(object.x + x, object.y + y)) this.blocked[(object.y + y) * this.map.w + object.x + x] = 0;
    this.props.splice(this.props.indexOf(placed), 1);
  }

  /** Walls that were broken, and so on, stay that way. */
  #restoreTiles() {
    const prefix = `tile:${this.map.id}:`;
    for (const [flag, value] of Object.entries(this.state.flags)) {
      if (!flag.startsWith(prefix)) continue;
      const [x, y] = flag.slice(prefix.length).split(",").map(Number);
      this.map.set(x, y, value);
    }
  }

  /**
   * Places that look different once something is true, such as a bridge that comes down.
   * Each change has: when (a condition), undo (true to go back when it is not true any more),
   * x, y, w, h (tiles of the map, or of the room if it has one; all of it by default), and
   * tile ({ ground, over }) or swap ({ water: "shallow" }: every ground of a kind becomes another).
   */
  #tickChanges(quiet = false) {
    for (const change of this.changes) {
      if (change.on && !change.undo) continue;
      const now = progress.check(this, change.when);
      if (now === change.on) continue;
      change.on = now;
      const room = change.room ? this.map.rooms.find(({ id }) => id === change.room) : null;
      const x0 = (room?.x ?? 0) + (change.x ?? 0), y0 = (room?.y ?? 0) + (change.y ?? 0);
      const w = change.w ?? (change.x === undefined ? room?.w ?? this.map.w : 1), h = change.h ?? (change.y === undefined ? room?.h ?? this.map.h : 1);
      if (now) change.before = [];
      else {
        for (const [x, y, numbers] of change.before) this.map.set(x, y, numbers);
        continue;
      }
      for (let y = y0; y < y0 + h; y++) {
        for (let x = x0; x < x0 + w; x++) {
          const before = { ground: this.map.ground(x, y), over: this.map.over(x, y) };
          const tile = change.swap ? { ground: change.swap[GROUNDS[before.ground].name], over: change.swap[OVERS[before.over].name] } : change.tile;
          if (tile.ground === undefined && tile.over === undefined) continue;
          change.before.push([x, y, before]);
          this.setTile(x, y, tile);
          if (!quiet && this.sees({ x: x * TILE, y: y * TILE })) this.fx("poof", (x + 0.5) * TILE, (y + 1) * TILE);
        }
      }
      if (!quiet && change.sound !== null) this.sound(change.sound ?? "secret");
    }
  }

  /** Change a tile of the map, for good if keep is true. tile is { ground, over }, with names. */
  setTile(tx, ty, tile, keep = false) {
    const numbers = {};
    if (tile.ground !== undefined) numbers.ground = typeof tile.ground === "string" ? G[tile.ground] : tile.ground;
    if (tile.over !== undefined) numbers.over = typeof tile.over === "string" ? V[tile.over] : tile.over;
    this.map.set(tx, ty, numbers);
    if (keep) this.state.flags[`tile:${this.map.id}:${tx},${ty}`] = numbers;
  }

  groundAt(x, y) {
    return GROUNDS[this.map.ground(Math.floor(x / TILE), Math.floor(y / TILE))];
  }

  overAt(x, y) {
    return OVERS[this.map.over(Math.floor(x / TILE), Math.floor(y / TILE))];
  }

  /** Whether a tile stops something that moves in a way ("walk", "fly", "swim" or "ghost"). */
  tileBlocks(tx, ty, entity) {
    const { map } = this;
    const { mover } = entity;
    if (!map.inside(tx, ty)) return true;
    if (mover === "ghost") return false;
    const at = ty * map.w + tx;
    if (this.blocked[at]) return true;
    const over = OVERS[map.overs[at]], ground = GROUNDS[map.grounds[at]];
    if (over.solid && !(over.fly && mover === "fly")) return true;
    if (ground.solid) return true;
    if (mover === "fly") return false;
    if (ground.deep) {
      if (entity.falls && this.platforms.some((platform) => platform.touchesPoint((tx + 0.5) * TILE, (ty + 0.5) * TILE))) return false;
      return ground.burn ? !entity.falls : mover !== "swim" && !entity.swims;
    }
    if (mover === "swim") return true;
    if (ground.fall) return !entity.falls;
    return false;
  }

  /** Whether something would bump into a tile, a wall of the room or a solid thing at a place. */
  blocks(entity, x, y) {
    const left = x - entity.w / 2, right = x + entity.w / 2 - 0.01, top = y - entity.h / 2, bottom = y + entity.h / 2 - 0.01;
    for (let ty = Math.floor(top / TILE); ty <= Math.floor(bottom / TILE); ty++) {
      for (let tx = Math.floor(left / TILE); tx <= Math.floor(right / TILE); tx++) if (this.tileBlocks(tx, ty, entity)) return "tile";
    }
    if (entity.mover === "ghost") return null;
    if (entity !== this.player && !entity.roams && this.room) {
      const { left: l, top: t, right: r, bottom: b } = this.bounds;
      if (left < l || top < t || right > r || bottom > b) return "edge";
    }
    for (const other of this.solids) {
      if (other === entity || other.dead || !other.solid || other.ignores?.(entity)) continue;
      if (entity.mover === "fly" && !other.wall) continue;
      if (left < other.right && other.left < right && top < other.bottom && other.top < bottom && !entity.overlaps(other, -0.5)) return other;
    }
    return null;
  }

  /**
   * Move something, one pixel at a time, until it bumps into something.
   * @returns {{x: *, y: *}} What stopped it on each axis: "tile", "edge", a thing, or null.
   */
  move(entity, dx, dy) {
    const bump = { x: null, y: null };
    for (const axis of ["x", "y"]) {
      let rest = axis === "x" ? dx : dy;
      while (rest) {
        const step = clamp(rest, -1, 1);
        const x = entity.x + (axis === "x" ? step : 0), y = entity.y + (axis === "y" ? step : 0);
        const wall = this.blocks(entity, x, y);
        if (wall) {
          bump[axis] = wall;
          break;
        }
        entity.x = x;
        entity.y = y;
        rest -= step;
      }
    }
    return bump;
  }

  /** Whether a line between two points crosses no wall. */
  clearLine(a, b, mover = "fly") {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 6);
    const probe = { mover };
    for (let i = 1; i < steps; i++) {
      const x = lerp(a.x, b.x, i / steps), y = lerp(a.y, b.y, i / steps);
      if (this.tileBlocks(Math.floor(x / TILE), Math.floor(y / TILE), probe)) return false;
    }
    return true;
  }

  /**
   * The direction to walk towards a target around walls, as { x, y }, or null if there is
   * no way. All walkers share one map of distances to the player, so it is cheap.
   */
  pathTo(entity, target = this.player) {
    const field = this.#distances(target);
    const { map } = this;
    const at = entity.ty * map.w + entity.tx;
    let best = field.get(at) ?? Infinity, dir = null;
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const value = field.get(at + dy * map.w + dx);
      if (value !== undefined && value < best) {
        best = value;
        dir = { x: (entity.tx + dx + 0.5) * TILE - entity.x, y: (entity.ty + dy + 0.5) * TILE - entity.y };
      }
    }
    if (!dir) return entity.distance(target) < TILE * 1.5 ? unit(target.x - entity.x, target.y - entity.y) : null;
    return unit(dir.x, dir.y);
  }

  #distances(target) {
    const { map } = this;
    const start = target.ty * map.w + target.tx;
    if (this.pathField?.start === start && this.age - this.pathField.age < 30) return this.pathField.field;
    const field = new Map([[start, 0]]);
    const probe = { mover: "walk" };
    let edge = [start];
    for (let d = 1; edge.length && d < 24; d++) {
      const next = [];
      for (const at of edge) {
        const x = at % map.w, y = Math.floor(at / map.w);
        for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
          const to = (y + dy) * map.w + x + dx;
          if (field.has(to) || this.tileBlocks(x + dx, y + dy, probe)) continue;
          field.set(to, d);
          next.push(to);
        }
      }
      edge = next;
    }
    this.pathField = { start, age: this.age, field };
    return field;
  }

  /**
   * Turn a signal of the room on or off, for its puzzles. Names such as "plate:a" belong to
   * the room, and those that start with "map:" to the whole map.
   */
  signal(name, on = true) {
    const key = name.startsWith("map:") ? name : `${this.room?.id}/${name}`;
    if (Boolean(this.signals.get(key)) === on) return;
    this.signals.set(key, on);
    this.logic?.check();
  }

  // Hits

  /**
   * Hit everything in an area.
   * @param {object} area { x, y, w, h } in pixels, from its left top corner.
   * @param {object} hit See Entity.onHit.
   * @param {Set} done Things that this blow has already hit, which are skipped.
   * @returns {Entity[]} What was hit.
   */
  strike(area, hit, done = new Set()) {
    const struck = [];
    for (const entity of [...this.entities]) {
      if (entity.dead || entity.team === hit.team || done.has(entity) || entity === hit.source || !entity.touches(area)) continue;
      if (entity.onHit(hit)) {
        done.add(entity);
        struck.push(entity);
      }
    }
    if (hit.team === "foe" && this.player.touches(area) && !done.has(this.player)) {
      if (this.player.hurt(hit.damage, hit.source ?? hit)) done.add(this.player);
    }
    return struck;
  }

  /**
   * Change the tiles of an area that a hit can cut, break, burn or melt.
   * @param {string} way "cut", "blast", "light" or "melt".
   */
  breakTiles({ x, y, w, h }, way) {
    let broken = 0;
    for (let ty = Math.floor(y / TILE); ty <= Math.floor((y + h - 0.01) / TILE); ty++) {
      for (let tx = Math.floor(x / TILE); tx <= Math.floor((x + w - 0.01) / TILE); tx++) {
        if (!this.map.inside(tx, ty)) continue;
        const over = OVERS[this.map.over(tx, ty)];
        if (!over[way]) continue;
        broken++;
        this.breakTile(tx, ty, way);
      }
    }
    return broken;
  }

  breakTile(tx, ty, way) {
    const over = OVERS[this.map.over(tx, ty)];
    const x = (tx + 0.5) * TILE, y = (ty + 0.5) * TILE;
    this.setTile(tx, ty, { over: over.name === "crack" ? "rubble" : "none" }, way !== "cut");
    if (way === "cut") {
      this.sound(over.name === "crate" ? "break" : "cut");
      this.scatter(x, y, over.name === "tallgrass" ? "grass" : over.name === "crate" ? "wood" : "leaf");
      drop(this, x, y, over.drops);
      this.state.stats.cut = (this.state.stats.cut ?? 0) + 1;
    } else if (way === "blast") {
      this.sound("break");
      this.scatter(x, y, "stone", 14);
      if (over.name === "crack" || over.name === "boulder") this.secretSoon = 12;
    } else {
      this.sound(way === "light" ? "burn" : "ice_break");
      this.fx("flame_puff", x, y);
    }
    this.game.event("tile", { tx, ty, way });
    // Cracks can be two tiles wide: they open together.
    if (over.name === "crack") for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (OVERS[this.map.over(tx + dx, ty + dy)].name === "crack") this.breakTile(tx + dx, ty + dy, way);
  }

  /** The Quiet has left an enemy. */
  freed(enemy, hit) {
    const { state } = this;
    state.freed[enemy.type] = (state.freed[enemy.type] ?? 0) + 1;
    if (enemy.object) this.cleared.add(enemy.object);
    if (enemy.boss) return;
    this.sound("free");
    this.fx("poof", enemy.x, enemy.y - enemy.z);
    if (enemy.stats.critter) this.spawn("critter", enemy.x, enemy.y, { sprite: enemy.stats.critter });
    if (enemy.props.drop !== null) {
      if (enemy.props.item) this.spawn("item", enemy.x, enemy.y, { item: enemy.props.item, flag: enemy.props.flag, pop: true });
      else drop(this, enemy.x, enemy.y, enemy.props.drop ?? enemy.stats.drops);
    }
    this.game.event("freed", { enemy, hit });
    this.logic?.check();
  }

  drop(x, y, table) {
    return drop(this, x, y, table);
  }

  /** Take one of the small things that lie around. */
  pickUp(kind, from) {
    const { state } = this;
    if (kind.startsWith("note")) {
      progress.addNotes(this, Number(kind.slice(4)));
      this.sound(kind);
    } else if (kind === "heart") {
      this.player.heal(2);
      this.sound("heart");
    } else if (kind === "drum") {
      state.drums = Math.min(state.maxDrums, state.drums + 3);
      this.sound("note5");
    }
    this.fx("glint", from.x, from.y - 6);
  }

  // Looks and sounds

  sound(name, options) {
    this.audio.sfx(name, options);
  }

  /** A sound that is quieter when it is far from the player. */
  soundAt(name, { x, y }, options = {}) {
    const d = Math.hypot(x - this.player.x, y - this.player.y);
    const volume = (options.volume ?? 1) * clamp(1.3 - d / 180, 0, 1);
    if (volume > 0.04) this.sound(name, { ...options, volume, pan: clamp((x - this.player.x) / 200, -0.7, 0.7) });
  }

  /** Play a picture once. Options: rise (pixels per tick upwards), layer, flipX, delay, follow (a thing), loop. */
  fx(sprite, x, y, options = {}) {
    if (!hasSprite(sprite)) return null;
    const effect = { sprite, x, y, age: -(options.delay ?? 0), life: options.life ?? animLength(sprite, options.anim ?? "idle"), ...options };
    this.effects.push(effect);
    return effect;
  }

  /** Throw small particles. colours is a text with characters of the palette. */
  burst(x, y, { count = 8, colours = "7", speed = 1.4, life = 26, gravity = 0.1, z = 4, size = 1, up = 1 } = {}) {
    const { rng } = this;
    for (let i = 0; i < count; i++) {
      const angle = rng.next() * Math.PI * 2, force = rng.range(0.3, 1) * speed;
      this.bits.push({ x, y, z, vx: Math.cos(angle) * force, vy: Math.sin(angle) * force * 0.7, vz: rng.range(0.5, 1.5) * up, colour: rng.pick([...colours]), life: Math.round(life * rng.range(0.6, 1.2)), gravity, size });
    }
    if (this.bits.length > 400) this.bits.splice(0, this.bits.length - 400);
  }

  /** The pieces of something that breaks: "leaf", "grass", "wood", "stone", "pot", "snow" or "ice". */
  scatter(x, y, what, count = 8) {
    const colours = { leaf: "tuvw", grass: "uvw", wood: "bcde", stone: "2345", pot: "cden", snow: "67H", ice: "FGH7" }[what];
    this.burst(x, y, { count, colours, size: what === "grass" ? 1 : 2, speed: 1.3 });
  }

  drawStars(screen, entity) {
    if (hasSprite("stars_stun")) screen.anim("stars_stun", "idle", this.age, entity.x, entity.top - 6 - entity.z);
  }

  shake(ticks = 12, size = 2) {
    if (!this.settings.shake) return;
    this.shakeTicks = Math.max(this.shakeTicks, ticks);
    this.shakeSize = Math.max(size, this.shakeTicks ? this.shakeSize : 0);
  }

  flash(ticks = 6) {
    if (this.settings.flashes) this.flashTicks = ticks;
  }

  hitStop(ticks) {
    this.frozenTicks = Math.max(this.frozenTicks, ticks);
  }

  /** Whether something is in the picture, or close to it. */
  sees({ x, y }, margin = 0) {
    return x > this.camera.x - margin && x < this.camera.x + VIEW_W + margin && y > this.camera.y - margin && y < this.camera.y + PLAY_H + margin;
  }

  // Music

  /** Whether now is close enough to a beat for a hit to be stronger. */
  get inTime() {
    if (!this.beat.playing) return false;
    const wide = { easy: 0.26, normal: 0.2, hard: 0.15 }[this.state.difficulty] + (this.state.worn.includes("note") ? 0.08 : 0);
    return this.beat.phase < wide || this.beat.phase > 1 - wide;
  }

  #tickBeat() {
    const beat = this.audio.beat();
    if (beat.playing) {
      this.beatTick = beat.count !== this.beat.count;
      this.beat = beat;
      return;
    }
    // Enemies and machines wait for beats, so they go on without music. Nothing is "in time" then.
    this.beatTick = this.age % INNER_BEAT === 0;
    this.beat = { count: Math.floor(this.age / INNER_BEAT), phase: (this.age % INNER_BEAT) / INNER_BEAT, tempo: 3600 / INNER_BEAT, playing: false };
  }

  // Cutscenes

  /**
   * Run a cutscene: a generator function that gets a Cutscene (see cutscene.js).
   * Everything else stands still until it ends, unless options.free is true.
   */
  run(script, options = {}) {
    const scene = new Cutscene(this, options);
    const running = { scene, steps: script(scene), waiting: 0, free: options.free ?? false, then: options.then };
    this.scripts.push(running);
    if (!running.free) this.player.stop();
    return running;
  }

  /** Scenes move people through anything. If the player ends inside of a wall, take them to the closest free place. */
  freePlayer() {
    const { player } = this;
    if (!this.map || this.slide || this.blocks(player, player.x, player.y) !== "tile") return;
    for (let r = 2; r < TILE * 4; r += 2) {
      for (let i = 0; i < 16; i++) {
        const x = player.x + Math.cos((i / 8) * Math.PI) * r, y = player.y + Math.sin((i / 8) * Math.PI) * r;
        const ground = this.groundAt(x, y);
        if (ground.fall || ground.deep || this.blocks(player, x, y)) continue;
        player.x = x;
        player.y = y;
        return;
      }
    }
  }

  /** Whether a cutscene or a text holds everything still. */
  get busy() {
    return this.scripts.some((script) => !script.free) || Boolean(this.warping) || Boolean(this.slide);
  }

  #tickScripts() {
    for (const script of [...this.scripts]) {
      if (script.waiting > 0) {
        script.waiting--;
        continue;
      }
      const { value, done } = script.steps.next();
      if (done) {
        this.scripts.splice(this.scripts.indexOf(script), 1);
        if (!script.free) this.freePlayer();
        script.then?.(value);
      } else if (typeof value === "number") {
        script.waiting = Math.max(0, value - 1);
      }
    }
  }

  // The passing of time

  tick() {
    this.age++;
    this.#tickBeat();
    this.audio.update?.();
    if (this.warping) this.#tickWarp();
    this.fadeTicks();
    if (this.shakeTicks > 0 && !--this.shakeTicks) this.shakeSize = 0;
    if (this.flashTicks > 0) this.flashTicks--;
    if (this.banner && ++this.banner.ticks > 200) this.banner = null;
    if (this.dialog) this.dialog.tick(this.input);
    this.#tickScripts();
    if (this.frozenTicks > 0) {
      this.frozenTicks--;
      return;
    }
    this.#listSolids();

    const still = this.busy;
    if (this.slide || !this.warping) this.#tickRooms();
    if (!still) this.player.tick();
    else this.player.tickStill();
    this.player.age++;
    for (const entity of [...this.entities]) {
      entity.age++;
      if (entity.dead || (still && !entity.always)) continue;
      entity.tick();
      if (!entity.dead && !still && entity.overlaps(this.player) && !this.player.hidden) entity.onTouch(this.player);
    }
    if (this.entities.some((entity) => entity.dead)) {
      const gone = this.entities.some((entity) => entity.dead && entity.team === "foe");
      this.entities = this.entities.filter((entity) => !entity.dead);
      if (gone) this.logic?.check();
    }
    if (!still) {
      this.logic?.tick();
      this.map.options.onTick?.(this);
      this.room?.onTick?.(this);
      if (this.map.regions.length && this.age % 8 === 0) {
        this.#updateRegion();
        progress.explore(this);
      }
      this.state.ticks++;
    }
    if (this.changes.length && this.age % 6 === 0) this.#tickChanges();
    if (this.live.length && this.age % 6 === 3 && !this.slide) this.#tickLive();
    if (this.rainTicks > 0 && !--this.rainTicks) {
      this.weather.override = null;
      this.signal("map:rain", false);
    }
    if (this.secretSoon && !--this.secretSoon) this.sound("secret");
    this.#tickEffects();
    this.weather.tick();
    if (!this.slide) this.#tickCamera();
    this.#stream();
  }

  #listSolids() {
    this.solids = this.entities.filter((entity) => entity.solid);
    this.platforms = this.entities.filter((entity) => entity.isPlatform);
  }

  /** The moving floor under a point, if there is one. */
  platformAt(x, y) {
    return this.platforms.find((platform) => platform.touchesPoint(x, y));
  }

  fadeTicks() {
    if (!this.warping && this.fade !== this.fadeTarget) {
      this.fade = Math.abs(this.fade - this.fadeTarget) < 0.04 ? this.fadeTarget : this.fade + Math.sign(this.fadeTarget - this.fade) * 0.04;
    }
  }

  #tickEffects() {
    for (const effect of this.effects) {
      effect.age++;
      if (effect.rise) effect.y -= effect.rise;
      if (effect.vx) effect.x += effect.vx;
      if (effect.follow) {
        effect.x = effect.follow.x;
        effect.y = effect.follow.y;
      }
    }
    this.effects = this.effects.filter((effect) => effect.loop ? !effect.done : effect.age < effect.life);
    for (const bit of this.bits) {
      bit.life--;
      bit.x += bit.vx;
      bit.y += bit.vy;
      bit.z += bit.vz;
      bit.vz -= bit.gravity;
      if (bit.z < 0) {
        bit.z = 0;
        bit.vz *= -0.4;
        bit.vx *= 0.6;
        bit.vy *= 0.6;
      }
    }
    this.bits = this.bits.filter((bit) => bit.life > 0);
  }

  #cameraFor({ x, y }) {
    const { left, top, right, bottom } = this.bounds;
    return {
      x: clamp(x - VIEW_W / 2, left, Math.max(left, right - VIEW_W)),
      y: clamp(y - PLAY_H / 2, top, Math.max(top, bottom - PLAY_H)),
    };
  }

  #snapCamera() {
    this.camera = this.#cameraFor(this.cameraTarget ?? this.player);
  }

  #tickCamera() {
    const target = this.#cameraFor(this.cameraTarget ?? this.player);
    const ease = this.cameraTarget ? 0.07 : 0.14;
    for (const axis of ["x", "y"]) {
      const gap = target[axis] - this.camera[axis];
      this.camera[axis] = Math.abs(gap) < 0.3 ? target[axis] : this.camera[axis] + gap * ease;
    }
  }

  // Drawing

  draw(screen) {
    const { map, player } = this;
    const shakeX = this.shakeTicks > 0 ? Math.round(Math.sin(this.age * 2.7) * this.shakeSize) : 0;
    const shakeY = this.shakeTicks > 0 ? Math.round(Math.cos(this.age * 3.9) * this.shakeSize) : 0;
    const cx = Math.round(this.camera.x) + shakeX, cy = Math.round(this.camera.y) + shakeY;
    screen.tick = this.age;
    screen.setClip(0, HUD_H, VIEW_W, PLAY_H);
    screen.ox = -cx;
    screen.oy = HUD_H - cy;
    const x0 = Math.floor(cx / TILE), y0 = Math.floor(cy / TILE), x1 = Math.floor((cx + VIEW_W - 1) / TILE), y1 = Math.floor((cy + PLAY_H - 1) / TILE);
    drawGround(screen, map, x0, y0, x1, y1, this.age);
    map.options.drawFloor?.(this, screen);

    const things = this.entities.filter((entity) => !entity.dead && this.sees(entity, 80));
    for (const entity of things) if (entity.layer === "floor") entity.draw(screen);
    for (const entity of things) if (entity.shadow && entity.layer !== "floor" && !entity.noShadow) screen.shadow(entity.x, entity.bottom - 1, Math.max(2, entity.shadow - entity.z / 12));

    // What stands is drawn from north to south, so that what is closer hides what is behind.
    const standing = [];
    for (let ty = y0; ty <= y1 + 3; ty++) {
      for (let tx = x0 - 2; tx <= x1 + 2; tx++) {
        if (!map.inside(tx, ty) || !OVERS[map.overs[ty * map.w + tx]].tall) continue;
        const tall = tallTile(map, tx, ty, this.age);
        if (tall) standing.push([(ty + 1) * TILE - 1, () => screen.image(tall.image, tx * TILE + tall.dx, ty * TILE + tall.dy)]);
      }
    }
    for (const placed of this.props) {
      const { w, h } = getFrame(placed.sprite);
      const image = [w + 40, h + 30];
      if (placed.x + image[0] / 2 < cx || placed.x - image[0] / 2 > cx + VIEW_W || placed.bottom < cy || placed.bottom - image[1] > cy + PLAY_H) continue;
      standing.push([placed.bottom - 1, () => this.#drawProp(screen, placed)]);
    }
    for (const entity of things) if (entity.layer === "stand") standing.push([entity.bottom + entity.sort, () => entity.draw(screen)]);
    if (!player.hidden) {
      if (player.shadow) screen.shadow(player.x, player.bottom - 1, Math.max(2, player.shadow - player.z / 10));
      standing.push([player.bottom + 0.5, () => player.draw(screen)]);
    }
    standing.sort((a, b) => a[0] - b[0]);
    for (const [, draw] of standing) draw();

    for (const bit of this.bits) screen.rect(bit.x, bit.y - bit.z, bit.size, bit.size, bit.colour);
    for (const entity of things) if (entity.layer === "sky") entity.draw(screen);
    for (const effect of this.effects) {
      if (effect.age < 0) continue;
      const y = effect.y + (effect.dy ?? 0);
      if (effect.frame) screen.sprite(effect.sprite, effect.frame, effect.x, y, effect);
      else screen.anim(effect.sprite, effect.anim ?? "idle", effect.age, effect.x, y, effect);
    }
    for (const entity of things) entity.drawOver?.(screen);
    player.drawOver?.(screen);
    this.weather.draw(screen, cx, cy);
    map.options.drawOver?.(this, screen);
    this.#light(screen, things);
    if (this.flashTicks > 0 && this.flashTicks % 4 > 1) screen.shade(cx, cy, VIEW_W, PLAY_H, -2);
    screen.ox = screen.oy = 0;
    screen.resetClip();
    screen.fade = this.fade;
  }

  #drawProp(screen, placed) {
    const { prop, sprite, x, bottom, frame, seed } = placed;
    const { frames } = getSprite(sprite);
    if (frame !== null) screen.sprite(sprite, frame, x, bottom);
    else if (frames.night && this.darkness > 0.2) screen.sprite(sprite, "night", x, bottom);
    else if (prop.anim) screen.anim(sprite, prop.anim, this.age + seed, x, bottom);
    else screen.sprite(sprite, frames.day ? "day" : undefined, x, bottom);
    if (prop.sails && !placed.object.still) {
      const [sx, sy] = this.#cornerOf(placed);
      screen.anim("windmill_sails", "idle", this.age + seed, sx + prop.sails[0], sy + prop.sails[1]);
    }
    if (prop.smoke && !placed.object.still && (this.age + seed) % 46 === 0) {
      const [sx, sy] = this.#cornerOf(placed);
      this.fx("chimney_smoke", sx + prop.smoke[0], sy + prop.smoke[1], { rise: 0.25, vx: 0.12 });
    }
  }

  /** The left top corner of the picture of a prop, in pixels of the map. */
  #cornerOf({ sprite, x, bottom }) {
    const { w, h } = getFrame(sprite);
    return [Math.round(x - w / 2), bottom - h];
  }

  #light(screen, things) {
    const dark = this.darkness;
    screen.tint = this.weather.tint;
    screen.darkTint = this.room?.darkTint ?? this.map.options.darkTint ?? this.weather.darkTint;
    if (dark <= 0) {
      if (screen.tint.some((value) => value !== 1)) screen.beginLight(1);
      screen.unlit = HUD_H;
      return;
    }
    screen.beginLight(1 - dark);
    screen.unlit = HUD_H;
    const flicker = Math.sin(this.age * 0.21) * 1.5 + Math.sin(this.age * 0.087) * 1.5;
    const { player } = this;
    const lamp = this.state.gear.lamp || this.state.tools.includes("lamp");
    screen.addLight(player.x, player.y - 6, (lamp ? 84 : 40) + flicker, 0.95);
    for (const entity of things) if (entity.light) screen.addLight(entity.x, entity.y - entity.z - 4, entity.light.r + flicker, entity.light.strength ?? 0.9);
    for (const placed of this.props) {
      if (!placed.prop.lights || !this.sees({ x: placed.x, y: placed.bottom }, 180)) continue;
      const [x, y] = this.#cornerOf(placed);
      for (const [lx, ly, r] of placed.prop.lights) screen.addLight(x + lx, y + ly, r + flicker, 0.9);
    }
    for (const { x, y, r, strength } of this.map.lights ?? []) if (this.sees({ x, y }, r)) screen.addLight(x, y, r + flicker, strength ?? 0.9);
  }

  /** How dark it is here, from 0 to 1. */
  get darkness() {
    return this.darkOverride ?? this.room?.dark ?? this.map.options.dark ?? this.weather.darkness;
  }
}

function unit(x, y) {
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
}

function isOutdoors(map) {
  return map.regions.length > 0 || Boolean(map.options.outdoors);
}

export { mapInfo, hasKind };
