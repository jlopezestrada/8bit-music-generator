// Things that only Hollow Oak has: roots that sound like the strings of a bass.

import { TILE, DIRS } from "../core/const.js";
import { check, setFlag } from "../world/progress.js";
import { register, Entity } from "./entity.js";
import { Block } from "./objects.js";

const PITCHES = { 1: 1, 2: 0.75, 3: 0.6, 4: 0.5 };

/**
 * A root of a harp that stands on the floor. Properties: length (1 to 4), harp (a flag that is
 * set when all the roots of the room were hit from the longest to the shortest).
 */
class RootString extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 14, h: 10, ...props });
    this.solid = true;
    this.length = props.length ?? 1;
    this.tall = 14 + this.length * 13;
    this.shadow = 7;
    this.swing = 0; // how much it shakes
    this.lit = check(world, props.harp);
    this.sag = 0;
    this.rest = 0;
  }

  onHit(hit) {
    if (hit.team !== "hero" || this.rest > 0) return false;
    this.rest = 16;
    this.swing = 5;
    const { world, props } = this;
    world.sound("play_down", { pitch: PITCHES[this.length] });
    world.fx("music_note", this.x, this.bottom - this.tall - 4, { rise: 0.5, life: 34 });
    if (!check(world, props.harp)) this.#listen();
    return true;
  }

  /** Whether this was the right one to play now. */
  #listen() {
    const { world, props } = this;
    const harp = world.all("root_string");
    const next = Math.max(...harp.filter((one) => !one.lit).map((one) => one.length));
    if (this.lit) return;
    if (this.length !== next) {
      world.sound("error", { volume: 0.6 });
      for (const one of harp) {
        if (one.lit) one.sag = 40;
        one.lit = false;
      }
      return;
    }
    this.lit = true;
    if (harp.some((one) => !one.lit)) return;
    world.run(function* () {
      yield 26;
      for (const one of harp.sort((a, b) => b.length - a.length)) {
        one.swing = 6;
        world.sound("play_down", { pitch: PITCHES[one.length] });
        world.burst(one.x, one.bottom - one.tall, { count: 14, colours: "7pgo", speed: 1.4, up: 1.4 });
        yield 13;
      }
      setFlag(world, props.harp);
      world.logic.check();
    });
  }

  tick() {
    if (this.rest > 0) this.rest--;
    if (this.sag > 0) this.sag--;
    this.swing *= 0.955;
    this.light = this.lit ? { r: 34, strength: 0.7 } : null;
  }

  draw(screen) {
    const { x, bottom, tall } = this;
    const top = bottom - tall;
    // A crooked branch holds it from above.
    for (let pass = 0; pass < 2; pass++) {
      for (let y = top; y < bottom - 4; y++) {
        const at = Math.round(x - 5 - Math.sin(((y - top) / tall) * Math.PI) * 2.5 + Math.max(0, 4 - (y - top)) * 1.5);
        if (!pass) screen.rect(at - 3, y - 1, 7, 3, "0");
        else {
          screen.rect(at - 2, y, 5, 1, "c");
          screen.rect(at - 2, y, 2, 1, "e");
          if (y % 9 === 0) screen.rect(at, y, 2, 1, "b");
        }
      }
      if (!pass) screen.rect(x - 2, top - 2, 9, 6, "0");
      else {
        screen.rect(x - 2, top - 1, 8, 4, "d");
        screen.rect(x - 2, top - 1, 8, 1, "f");
        screen.rect(x + 3, top + 3, 3, 2, "p");
      }
    }
    screen.sprite("oak_peg", undefined, x, bottom + 2);
    for (let y = top + 5; y < bottom - 6; y++) {
      const t = (y - top) / tall;
      const dx = Math.round(Math.sin(t * Math.PI) * (Math.sin(this.age * 1.4) * this.swing + Math.sin(this.age * 0.5) * (this.sag / 12)));
      screen.rect(x + 3 + dx, y, 3, 1, "0");
      screen.rect(x + 3 + dx, y, 2, 1, this.lit ? "p" : "6");
      if (this.lit || this.swing > 1) screen.px(x + 3 + dx, y, "7");
    }
  }
}
register("root_string", RootString);

/**
 * A string of the bass of Grumbole: a root that lies over the floor of his room, from the
 * north to the south. pluck(ticks) shakes it after a warning, and then it hurts who stands
 * on it. wave(ticks) sends a bump along it instead. Without Grumbole, the fork plays it.
 * Properties: n (its number from the left, for its sound).
 */
class BassString extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 8, h: 120, ...props });
    this.layer = "floor";
    this.keep = true;
    this.n = props.n ?? 0;
    this.pitch = 0.4 + this.n * 0.09;
    this.rest = 0;
    this.warn = this.live = this.swing = 0;
    this.bumps = []; // places of the waves that run along it
    this.from = world.bounds.top + 20;
    this.to = world.bounds.bottom - 20;
  }

  onHit(hit) {
    if (hit.team === "hero" && !this.rest && !this.world.all("grumbole").length) {
      this.rest = 20;
      this.swing = 6;
      this.world.sound("play_a", { pitch: this.pitch });
    }
    return false;
  }

  pluck(ticks = 45, live = 24) {
    if (this.warn > 0) return;
    this.warn = this.warnFrom = ticks;
    this.next = () => {
      this.live = live;
      this.swing = 7;
      this.world.sound("play_a", { pitch: this.pitch });
      this.world.sound("bounce", { volume: 0.5, pitch: 0.6 });
      this.world.shake(5, 1);
    };
  }

  wave(ticks = 40) {
    if (this.warn > 0) return;
    this.warn = this.warnFrom = ticks;
    this.next = () => {
      this.bumps.push(this.from);
      this.world.sound("play_up", { pitch: this.pitch });
    };
  }

  hush() {
    this.warn = this.live = 0;
    this.bumps = [];
  }

  tick() {
    const { world } = this;
    const { player } = world;
    if (this.rest > 0) this.rest--;
    if (this.warn > 0 && --this.warn === 0) this.next();
    if (this.live > 0) {
      this.live--;
      this.swing = Math.max(this.swing, 5);
      if (this.live % 6 === 0) world.burst(this.x, this.from + world.rng.next() * (this.to - this.from), { count: 2, colours: "7qp", speed: 1.2, up: 1 });
      if (Math.abs(player.x - this.x) < 5 + player.w / 2 && player.z < 6) player.hurt(1, this);
    }
    this.swing *= 0.93;
    this.bumps = this.bumps.map((y) => y + 2).filter((y) => y < this.to);
    for (const y of this.bumps) {
      if (Math.abs(player.x - this.x) < 6 + player.w / 2 && Math.abs(player.y - y) < 9 + player.h / 2) player.hurt(1, { x: this.x, y: y - 6 });
    }
  }

  draw(screen) {
    const { from, to, age } = this;
    const hot = this.live > 0, soon = this.warn > 0;
    const blink = soon && (this.warn < 16 ? age % 4 < 2 : age % 10 < 5);
    // Where it is going to be dangerous: a soft light on the floor, that gets wider.
    if (soon || hot) {
      const wide = hot ? 6 : 2 + 4 * (1 - this.warn / this.warnFrom);
      for (let y = from; y < to; y += 2) for (let i = -wide; i <= wide; i += 2) screen.px(this.x + i + ((y >> 1) & 1), y, hot ? "p" : "n");
    }
    for (let y = from; y < to; y++) {
      const t = (y - from) / (to - from);
      let dx = Math.sin(t * Math.PI) * Math.sin(age * 1.9) * this.swing + (soon ? Math.sin(age * 2.3 + y * 0.2) * 0.9 : 0);
      let wide = 0;
      for (const at of this.bumps) if (Math.abs(y - at) < 10) {
        const k = Math.cos(((y - at) / 10) * (Math.PI / 2));
        dx += Math.sin(age * 1.7) * k * 2;
        wide = Math.round(k * 5);
      }
      const x = Math.round(this.x + dx);
      if (hot) screen.px(Math.round(this.x - dx), y, "o");
      screen.rect(x - 2 - wide, y, 5 + wide * 2, 1, wide > 2 ? "n" : "a");
      screen.rect(x - 1 - wide, y, 3 + wide * 2, 1, wide ? "p" : hot || blink ? "q" : soon ? "o" : "e");
      screen.px(x - 1 - wide, y, hot || wide ? "7" : blink ? "7" : "g");
    }
    screen.sprite("oak_knob", undefined, this.x, from + 4);
    screen.sprite("oak_peg", undefined, this.x, to + 8);
  }
}
register("bass_string", BassString);

/** A box that can also be pushed into the water, where it becomes a step. Properties: those of a block. */
class Box extends Block {
  constructor(world, x, y, props) {
    super(world, x, y, { sprite: "oak_crate", ...props });
  }

  onPush(dir, player) {
    const { world } = this;
    const { x, y } = DIRS[dir];
    if (this.way || !world.map.groundTile(this.tx + x, this.ty + y).deep) return super.onPush(dir, player);
    this.way = { x, y, left: TILE };
    this.moved++;
    world.sound("push");
  }
}
register("oak_box", Box);

/** The snoring behind the door of Grumbole: everything shakes a little, on the beat. */
class Snore extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.layer = "sky";
    this.beats = 0;
  }

  tick() {
    const { world } = this;
    if (!world.beatTick && !(world.beat.playing === false && this.age % 34 === 0)) return;
    this.beats = (this.beats + 1) % 8;
    if (this.beats === 1) {
      world.sound("rumble", { volume: 0.5, pitch: 0.8 });
      world.shake(26, 1);
      for (let i = 0; i < 5; i++) world.fx("dust", this.x + (i - 2) * TILE * 2.2, this.y + 6, { delay: i * 5 });
    }
    if (this.beats >= 1 && this.beats <= 3) world.fx("zzz", this.x + this.beats * 6, this.y - 2 - this.beats * 4, { rise: 0.25 });
  }
}
register("snore", Snore);
