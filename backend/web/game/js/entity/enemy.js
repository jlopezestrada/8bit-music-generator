// The base of every enemy. A kind of enemy says what it does in a generator called brain().

import { TILE, DIRS, dirOf, clamp } from "../core/const.js";
import { hasAnim } from "../gfx/sprite.js";
import { Actor } from "./actor.js";

const WAKE_MARGIN = 24; // pixels outside of the picture where enemies still move

/**
 * How to make a kind of enemy:
 *
 *   class Mumble extends Enemy {
 *     static stats = { hp: 2, damage: 1, speed: 0.6, w: 12, h: 10, sprite: "mumble" };
 *     *brain() {
 *       while (true) {
 *         yield* this.untilBeat();
 *         yield* this.hopTo(...);
 *       }
 *     }
 *   }
 *   register("mumble", Mumble);
 *
 * Stats: hp (a hit of the first fork takes 1, or 2 in time with the music), damage (halves
 * of a heart), speed, w and h (box), sprite, mover, knock (how far hits push it, 1 by default),
 * drops (see Loot in world/loot.js), critter (what it turns into), immune (kinds of hit
 * that do nothing), weak (kinds that count double), touch (false if it does not hurt by
 * touch), heavy (cannot be pushed or stunned), light.
 */
export class Enemy extends Actor {
  static stats = {};

  constructor(world, x, y, props) {
    super(world, x, y, props);
    const stats = { hp: 1, damage: 1, speed: 0.5, knock: 1, touch: true, critter: "critter_mouse", drops: "foe", immune: [], weak: [], ...this.constructor.stats, ...props.stats };
    this.stats = stats;
    this.team = "foe";
    this.w = stats.w ?? 12;
    this.h = stats.h ?? 10;
    this.hp = this.maxHp = stats.hp;
    this.damage = stats.damage;
    this.speed = stats.speed;
    this.mover = stats.mover ?? "walk";
    this.sprite = props.sprite ?? stats.sprite;
    this.light = stats.light ?? null;
    this.shadow = stats.shadow ?? Math.round(this.w / 2);
    this.home = { x, y };
    this.counts = props.counts ?? true; // whether the room is clear without it
    this.hurtBy = new Set(); // swings that already hit it
    this.script = null;
    this.boss = false;
  }

  /** What it does, again and again. Write it as a generator: see the example above. */
  *brain() {
    yield 60;
  }

  /** Whether it is close enough to the picture to be awake. */
  get awake() {
    return this.world.sees(this, WAKE_MARGIN);
  }

  tick() {
    this.tickBody();
    if (this.tickStatus()) {
      // Whatever it was doing is over: it starts again from the top of its brain.
      if (!this.stats.heavy) {
        this.script = null;
        this.waiting = 0;
      }
      return;
    }
    if (!this.awake && !this.boss) return;
    if (!this.script) this.script = this.brain();
    this.tickScript();
    this.tickAlways();
  }

  /** Called each tick while it can act, for what does not fit in brain(). */
  tickAlways() {}

  onTouch(player) {
    if (this.stats.touch && !this.frozen && !this.stunned && !this.asleep && this.z < 10) {
      player.hurt(this.damage, this);
    }
  }

  onHit(hit) {
    if (this.safe > 0 || this.dead || hit.team === this.team) return false;
    if (this.blocks(hit)) {
      this.world.sound("bounce");
      this.world.fx("hit_spark", (this.x + hit.x) / 2, (this.y + hit.y) / 2 - 4);
      return true;
    }
    const { kind } = hit;
    if (this.stats.immune.includes(kind) || this.stats.immune.includes("all")) return kind !== "touch";
    if (kind === "ice") {
      if (!this.stats.heavy) this.freeze(hit.time ?? 240);
      return true;
    }
    if (kind === "cymbal" && !this.stats.heavy) this.stunned = Math.max(this.stunned, 90);
    if (kind === "hook" && !this.stats.heavy) this.stunned = Math.max(this.stunned, 40);
    let damage = hit.damage ?? 1;
    if (this.stats.weak.includes(kind)) damage *= 2;
    if (this.frozen && kind === "blast") damage *= 2;
    this.asleep = 0;
    if (damage <= 0) return true;
    this.hp -= damage;
    this.flash = 14;
    this.safe = 10;
    if (!this.stats.heavy) this.push(this.x - hit.x, this.y - hit.y, (hit.knock ?? 2.6) * this.stats.knock);
    this.world.hitStop(hit.inTime ? 5 : 3);
    this.onHurt(hit);
    if (this.hp <= 0) this.defeat(hit);
    return true;
  }

  /** Whether it stops a hit, for example with a shield. */
  blocks(hit) {
    return false;
  }

  /** Whether a hit comes from in front of it. */
  facing(hit) {
    return dirOf(hit.x - this.x, hit.y - this.y) === this.dir;
  }

  onHurt(hit) {}

  freeze(ticks) {
    this.frozen = ticks;
    this.vx = this.vy = 0;
    this.world.sound("freeze");
  }

  onThaw() {
    this.world.sound("ice_break");
    this.world.fx("ice_shards", this.x, this.y);
  }

  sleep(ticks) {
    if (!this.stats.heavy) this.asleep = ticks;
  }

  /** The Quiet leaves it. */
  defeat(hit) {
    this.dead = true;
    this.world.freed(this, hit);
  }

  draw(screen) {
    let anim = this.anim;
    if (!hasAnim(this.sprite, anim)) {
      const sided = `${anim}_${this.dir}`;
      anim = hasAnim(this.sprite, sided) ? sided : hasAnim(this.sprite, "move") ? "move" : "idle";
    }
    // Sprites look to the left, unless they have an animation for each side.
    const flipX = !/_(left|right|up|down)$/.test(anim) && this.dir === "right";
    this.drawSprite(screen, this.sprite, anim, { flipX });
  }

  // Pieces of brains. Use them with yield*.

  /**
   * Wait for the next beat of the music. count waits for more. world.beatTick stays true for the
   * rest of that tick, so a loop of yours that looks at it must yield first.
   */
  *untilBeat(count = 1) {
    for (let i = 0; i < count; i++) {
      do yield; while (!this.world.beatTick);
    }
  }

  /** Walk in a direction for some ticks, or until a wall. Returns whether it bumped. */
  *walkFor(dir, ticks, speed = this.speed) {
    for (let i = 0; i < ticks; i++) {
      const bump = this.walkDir(dir, speed);
      if (bump.x || bump.y) return true;
      yield;
    }
    return false;
  }

  /** Walk towards a point for at most some ticks. Returns whether it arrived. */
  *walkTo(x, y, ticks = 120, speed = this.speed) {
    for (let i = 0; i < ticks; i++) {
      const dx = x - this.x, dy = y - this.y;
      const d = Math.hypot(dx, dy);
      if (d <= speed) return true;
      const bump = this.walk((dx / d) * speed, (dy / d) * speed);
      if (bump.x && bump.y) return false;
      yield;
    }
    return false;
  }

  /** Walk around without a plan, staying close to where it started. */
  *wander(ticks, speed = this.speed, range = 48) {
    const { rng } = this.world;
    let dir = rng.pick(Object.keys(DIRS));
    if (Math.hypot(this.home.x - this.x, this.home.y - this.y) > range) dir = dirOf(this.home.x - this.x, this.home.y - this.y);
    this.play("move");
    yield* this.walkFor(dir, ticks, speed);
    this.play("idle");
  }

  /** Jump towards a point, landing after some ticks. */
  *leap(x, y, ticks = 26, height = 3) {
    const dx = (x - this.x) / ticks, dy = (y - this.y) / ticks;
    if (dx || dy) this.dir = dirOf(dx, dy);
    this.play("jump");
    for (let i = 1; i <= ticks; i++) {
      this.world.move(this, dx, dy);
      this.z = Math.sin((i / ticks) * Math.PI) * height * 6;
      this.vz = 0;
      yield;
    }
    this.z = 0;
    this.play("idle");
  }

  get player() {
    return this.world.player;
  }

  /** Whom it goes after: the player, or their echo if it is closer. */
  get target() {
    const { player, decoy } = this.world;
    return decoy && !decoy.dead && this.distance(decoy) < this.distance(player) + 24 ? decoy : player;
  }

  near(range) {
    return this.distance(this.target) < range && !this.world.player.hidden;
  }

  /** Whether the player is in line with it, and in which direction: "up", "left"... or null. */
  linedUp(range = 160, width = 10) {
    const dx = this.target.x - this.x, dy = this.target.y - this.y;
    if (Math.abs(dx) < width && Math.abs(dy) < range) return dy < 0 ? "up" : "down";
    if (Math.abs(dy) < width && Math.abs(dx) < range) return dx < 0 ? "left" : "right";
    return null;
  }

  faceTarget() {
    this.dir = dirOf(this.target.x - this.x, this.target.y - this.y);
    return this.dir;
  }

  /**
   * Shoot something. aim is an angle in turns (0 is right, 0.25 down), a direction, or
   * nothing to aim at the player. Options go to the Shot in entity/shot.js.
   */
  shoot(sprite, aim = null, options = {}) {
    let angle = aim;
    if (aim === null) angle = Math.atan2(this.target.y - this.y, this.target.x - this.x) / (Math.PI * 2);
    else if (typeof aim === "string") angle = { right: 0, down: 0.25, left: 0.5, up: 0.75 }[aim];
    const speed = options.speed ?? 1.6;
    return this.world.spawn("shot", this.x + (options.dx ?? 0), this.y + (options.dy ?? 0), {
      sprite, damage: options.damage ?? this.damage, team: "foe", z: options.z ?? 4, ...options,
      vx: Math.cos(angle * Math.PI * 2) * speed, vy: Math.sin(angle * Math.PI * 2) * speed,
    });
  }

  /** Keep a point inside of the room, away from its walls. */
  inRoom(x, y, margin = TILE * 1.5) {
    const { left, top, right, bottom } = this.world.bounds;
    return { x: clamp(x, left + margin, right - margin), y: clamp(y, top + margin, bottom - margin) };
  }
}
