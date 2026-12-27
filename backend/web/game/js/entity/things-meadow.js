// What moves, rings and dances in Prelude Meadows: villagers who wake up with the Voices, Poppy who
// follows the player, hens and ducks, things that ring a tune, and the straw dummies of the training yard.

import { TILE, dirOf } from "../core/const.js";
import { PROPS } from "../world/props.js";
import { check, setFlag } from "../world/progress.js";
import { TALKS } from "../story/talks.js";
import { register, kindOf, Entity } from "./entity.js";
import { Actor } from "./actor.js";
import "./places.js";
import "../sprites/region-meadow.js";

Object.assign(PROPS, {
  meadow_wheat: { w: 4, h: 1 },
  meadow_cabbages: { w: 4, h: 1 },
  meadow_pumpkins: { w: 4, h: 1 },
  meadow_sunflowers: { w: 4, h: 1 },
  meadow_barrier: { w: 4, h: 1 },
  meadow_laundry: { w: 4, h: 1, solid: ["#..#"], anim: "idle" },
  meadow_banner: { w: 6, h: 1, solid: ["#....#"] },
  meadow_windmill: { w: 3, h: 2, sprite: "windmill", sails: PROPS.windmill.sails, lights: PROPS.windmill.lights },
  meadow_mill_old: { w: 3, h: 2, solid: ["###", "#D#"], lights: [[38, 59, 22]] },
});

const Npc = kindOf("npc");

/**
 * A villager. Like npc, but half asleep until a Voice is free, and dancing after it.
 * Properties: those of npc, and wakes (a condition, "voice:bass" by default), strolls (tiles that they
 * walk around once they are awake), still_dance: false for those who do not dance.
 */
class Townie extends Npc {
  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.awake = check(world, props.wakes ?? "voice:bass");
    this.props = { ...props, walks: this.awake ? props.strolls ?? 0 : 0 };
    this.step = Math.floor(x / TILE) % 2;
    this.nap = 40 + ((x * 7 + y * 3) % 200);
  }

  tick() {
    super.tick();
    const { world } = this;
    if (this.awake) {
      if (this.props.dances !== false && world.beatTick && this.z === 0 && world.beat.count % 2 === this.step && !this.talking) this.hop(world.state.voices.length > 2 ? 1.3 : 0.9);
    } else if (--this.nap <= 0) {
      this.nap = 220;
      if (world.sees(this) && !world.busy) world.fx(this.props.sleeps ? "zzz" : "ellipsis", this.x + 5, this.top - 14, { rise: 0.15, life: 50 });
    }
  }
}
register("townie", Townie);

/**
 * Poppy, who walks behind the player as long as they stay near her home. Properties: those of
 * townie, and leash (tiles from her home).
 */
class Follower extends Townie {
  constructor(world, x, y, props) {
    super(world, x, y, { dances: false, ...props });
    this.solid = false;
    this.wasSwinging = false;
  }

  tick() {
    super.tick();
    const { world, home } = this;
    const { player } = world;
    const leash = (this.props.leash ?? 12) * TILE;
    const near = Math.hypot(player.x - home.x, player.y - home.y) < leash;
    const goal = near ? player : home;
    const d = Math.hypot(goal.x - this.x, goal.y - this.y);
    const scared = world.foes.some((foe) => foe.distance(this) < 70);
    this.moving = !scared && d > (near ? 26 : 4) && d < 400;
    if (this.moving) {
      const way = (near ? world.pathTo(this) : null) ?? { x: (goal.x - this.x) / d, y: (goal.y - this.y) / d };
      const speed = near ? Math.min(1.3, 0.5 + d / 80) : 0.8;
      this.walk(way.x * speed, way.y * speed);
      if (way.x || way.y) this.dir = dirOf(way.x, way.y);
    } else if (near) {
      this.dir = dirOf(player.x - this.x, player.y - this.y);
    } else {
      this.dir = "down";
    }
    // She copies every blow of her hero.
    const swinging = ["attack", "spin"].includes(player.state);
    if (swinging && !this.wasSwinging && near && this.z === 0) this.hop(1.6);
    this.wasSwinging = swinging;
  }
}
register("meadow_poppy", Follower);

/**
 * A hen, a duck, a crow or a butterfly. Properties: sprite, roam (tiles), way ("walk", "swim" or
 * "fly"), shy (pixels at which it runs from the player; a crow flies away for good).
 */
class Animal extends Actor {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 8, h: 6, ...props });
    this.sprite = props.sprite;
    this.way = props.way ?? "walk";
    this.mover = this.way;
    this.home = { x, y };
    this.goal = null;
    this.rest = (x * 3 + y) % 90;
    this.shadow = this.way === "swim" ? 0 : this.way === "fly" ? 2 : 5;
    this.leaving = false;
    this.looksRight = false;
    if (this.way === "fly") this.z = 10;
  }

  tick() {
    const { world, props } = this;
    const { player } = world;
    if (this.leaving) {
      this.x += this.looksRight ? 1.6 : -1.6;
      this.z += 1.1;
      if (this.z > 180) this.dead = true;
      return;
    }
    if (this.way === "fly") {
      this.z = 10 + Math.sin(this.age * 0.07) * 4;
    } else {
      this.tickBody();
      if (this.way === "walk" && world.beatTick && this.z === 0 && world.state.voices.includes("drums")) this.hop(0.9);
    }
    const scare = props.shy ?? 0;
    if (scare && this.distance(player) < scare) {
      const away = Math.atan2(this.y - player.y, this.x - player.x);
      this.looksRight = Math.cos(away) > 0;
      if (props.gone) {
        this.leaving = true;
        world.soundAt("bird", this);
        return;
      }
      if (!this.goal || this.rest > 0) world.soundAt("squeak", this, { volume: 0.4 });
      this.goal = { x: this.x + Math.cos(away) * 40, y: this.y + Math.sin(away) * 30, fast: true };
      this.rest = 0;
    }
    if (this.rest > 0) {
      this.rest--;
      return;
    }
    if (!this.goal) {
      const roam = (props.roam ?? 2) * TILE;
      this.goal = { x: this.home.x + world.rng.range(-roam, roam), y: this.home.y + world.rng.range(-roam, roam) * 0.7 };
      this.until = this.age + 160;
    }
    const dx = this.goal.x - this.x, dy = this.goal.y - this.y, d = Math.hypot(dx, dy);
    const speed = this.goal.fast ? 1.3 : this.way === "fly" ? 0.6 : 0.3;
    if (Math.abs(dx) > 1) this.looksRight = dx > 0;
    const bump = world.move(this, (dx / (d || 1)) * speed, (dy / (d || 1)) * speed);
    if (d < 3 || bump.x || bump.y || this.age > this.until) {
      this.goal = null;
      this.rest = this.way === "fly" ? 10 : world.rng.int(60, 200);
    }
  }

  draw(screen) {
    const anim = this.leaving || this.goal ? "move" : "idle";
    screen.anim(this.sprite, this.way === "fly" ? "idle" : anim, this.age, this.x, this.bottom - this.z + 1, { flipX: this.looksRight });
    if (this.way === "swim" && this.goal && this.age % 34 === 0) this.world.fx("ripple", this.x, this.bottom + 2);
  }
}
register("meadow_animal", Animal);

/** Tunes that things of the meadows ring. order is what has to be hit, flag remembers it, and run is told at the end. */
export const TUNES = {
  bees: { order: ["a", "b", "c", "d"], flag: "bees_hum", run: "meadow_bees_hum" },
  ring: { order: ["red", "red", "gold", "blue"], flag: "ring_open", run: "meadow_ring_opens" },
};

/**
 * Something that rings when the fork hits it: a hive or a toadstool. Hit all of a tune in their
 * order, and something happens. Properties: tune (of TUNES), note, sprite, pitch, bees (they fly around it once it is done).
 */
class Ringer extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 14, h: 11, ...props });
    this.solid = true;
    this.shadow = 7;
    this.hitAt = -99;
    this.tune = TUNES[props.tune];
    world.tunes ??= {};
  }

  get done() {
    return check(this.world, this.tune.flag);
  }

  onHit(hit) {
    const { world, props, tune } = this;
    if (hit.team !== "hero") return false;
    if (this.age - this.hitAt < 14) return true;
    this.hitAt = this.age;
    world.sound("play_a", { pitch: props.pitch ?? 1 });
    world.fx("music_note", this.x, this.top - 14, { rise: 0.6, life: 34 });
    if (this.done) return true;
    const at = world.tunes[props.tune] ?? 0;
    if (props.note !== tune.order[at]) {
      world.tunes[props.tune] = props.note === tune.order[0] ? 1 : 0;
      if (at) world.sound("miss");
      return true;
    }
    world.tunes[props.tune] = at + 1;
    world.fx("glint", this.x, this.top - 8);
    if (at + 1 < tune.order.length) return true;
    world.tunes[props.tune] = 0;
    setFlag(world, tune.flag);
    world.sound("secret");
    world.run((c) => TALKS[tune.run](c, this));
    return true;
  }

  draw(screen) {
    const { sprite, bees } = this.props;
    const struck = this.age - this.hitAt;
    const shake = struck < 14 ? ((struck >> 1) % 2) * 2 - 1 : 0;
    if (bees) screen.sprite(sprite, "idle", this.x + shake, this.bottom + 2);
    else screen.anim(sprite, struck < 20 ? "hit" : "idle", struck, this.x, this.bottom + 1);
    if (!bees) return;
    const awake = this.done;
    for (let i = 0; i < (awake ? bees : 1); i++) {
      const turn = this.age * (awake ? 0.05 : 0.012) + (i * Math.PI * 2) / bees;
      if (awake) screen.anim("meadow_bee", "idle", this.age + i, this.x + Math.cos(turn) * 17, this.top - 4 + Math.sin(turn * 1.7) * 9, { flipX: Math.sin(turn) < 0 });
      else screen.sprite("meadow_bee", "b", this.x + 9, this.bottom + 3);
    }
  }
}
register("meadow_ringer", Ringer);

/** A straw dummy of the training yard. Poppy gives three lessons there: see meadow_poppy in story/meadow.js. */
class Dummy extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 12, h: 10, ...props });
    this.solid = true;
    this.shadow = 6;
    this.hitAt = -99;
  }

  onHit(hit) {
    const { world } = this;
    if (hit.team !== "hero") return false;
    this.hitAt = this.age;
    world.sound(hit.inTime ? "hit_beat" : "hit");
    world.fx(hit.inTime ? "beat_spark" : "hit_spark", this.x, this.y - 4);
    world.scatter?.(this.x, this.y - 6, "leaf", 2);
    this.#lesson(hit);
    return true;
  }

  #lesson(hit) {
    const { world } = this;
    const lesson = world.state.flags.poppy_lesson;
    if (!lesson || world.busy) return;
    const yard = (world.yard ??= { lesson: 0, count: 0, struck: new Map() });
    if (yard.lesson !== lesson) Object.assign(yard, { lesson, count: 0, struck: new Map() });
    yard.count++;
    if (hit.kind === "spin") yard.struck.set(this.props.x, world.age);
    const spun = [...yard.struck.values()].filter((at) => world.age - at < 40).length;
    // The last one is easier for those who play without sound.
    const done = lesson === 1 ? yard.count >= 3 : lesson === 2 ? spun >= 2 : hit.inTime || yard.count >= 16;
    if (!done) return;
    setFlag(world, "poppy_lesson", lesson + 1);
    world.run(function* (c) {
      yield 20;
      yield* TALKS.meadow_lesson(c);
    });
  }

  draw(screen) {
    const struck = this.age - this.hitAt;
    screen.anim("meadow_dummy", struck < 20 ? "hit" : "idle", struck < 20 ? struck : 0, this.x, this.bottom + 1);
  }
}
register("meadow_dummy", Dummy);

/** Something to play on, which only moves when there is music again. Properties: sprite, w, h. */
class Toy extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 36, h: 10, ...props });
    this.solid = true;
    this.moves = check(world, "voice:bass");
    if (props.text) this.interact = () => world.run(function* (c) { yield* c.say(props.text); });
  }

  draw(screen) {
    screen.anim(this.props.sprite, this.moves ? "move" : "idle", this.age, this.x, this.bottom + 1);
  }
}
register("meadow_toy", Toy);

/** The bridge to the coast while it is up. It falls when the crystal is hit. Properties: flag. */
class Drawbridge extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 8, h: 30, ...props });
    this.solid = true;
    this.falling = 0;
    if (check(world, props.flag)) this.dead = true;
  }

  tick() {
    const { world } = this;
    if (!this.falling && check(world, this.props.flag)) {
      this.falling = 1;
      this.solid = false;
      world.soundAt("rumble", this);
    }
    if (this.falling && ++this.falling > 26) {
      this.dead = true;
      world.shake(14, 2);
      world.sound("boom", { volume: 0.5 });
    }
  }

  draw(screen) {
    const step = Math.min(2, Math.floor(this.falling / 9));
    screen.sprite("meadow_drawbridge", ["up", "tilt", "low"][step], this.x, this.bottom + 1);
  }
}
register("meadow_drawbridge", Drawbridge);

/** A picture that starts a conversation. Properties: sprite (its kind by default), talk. */
class King extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 14, h: 10, ...props });
    this.solid = true;
    this.shadow = 7;
  }

  interact() {
    this.world.run((c) => TALKS[this.props.talk](c, this));
  }

  draw(screen) {
    screen.sprite("meadow_king", undefined, this.x, this.bottom + 1);
  }
}
register("meadow_king", King);
