// The enemies of Whisperwood: thornback, sporeling, webster and owlet.

import { clamp, dirOf, DIRS, TILE } from "../core/const.js";
import { register } from "../entity/entity.js";
import { Actor } from "../entity/actor.js";
import { WestFoe, canStand } from "./meadows.js";
import "../sprites/foes-wood.js";

// Thornback

/**
 * A hedgehog that snuffles around. When the player is in line with it, it curls up, spins on
 * its place for a beat and rolls away in a straight line. Its thorns stop the fork then. A
 * wall turns it on its back, which is the moment to help it. The tough one rolls again from
 * the wall, twice.
 */
class Thornback extends WestFoe {
  static stats = { hp: 3, damage: 1, speed: 0.5, w: 14, h: 10, sprite: "thornback", critter: "critter_mouse", weak: ["fire"], shadow: 8 };

  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.ball = false;
    this.upset = false; // on its back
  }

  onBreak() {
    this.ball = this.upset = false;
  }

  blocks(hit) {
    return this.ball && !this.out && ["fork", "spin", "shot", "tone", "throw"].includes(hit.kind);
  }

  onTouch(player) {
    if (!this.upset) super.onTouch(player);
  }

  /** The direction to roll in, or null. */
  aim() {
    const dir = this.hunts(150) ? this.linedUp(150, 13) : null;
    return dir && this.world.clearLine(this, this.target, "walk") ? dir : null;
  }

  *brain() {
    const { world } = this;
    this.ball = this.upset = false;
    this.play("idle");
    while (true) {
      yield* this.untilBeat();
      let dir = this.aim();
      if (!dir) {
        yield* this.snuffle();
        continue;
      }
      this.dir = dir;
      this.ball = true;
      world.fx("exclaim", this.x, this.top - 12, { rise: 0.2, life: 24 });
      yield* this.announce(1);
      let bumped = yield* this.roll(dir);
      for (let again = this.tough ? 2 : 0; again > 0 && bumped; again--) {
        dir = dirOf(this.target.x - this.x, this.target.y - this.y);
        this.play("ready", true);
        world.soundAt("charge_enemy", this, { volume: 0.6, pitch: 4 });
        yield 24;
        bumped = yield* this.roll(dir);
      }
      this.ball = false;
      if (bumped) {
        this.upset = true;
        this.play("belly");
        world.fx("stars_stun", this.x, this.top - 8, { life: 50 });
        yield* this.untilBeat(4);
        this.upset = false;
        this.calm = 16;
        this.hop(1.4);
      } else {
        this.play("idle");
        yield* this.untilBeat(2);
      }
      this.play("idle");
    }
  }

  /** A few steps with its nose on the ground: towards the line of the player if it knows them. */
  *snuffle() {
    const { world } = this;
    let dir;
    if (this.hunts(120)) {
      const dx = this.target.x - this.x, dy = this.target.y - this.y;
      dir = Math.abs(dx) < Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down";
    } else {
      const goal = this.stroll(44);
      dir = dirOf(goal.x - this.x, goal.y - this.y);
    }
    if (world.blocks(this, this.x + DIRS[dir].x * 8, this.y + DIRS[dir].y * 8)) dir = world.rng.pick(Object.keys(DIRS));
    this.play("move");
    yield* this.walkFor(dir, Math.round(this.beatTicks * 0.8));
    this.play("idle");
  }

  /** Roll until something stops it. Returns whether it was a wall. */
  *roll(dir) {
    const { world } = this;
    this.dir = dir;
    this.play("roll");
    world.soundAt("roll", this, { pitch: -4 });
    for (let i = 0; i < 100; i++) {
      const speed = Math.min(2.9, 1 + i * 0.16);
      const bump = this.walkDir(dir, speed);
      if (i % 5 === 0) world.fx("dust", this.x - DIRS[dir].x * 8, this.bottom + 1);
      if (bump.x || bump.y) {
        world.soundAt("land", this, { pitch: -2 });
        if (this.near(140)) world.shake(6, 1);
        this.push(-DIRS[dir].x, -DIRS[dir].y, 1.5);
        this.hop(1.8);
        return true;
      }
      if (!world.room && Math.hypot(this.x - this.home.x, this.y - this.home.y) > 180) return false;
      yield;
    }
    return false;
  }
}
register("thornback", Thornback);

// Sporeling

const CLOUD_TICKS = 150;

/**
 * A cloud of sleepy spores. It hurts whoever is in it for some time. Wind and noise blow it
 * away: a spin, the cymbal, a drum or frost. Fire burns it at once.
 */
class SporeCloud extends Actor {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 34, h: 24, ...props });
    this.team = "foe";
    this.counts = false;
    this.stats = { immune: ["all"], heavy: true }; // it is no enemy that one could defeat
    this.mover = "ghost";
    this.shadow = 0;
    this.life = CLOUD_TICKS;
    this.vx = props.vx ?? 0; // the breath that carries it, which fades out
    this.vy = props.vy ?? 0;
    this.sort = 6;
  }

  tick() {
    const x = this.x + this.vx, y = this.y + this.vy;
    if (!this.world.tileBlocks(Math.floor(x / TILE), Math.floor(y / TILE), { mover: "fly" })) [this.x, this.y] = [x, y];
    this.vx *= 0.97;
    this.vy *= 0.97;
    if (--this.life <= 0) this.remove();
  }

  onTouch(player) {
    if (this.age < 8 || this.life < 20) return;
    // Its corners are empty: only its round middle hurts.
    if (((player.x - this.x) / 19) ** 2 + ((player.y - this.y) / 15) ** 2 < 1) player.hurt(this.props.damage ?? 1, this);
  }

  onHit(hit) {
    if (hit.team === "foe" || !["spin", "cymbal", "blast", "fire", "sun", "ice"].includes(hit.kind) || this.life < 20) return false;
    this.life = 14;
    this.vx = Math.sign(this.x - hit.x) * 1.4;
    this.vy = Math.sign(this.y - hit.y) * 0.8;
    if (hit.kind === "fire" || hit.kind === "sun") {
      this.world.sound("fire", { volume: 0.6 });
      for (const [dx, dy] of [[-9, 0], [8, -5], [2, 6]]) this.world.fx("flame_puff", this.x + dx, this.y + dy, { delay: Math.abs(dx) });
    }
    return false;
  }

  draw(screen) {
    const big = { scale: 1.35 };
    const at = [this.x, this.bottom - 2];
    if (this.age < 10) screen.anim("spore_cloud", "grow", this.age, ...at, big);
    else if (this.life < 16) screen.anim("spore_cloud", "fade", 16 - this.life, ...at, big);
    else screen.anim("spore_cloud", "idle", this.age, ...at, { ...big, ghost: this.life < 40 });
  }
}
register("spore_cloud", SporeCloud);

/**
 * A mushroom that is fast asleep between other mushrooms. Steps close by wake it: it holds
 * its breath for two beats, blows a cloud of spores at them, and runs to sleep elsewhere. The
 * first blow while it sleeps counts double. The tough one also sends seeds after the player.
 */
class Sporeling extends WestFoe {
  static stats = { hp: 2, damage: 1, speed: 1.15, w: 13, h: 10, sprite: "sporeling", critter: "critter_bug", weak: ["fire", "sun"], shadow: 7 };

  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.dozing = true;
    this.startled = false;
  }

  onTouch(player) {
    // A mushroom that sleeps is only a mushroom.
    if (!this.dozing) super.onTouch(player);
  }

  onHit(hit) {
    if (!this.dozing || hit.team === this.team || !hit.damage) return super.onHit(hit);
    this.startled = true;
    return super.onHit({ ...hit, damage: hit.damage * 2 });
  }

  onBreak() {
    this.dozing = false;
  }

  *brain() {
    const { world } = this;
    while (true) {
      this.dozing = true;
      this.play("sleep");
      let beats = 0;
      while (!this.startled && !(beats >= 1 && this.hunts(50))) {
        yield;
        if (!world.beatTick) continue;
        beats++;
        if (world.beat.count % 4 === 0) world.fx("zzz", this.x + 6, this.top - 14, { rise: 0.2 });
      }
      this.startled = this.dozing = false;
      world.fx("exclaim", this.x, this.top - 18, { rise: 0.2, life: 24 });
      this.faceTarget();
      yield* this.announce(2, { anim: "swell", pitch: -2 });
      this.puff();
      yield 22;
      yield* this.trot();
    }
  }

  puff() {
    const { world, target } = this;
    const dx = target.x - this.x, dy = target.y - this.y, d = Math.max(1, Math.hypot(dx, dy));
    const breath = Math.min(1, d / 34); // it comes about 30 pixels far
    this.play("puff");
    world.soundAt("wind", this, { volume: 0.7, pitch: 5 });
    world.spawn("spore_cloud", this.x, this.y - 1, { damage: this.damage, vx: (dx / d) * breath, vy: (dy / d) * breath });
    world.burst(this.x, this.y, { count: 14, colours: "MQL7", speed: 2, life: 40, gravity: 0.03, z: 14 });
    if (!this.tough) return;
    for (let i = 0; i < 3; i++) this.shoot("spore_seed", i / 3 + world.rng.next() * 0.2, { speed: 0.85, homing: 0.022, life: 210, z: 8, damage: 1 });
  }

  /** Run away on short legs, and look for a good place to sleep. */
  *trot() {
    const { world, target } = this;
    const { rng } = world;
    this.play("move");
    let best = null, most = -Infinity;
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + rng.next() * 0.6;
      const x = this.x + Math.cos(angle) * 70, y = this.y + Math.sin(angle) * 56;
      if (!canStand(world, x, y) || !world.clearLine(this, { x, y }, "walk")) continue;
      const score = Math.hypot(x - target.x, y - target.y) - Math.hypot(x - this.home.x, y - this.home.y) * 0.9;
      if (score > most) [best, most] = [{ x, y }, score];
    }
    if (best) yield* this.walkTo(best.x, best.y, 90);
    this.play("idle");
    yield* this.untilBeat();
    this.hop(1.2);
    yield 14;
  }
}
register("sporeling", Sporeling);

// Webster

const LOW = 20, HIGH = 170;

/**
 * A spider with glasses that reads the ground from above. When somebody comes close, it
 * climbs out of sight. Its shadow follows them for a beat and stays for another one, and then
 * it drops there. On the ground it ducks on one beat and leaps on the next, three times, and
 * climbs up again. Noise, a drum and the hook bring it down from its thread. The tough one
 * spits balls of web when it lands.
 */
class Webster extends WestFoe {
  static stats = { hp: 3, damage: 1, speed: 1.5, w: 14, h: 10, sprite: "webster", critter: "critter_bug", weak: ["fire"], shadow: 9 };

  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.z = this.height = LOW;
    this.hanging = true;
    this.mark = 0; // how clear the mark on the ground is where it will land, from 0 to 1
  }

  onHit(hit) {
    if (this.z > LOW + 8 && !["cymbal", "blast", "hook", "sun"].includes(hit.kind)) return false;
    return super.onHit(hit);
  }

  onBreak() {
    this.hanging = false;
    this.mark = 0;
  }

  tick() {
    super.tick();
    // The thread carries it, except when something shook it off.
    if (this.hanging && !this.out) this.vz = 0;
  }

  *brain() {
    const { world } = this;
    while (true) {
      if (this.z <= 0) yield* this.climb(LOW, 1);
      this.hanging = true;
      this.play("hang");
      while (!this.hunts(84)) {
        yield;
        this.z = clamp(LOW + Math.sin(this.age * 0.05) * 3, this.z - 0.5, this.z + 0.5);
        this.vz = 0;
      }
      world.soundAt("squeak", this, { volume: 0.4, pitch: -6 });
      yield* this.climb(HIGH, 4);
      yield* this.stalk();
      yield* this.drop();
      for (let i = 0; i < 3; i++) {
        this.play("idle");
        yield* this.untilBeat();
        this.faceTarget();
        this.play("ready", true);
        world.soundAt("squeak", this, { volume: 0.3 });
        yield* this.untilBeat();
        const { target } = this;
        const d = this.distance(target) || 1;
        const far = this.hunts(130) ? Math.min(46, d + 8) : 0;
        const goal = far ? { x: this.x + ((target.x - this.x) / d) * far, y: this.y + ((target.y - this.y) / d) * far } : this.stroll();
        yield* this.leap(goal.x, goal.y, 26, 2.8);
        world.fx("dust", this.x, this.bottom + 1);
      }
      this.play("idle");
      yield* this.untilBeat();
    }
  }

  /** Up the thread. It starts slowly, so there is time for one more blow. */
  *climb(height, speed) {
    this.hanging = true;
    this.play("climb");
    let pace = 0.25;
    while (this.z < height) {
      pace = Math.min(speed, pace * 1.08);
      this.z += pace;
      this.vz = 0;
      yield;
    }
  }

  /** Its shadow follows the player for a beat, and stays where it is for another one. */
  *stalk() {
    const { world } = this;
    this.play("hang");
    yield* this.untilBeat();
    const start = this.age, length = this.beatTicks * 2;
    const beat = this.untilBeat();
    while (!beat.next().done || this.age - start < 24) {
      this.mark = Math.min(0.55, 0.2 + (this.age - start) / length);
      const dx = this.target.x - this.x, dy = this.target.y - this.y, d = Math.hypot(dx, dy);
      const loose = world.room || Math.hypot(this.target.x - this.home.x, this.target.y - this.home.y) < 130;
      if (d > 2 && loose) world.move(this, (dx / d) * Math.min(d, 2.4), (dy / d) * Math.min(d, 2.4));
      yield;
    }
    const lock = this.announce(1, { anim: "hang", pitch: 7 });
    while (!lock.next().done) {
      this.mark = Math.min(1, this.mark + 0.02);
      yield;
    }
  }

  *drop() {
    const { world } = this;
    this.play("jump");
    world.soundAt("fall", this, { volume: 0.4, pitch: 6 });
    this.z = 90;
    while (this.z > 0) {
      this.z = Math.max(0, this.z - 7.5);
      this.vz = 0;
      yield;
    }
    this.mark = 0;
    this.hanging = false;
    this.play("ready");
    world.soundAt("land", this);
    world.shake(5, 1);
    for (const side of [-1, 1]) world.fx("dust", this.x + side * 9, this.bottom + 1, { flipX: side > 0 });
    if (this.tough) {
      const to = Math.atan2(this.target.y - this.y, this.target.x - this.x) / (Math.PI * 2);
      for (const turn of [-0.09, 0, 0.09]) this.shoot("web_ball", to + turn, { speed: 1.35, life: 90, z: 5, damage: 1 });
    }
    yield 24;
  }

  draw(screen) {
    const { x, z, mark, bottom } = this;
    if (mark > 0) screen.shadow(x, bottom - 2, 4 + mark * 7);
    if (this.hanging && !this.out && z > 0 && z < HIGH - 10) this.#thread(screen, bottom - z - 14);
    if (z < HIGH - 20) super.draw(screen);
  }

  /** What tells where it will land is above everything, so that nobody can stand on it unseen. */
  drawOver(screen) {
    const { x, z, mark, bottom } = this;
    if (mark <= 0) return;
    // The mark closes in, like the pupil of an eye, and the thread comes first.
    const r = 22 - mark * 7, blink = mark > 0.55 && this.age % 8 < 4;
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2 + this.age * 0.04;
      screen.rect(x + Math.cos(angle) * r, bottom - 3 + Math.sin(angle) * r * 0.62, 2, 1, blink ? "7" : this.tough ? "k" : "M");
    }
    if (mark > 0.55 && z > 90) this.#thread(screen, bottom - 28 - (1 - mark) * 220);
  }

  #thread(screen, from) {
    for (let y = Math.round(from); y > from - 180; y--) if (y & 3) screen.px(this.x, y, y & 1 ? "6" : "5");
  }
}
register("webster", Webster);

// Owlet

/**
 * An owl that never lets the player out of its eyes, except when it blinks. Its open eyes see
 * a blow coming, and it flutters aside once. Then its eyes grow, and it swoops over the
 * player in a wide bend, to land behind them and doze for some beats. The tough one swoops
 * twice, and loses feathers on its way.
 */
class Owlet extends WestFoe {
  static stats = { hp: 2, damage: 1, speed: 1, w: 13, h: 10, sprite: "owlet", mover: "fly", critter: "critter_bird", weak: ["cymbal"], shadow: 8 };

  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.watching = true;
    this.dodged = 0;
    this.alarm = false;
  }

  onBreak() {
    this.watching = false;
  }

  onHit(hit) {
    if (this.watching && !this.out && !this.dodged && ["fork", "shot", "tone", "throw"].includes(hit.kind) && hit.team !== this.team) {
      this.dodged = 170;
      this.alarm = true;
      this.safe = 14;
      this.push(this.x - hit.x, this.y - hit.y, 2.6);
      this.hop(1.9);
      this.world.sound("miss", { volume: 0.5 });
      this.world.burst(this.x, this.y - 8, { count: 5, colours: this.tough ? "45" : "efg", life: 40, gravity: 0.04 });
      return true;
    }
    return super.onHit(hit);
  }

  tick() {
    if (this.dodged > 0) this.dodged--;
    super.tick();
  }

  *brain() {
    const { world } = this;
    let seen = 0;
    while (true) {
      // Three beats with open eyes, and a blink on the fourth
      this.watching = world.beat.count % 4 !== 3;
      this.play(this.watching ? "idle" : "blink");
      const sees = this.hunts(116);
      if (sees) seen++;
      else seen = 0;
      if (this.alarm || (seen >= 4 && this.watching)) {
        seen = 0;
        this.alarm = false;
        for (let left = this.tough ? 2 : 1; left > 0; left--) {
          this.faceTarget();
          this.watching = true;
          yield* this.announce(1, { pitch: 2 });
          yield* this.swoop();
        }
        this.watching = false;
        this.play("tired");
        for (let i = 0; i < 4; i++) {
          yield* this.untilBeat();
          if (i % 2) world.fx("zzz", this.x + 6, this.top - 14, { rise: 0.2 });
        }
        continue;
      }
      // Wait for the next beat with its eyes on the player
      let waited = 0;
      do {
        if (this.near(150)) this.faceTarget();
        yield;
      } while (!world.beatTick && (world.beat.playing || ++waited < 40));
    }
  }

  /** Up, down over the player in a bend, and up again to the other side. */
  *swoop() {
    const { world, target } = this;
    this.watching = false;
    const from = { x: this.x, y: this.y }, over = { x: target.x, y: target.y };
    const to = this.landing(from, over);
    this.play("move");
    world.soundAt("swing2", this, { volume: 0.5, pitch: -5 });
    for (let i = 0; i < 14; i++) {
      this.z = (i / 14) * 24;
      this.vz = 0;
      yield;
    }
    // A bend through three points: it is over the player in the middle.
    const bend = { x: over.x * 2 - (from.x + to.x) / 2, y: over.y * 2 - (from.y + to.y) / 2 };
    const ticks = clamp(Math.round((this.distance(over) + Math.hypot(to.x - over.x, to.y - over.y)) / 2.5), 34, 74);
    this.play("swoop");
    world.soundAt("swing3", this, { volume: 0.6 });
    for (let i = 1; i <= ticks; i++) {
      const t = i / ticks, u = 1 - t;
      const x = u * u * from.x + 2 * u * t * bend.x + t * t * to.x, y = u * u * from.y + 2 * u * t * bend.y + t * t * to.y;
      if (Math.abs(x - this.x) > 0.3) this.dir = x < this.x ? "left" : "right";
      world.move(this, clamp(x - this.x, -4, 4), clamp(y - this.y, -4, 4));
      this.z = Math.max(2, 24 * Math.abs(1 - 2 * t) ** 0.8);
      this.vz = 0;
      if (this.tough && (i === Math.round(ticks * 0.3) || i === Math.round(ticks * 0.75))) this.shoot("owl_feather", null, { speed: 1.1, life: 100, turn: true, z: 6, damage: 1 });
      if (t > 0.6 && this.anim === "swoop") this.play("move");
      yield;
    }
    while (this.z > 0) {
      this.z = Math.max(0, this.z - 1.6);
      this.vz = 0;
      yield;
    }
    world.fx("dust", this.x, this.bottom + 1);
  }

  /** Where to come down: behind the player, a little to one side, on solid ground. */
  landing(from, over) {
    const { world } = this;
    const angle = Math.atan2(over.y - from.y, over.x - from.x);
    const side = world.rng.chance(0.5) ? 1 : -1;
    for (const [turn, far] of [[0.9, 62], [-0.9, 62], [0.4, 56], [-0.4, 56], [1.6, 50], [-1.6, 50], [0, 40]]) {
      const way = angle + turn * side;
      const point = { x: over.x + Math.cos(way) * far, y: over.y + Math.sin(way) * far };
      if (!world.room && Math.hypot(point.x - this.home.x, point.y - this.home.y) > 150) continue;
      if (canStand(world, point.x, point.y) && canStand(world, point.x, point.y + 6) && !world.blocks(this, point.x, point.y) && world.clearLine(over, point)) return point;
    }
    return from;
  }
}
register("owlet", Owlet);
