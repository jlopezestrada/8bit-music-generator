// Things of dungeons and houses: chests, doors, switches, torches, blocks, pots...

import { TILE, DIRS, clamp } from "../core/const.js";
import { getSprite, hasAnim, hasSprite } from "../gfx/sprite.js";
import { check, setFlag } from "../world/progress.js";
import { ITEMS } from "../data/items.js";
import { register, Entity } from "./entity.js";
import { Actor } from "./actor.js";

/** The first of some frame names that a sprite has. */
export function frameOf(sprite, ...names) {
  const { frames } = getSprite(sprite);
  return names.find((name) => name in frames) ?? Object.keys(frames)[0];
}

/**
 * A chest. Properties: item (see data/items.js), count, flag (its own by default), big.
 * With "hidden" and an id, it appears through the logic of the room.
 */
class Chest extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 14, h: 12, ...props });
    this.solid = true;
    this.sprite = props.big ? "chest_big" : "chest";
    this.flag = props.flag ?? `chest:${world.map.id}:${Math.floor(x / TILE)},${Math.floor(y / TILE)}`;
    this.opened = check(world, this.flag);
    this.hookable = "pull";
    this.shadow = 7;
  }

  usable(player) {
    return !this.opened && player.y > this.y - 4;
  }

  interact() {
    const { world, props } = this;
    this.opened = true;
    setFlag(world, this.flag);
    world.sound("chest");
    if (props.id) world.signal(`open:${props.id}`);
    const chest = this;
    world.run(function* (c) {
      yield 26;
      if (props.item) yield* c.give(props.item, { count: props.count ?? 1 });
      else yield* c.say("It is empty. It smells of old music.");
      if (props.after) yield* props.after(c, chest);
    });
  }

  draw(screen) {
    screen.sprite(this.sprite, this.opened ? frameOf(this.sprite, "open") : frameOf(this.sprite, "shut", "closed"), this.x, this.bottom + 1);
  }
}
register("chest", Chest);

/**
 * Something to pick up by touching it, which is shown to the player.
 * Properties: item, count, flag, quiet (no text), sprite, pop (jumps out).
 */
class Item extends Actor {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 12, h: 12, ...props });
    this.item = props.item;
    this.flag = props.flag ?? (props.pop ? null : `item:${world.map.id}:${Math.floor(x / TILE)},${Math.floor(y / TILE)}`);
    if (this.flag && check(world, this.flag)) this.dead = true;
    this.sprite = props.sprite ?? { key: "pickup_key", heart_piece: "pickup_heart_piece" }[props.item] ?? ITEMS[props.item.split(":")[0]]?.icon;
    this.hookable = "take";
    this.shadow = 5;
    if (props.pop) this.hop(2.4);
    this.keep = Boolean(props.pop);
  }

  tick() {
    this.tickBody();
  }

  onHit(hit) {
    if (hit.kind === "cymbal" && this.age > 20) this.take();
    return false;
  }

  onTouch() {
    if (this.age > 24 || !this.props.pop) this.take();
  }

  take() {
    if (this.dead) return;
    this.dead = true;
    if (this.flag) setFlag(this.world, this.flag);
    const { item, count = 1, quiet, after } = this.props;
    const small = item === "key" && this.world.state.flags.saw_key;
    if (item === "key") setFlag(this.world, "saw_key");
    this.world.run(function* (c) {
      if (small || quiet) {
        yield* c.give(item, { count, quiet: true });
        c.sound(item === "key" ? "key" : "note20");
      } else {
        yield* c.give(item, { count });
      }
      if (after) yield* after(c);
    });
  }

  draw(screen) {
    const bob = this.z > 0 ? this.z : Math.sin(this.age * 0.08) * 1.5 + 1.5;
    screen.anim(this.sprite, "idle", this.age, this.x, this.bottom - bob);
    if (this.age % 50 === 0) this.world.fx("glint", this.x + 4, this.y - 4);
  }
}
register("item", Item);

/** A door between rooms. Exits of the maps make them: see world/map.js. */
class Door extends Entity {
  constructor(world, x, y, props) {
    const across = props.side === "n" || props.side === "s";
    super(world, x, y, { w: across ? 32 : 16, h: across ? 16 : 32, ...props });
    this.kind = props.kind;
    this.wall = true; // it also stops what flies
    this.flag = props.flag;
    this.opened = this.kind === "shut" ? false : check(world, this.flag);
    this.solid = !this.opened;
    this.sprite = `door_${this.kind}`;
    if (hasSprite(`${this.sprite}_${world.map.baseTheme}`)) this.sprite += `_${world.map.baseTheme}`;
    this.layer = "stand";
    this.sort = props.side === "n" ? -10 : 0;
    this.moving = 0;
    if (this.kind === "oneway") this.solid = false;
    if (this.kind === "shut" && check(world, this.flag)) this.opened = !(this.solid = false);
  }

  ignores(entity) {
    // Doors that shut wait until nobody stands in them.
    return this.kind === "shut" && entity === this.world.player && this.overlaps(entity, 1);
  }

  onPush(dir, player) {
    if (this.opened) return;
    const { world } = this;
    const { state, map } = world;
    const id = map.options.dungeonId ?? map.id;
    if (this.kind === "key") {
      if (!state.keys[id]) return this.#explain("door_locked", "Locked. It needs a small key.");
      state.keys[id]--;
      setFlag(world, this.flag);
      world.sound("unlock");
      this.open();
    } else if (this.kind === "boss") {
      if (!state.dungeon[id]?.bossKey) return this.#explain("door_boss", "A great lock with the shape of a clef.");
      setFlag(world, this.flag);
      world.sound("unlock");
      this.open();
    } else {
      player.pushing = -40;
    }
  }

  /** Say something about a door, the first times that the player pushes it. */
  #explain(flag, text) {
    const { world } = this;
    world.player.pushing = -60;
    world.sound("error");
    if (world.state.flags[flag]) return;
    setFlag(world, flag);
    world.run(function* (c) { yield* c.say(text); });
  }

  open(quiet = false) {
    if (this.opened && !this.solid) return;
    this.opened = true;
    this.solid = false;
    if (this.props.kind === "shut" && this.props.stay !== false) setFlag(this.world, this.flag);
    if (quiet) return;
    this.moving = 18;
    this.world.sound("door_open");
  }

  shut(quiet = false) {
    if (!this.opened) return;
    this.opened = false;
    this.solid = true;
    delete this.world.state.flags[this.flag];
    if (quiet) return;
    this.moving = -18;
    this.world.sound("door_shut");
  }

  onHit(hit) {
    if (this.kind !== "crack" || hit.kind !== "blast" || this.opened) return false;
    setFlag(this.world, this.flag);
    this.world.scatter(this.x, this.y, "stone", 16);
    this.world.sound("break");
    this.world.secretSoon = 14;
    this.open(true);
    return true;
  }

  tick() {
    if (this.moving) this.moving -= Math.sign(this.moving);
  }

  draw(screen) {
    const { side } = this.props;
    if (this.kind === "oneway") return;
    if (this.opened && this.moving <= 0) return;
    const { frames, anims } = getSprite(this.sprite);
    let frame = side in frames ? side : Object.keys(frames)[0];
    if (this.moving) {
      const steps = anims[`${side}_open`]?.frames ?? [0, 1, 2].map((i) => `${side}_open${i}`).filter((name) => name in frames);
      const t = this.moving > 0 ? 1 - this.moving / 18 : -this.moving / 18;
      if (steps.length) frame = steps[Math.min(steps.length - 1, Math.floor(t * steps.length))];
    }
    screen.sprite(this.sprite, frame, this.x, this.bottom);
  }
}
register("door", Door);

/**
 * A crystal that hits turn on. Properties: id, toggle (turns off again with another hit),
 * time (ticks until it turns off by itself), signal (its own by default: "switch:id").
 */
class Crystal extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 12, h: 12, ...props });
    this.solid = true;
    this.signal = props.signal ?? `switch:${props.id}`;
    this.keep = true;
    this.on = Boolean(props.flag && check(world, props.flag)) || this.#isLit();
    this.rest = 0;
    this.ticksLeft = 0;
    this.light = { r: 26, strength: 0.6 };
  }

  onSpawn() {
    if (this.on) this.world.signal(this.signal, true);
  }

  #isLit() {
    return Boolean(this.world.signals.get(this.signal.startsWith("map:") ? this.signal : `${this.world.room?.id}/${this.signal}`));
  }

  onHit(hit) {
    if (hit.team !== "hero" || this.rest > 0) return false;
    this.on = this.#isLit(); // another crystal can share the signal
    if (this.on && !this.props.toggle && !this.props.time) return true;
    this.rest = 24;
    this.set(!this.on || Boolean(this.props.time));
    this.world.sound("switch");
    this.world.fx("glint", this.x, this.y - 6);
    return true;
  }

  set(on) {
    this.on = on;
    this.ticksLeft = on && this.props.time ? this.props.time : 0;
    if (this.props.flag) setFlag(this.world, this.props.flag, on);
    this.world.signal(this.signal, on);
  }

  tick() {
    if (this.rest > 0) this.rest--;
    if (this.age % 8 === 0 && !this.ticksLeft) this.on = this.#isLit();
    if (this.ticksLeft > 0) {
      this.ticksLeft--;
      if (this.ticksLeft % 30 === 0) this.world.sound("count", { volume: this.ticksLeft < 120 ? 0.7 : 0.35 });
      if (!this.ticksLeft) this.set(false);
    }
  }

  draw(screen) {
    const sprite = "switch_crystal";
    if (this.rest > 12 && hasAnim(sprite, "hit")) screen.anim(sprite, "hit", 24 - this.rest, this.x, this.bottom + 1);
    else screen.sprite(sprite, frameOf(sprite, this.on ? "on" : "off"), this.x, this.bottom + 1);
  }
}
register("crystal", Crystal);

/**
 * A plate on the floor. Properties: id, stay (stays down), heavy (only blocks and
 * echoes press it), signal ("plate:id" by default).
 */
class Plate extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 12, h: 12, ...props });
    this.layer = "floor";
    this.signal = props.signal ?? `plate:${props.id}`;
    this.on = false;
    this.locked = false;
  }

  tick() {
    if (this.locked) return;
    const { world } = this;
    const presses = (thing) => !thing.dead && thing.z < 4 && this.overlaps(thing, -2) && !thing.carried;
    const on = (!this.props.heavy && presses(world.player) && world.player.state !== "hook")
      || world.entities.some((thing) => thing.weight && presses(thing));
    if (on === this.on) return;
    this.on = on;
    world.sound("plate", { pitch: on ? 1 : 0.8 });
    world.signal(this.signal, on);
    if (on && this.props.stay) this.locked = true;
  }

  draw(screen) {
    screen.sprite("switch_floor", frameOf("switch_floor", this.on ? "down" : "up"), this.x, this.y + 8);
  }
}
register("plate", Plate);

/** A lever to pull with the attack button. Properties: id, signal ("switch:id"), flag. */
class Lever extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 12, h: 10, ...props });
    this.solid = true;
    this.signal = props.signal ?? `switch:${props.id}`;
    this.on = Boolean(props.flag && check(world, props.flag));
  }

  onSpawn() {
    if (this.on) this.world.signal(this.signal, true);
  }

  interact() {
    this.on = !this.on;
    this.world.sound("switch");
    if (this.props.flag) setFlag(this.world, this.props.flag, this.on);
    this.world.signal(this.signal, this.on);
    this.props.run?.(this.world, this.on);
  }

  onHit(hit) {
    if (hit.kind !== "cymbal" && hit.kind !== "hook") return false;
    this.interact();
    return true;
  }

  draw(screen) {
    screen.sprite("lever", frameOf("lever", this.on ? "right" : "left"), this.x, this.bottom + 1);
  }
}
register("lever", Lever);

/**
 * A torch. Properties: id, lit (from the start), time (ticks until it goes out),
 * sprite ("torch", "brazier" or "wall_torch").
 */
class Torch extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 12, h: 10, ...props });
    this.sprite = props.sprite ?? "torch";
    this.solid = this.sprite !== "wall_torch";
    this.lit = props.lit ?? false;
    this.signal = `torch:${props.id}`;
    this.ticksLeft = 0;
    this.#shine();
  }

  onSpawn() {
    if (this.lit && this.props.id) this.world.signal(this.signal, true);
  }

  #shine() {
    this.light = this.lit ? { r: this.props.r ?? 72, strength: 0.95 } : null;
  }

  set(lit) {
    this.lit = lit;
    this.ticksLeft = lit ? this.props.time ?? 0 : 0;
    this.#shine();
    if (this.props.id) this.world.signal(this.signal, lit);
  }

  onHit(hit) {
    if (hit.kind === "fire" || hit.kind === "sun") {
      if (!this.lit) {
        this.set(true);
        this.world.sound("fire");
      }
      return false; // the fire goes on
    }
    if ((hit.kind === "ice" || hit.kind === "wind") && this.lit && !this.props.always) {
      this.set(false);
      this.world.sound("freeze");
      return true;
    }
    return false;
  }

  tick() {
    if (this.ticksLeft > 0 && !--this.ticksLeft) {
      this.set(false);
      this.world.fx("dust", this.x, this.y - 6);
    }
    if (this.lit && this.age % 150 === 0) this.world.soundAt("burn", this, { volume: 0.12 });
  }

  draw(screen) {
    if (this.lit) screen.anim(this.sprite, hasAnim(this.sprite, "lit") ? "lit" : "idle", this.age, this.x, this.bottom + 1);
    else screen.sprite(this.sprite, frameOf(this.sprite, "unlit"), this.x, this.bottom + 1);
  }
}
register("torch", Torch);

/**
 * A block to push, one tile at a time. Properties: id, sprite, slides (goes on until it bumps, for
 * ice), once (can only be moved one time), dirs (allowed: "ew", "ns"), goal: { x, y } tile of
 * the room whose signal is "block:id". Plates feel blocks too.
 */
export class Block extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 16, h: 16, ...props });
    this.solid = true;
    this.wall = props.wall ?? false;
    this.weight = true;
    this.falls = true;
    this.sprite = props.sprite ?? "block";
    this.start = { x, y };
    this.moved = 0;
    this.way = null;
    this.rest = 0;
  }

  onPush(dir) {
    const { props } = this;
    if (this.way || (props.once && this.moved)) return;
    if (props.dirs && !props.dirs.includes({ left: "w", right: "e", up: "n", down: "s" }[dir])) return;
    const { x, y } = DIRS[dir];
    if (this.#blocked(x, y)) {
      this.world.player.pushing = 0;
      return;
    }
    this.way = { x, y, left: TILE };
    this.moved++;
    this.world.sound("push");
  }

  #blocked(x, y) {
    const probe = { mover: "walk", w: 14, h: 14, falls: true, swims: true, overlaps: () => false };
    const wall = this.world.blocks(Object.assign(probe, { solid: false }), this.x + x * TILE, this.y + y * TILE);
    if (wall && wall !== this) return true;
    return this.world.foes.some((foe) => foe.touches({ x: this.left + x * TILE, y: this.top + y * TILE, w: 16, h: 16 }));
  }

  tick() {
    if (!this.way) return;
    const speed = this.props.slides ? 2 : 1;
    this.x += this.way.x * speed;
    this.y += this.way.y * speed;
    this.way.left -= speed;
    if (this.way.left > 0) return;
    const { x, y } = this.way;
    this.way = null;
    this.x = (this.tx + 0.5) * TILE;
    this.y = (this.ty + 0.5) * TILE;
    const ground = this.world.map.groundTile(this.tx, this.ty);
    if (ground.fall || (ground.deep && !ground.burn)) return this.#sink(ground);
    if (this.props.slides && !this.#blocked(x, y)) {
      this.way = { x, y, left: TILE };
      return;
    }
    if (this.props.slides) this.world.sound("plate", { pitch: 0.7 });
    this.#checkGoal();
  }

  /** It fills a hole, so that it can be crossed. */
  #sink(ground) {
    this.dead = true;
    this.world.sound(ground.fall ? "fall" : "splash");
    if (this.props.fills !== false) this.world.setTile(this.tx, this.ty, { ground: "floor2" }, this.props.keep);
    else this.world.spawn("block", this.start.x, this.start.y, this.props);
    if (this.props.id) this.world.signal(`sunk:${this.props.id}`);
  }

  #checkGoal() {
    const { goal, id } = this.props;
    if (!id) return;
    const { room } = this.world;
    const there = goal ? this.tx - (room?.x ?? 0) === goal.x && this.ty - (room?.y ?? 0) === goal.y : this.moved > 0;
    this.world.signal(`block:${id}`, there);
  }

  draw(screen) {
    screen.sprite(this.sprite, undefined, this.x, this.y + 8);
  }
}
register("block", Block);

/**
 * Blocks that a crystal raises and lowers. Properties: colour ("red" or "blue"), signal
 * (when it is on, the blue ones are up and the red ones down).
 */
class ColourBlock extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 16, h: 16, ...props });
    this.sprite = `block_${props.colour}`;
    this.wall = false;
    this.#read();
  }

  #read() {
    const { signal } = this.props;
    const on = Boolean(this.world.signals.get(signal.startsWith("map:") ? signal : `${this.world.room?.id}/${signal}`));
    this.up = on === (this.props.colour === "blue");
    this.solid = this.up;
    this.layer = this.up ? "stand" : "floor";
  }

  tick() {
    // It never comes up below the player.
    if (this.up || !this.overlaps(this.world.player)) this.#read();
  }

  draw(screen) {
    screen.sprite(this.sprite, frameOf(this.sprite, this.up ? "raised" : "lowered"), this.x, this.y + 8);
  }
}
register("colour_block", ColourBlock);

/** A pot, to lift and throw. Properties: sprite, item or drop (what is inside). */
export class Pot extends Actor {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 12, h: 10, ...props });
    this.solid = true;
    this.sprite = props.sprite ?? (hasSprite(`pot_${world.map.baseTheme}`) ? `pot_${world.map.baseTheme}` : "pot");
    this.shadow = 6;
    this.hitSet = new Set();
  }

  get noPrompt() { return true; }

  usable() {
    return !this.flying;
  }

  interact(player) {
    player.lift(this);
  }

  lifted() {
    this.carried = true;
    this.solid = false;
    this.sort = 1;
    this.keepRoom = true;
    this.#uncover();
  }

  thrown(vx, vy) {
    this.carried = false;
    this.flying = true;
    this.keepRoom = false;
    this.sort = 0;
    this.mover = "fly";
    this.roams = true;
    this.friction = 0;
    this.vx = vx;
    this.vy = vy;
    this.z = 15;
    this.vz = 0.2;
  }

  tick() {
    if (this.carried) return;
    this.tickBody();
    if (!this.flying) return;
    const struck = this.world.strike(this.box(3), { kind: "throw", damage: 2, team: "hero", x: this.x - this.vx * 4, y: this.y - this.vy * 4, source: this }, this.hitSet);
    if (struck.length || (!this.vx && !this.vy)) this.smash();
  }

  onLand() {
    if (this.flying) this.smash();
  }

  onHit(hit) {
    if (this.carried || hit.team !== "hero" || hit.kind === "ice" || hit.kind === "throw") return false;
    this.#uncover();
    this.smash();
    return true;
  }

  /** What was under it. */
  #uncover() {
    if (this.props.under) this.world.reveal(this.props.under);
    if (this.props.id) this.world.signal(`pot:${this.props.id}`);
  }

  smash() {
    if (this.dead) return;
    this.dead = true;
    const { world, props } = this;
    world.sound("break");
    world.scatter(this.x, this.y, props.bits ?? "pot");
    if (props.item) world.spawn("item", this.x, this.y, { item: props.item, flag: props.flag, pop: true });
    else if (!this.carried) world.drop(this.x, this.y, props.drop ?? "pot");
    if (this.object) world.cleared.add(this.object);
  }

  draw(screen) {
    screen.sprite(this.sprite, undefined, this.x, this.bottom + 1 - this.z);
  }
}
register("pot", Pot);

/** A heavy rock, which needs the gloves. */
class Rock extends Pot {
  constructor(world, x, y, props) {
    super(world, x, y, { sprite: "rock_heavy", bits: "stone", drop: "none", ...props });
  }

  get noPrompt() { return !this.world.state.gear.gloves; }

  interact(player) {
    if (this.world.state.gear.gloves) return player.lift(this);
    this.world.sound("error");
    if (this.world.state.flags.saw_rock) return;
    setFlag(this.world, "saw_rock");
    this.world.run(function* (c) { yield* c.say("tick", "Too heavy! We need better gloves for that."); });
  }

  onHit(hit) {
    return hit.kind === "blast" ? super.onHit(hit) : false;
  }
}
register("rock", Rock);

/**
 * A picture without any other use, such as a table. Properties: sprite, anim or frame,
 * solid, w, h, layer ("floor", "stand" or "sky"), text (said when it is used), light, dy.
 */
class Decor extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 14, h: 12, ...props });
    this.solid = props.solid ?? props.layer !== "floor";
    this.layer = props.layer ?? "stand";
    this.light = props.light ?? null;
    this.sort = props.sort ?? 0;
    if (props.text) this.interact = () => this.#talk();
  }

  #talk() {
    const { text } = this.props;
    this.world.run(typeof text === "function" ? text : function* (c) { for (const line of [text].flat()) yield* c.say(line); });
  }

  pose(anim) {
    this.posed = anim;
  }

  draw(screen) {
    const { sprite, anim, frame, dy = 0, flipX } = this.props;
    const y = this.bottom + 1 + dy - this.z;
    if (this.posed) screen.anim(sprite, this.posed, this.age, this.x, y, { flipX });
    else if (frame) screen.sprite(sprite, frame, this.x, y, { flipX });
    else screen.anim(sprite, anim ?? "idle", this.age, this.x, y, { flipX });
  }
}
register("decor", Decor);

/** A jet of fire, spikes or steam that comes and goes. Properties: dir, on, off (ticks), offset, length (tiles), damage, beat (true to follow the music: count of beats on and off). */
class Jet extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 12, h: 12, ...props });
    this.on = false;
    this.clock = props.offset ?? 0;
  }

  tick() {
    const { props, world } = this;
    const { on = 60, off = 70, length = 2 } = props;
    if (props.beat) this.clock = world.beat.count + (props.offset ?? 0) + world.beat.phase;
    else this.clock++;
    const [a, b] = props.beat ? [props.beat[0], props.beat[0] + props.beat[1]] : [on, on + off];
    const before = this.on;
    this.on = this.clock % b < a;
    this.soon = !this.on && b - (this.clock % b) < (props.beat ? 0.5 : 16);
    if (this.on && !before && world.sees(this)) world.soundAt("fire", this, { volume: 0.4 });
    this.light = this.on ? { r: 40, strength: 0.7 } : null;
    if (!this.on) return;
    const { x, y } = DIRS[this.dir];
    const area = { x: this.x - 6 + Math.min(0, x * length * TILE), y: this.y - 6 + Math.min(0, y * length * TILE), w: 12 + Math.abs(x) * length * TILE, h: 12 + Math.abs(y) * length * TILE };
    if (world.player.touches(area)) world.player.hurt(props.damage ?? 1, this);
  }

  draw(screen) {
    const { length = 2, sprite = "flame_jet" } = this.props;
    const { x, y } = DIRS[this.dir];
    screen.sprite("pipe_vent", undefined, this.x, this.y + 8);
    if (this.soon && this.age % 4 < 2) screen.px(this.x, this.y - 2, "p");
    if (!this.on) return;
    for (let i = 1; i <= length; i++) screen.anim(sprite, "idle", this.age + i * 5, this.x + x * i * TILE, this.y + 8 + y * i * TILE);
  }
}
register("jet", Jet);

/**
 * A floor that moves between places and carries who stands on it. Properties: path
 * ([[dx, dy], ...] in tiles from its start), speed, wait (ticks), size (tiles), signal (moves only when on).
 */
class Platform extends Entity {
  constructor(world, x, y, props) {
    const size = (props.size ?? 2) * TILE;
    super(world, x, y, { ...props, w: size, h: size });
    // The middle of an even number of tiles is on their edge.
    if ((props.size ?? 2) % 2 === 0) {
      this.x += TILE / 2;
      this.y += TILE / 2;
    }
    this.layer = "floor";
    this.path = [[0, 0], ...(props.path ?? [])].map(([dx, dy]) => ({ x: this.x + dx * TILE, y: this.y + dy * TILE }));
    this.next = 1 % this.path.length;
    this.waiting = props.wait ?? 40;
    this.isPlatform = true;
  }

  tick() {
    const { world, props } = this;
    if (props.signal && !world.signals.get(`${world.room?.id}/${props.signal}`)) return;
    if (this.waiting > 0) {
      this.waiting--;
      return;
    }
    const goal = this.path[this.next];
    const speed = props.speed ?? 0.6;
    const dx = clamp(goal.x - this.x, -speed, speed), dy = clamp(goal.y - this.y, -speed, speed);
    const { player } = world;
    const riding = player.z < 2 && this.touchesPoint(player.x, player.y + 1) && player.state !== "hook";
    this.x += dx;
    this.y += dy;
    if (riding) world.move(player, dx, dy);
    if (this.x === goal.x && this.y === goal.y) {
      this.next = (this.next + 1) % this.path.length;
      this.waiting = props.wait ?? 40;
    }
  }

  touchesPoint(x, y) {
    return x > this.left && x < this.right && y > this.top && y < this.bottom;
  }

  draw(screen) {
    const size = this.w;
    const { frames } = getSprite("platform");
    const frame = Object.keys(frames).find((name) => name.includes(size === 32 ? "32" : "16") || name === (size === 32 ? "big" : "small")) ?? Object.keys(frames)[0];
    screen.sprite("platform", frame, this.x, this.bottom);
  }
}
register("platform", Platform);
