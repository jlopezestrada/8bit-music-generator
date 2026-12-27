// Things that move by themselves: they can be hurt, pushed, stunned and frozen.

import { DIRS, dirOf, approach } from "../core/const.js";
import { WHITE_OUT, tones } from "../gfx/palette.js";
import { Entity } from "./entity.js";

const GRAVITY = 0.22;
const ICE = tones("CDEFGH7");
const STUN_WOBBLE = 14;

export class Actor extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.hp = 1;
    this.vx = 0; // pushes, which fade out by themselves
    this.vy = 0;
    this.vz = 0;
    this.friction = 0.16;
    this.safe = 0; // ticks in which nothing can hurt it
    this.flash = 0; // ticks to draw it in white
    this.stunned = 0;
    this.frozen = 0;
    this.asleep = 0;
    this.shadow = 6;
    this.anim = "idle";
    this.animStart = 0;
    this.script = null; // what it is doing: a generator that goes on each tick
    this.waiting = 0;
  }

  /** Go on with what it does. Subclasses call it in tick(). */
  tickBody() {
    if (this.safe > 0) this.safe--;
    if (this.flash > 0) this.flash--;
    if (this.z > 0 || this.vz > 0) {
      this.z += this.vz;
      this.vz -= GRAVITY;
      if (this.z <= 0) {
        this.z = 0;
        this.vz = 0;
        this.onLand();
      }
    }
    if (this.vx || this.vy) {
      const bump = this.world.move(this, this.vx, this.vy);
      if (bump.x) this.vx = 0;
      if (bump.y) this.vy = 0;
      this.vx = approach(this.vx, 0, this.friction);
      this.vy = approach(this.vy, 0, this.friction);
    }
    const push = this.z === 0 && this.mover === "walk" ? this.world.groundAt(this.x, this.y).push : null;
    if (push) this.world.move(this, push[0], push[1]);
  }

  /** Whether it cannot act: stunned, frozen or asleep. Counts the time down. */
  tickStatus() {
    if (this.frozen > 0) {
      this.frozen--;
      if (!this.frozen) this.onThaw();
      return true;
    }
    if (this.stunned > 0) {
      this.stunned--;
      return true;
    }
    if (this.asleep > 0) {
      this.asleep--;
      if (this.age % 40 === 0) this.world.fx("zzz", this.x + 4, this.top - 8, { rise: 0.2 });
      return true;
    }
    return false;
  }

  /**
   * Go on with a generator until its next yield. A yielded number waits that many ticks,
   * and a plain yield waits one.
   */
  tickScript() {
    if (!this.script) return;
    if (this.waiting > 0) {
      this.waiting--;
      return;
    }
    const { value, done } = this.script.next();
    if (done) this.script = null;
    else if (typeof value === "number") this.waiting = Math.max(0, value - 1);
  }

  play(anim, restart = false) {
    if (this.anim === anim && !restart) return;
    this.anim = anim;
    this.animStart = this.age;
  }

  get animTicks() {
    return this.age - this.animStart;
  }

  push(dx, dy, force) {
    const length = Math.hypot(dx, dy) || 1;
    this.vx = (dx / length) * force;
    this.vy = (dy / length) * force;
  }

  hop(speed = 2) {
    this.vz = speed;
    this.z = Math.max(this.z, 0.01);
  }

  /** Move in a direction. Returns what it bumped into: { x, y }. */
  walk(dx, dy) {
    if (dx || dy) this.dir = dirOf(dx, dy);
    return this.world.move(this, dx, dy);
  }

  walkDir(dir, speed) {
    this.dir = dir;
    return this.world.move(this, DIRS[dir].x * speed, DIRS[dir].y * speed);
  }

  onLand() {}
  onThaw() {}

  /** Options to draw it with, such as white when it has been hit. */
  look(options = {}) {
    if (this.flash > 0 && this.flash % 6 > 2) return { ...options, table: WHITE_OUT };
    if (this.frozen > 0) return { ...options, table: ICE };
    if (this.stunned > 0) return { ...options, shake: this.age % STUN_WOBBLE < 7 ? 1 : 0 };
    return options;
  }

  /** Draw an animation of a sprite at its feet. */
  drawSprite(screen, sprite, anim = this.anim, options = {}) {
    const look = this.look(options);
    const ticks = this.frozen > 0 ? 0 : this.animTicks;
    screen.anim(sprite, anim, ticks, this.x + (look.shake ?? 0), this.bottom - this.z, look);
    if (this.stunned > 0 && !this.frozen) this.world.drawStars(screen, this);
  }
}
