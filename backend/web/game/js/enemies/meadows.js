// The enemies of Prelude Meadows: mumble (and mumble_big), hushbee, restling and muffle.

import { clamp, dirOf, DIRS, TILE } from "../core/const.js";
import { hasAnim } from "../gfx/sprite.js";
import { register, Entity } from "../entity/entity.js";
import { Enemy } from "../entity/enemy.js";
import "../sprites/foes-meadows.js";

const LONGEST_BEAT = 66; // ticks. Without music, a beat comes after this time all the same
const LEASH = 150; // pixels from their home that they follow the player, in the open world

/**
 * What the enemies of the first two regions share. Props: tough (stronger, in other colours,
 * with one more trick).
 *
 * calm: ticks in which touching it does not hurt. A stun, a frost or sleep breaks off what
 * it was doing: brain() starts again from its beginning.
 */
export class WestFoe extends Enemy {
  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.tough = Boolean(props.tough);
    this.calm = 0;
    this.stray = false; // whether no object of the map brings it back, so that it goes when it is far
    if (!this.tough) return;
    this.hp = this.maxHp = Math.round(this.hp * 2.5);
    this.damage += 1;
    this.stats.drops = this.stats.drops === "none" ? "none" : "tough";
    if (!props.sprite) this.sprite = `${this.sprite}_tough`;
  }

  /** Whether something keeps it from acting. */
  get out() {
    return this.stunned > 0 || this.frozen > 0 || this.asleep > 0;
  }

  /** How long a beat of the music takes, in ticks. */
  get beatTicks() {
    return clamp(Math.round(3600 / (this.world.beat.tempo || 110)), 22, 60);
  }

  tick() {
    if (this.calm > 0) this.calm--;
    if (this.out && this.script) {
      this.script = null;
      this.waiting = 0;
      this.onBreak();
      this.play("idle");
    }
    super.tick();
    if (this.stray && this.age % 60 === 0 && !this.world.sees(this, 320)) this.remove();
  }

  /** Called when a stun, a frost or sleep breaks off what it was doing. */
  onBreak() {}

  onTouch(player) {
    if (this.calm <= 0) super.onTouch(player);
  }

  /**
   * Wait for a beat whose number divided by every leaves at, so that all of a kind move
   * together, like a section of an orchestra.
   */
  *onCount(every, at = 0) {
    let waited = 0;
    while (true) {
      yield;
      waited++;
      const { world } = this;
      if (world.beatTick && ((world.beat.count % every) + every) % every === at % every) return;
      if (!world.beat.playing && waited >= LONGEST_BEAT) return;
    }
  }

  *untilBeat(count = 1) {
    for (let i = 0; i < count; i++) yield* this.onCount(1);
  }

  /** Announce an attack for at least one beat: a pose, a sound, and a shake at its end. */
  *announce(beats = 1, { anim = "ready", sound = "charge_enemy", pitch = 0 } = {}) {
    this.play(anim, true);
    this.world.soundAt(sound, this, { volume: 0.7, pitch });
    const start = this.age;
    yield* this.untilBeat(beats);
    while (this.age - start < 22) yield; // when the beat came too soon to be fair
  }

  /** Whether it sees the player, who is not too far from its home. */
  hunts(range) {
    const { target, home } = this;
    return this.near(range) && (Boolean(this.world.room) || Math.hypot(target.x - home.x, target.y - home.y) < LEASH);
  }

  /** A point at some distance towards the player, around walls. */
  towards(distance) {
    const way = this.world.pathTo(this, this.target) ?? { x: 0, y: 0 };
    const far = Math.min(distance, this.distance(this.target));
    return { x: this.x + way.x * far, y: this.y + way.y * far };
  }

  /** A place to stroll to, close to its home. */
  stroll(range = 40) {
    const { rng } = this.world;
    const far = Math.hypot(this.home.x - this.x, this.home.y - this.y) > range * 1.6;
    if (far) return { ...this.home };
    return { x: this.home.x + rng.range(-range, range), y: this.home.y + rng.range(-range, range) * 0.7 };
  }

  draw(screen) {
    if (this.out && !this.frozen) {
      const anim = this.asleep > 0 && !this.stunned ? "sleep" : "dizzy";
      const sided = `${anim}_${this.dir}`;
      const found = [sided, anim].find((name) => hasAnim(this.sprite, name));
      if (found) return this.drawSprite(screen, this.sprite, found, { flipX: found === anim && this.dir === "right" });
    }
    super.draw(screen);
  }
}

// Mumble

/**
 * A jelly that hops in two beats: it ducks on one, and jumps on the next. When the player is
 * close, all of them come nearer together. The tough one splashes when it lands.
 */
class Mumble extends WestFoe {
  static stats = { hp: 2, damage: 1, speed: 0.6, w: 12, h: 9, sprite: "mumble", critter: "critter_frog", weak: ["blast"] };
  static jump = { every: 2, far: 30, height: 2.5, range: 96 };

  *brain() {
    const { every, far, height, range } = this.constructor.jump;
    this.play("idle");
    while (true) {
      const hunting = this.hunts(range);
      yield* this.onCount(hunting ? every : every * 2);
      if (hunting) this.faceTarget();
      this.play("ready", true);
      yield* this.untilBeat(every / 2);
      const goal = this.hunts(range) ? this.towards(far) : this.stroll();
      const d = Math.hypot(goal.x - this.x, goal.y - this.y) || 1;
      const reach = Math.min(d, far) / d;
      this.world.soundAt("swim", this, { volume: 0.25, pitch: this.w > 14 ? -7 : 2 });
      yield* this.leap(this.x + (goal.x - this.x) * reach, this.y + (goal.y - this.y) * reach, this.beatTicks - 6, height);
      this.splat();
    }
  }

  splat() {
    const { world } = this;
    world.burst(this.x, this.bottom, { count: 3, colours: this.tough ? "PQ" : "FG", speed: 0.9, z: 1 });
    if (!this.tough || !this.near(110)) return;
    world.soundAt("splash", this, { volume: 0.4 });
    for (let i = 0; i < 4; i++) this.shoot("mumble_drop", 0.125 + i / 4, { speed: 1.4, life: 34, z: 5, damage: 1 });
  }
}
register("mumble", Mumble);

/** Two mumbles that got stuck in each other. They jump on every fourth beat, and come apart in the end. */
class MumbleBig extends Mumble {
  static stats = { hp: 4, damage: 1, speed: 0.6, w: 22, h: 13, sprite: "mumble_big", critter: null, drops: "none", knock: 0.4, weak: ["blast"], shadow: 12 };
  static jump = { every: 4, far: 40, height: 4, range: 110 };

  splat() {
    super.splat();
    this.world.soundAt("land", this, { volume: 0.6, pitch: -5 });
    for (const side of [-1, 1]) this.world.fx("dust", this.x + side * 13, this.bottom + 1, { flipX: side > 0 });
    if (this.near(90)) this.world.shake(5, 1);
  }

  defeat(hit) {
    // Both of them are there before the big one is gone, so that the room is not clear yet.
    for (const side of [-1, 1]) {
      const small = this.world.spawn("mumble", this.x, this.y, { counts: this.counts, tough: this.tough });
      small.stray = true;
      this.world.move(small, side * 7, 0);
      small.home = { ...this.home };
      small.dir = side < 0 ? "left" : "right";
      small.push(side, -0.2, 2.2);
      small.hop(2.2);
      small.safe = 20;
      small.calm = 40;
    }
    this.world.burst(this.x, this.y, { count: 14, colours: this.tough ? "OPQ" : "EFG", speed: 1.8, size: 2 });
    super.defeat(hit);
  }
}
register("mumble_big", MumbleBig);

// Hushbee

const HOVER = 13;

/**
 * A bumblebee that darts around the player on each beat, turns its back to them, wiggles, and
 * stings in a straight line. Then it needs a rest in the grass. A wall makes it dizzy. The
 * tough one stings twice.
 */
class Hushbee extends WestFoe {
  static stats = { hp: 2, damage: 1, speed: 1.5, w: 11, h: 9, sprite: "hushbee", mover: "fly", critter: "critter_bug", weak: ["fire", "cymbal"], shadow: 5 };

  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.height = HOVER;
    this.z = HOVER;
    this.angle = world.rng.next() * Math.PI * 2;
  }

  onBreak() {
    this.height = 0;
  }

  tickAlways() {
    // Its height follows what it does, with a small bob.
    const goal = this.height + (this.height > 6 ? Math.sin(this.age * 0.13) * 2 : 0);
    this.z += clamp(goal - this.z, -1.1, 0.7);
    this.vz = 0;
  }

  /** Dart to a point in the first part of a beat, and hang there for the rest of it. */
  *dart(goal) {
    for (let i = 0; i < 16; i++) {
      const dx = goal.x - this.x, dy = goal.y - this.y, d = Math.hypot(dx, dy);
      if (d < 2) break;
      const speed = Math.min(this.stats.speed * (1.35 - i / 18), d);
      this.walk((dx / d) * speed, (dy / d) * speed);
      yield;
    }
  }

  *brain() {
    this.height = HOVER;
    this.play("move");
    let round = 0;
    while (true) {
      yield* this.untilBeat();
      if (!this.hunts(112)) {
        round = 0;
        if (this.world.beat.count % 2 === 0) yield* this.dart(this.stroll(34));
        continue;
      }
      if (++round < 4) {
        // Around the player, a third of a circle each time, like a bee around a flower
        this.angle += 1.3;
        const { target } = this;
        const goal = this.inRoom(target.x + Math.cos(this.angle) * 50, target.y + Math.sin(this.angle) * 40);
        yield* this.dart(goal);
        this.faceTarget();
        continue;
      }
      round = 0;
      for (let left = this.tough ? 2 : 1; left > 0; left--) {
        this.faceTarget();
        yield* this.announce(1, { pitch: 5 });
        yield* this.sting();
      }
      this.height = 0;
      this.play("tired");
      yield* this.untilBeat(3);
      this.height = HOVER;
      this.play("move");
    }
  }

  *sting() {
    const { world, target } = this;
    const dx = target.x - this.x, dy = target.y - this.y, d = Math.hypot(dx, dy) || 1;
    this.dir = dirOf(dx, dy);
    this.play("dive");
    this.height = 3;
    world.soundAt("swing3", this, { volume: 0.6, pitch: 7 });
    for (let i = 0; i < 36; i++) {
      const speed = i < 4 ? 1.2 : 2.9;
      const bump = world.move(this, (dx / d) * speed, (dy / d) * speed);
      if (i % 3 === 0) world.burst(this.x, this.bottom, { count: 1, colours: this.tough ? "lk7" : "pq7", speed: 0.4, z: this.z, life: 18 });
      if (bump.x || bump.y) {
        world.soundAt("bounce", this);
        this.push(-dx, -dy, 1.6);
        this.stunned = 70;
        yield;
        return;
      }
      yield;
    }
  }
}
register("hushbee", Hushbee);

// Restling

const HUSH_R = 34;
const HUSH_FAR = 62;

/**
 * The silence of a restling, as a circle on the ground. It fills for some beats, and then
 * hurts whoever stands in it. Props: owner, r, inner (a ring with a hole), beats.
 */
class RestlingRing extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 4, h: 4, ...props });
    this.layer = "floor";
    this.mover = "ghost";
    this.r = props.r ?? HUSH_R;
    this.inner = props.inner ?? 0;
    this.fill = 0; // 0 to 1
    this.burstAge = -1;
    this.colours = props.tough ? "jkl" : "KLM";
  }

  tick() {
    const { owner } = this.props;
    if (this.burstAge >= 0) {
      if (++this.burstAge > 12) this.remove();
    } else if (!owner || owner.dead || owner.out) this.remove();
  }

  burst() {
    const { world } = this;
    this.burstAge = 0;
    this.layer = "sky";
    world.soundAt("stun", this, { volume: 0.7, pitch: -4 });
    const { player } = world;
    const d = this.distance(player);
    if (d < this.r + 2 && d > this.inner - 2) player.hurt(this.props.damage ?? 1, this);
    world.game.event("hush", { x: this.x, y: this.y });
  }

  draw(screen) {
    const { x, y, r, inner, colours } = this;
    if (this.burstAge >= 0) {
      const t = this.burstAge / 12;
      for (let i = 0; i < 3; i++) {
        const at = inner + (r - inner) * Math.min(1, t * 1.6 - i * 0.18);
        if (at > inner) screen.circle(x, y, at, i === 0 ? "7" : colours[2 - i] ?? "7");
      }
      return;
    }
    // A veil of dots inside, which fills it from its middle, and dashes that turn around its edge
    const reach = inner + (r - inner) * this.fill;
    for (let dy = -Math.floor(reach); dy <= reach; dy++) {
      for (let dx = -Math.floor(reach); dx <= reach; dx++) {
        if (dy & 1 || (dx + dy) % 4) continue;
        const d = Math.hypot(dx, dy);
        if (d < reach && d > inner) screen.px(x + dx, y + dy, colours[0]);
      }
    }
    const blink = this.fill > 0.6 && this.age % 8 < 4;
    const edge = (radius) => {
      const steps = Math.round(radius * 6.3);
      for (let i = 0; i < steps; i++) {
        if ((i + (this.age >> 1)) % 10 > 6) continue;
        const angle = (i / steps) * Math.PI * 2;
        screen.px(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, blink ? "7" : colours[1]);
      }
    };
    edge(r);
    if (inner) edge(inner);
  }
}
register("restling_ring", RestlingRing);

/**
 * A silent beat with eyes. It drifts a little on each beat. Close to the player it stops,
 * draws a circle of silence, and after two beats everybody in it is hurt. Then it is
 * pale and tired. The tough one adds a second, wider ring, where the first place is safe.
 */
class Restling extends WestFoe {
  static stats = { hp: 2, damage: 1, speed: 1.15, w: 11, h: 10, sprite: "restling", mover: "fly", critter: "critter_bird", weak: ["cymbal", "sun"], light: { r: 22, strength: 0.7 }, shadow: 5 };

  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.pale = false;
  }

  tickAlways() {
    this.z = 4 + Math.sin(this.age * 0.07) * 2;
    this.vz = 0;
  }

  onBreak() {
    this.pale = false;
  }

  onTouch(player) {
    if (!this.pale) super.onTouch(player);
  }

  /** Slide in a direction for one beat, fast at first. */
  *drift(goal) {
    const dx = goal.x - this.x, dy = goal.y - this.y, d = Math.hypot(dx, dy) || 1;
    for (let i = 0; i < 24 && d > 4; i++) {
      const speed = this.stats.speed * (1 - i / 24) ** 0.7;
      this.walk((dx / d) * speed, (dy / d) * speed);
      yield;
    }
  }

  *brain() {
    this.play("move");
    this.pale = false;
    while (true) {
      yield* this.untilBeat();
      if (!this.hunts(120)) {
        if (this.world.beat.count % 2) yield* this.drift(this.stroll(36));
      } else if (!this.near(38)) {
        yield* this.drift(this.target);
      } else {
        yield* this.hush(HUSH_R, 0, 2);
        if (this.tough) yield* this.hush(HUSH_FAR, HUSH_R, 1);
        this.pale = true;
        this.play("tired");
        yield* this.untilBeat(3);
        this.pale = false;
        this.play("move");
      }
    }
  }

  *hush(r, inner, beats) {
    const { world } = this;
    this.faceTarget();
    const ring = world.spawn("restling_ring", this.x, this.y, { owner: this, r, inner, damage: this.damage, tough: this.tough });
    const length = this.beatTicks * beats;
    const grow = this.announce(beats, { pitch: -6 });
    while (!grow.next().done) {
      ring.fill = Math.min(1, ring.age / length);
      yield;
    }
    this.play("hush");
    if (!ring.dead) ring.burst();
    yield 10;
  }

  draw(screen) {
    if (this.pale && !this.out && !this.flash) {
      this.drawSprite(screen, this.sprite, "tired", { flipX: this.dir === "right", ghost: this.age % 24 < 8 });
    } else super.draw(screen);
  }
}
register("restling", Restling);

// Muffle

const CLAP_FAR = 30;

/**
 * A marmot behind two huge earmuffs, which stop everything from the front. It turns only on a
 * beat, so the way around it is short. Close to the player it lifts the earmuffs for a beat
 * and claps them together: nothing covers it before and after that. The hook pulls them off,
 * and a charged spin knocks them aside. The tough one sends the bang rolling.
 */
class Muffle extends WestFoe {
  static stats = { hp: 3, damage: 1, speed: 0.62, w: 15, h: 11, sprite: "muffle", critter: "critter_mouse", knock: 0.6, shadow: 9 };

  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.guard = true; // whether the earmuffs are up
    this.bare = false; // whether it lost them
    this.jolt = 0;
  }

  onBreak() {
    this.guard = false;
  }

  blocks(hit) {
    if (this.bare || !this.guard || this.out || !["fork", "shot", "throw", "tone"].includes(hit.kind) || !this.facing(hit)) return false;
    this.jolt = 10;
    this.push(this.x - hit.x, this.y - hit.y, 1);
    const { player } = this.world;
    if (hit.kind === "fork") player.push(player.x - this.x, player.y - this.y, 1.6);
    return true;
  }

  onHurt(hit) {
    if (hit.kind === "spin") this.stunned = Math.max(this.stunned, 60);
    if (hit.kind !== "hook" || this.bare) return;
    this.bare = true;
    this.world.fx("exclaim", this.x, this.top - 14, { rise: 0.3, life: 40 });
    this.world.burst(this.x, this.y - 6, { count: 12, colours: this.tough ? "EF7" : "OPQ", size: 2 });
  }

  tickAlways() {
    if (this.jolt > 0) this.jolt--;
  }

  *brain() {
    this.guard = !this.bare;
    this.play(this.bare ? "bare" : "idle");
    while (true) {
      yield* this.untilBeat();
      if (this.bare) {
        // Without them it only wants to get away from all that noise.
        const { target } = this;
        const goal = this.near(120) ? { x: this.x * 2 - target.x, y: this.y * 2 - target.y } : this.stroll();
        yield* this.walkTo(goal.x, goal.y, 24, this.speed * 1.7);
        continue;
      }
      if (!this.hunts(110)) {
        const goal = this.stroll(30);
        this.play("move");
        yield* this.walkTo(goal.x, goal.y, 40, this.speed * 0.7);
        this.play("idle");
        continue;
      }
      const facing = this.faceTarget();
      if (this.target.touches(this.reach())) {
        yield* this.clap();
        continue;
      }
      // Three quarters of a beat of heavy steps, always looking where it looked on the beat
      this.play("move");
      const goal = this.towards(60);
      const dx = goal.x - this.x, dy = goal.y - this.y, d = Math.hypot(dx, dy) || 1;
      for (let i = 0; i < this.beatTicks * 0.75; i++) {
        this.world.move(this, (dx / d) * this.speed, (dy / d) * this.speed);
        this.dir = facing;
        yield;
      }
      this.play("idle");
    }
  }

  /** Where the bang of its earmuffs hurts: a square in front of it. */
  reach() {
    const { x, y } = DIRS[this.dir];
    const half = CLAP_FAR / 2 + 1;
    return { x: this.x + x * half - half, y: this.y + y * half - half, w: half * 2, h: half * 2 };
  }

  *clap() {
    const { world } = this;
    this.guard = false;
    yield* this.announce(1, { pitch: -3 });
    const { x, y } = DIRS[this.dir];
    this.play("clap");
    this.guard = true;
    const at = { x: this.x + x * 17, y: this.y + y * 15 };
    world.soundAt("land", this, { pitch: -8 });
    world.soundAt("cymbal_hit", this, { volume: 0.5, pitch: -12 });
    world.fx("ring_shout", at.x, at.y + 16);
    if (this.near(100)) world.shake(6, 2);
    if (world.player.touches(this.reach())) world.player.hurt(this.damage, this);
    if (this.tough) this.shoot("muffle_puff", this.dir, { speed: 1.3, life: 80, w: 13, h: 11, z: 1, damage: this.damage, puff: "poof", source: this });
    yield 12;
    this.guard = false;
    this.play("tired");
    yield* this.untilBeat(2);
    this.guard = true;
    this.play("idle");
  }

  draw(screen) {
    const x = this.x;
    if (this.jolt > 0) this.x += this.jolt % 4 < 2 ? 1 : -1;
    if (this.bare && this.anim !== "bare" && !this.out) this.play("bare");
    super.draw(screen);
    this.x = x;
  }
}
register("muffle", Muffle);

/** Used by the enemies of the wood too: whether a tile's middle can be stood on. */
export function canStand(world, x, y) {
  return !world.tileBlocks(Math.floor(x / TILE), Math.floor(y / TILE), { mover: "walk" });
}
