// The base of guardians and other large enemies: their arrival, their life bar, their
// phases, and what happens when the Quiet leaves them.

import { TILE } from "../core/const.js";
import { hasSprite } from "../gfx/sprite.js";
import { check, setFlag } from "../world/progress.js";
import { Enemy } from "./enemy.js";

/**
 * How to make one:
 *
 *   class Grumbole extends Boss {
 *     static stats = { hp: 30, damage: 2, w: 30, h: 20, sprite: "grumbole", name: "Grumbole" };
 *     static song = "boss";
 *     *arrive(c) { yield* c.say("Who strums my roots?"); }        // only the first time
 *     *brain() {
 *       while (true) {
 *         if (this.phase === 1) yield* this.dig(); else yield* this.strum();
 *         yield* this.rest(120);   // it is open: hits hurt it
 *       }
 *     }
 *     *freed(c) { yield* c.say("Oh dear. Was that me?"); }        // before the reward
 *   }
 *   register("grumbole", Grumbole);
 *
 * More stats than those of Enemy: name (over the life bar), parts (the life bar has a
 * mark at each of these shares of its life, where a new phase starts: [0.66, 0.33] by default),
 * always (true if it can be hurt at any time. Otherwise only while this.open is true).
 *
 * Properties of its object in the map:
 *   id: the flag "boss:<id>" is set when it is freed. It is its type by default
 *   when: "!boss:<id>", so that it does not come back
 *   reward: a list of items to receive, such as ["heart_full", "voice_bass"]
 *   exit: { to, spot }: a light appears that leads there
 */
export class Boss extends Enemy {
  static song = "boss";

  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.stats = { heavy: true, critter: null, parts: [0.66, 0.33], always: false, ...this.stats };
    if (this.constructor.stats.heavy === undefined && !props.stats?.heavy) this.stats.heavy = true;
    this.name = this.stats.name ?? "";
    this.boss = true;
    this.open = this.stats.always;
    this.keep = true;
    this.bossId = null;
    this.ended = false;
    // It has more life on hard, and less on easy.
    const share = { easy: 0.75, normal: 1, hard: 1.3 }[world.state.difficulty] ?? 1;
    this.hp = this.maxHp = Math.round(this.stats.hp * share);
  }

  onSpawn() {
    this.bossId = this.props.id ?? this.type;
    this.awakened = false;
  }

  /** 1 at the start, and one more for each part of its life that is gone. */
  get phase() {
    return 1 + this.stats.parts.filter((share) => this.hp <= this.maxHp * share).length;
  }

  get awake() {
    return true;
  }

  // Its arrival

  *arrive(c) {}

  #start() {
    this.awakened = true;
    const { world } = this;
    const seen = `met:${this.bossId}`;
    const boss = this;
    world.sealRoom();
    world.audio.stop?.(0.6);
    world.run(function* (c) {
      yield 30;
      if (!check(world, seen)) {
        setFlag(world, seen);
        yield* boss.arrive(c);
      }
      world.playSong(boss.constructor.song);
      world.boss = boss;
      world.showBanner(boss.name);
      yield 20;
    });
  }

  tick() {
    if (!this.awakened) {
      if (!this.world.slide && !this.world.busy) this.#start();
      return;
    }
    if (this.ended) return this.#tickEnd();
    super.tick();
  }

  // Hits

  /** Bosses stop hits while they are not open. */
  blocks(hit) {
    return !this.open;
  }

  /** Stay open to hits for some ticks. It ends sooner if it takes this many blows. */
  *rest(ticks, blows = 99) {
    this.open = true;
    this.blows = 0;
    for (let i = 0; i < ticks && this.blows < blows; i++) yield;
    this.open = this.stats.always;
  }

  onHurt(hit) {
    this.blows = (this.blows ?? 0) + 1;
    this.world.shake(6, 1);
    const now = this.phase;
    if (now !== (this.lastPhase ?? 1)) {
      this.lastPhase = now;
      this.world.flash(8);
      this.onPhase(now);
    }
  }

  /** Called when a new phase starts. */
  onPhase(phase) {}

  // Its end

  /** What it says before it gives its reward. */
  *freed(c) {}

  defeat() {
    if (this.ended) return;
    this.ended = true;
    this.endTicks = 0;
    this.open = false;
    this.counts = false;
    this.z = 0;
    this.vx = this.vy = 0;
    const { world } = this;
    world.hitStop(24);
    world.flash(16);
    world.audio.stop?.(0.2);
    world.boss = null;
    for (const thing of world.entities) if (thing.type === "shot" || (thing.team === "foe" && thing !== this && !thing.boss)) thing.type === "shot" ? thing.end() : thing.defeat({ kind: "end" });
    world.state.freed[this.type] = (world.state.freed[this.type] ?? 0) + 1;
    world.player.safe = 600;
    const boss = this;
    world.run(function* (c) {
      while (!boss.gone) yield;
      yield 30;
      yield* boss.freed(c);
      setFlag(world, `boss:${boss.bossId}`);
      world.unsealRoom();
      for (const item of boss.props.reward ?? []) yield* c.reward(item);
      world.playSong(null);
      if (boss.props.exit) world.spawn("beam", ...boss.exitPlace(), boss.props.exit);
      world.player.safe = 0;
      boss.dead = true;
      world.logic?.check();
    });
    this.always = true; // it goes on during the scene
  }

  /** Where the light that leads out appears. */
  exitPlace() {
    const { left, right, top, bottom } = this.world.bounds;
    return [(left + right) / 2, (top + bottom) / 2 - TILE];
  }

  /** The Quiet bursts out of it, bit by bit. */
  #tickEnd() {
    const { world } = this;
    const t = ++this.endTicks;
    if (this.gone) return;
    const { rng } = world;
    this.flash = t % 8 < 4 ? 4 : 0;
    if (t % 7 === 0) {
      const x = this.x + rng.range(-this.w, this.w) * 0.6, y = this.y + rng.range(-this.h, this.h * 0.5);
      world.fx("poof", x, y);
      world.burst(x, y, { count: 8, colours: "012", speed: 2, up: 1.5 });
      world.sound("free", { volume: 0.5, pitch: 0.6 + t / 200 });
      world.shake(8, 2);
    }
    if (t < 130) return;
    this.gone = true;
    this.flash = 0;
    world.flash(14);
    world.sound("star");
    world.burst(this.x, this.y - 8, { count: 60, colours: "7pgFH", speed: 3, life: 60, up: 2 });
  }

  draw(screen) {
    if (this.gone) {
      const { sprite } = this.stats;
      const calm = `${sprite}_free`;
      if (hasSprite(calm)) screen.anim(calm, "idle", this.age, this.x, this.bottom - this.z);
      return;
    }
    super.draw(screen);
  }

  // Attacks that many of them share

  /** Shoot all around. turn moves the first one, in turns. */
  ring(sprite, count, options = {}) {
    for (let i = 0; i < count; i++) this.shoot(sprite, i / count + (options.turn ?? 0), options);
  }

  /** Shoot some at the player, spread by an angle in turns. */
  fan(sprite, count, spread = 0.2, options = {}) {
    const aim = Math.atan2(this.target.y - this.y, this.target.x - this.x) / (Math.PI * 2);
    for (let i = 0; i < count; i++) this.shoot(sprite, aim + (count > 1 ? (i / (count - 1) - 0.5) * spread : 0), options);
  }

  /** A mark on the floor and then a blow where it was, such as a falling rock. */
  drop(x, y, { sprite, ticks = 50, damage = this.damage, r = 10, after = null } = {}) {
    this.world.spawn("falling", x, y, { sprite, ticks, damage, r, after });
  }
}
