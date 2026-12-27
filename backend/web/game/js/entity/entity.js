// What every thing in the world has in common, and the list of the kinds of thing.

import { TILE } from "../core/const.js";

const kinds = new Map();
const missing = new Set();

/** Add a kind of thing, so that maps can use it as { type: name }. */
export function register(type, kind) {
  if (kinds.has(type)) throw new Error(`There are two kinds of thing called ${type}`);
  kinds.set(type, kind);
}

export function hasKind(type) {
  return kinds.has(type);
}

export function kindOf(type) {
  return kinds.get(type);
}

export function kindNames() {
  return [...kinds.keys()];
}

/** Kinds that some map asked for, and that do not exist. */
export function missingKinds() {
  return [...missing];
}

/** Make a thing. x and y are the middle of its box, in pixels. */
export function create(world, type, x, y, props = {}) {
  let Kind = kinds.get(type);
  if (!Kind) {
    // A mistake in a map should not stop the game. A test makes sure that this never happens.
    missing.add(type);
    Kind = Entity;
  }
  const entity = new Kind(world, x, y, props);
  entity.type = type;
  return entity;
}

export class Entity {
  constructor(world, x, y, props = {}) {
    this.world = world;
    this.props = props; // what the map says about it
    this.id = props.id ?? null; // to find it: world.find(id)
    this.x = x; // the middle of its box, which is what bumps into walls
    this.y = y;
    this.w = props.w ?? 12;
    this.h = props.h ?? 10;
    this.z = 0; // height above the ground
    this.dir = props.dir ?? "down";
    this.age = 0; // ticks since it appeared
    this.dead = false; // it disappears at the end of the tick
    this.solid = false; // others bump into it
    this.team = "none"; // "hero", "foe" or "none". Hits only reach other teams
    this.mover = "walk"; // "walk", "fly" (over water, pits and low things), "swim" or "ghost" (through everything)
    this.layer = "stand"; // "floor" is drawn below everything else, "stand" by its place, "sky" above
    this.sort = 0; // pixels to seem closer than it is, when things are drawn from back to front
    this.always = props.always ?? false; // keeps moving during dialogues and cutscenes
    this.light = null; // { r, strength } in the dark
    this.shadow = 0; // half of the width of its shadow
  }

  get left() { return this.x - this.w / 2; }
  get right() { return this.x + this.w / 2; }
  get top() { return this.y - this.h / 2; }
  get bottom() { return this.y + this.h / 2; }
  get tx() { return Math.floor(this.x / TILE); }
  get ty() { return Math.floor(this.y / TILE); }

  /** Its box as { x, y, w, h }, where x and y are the left top corner. */
  box(grow = 0) {
    return { x: this.left - grow, y: this.top - grow, w: this.w + grow * 2, h: this.h + grow * 2 };
  }

  overlaps(other, grow = 0) {
    return this.left - grow < other.right && other.left < this.right + grow
      && this.top - grow < other.bottom && other.top < this.bottom + grow;
  }

  touches({ x, y, w, h }) {
    return this.left < x + w && x < this.right && this.top < y + h && y < this.bottom;
  }

  distance(other) {
    return Math.hypot(other.x - this.x, other.y - this.y);
  }

  /** Called 60 times a second while it is active. */
  tick() {}

  /** Draw it. Its feet are at this.x, this.bottom - this.z. */
  draw(screen) {}

  /** Called when it appears in the world. */
  onSpawn() {}

  /**
   * Called when something hits it.
   * @param {object} hit { kind, damage, team, x, y (where it comes from), knock, inTime, source }
   *   kind is "fork", "spin", "cymbal", "blast", "fire", "sun", "ice", "hook", "throw", "touch", "shot"...
   * @returns {boolean} Whether it was hit. false lets the hit go on, as if nothing was there
   */
  onHit(hit) {
    return false;
  }

  /** Called each tick while the player's box overlaps its own. */
  onTouch(player) {}

  /** Add a method called interact(player) to make it react to the attack button. */

  remove() {
    this.dead = true;
  }
}
