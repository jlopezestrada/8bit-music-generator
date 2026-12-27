// The enemies of Cadence at dusk and of the Silent Opera: usher, bowblade, metronome, dancer
// and silencer. All of them keep time, each one in its own way.

import { DIRS, dirOf, clamp } from "../core/const.js";
import { register, Entity } from "../entity/entity.js";
import { Enemy } from "../entity/enemy.js";
import { beatClock } from "../entity/machines.js";
import { BOW_ANGLES } from "../sprites/foes-opera.js";

const TURN = Math.PI * 2;
const WARNING = 22; // ticks that every warning lasts at least
const LEASH = 150; // pixels that they go away from their place

/**
 * What the members of the Opera share. Props: tough (2.5 times the life, other colours and one
 * more trick), and those of every enemy.
 */
class Performer extends Enemy {
  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.tough = Boolean(props.tough);
    this.beatSeen = Math.floor(beatClock(world));
    if (!this.tough) return;
    this.hp = this.maxHp = Math.round(this.stats.hp * 2.5);
    this.stats.drops = "tough";
    if (!props.sprite) this.sprite += "_tough";
  }

  /** They count by themselves when there is no music. */
  *untilBeat(count = 1) {
    for (let i = 0; i < count; i++) {
      const beat = Math.floor(beatClock(this.world));
      do yield; while (Math.floor(beatClock(this.world)) === beat);
    }
  }

  /** Wait for a beat, but never less than the player needs to see what is coming. each is called every tick. */
  *warn(count = 1, each = null) {
    let ticks = 0, beats = 0, last = Math.floor(beatClock(this.world));
    while (beats < count || ticks < WARNING) {
      yield;
      ticks++;
      const beat = Math.floor(beatClock(this.world));
      if (beat !== last) beats++;
      last = beat;
      each?.(ticks);
    }
  }

  get strayed() {
    return Math.hypot(this.home.x - this.x, this.home.y - this.y) > LEASH;
  }

  /** Whether the player is close, and it may still go after them. */
  sees(range) {
    return this.near(range) && Math.hypot(this.home.x - this.target.x, this.home.y - this.target.y) < LEASH + range * 0.6;
  }

  /** Hurt the player if they are in an area. */
  slice(area) {
    return this.player.touches(area) && this.player.hurt(this.damage, this);
  }
}

// ---------------------------------------------------------------- usher

const SPEAR = 28; // how far the spear comes out

/**
 * A goose that guards the doors. It marches one step on each beat, always behind its shield,
 * and needs a beat to turn around. In front of somebody it lifts its spear, waits for a beat, and
 * thrusts. Then it is out of breath: that is the moment. The harp hook takes its shield away.
 * The tough one thrusts a second time, with a jump.
 */
class Usher extends Performer {
  static stats = { hp: 6, damage: 2, speed: 1, w: 14, h: 10, sprite: "usher", critter: "critter_bird", weak: ["blast"], knock: 0.5 };

  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.guard = true;
    this.bare = 0; // ticks without its shield
    this.out = 0; // how far the spear is out
    this.levelled = false; // whether the spear points at the player
  }

  blocks(hit) {
    if (!this.guard || this.bare || this.frozen || this.stunned || this.asleep || !this.facing(hit)) return false;
    if (hit.kind === "hook") {
      this.bare = 60 * 7;
      this.world.sound("hook_hit");
      this.world.fx("usher_shield", this.x + DIRS[this.dir].x * 8, this.y - 8, { rise: 0.7, life: 44, vx: DIRS[this.dir].x * 0.8 });
      return false;
    }
    return !["blast", "ice", "sun", "touch"].includes(hit.kind);
  }

  tick() {
    if (this.bare > 0) this.bare--;
    super.tick();
    if (this.frozen || this.stunned || this.asleep) this.#lower();
  }

  #lower() {
    this.levelled = false;
    this.out = 0;
    if (this.anim !== "idle") {
      this.play("idle");
      this.script = null;
    }
  }

  *brain() {
    this.guard = true;
    while (true) {
      yield* this.untilBeat();
      if (!this.sees(130) || this.strayed) {
        yield* this.#patrol();
        continue;
      }
      const { x, y } = this.target;
      const wanted = dirOf(x - this.x, y - this.y);
      if (wanted !== this.dir) {
        this.dir = wanted; // that was its beat
        continue;
      }
      if (this.linedUp(46, 13) === this.dir) {
        yield* this.#attack();
        continue;
      }
      // Come into line first, and then closer.
      const way = this.world.pathTo(this, this.target);
      if (way) yield* this.#march(way);
    }
  }

  *#march(way) {
    const { dir } = this;
    this.play("move");
    for (let i = 0; i < 13; i++) {
      this.world.move(this, way.x * this.speed, way.y * this.speed);
      this.dir = dir;
      yield;
    }
    this.play("idle");
    if (this.world.sees(this)) this.world.soundAt("step_stone", this, { volume: 0.5 });
  }

  /** Up and down in front of its door. */
  *#patrol() {
    const away = Math.hypot(this.home.x - this.x, this.home.y - this.y);
    if (away > 40) {
      const back = this.world.pathTo(this, this.home) ?? { x: (this.home.x - this.x) / away, y: (this.home.y - this.y) / away };
      this.dir = dirOf(back.x, back.y);
      return yield* this.#march(back);
    }
    this.post = (this.post ?? 0) + 1;
    if (this.post % 4 === 0) this.dir = { left: "down", down: "right", right: "up", up: "left" }[this.dir];
    else if (this.post % 4 < 3) yield* this.#march(DIRS[this.dir]);
  }

  *#attack() {
    const { world } = this;
    for (let round = 0; round < (this.tough ? 2 : 1); round++) {
      if (round) this.faceTarget();
      this.play("ready");
      this.levelled = true;
      world.soundAt("charge_enemy", this);
      yield* this.warn(1, (tick) => { this.out = -Math.min(6, tick / 3); });
      this.play("thrust");
      this.guard = false;
      world.soundAt("swing2", this, { pitch: 0.8 });
      const { x, y } = DIRS[this.dir];
      for (let i = 0; i < 12; i++) {
        this.out = Math.min(SPEAR, this.out + 9);
        if (round) world.move(this, x * 3, y * 3);
        const long = 10 + this.out;
        const cx = this.x + (x * long) / 2, cy = this.y + (y * long) / 2 - (y ? 0 : 3);
        this.slice({ x: cx - (x ? long / 2 : 4), y: cy - (y ? long / 2 : 4), w: x ? long : 8, h: y ? long : 8 });
        yield;
      }
    }
    // Out of breath
    this.levelled = false;
    this.out = 0;
    this.play("tired");
    yield* this.untilBeat(3);
    this.guard = true;
    this.play("idle");
  }

  draw(screen) {
    const { x, y } = DIRS[this.dir];
    const tremble = this.anim === "ready" && this.age % 4 < 2 ? 1 : 0;
    const spear = () => {
      const options = this.look();
      if (this.levelled) {
        const far = 9 + this.out;
        if (x) screen.sprite("usher_spear", this.dir, this.x + x * far, this.y - 5 + tremble, options);
        else screen.sprite("usher_spear_v", this.dir, this.x + 7 + tremble, this.y - 4 + y * far, options);
      } else {
        const side = this.dir === "right" ? -7 : 8;
        screen.sprite("usher_spear_v", "up", this.x + side, this.bottom - 14 + (this.anim === "tired" ? 2 : 0), options);
      }
    };
    if (this.dir === "up" || (!this.levelled && x)) spear();
    super.draw(screen);
    if (!(this.dir === "up" || (!this.levelled && x))) spear();
  }
}
register("usher", Usher);

// ---------------------------------------------------------------- bowblade

/**
 * The bow of a violin. It floats around the player, stops, shows the line of its next stroke
 * for a beat, and slashes along it: once down and once up. Then it lies on the floor for some beats.
 * It gets stuck in the wall when it misses there. Fire burns its hair. The tough one plays three
 * strokes, and each of them throws a note.
 */
class Bowblade extends Performer {
  static stats = { hp: 5, damage: 2, speed: 1.1, w: 14, h: 12, sprite: "bowblade", mover: "fly", critter: "critter_bug", weak: ["fire"], shadow: 8 };

  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.turn = 0.75; // where it points, in turns
    this.mood = "calm";
    this.height = 8;
    this.around = world.rng.next() * TURN;
    this.line = null; // { x, y } the direction of its stroke while it warns
    this.trail = [];
  }

  tickAlways() {
    this.z = this.height;
    this.vz = 0;
    if (this.trail.length && this.age % 2) this.trail.shift();
  }

  onTouch(player) {
    if (this.mood === "angry") super.onTouch(player); // while it only floats around, it is harmless
  }

  *brain() {
    while (true) {
      this.mood = "calm";
      this.line = null;
      this.height = 8;
      yield* this.#hover(3);
      if (!this.sees(140)) continue;
      for (let i = 0; i < (this.tough ? 3 : 2); i++) if (yield* this.#stroke()) break;
      yield* this.#rest(3);
    }
  }

  /** Float around the player, or around its own place. */
  *#hover(beats) {
    let left = beats, last = Math.floor(beatClock(this.world));
    while (left > 0) {
      const hunts = this.sees(140) && !this.strayed;
      const centre = hunts ? this.target : this.home;
      this.around += 0.022;
      const goal = { x: centre.x + Math.cos(this.around) * (hunts ? 58 : 20), y: centre.y + Math.sin(this.around) * (hunts ? 44 : 14) };
      const dx = goal.x - this.x, dy = goal.y - this.y, d = Math.hypot(dx, dy) || 1;
      const pace = Math.min(this.speed, d * 0.08);
      const bump = this.world.move(this, (dx / d) * pace, (dy / d) * pace);
      if (bump.x || bump.y) this.around += 0.06;
      // It swings softly from side to side, once in two beats.
      this.turn = 0.75 + Math.sin(beatClock(this.world) * Math.PI) * 0.06;
      this.height = 8 + Math.sin(this.age * 0.1) * 2;
      yield;
      const beat = Math.floor(beatClock(this.world));
      if (beat !== last) left--;
      last = beat;
    }
  }

  /** One stroke. Returns whether it got stuck in a wall. */
  *#stroke() {
    const { world } = this;
    const angle = Math.atan2(this.target.y - this.y, this.target.x - this.x);
    const way = { x: Math.cos(angle), y: Math.sin(angle) };
    this.mood = "angry";
    this.line = way;
    this.height = 6;
    world.soundAt("charge_enemy", this, { pitch: 1.3 });
    yield* this.warn(1, (tick) => {
      // It leans back before it goes.
      this.turn = angle / TURN + 0.5 + Math.min(0.12, tick * 0.006);
      if (tick < 12) world.move(this, -way.x * 0.7, -way.y * 0.7);
    });
    this.line = null;
    world.soundAt("swing3", this, { pitch: 1.2 });
    if (this.tough) this.shoot("shot_note", angle / TURN, { speed: 2.4, damage: 1, returnable: true, source: this });
    let stuck = false;
    for (let i = 0; i < 14 && !stuck; i++) {
      this.turn += 0.07;
      this.trail.push({ x: this.x, y: this.y, turn: this.turn });
      const pace = i < 10 ? 8 : 4;
      const bump = world.move(this, way.x * pace, way.y * pace);
      if (Math.hypot(this.player.x - this.x, this.player.y - this.y) < 15) this.slice(this.box(4));
      stuck = Boolean((bump.x && Math.abs(way.x) > 0.5) || (bump.y && Math.abs(way.y) > 0.5));
      yield;
    }
    this.mood = "calm";
    if (stuck) {
      world.soundAt("land", this);
      world.fx("dust", this.x + way.x * 10, this.y + way.y * 8);
      this.turn = angle / TURN;
      return true;
    }
    yield 8;
    return false;
  }

  *#rest(beats) {
    this.mood = "tired";
    this.trail = [];
    for (let i = 0; i < 12; i++) {
      this.height = Math.max(0, this.height - 1);
      yield;
    }
    yield* this.untilBeat(beats);
  }

  draw(screen) {
    const step = Math.round((((this.turn % 1) + 1) % 1) * BOW_ANGLES) % BOW_ANGLES;
    const look = this.look();
    const at = [this.x + (look.shake ?? 0), this.y - this.z - 4];
    if (this.line) {
      for (let i = 14 + (this.age % 8); i < 104; i += 8) screen.rect(this.x + this.line.x * i, this.y - 4 + this.line.y * i, 2, 2, this.age % 6 < 3 ? "k" : "7");
    }
    for (const old of this.trail) screen.sprite(this.sprite, `calm${Math.round((((old.turn % 1) + 1) % 1) * BOW_ANGLES) % BOW_ANGLES}`, old.x, old.y - 10, { ghost: true });
    screen.sprite(this.sprite, `${this.stunned || this.asleep ? "tired" : this.mood}${step}`, ...at, look);
    if (this.stunned > 0 && !this.frozen) this.world.drawStars(screen, this);
  }
}
register("bowblade", Bowblade);

// ---------------------------------------------------------------- metronome

/**
 * It stands still and shoots on the beat: every four beats at first, and faster and faster as its
 * weight slides down with each hit. It opens its lid for a beat before. Its notes fly in a cross, or
 * a large one goes to the player, which the fork can send back. The cymbal and the cold stop its
 * pendulum for a while. The tough one shoots eight ways.
 */
class Metronome extends Performer {
  static stats = { hp: 7, damage: 2, w: 18, h: 12, sprite: "metronome", critter: "critter_mouse", weak: ["shot", "blast", "fire"], heavy: true, touch: false, knock: 0, shadow: 10 };

  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.solid = true;
    this.stuck = 0;
    this.shots = 0;
    this.swing = 0;
  }

  /** Beats between two shots. */
  get pace() {
    const part = this.hp / this.maxHp;
    return part > 0.66 ? 4 : part > 0.33 ? 3 : 2;
  }

  onHit(hit) {
    if (hit.team !== this.team && (hit.kind === "cymbal" || hit.kind === "ice")) {
      if (this.stuck < 100) this.world.sound(hit.kind === "ice" ? "freeze" : "stun");
      this.stuck = 180;
      this.script = null;
      this.play("stuck");
      if (hit.kind === "ice") return true;
    }
    return super.onHit(hit);
  }

  tickAlways() {
    if (this.stuck > 0 && !--this.stuck) this.play("idle");
  }

  *brain() {
    while (this.stuck > 0) yield;
    let count = 0;
    while (true) {
      this.play("idle");
      yield* this.untilBeat();
      if (!this.near(180)) continue;
      this.world.soundAt("drum_tick", this, { volume: 0.35, pitch: count % 2 ? 1.2 : 1 });
      if (++count < this.pace - 1) continue;
      count = 0;
      this.play("warn");
      this.world.soundAt("charge_enemy", this, { volume: 0.7 });
      yield* this.warn(1);
      this.play("shoot");
      this.#shoot();
      yield 14;
    }
  }

  #shoot() {
    const { world } = this;
    world.soundAt("shoot", this);
    const from = { dy: -4, source: this, life: 260 };
    if (this.shots++ % 2) {
      this.shoot("shot_note", null, { ...from, speed: 1.9, returnable: true, w: 9, h: 9, spin: 1 });
      return;
    }
    const ways = this.tough ? 8 : 4;
    const shift = !this.tough && this.shots % 4 === 1 ? 0.125 : 0;
    for (let i = 0; i < ways; i++) this.shoot("shot_note", i / ways + shift, { ...from, speed: 1.4 });
  }

  draw(screen) {
    const look = this.look();
    const tremble = this.anim === "warn" && this.age % 4 < 2 ? 1 : 0;
    const x = this.x + tremble, y = this.bottom + 1;
    screen.anim(this.sprite, this.asleep ? "blink" : this.anim, this.animTicks, x, y, look);
    // The pendulum is on one side at each beat. Its weight is lower when it is faster.
    if (!this.stuck && !this.asleep) this.swing = Math.sin((beatClock(this.world) + 0.5) * Math.PI) * 0.42;
    const long = 21, pivot = { x: x - 0.5, y: y - 13 };
    const end = { x: pivot.x + Math.sin(this.swing) * long, y: pivot.y - Math.cos(this.swing) * long };
    screen.line(pivot.x, pivot.y, end.x, end.y, "6");
    const part = 0.35 + 0.5 * clamp(this.hp / this.maxHp, 0, 1);
    screen.sprite("metronome_weight", this.anim === "warn" ? "hot" : "idle", pivot.x + (end.x - pivot.x) * part, pivot.y + (end.y - pivot.y) * part);
    if (this.stuck > 0) this.world.drawStars(screen, { x: this.x, top: this.bottom - 32, z: 0 });
  }
}
register("metronome", Metronome);

// ---------------------------------------------------------------- dancer

/**
 * A dancer behind a mask. It vanishes on one beat and appears on the next one, where petals show
 * the place. After some turns it stands on its toes, and then whirls towards the player. In the
 * end it is dizzy, and bows. The tough one throws a rose whenever it appears.
 */
class Dancer extends Performer {
  static stats = { hp: 5, damage: 2, speed: 2.1, w: 12, h: 9, sprite: "dancer", critter: "critter_bird", weak: ["cymbal"], touch: false };

  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.gone = false;
    this.whirls = false;
  }

  onHit(hit) {
    return this.gone ? false : super.onHit(hit);
  }

  onTouch(player) {
    if (this.whirls && !this.frozen && !this.stunned && !this.asleep) player.hurt(this.damage, this);
  }

  onHurt() {
    // A hit ends its dance.
    if (this.whirls) this.script = null;
    this.whirls = false;
  }

  sleep(ticks) {
    if (this.gone) return;
    super.sleep(ticks);
  }

  *brain() {
    this.whirls = this.gone = false;
    this.noShadow = false;
    while (true) {
      this.play("idle");
      yield* this.untilBeat();
      if (!this.sees(130)) {
        if (this.strayed) yield* this.#elsewhere(this.home, 0, 20);
        else {
          this.play("spin");
          yield* this.untilBeat();
          this.play("idle");
          yield* this.untilBeat(2);
        }
        continue;
      }
      const turns = 2 + (this.world.rng.next() < 0.4 ? 1 : 0);
      for (let i = 0; i < turns; i++) {
        yield* this.#elsewhere(this.target, 46, 74);
        yield* this.untilBeat();
      }
      yield* this.#whirl();
    }
  }

  /** Vanish, and appear on the next beat between two distances from a point. */
  *#elsewhere(point, from, to) {
    const { world } = this;
    const spot = this.#spot(point, from, to);
    if (!spot) return;
    world.fx("teleport", this.x, this.bottom);
    world.soundAt("teleport", this, { volume: 0.6 });
    this.gone = true;
    this.noShadow = true;
    yield* this.warn(1, (tick) => {
      if (tick % 3 === 0) {
        const angle = tick * 0.4;
        world.bits.push({ x: spot.x + Math.cos(angle) * 9, y: spot.y + Math.sin(angle) * 5, z: 2 + tick / 4, vx: 0, vy: 0, vz: 0.2, colour: tick % 2 ? "P" : this.tough ? "p" : "M", life: 16, gravity: 0, size: 2 });
      }
    });
    this.x = spot.x;
    this.y = spot.y;
    this.gone = false;
    this.noShadow = false;
    this.play("enter", true);
    world.fx("teleport", this.x, this.bottom);
    yield 12;
    if (this.tough && this.near(140)) {
      this.shoot("shot_rose", null, { speed: 1.5, damage: 1, puff: null });
      world.soundAt("throw", this);
    }
    this.play("idle");
  }

  /** A free place that the player can reach. */
  #spot(point, from, to) {
    const { world } = this;
    const { rng } = world;
    for (let i = 0; i < 14; i++) {
      const angle = rng.next() * TURN, far = rng.range(from, to);
      const spot = this.inRoom(point.x + Math.cos(angle) * far, point.y + Math.sin(angle) * far * 0.8);
      if (Math.hypot(spot.x - this.home.x, spot.y - this.home.y) > LEASH || Math.hypot(spot.x - point.x, spot.y - point.y) < from * 0.7) continue;
      if (!world.blocks(this, spot.x, spot.y) && world.clearLine(point, spot, "walk")) return spot;
    }
    return null;
  }

  *#whirl() {
    const { world } = this;
    this.play("warn");
    world.soundAt("charge_enemy", this, { pitch: 1.5 });
    yield* this.warn(1);
    const angle = Math.atan2(this.target.y - this.y, this.target.x - this.x);
    this.play("spin");
    this.whirls = true;
    world.soundAt("spin", this, { volume: 0.7 });
    for (let i = 0; i < 38; i++) {
      const pace = this.speed * (i < 28 ? 1 : 0.5);
      const bump = world.move(this, Math.cos(angle) * pace, Math.sin(angle) * pace);
      if (bump.x && bump.y) break;
      yield;
    }
    this.whirls = false;
    this.play("bow");
    yield* this.untilBeat(3);
  }

  draw(screen) {
    if (this.gone) return;
    this.drawSprite(screen, this.sprite, this.anim, { flipX: this.anim === "bow" && this.target.x > this.x });
    if (this.anim === "spin" && this.whirls) {
      const angle = this.age * 0.7;
      for (let i = 0; i < 5; i++) screen.rect(this.x + Math.cos(angle - i * 0.35) * 14, this.y - 4 + Math.sin(angle - i * 0.35) * 6, 2, 1, i < 2 ? "7" : "M");
    }
  }
}
register("dancer", Dancer);

// ---------------------------------------------------------------- silencer

/**
 * A mute that cannot stand any noise. No tool works inside of its circle, so it has to be hit
 * with the fork. It keeps away from the player, and every eight beats it takes a deep breath and
 * says "shh": a ring that hurts and leaves the tools quiet for some seconds. Roll through it.
 * Loud things (cymbal, drum, horn) from outside of the circle hurt it twice. The tough one has a
 * larger circle and says it two times.
 */
class Silencer extends Performer {
  static stats = { hp: 4, damage: 1, speed: 0.65, w: 14, h: 10, sprite: "silencer", mover: "fly", critter: "critter_frog", weak: ["cymbal", "blast", "sun"], shadow: 7 };

  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.reach = this.tough ? 88 : 66;
    this.side = world.rng.next() < 0.5 ? 1 : -1;
    this.circle = 0; // how large the circle is now
  }

  tick() {
    super.tick();
    // The circle breaks while it cannot act.
    const quiet = !this.frozen && !this.stunned && !this.asleep && this.awake;
    this.circle += clamp((quiet ? this.reach : 0) - this.circle, -6, 2);
    if (quiet && this.distance(this.player) < this.circle) this.world.silenced = Math.max(this.world.silenced ?? 0, this.world.age + 6);
  }

  tickAlways() {
    this.z = 5 + Math.sin(this.age * 0.07) * 2;
    this.vz = 0;
  }

  *brain() {
    while (true) {
      this.play(this.near(150) ? "move" : "idle");
      yield* this.#drift(this.near(150) ? 5 : 2);
      if (!this.sees(130)) continue;
      yield* this.#hush();
    }
  }

  /** Keep away from the player, but not too far. It moves in the first half of each beat. */
  *#drift(beats) {
    let left = beats, last = Math.floor(beatClock(this.world));
    while (left > 0) {
      const clock = beatClock(this.world), beat = Math.floor(clock);
      if (beat !== last) left--;
      last = beat;
      const pace = this.speed * (clock - beat < 0.6 ? 1.3 : 0.3);
      let dx = this.x - this.target.x, dy = this.y - this.target.y;
      const d = Math.hypot(dx, dy) || 1;
      if (!this.sees(150) || this.strayed) {
        dx = this.home.x - this.x;
        dy = this.home.y - this.y;
        const far = Math.hypot(dx, dy);
        if (far > 12) this.world.move(this, (dx / far) * pace, (dy / far) * pace);
      } else {
        const away = d < 48 ? 1 : d > 70 ? -1 : 0;
        const bump = this.world.move(this, ((dx / d) * away - (dy / d) * this.side * 0.6) * pace, ((dy / d) * away + (dx / d) * this.side * 0.6) * pace);
        if (bump.x || bump.y) this.side *= -1;
      }
      yield;
    }
  }

  *#hush() {
    const { world } = this;
    for (let i = 0; i < (this.tough ? 2 : 1); i++) {
      this.play("warn");
      world.soundAt("charge_enemy", this, { pitch: 0.7 });
      yield* this.warn(i ? 1 : 2);
      this.play("shh");
      world.soundAt("wind", this, { pitch: 1.6 });
      world.spawn("hush_ring", this.x, this.y, { reach: this.reach + 24, damage: this.damage });
    }
    yield* this.untilBeat(2);
  }

  draw(screen) {
    this.drawSprite(screen, this.sprite, this.anim, { flipX: false });
  }

  drawOver(screen) {
    if (this.circle > 8) {
      // Dashes that go round slowly, with a bright end.
      const long = Math.round(this.circle * TURN);
      const dash = long / Math.round(long / 13);
      for (let i = 0; i < long; i++) {
        const at = (i + this.age * 0.25) % dash;
        if (at > 6) continue;
        const angle = (i / long) * TURN;
        screen.px(this.x + Math.cos(angle) * this.circle, this.y + Math.sin(angle) * this.circle, at < 1.5 ? "7" : at < 4 ? "M" : "L");
      }
    }
    const { player } = this;
    if (this.world.silenced > this.world.age && !player.hidden && this === this.world.all("silencer")[0]) {
      screen.sprite("muted", "idle", player.x + 9, player.top - 10 - player.z);
    }
  }
}
register("silencer", Silencer);

/** The "shh" of a silencer: a ring that grows. Properties: reach, damage, speed. */
class HushRing extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { ...props, w: 4, h: 4 });
    this.r = 10;
    this.layer = "sky";
    this.done = false;
  }

  tick() {
    const { world, props } = this;
    this.r += props.speed ?? 1.7;
    if (this.r > props.reach) return this.remove();
    const { player } = world;
    if (this.done || Math.abs(this.distance(player) - this.r) > 5) return;
    if (player.dodging) {
      this.done = true; // rolled through
      return;
    }
    if (!player.hurt(props.damage ?? 1, this)) return;
    this.done = true;
    world.silenced = Math.max(world.silenced ?? 0, world.age + 150);
  }

  draw(screen) {
    const fades = this.r > this.props.reach - 14;
    const dots = Math.floor(this.r * 1.6);
    for (let i = 0; i < dots; i++) {
      if (fades && (i + this.age) % 2) continue;
      const angle = (i / dots) * TURN;
      const wave = Math.sin(angle * 9 + this.age * 0.4) * 1.5;
      const x = this.x + Math.cos(angle) * (this.r + wave), y = this.y - 4 + Math.sin(angle) * (this.r + wave);
      screen.rect(x, y, 2, 2, i % 4 ? "7" : "M");
      if (!(i % 3)) screen.px(this.x + Math.cos(angle) * (this.r - 5), this.y - 4 + Math.sin(angle) * (this.r - 5), "L");
    }
  }
}
register("hush_ring", HushRing);
