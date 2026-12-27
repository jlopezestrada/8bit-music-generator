// People, signs, ways to other places, shrines, and other things that tell the story.

import { TILE, DIRS, dirOf } from "../core/const.js";
import { tr } from "../core/i18n.js";
import { hasAnim, hasSprite } from "../gfx/sprite.js";
import { check, setFlag } from "../world/progress.js";
import { TALKS } from "../story/talks.js";
import { frameOf } from "./objects.js";
import { register, Entity } from "./entity.js";
import { Actor } from "./actor.js";

/**
 * Somebody to talk to. Properties:
 *   who: their id in data/people.js, which also gives the sprite
 *   talk: the name of a conversation in story/talks.js, or a text, or a list of texts of which each
 *     talk says the next one, or a generator function
 *   dir, still (does not turn to the player), walks (tiles that it wanders), anim (a pose),
 *   when: a condition of progress.js. The person is only there if it is true
 */
class Npc extends Actor {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 12, h: 10, ...props });
    this.who = props.who;
    this.sprite = props.sprite ?? props.who;
    this.solid = props.solid ?? true;
    this.home = { x, y, dir: this.dir };
    this.shadow = props.shadow ?? 6;
    this.posed = null;
    this.heading = 0;
    this.moving = false;
    this.told = 0;
    this.falls = false;
  }

  interact(player) {
    const { world, props } = this;
    if (!props.still) this.dir = dirOf(player.x - this.x, player.y - this.y);
    this.moving = false;
    const talk = typeof props.talk === "string" && TALKS[props.talk] ? TALKS[props.talk] : props.talk;
    const npc = this;
    if (typeof talk === "function") {
      world.run((c) => talk(c, npc));
      return;
    }
    const lines = [talk ?? "…"].flat();
    const line = lines[this.told++ % lines.length];
    world.run(function* (c) { for (const text of [line].flat()) yield* c.say(npc.who, text); });
  }

  /** Whether the player can talk to it, also over a counter. */
  usable() {
    return this.props.talk !== null;
  }

  pose(anim) {
    this.posed = anim;
  }

  onSpawn() {
    // Longer arms of a counter: { reach: 2 } lets the player talk from two tiles away.
    if (this.props.reach) this.grow = this.props.reach * TILE;
  }

  touches(area) {
    const extra = this.grow ?? 0;
    return this.left - 2 < area.x + area.w && area.x < this.right + 2 && this.top - 2 < area.y + area.h && area.y < this.bottom + 2 + extra;
  }

  tick() {
    const { world, props } = this;
    this.tickBody();
    if (!props.walks) return;
    if (--this.heading <= 0) {
      this.moving = !this.moving && world.rng.chance(0.7);
      this.heading = world.rng.int(30, this.moving ? 60 : 150);
      if (this.moving) {
        const far = Math.hypot(this.home.x - this.x, this.home.y - this.y) > props.walks * TILE;
        this.dir = far ? dirOf(this.home.x - this.x, this.home.y - this.y) : world.rng.pick(Object.keys(DIRS));
      }
    }
    if (!this.moving) return;
    const bump = this.walkDir(this.dir, 0.45);
    if (bump.x || bump.y) this.moving = false;
  }

  draw(screen) {
    let anim = this.posed ?? this.props.anim ?? null;
    if (anim && !hasAnim(this.sprite, anim)) anim = `${anim}_${this.dir}`;
    if (!anim || !hasAnim(this.sprite, anim)) anim = `${this.moving ? "walk" : "idle"}_${this.dir}`;
    if (!hasAnim(this.sprite, anim)) anim = hasAnim(this.sprite, `idle_${this.dir}`) ? `idle_${this.dir}` : hasAnim(this.sprite, "idle_down") ? "idle_down" : "idle";
    // While they talk, they bounce a little.
    const lift = this.talking && this.age % 16 < 8 ? 1 : 0;
    screen.anim(this.sprite, anim, this.age, this.x, this.bottom - this.z + 1 - lift);
  }
}
register("npc", Npc);

/** Something to read. Properties: text (one or a list), sprite, invisible. */
class Sign extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 14, h: 10, ...props });
    this.solid = props.solid ?? !props.invisible;
    this.shadow = props.invisible ? 0 : 5;
  }

  usable(player) {
    return this.props.anySide || player.y > this.y - 6;
  }

  interact() {
    const { text } = this.props;
    this.world.run(typeof text === "function" ? text : function* (c) { for (const line of [text].flat()) yield* c.say(line, { quick: true }); });
  }

  draw(screen) {
    if (!this.props.invisible) screen.sprite(this.props.sprite ?? "sign", undefined, this.x, this.bottom + 1);
  }
}
register("sign", Sign);

/**
 * A way to another map: walking into it goes there. Properties: to (map), spot (of that
 * map, or { x, y, dir }), w and h (tiles), sound, when (a condition, or it does nothing), text (said when
 * the condition is false), press (needs the attack button).
 */
class Warp extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { ...props, w: (props.w ?? 1) * TILE, h: (props.h ?? 1) * TILE });
    // x and y are the left top tile of a larger one.
    this.x += ((props.w ?? 1) - 1) * TILE / 2;
    this.y += ((props.h ?? 1) - 1) * TILE / 2;
    this.layer = "floor";
    this.armed = false; // who arrives on it has to step off first
    if (props.press) this.interact = () => this.go();
  }

  tick() {
    const inside = this.#inside();
    if (!inside) this.armed = true;
    if (inside && this.armed && !this.props.press) this.go();
  }

  #inside() {
    const { player } = this.world;
    return player.x > this.left && player.x < this.right && player.y > this.top - 2 && player.y < this.bottom && player.z < 6 && player.state !== "hook";
  }

  go() {
    const { world, props } = this;
    if (!check(world, props.open)) {
      this.armed = false;
      if (props.text) world.run(function* (c) { for (const line of [props.text].flat()) yield* c.say(line); });
      return;
    }
    if (world.player.held) world.player.throwHeld();
    world.warp(props.to, props.spot ?? "start", { sound: props.sound });
  }

  draw(screen) {
    if (this.props.sprite) screen.anim(this.props.sprite, "idle", this.age, this.x, this.bottom);
  }
}
register("warp", Warp);

/**
 * An area that runs something when the player walks into it. Properties: run (a cutscene
 * function, or the name of one in story/talks.js), w and h (tiles), once (a flag to
 * remember it), when (a condition).
 */
class Trigger extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { ...props, w: (props.w ?? 1) * TILE, h: (props.h ?? 1) * TILE });
    this.x += ((props.w ?? 1) - 1) * TILE / 2;
    this.y += ((props.h ?? 1) - 1) * TILE / 2;
    this.layer = "floor";
    this.used = false;
  }

  onTouch() {
    const { world, props } = this;
    if (this.used || (props.once && check(world, props.once)) || !check(world, props.if)) return;
    this.used = true;
    if (props.once) setFlag(world, props.once);
    const script = typeof props.run === "string" ? TALKS[props.run] : props.run;
    if (!script) throw new Error(`There is no conversation called ${props.run}`);
    world.run((c) => script(c, this));
  }

  tick() {
    if (this.used && !this.props.once && !this.overlaps(this.world.player)) this.used = false;
  }
}
register("trigger", Trigger);

/** A bell shrine: it saves, heals, and is a place where Homecoming goes. Properties: bell (its id), name, large (a stone arch 3 tiles wide; it is, on the world). */
class Shrine extends Entity {
  constructor(world, x, y, props) {
    const large = props.large ?? world.map.regions.length > 0;
    super(world, x, y, { w: large ? 46 : 16, h: large ? 20 : 10, ...props });
    this.large = large;
    this.solid = true;
    this.shadow = large ? 0 : 7;
    this.light = { r: 54, strength: 0.7 };
    this.ringing = 0;
  }

  get rung() {
    return this.world.state.bells.includes(this.props.bell);
  }

  interact(player) {
    const { world, props } = this;
    const { state } = world;
    const first = !this.rung;
    if (first) state.bells.push(props.bell);
    this.ringing = 60;
    state.life = state.maxLife;
    if (state.tools.includes("drum")) state.drums = Math.max(state.drums, 5);
    world.sound("bell");
    world.fx("ring_shout", this.x, this.y + 10);
    world.remember(world.map.id, { x: player.tx, y: player.ty, dir: player.dir });
    world.run(function* (c) {
      yield 34;
      if (first) {
        yield* c.say("The bell remembers you now. Your game is saved, and your hearts are full.");
        if (!c.is("saw_bells")) {
          c.flag("saw_bells");
          yield* c.say("tick", "Bells are friends! With the right melody we could come back to any of them.");
        }
      } else {
        world.showBanner(tr("Game saved"));
      }
    });
  }

  tick() {
    if (this.ringing > 0) this.ringing--;
  }

  draw(screen) {
    const sprite = this.large ? "bell_shrine" : "bell_shrine_small";
    if (this.ringing) screen.anim(sprite, "ring", 60 - this.ringing, this.x, this.bottom + 1);
    else screen.sprite(sprite, frameOf(sprite, this.rung ? "rung" : "silent"), this.x, this.bottom + 1);
  }
}
register("shrine", Shrine);

/** A freed enemy: a small animal that runs away, happy. Properties: sprite. */
class Critter extends Actor {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 8, h: 6, ...props });
    this.mover = "ghost";
    this.sprite = hasSprite(props.sprite ?? "") ? props.sprite : "critter_mouse";
    const { player } = world;
    this.way = { x: Math.sign(x - player.x) || 1, y: (y - player.y) / 80 };
    this.shadow = 4;
    this.flies = /bird|bug/.test(this.sprite);
  }

  tick() {
    this.tickBody();
    if (this.age === 1) this.hop(1.8);
    if (this.age < 34) return;
    if (this.age === 34) this.world.fx("heart_pop", this.x, this.y - 8, { rise: 0.4, life: 30 });
    if (this.age < 48) return;
    this.x += this.way.x * 1.5;
    this.y += this.way.y;
    if (this.flies) this.z += 0.9;
    else if (this.age % 14 === 0) this.hop(1.1);
    if (!this.world.sees(this, 20) || this.age > 260) this.dead = true;
  }

  draw(screen) {
    screen.anim(this.sprite, "idle", this.age, this.x, this.bottom - this.z, { flipX: this.way.x > 0 });
  }
}
register("critter", Critter);

/**
 * A lost cricket, hidden in the grass. It chirps when the player is close, and can be caught.
 * Properties: n (its number, from 1).
 */
class Cricket extends Actor {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 10, h: 8, ...props });
    this.flag = `cricket:${props.n}`;
    if (check(world, this.flag)) this.dead = true;
    this.shadow = 3;
  }

  interact() {
    const { world } = this;
    if (this.dead) return;
    this.dead = true;
    setFlag(world, this.flag);
    world.sound("cricket");
    world.run(function* (c) {
      yield* c.give("cricket", { quiet: c.is("saw_cricket") });
      if (c.is("saw_cricket")) return world.showBanner(tr("Crickets: {count}", { count: world.state.stats.crickets ?? 1 }));
      c.flag("saw_cricket");
      yield* c.say("tick", "A singer from the cricket choir! Someone must be looking for them.");
    });
    world.state.stats.crickets = (world.state.stats.crickets ?? 0) + 1;
  }

  tick() {
    this.tickBody();
    const { world } = this;
    const reach = world.state.worn.includes("eye") ? 1.6 : 1;
    if (world.beatTick && world.beat.count % 4 < 2) {
      const d = this.distance(world.player) / reach;
      if (d < 130) {
        world.soundAt("cricket", { x: (this.x + world.player.x) / 2, y: (this.y + world.player.y) / 2 }, { volume: 0.7 - d / 200 });
        if (d < 80) world.fx("music_note", this.x + 5, this.top - 2, { rise: 0.3, life: 26, frame: "a" });
      }
      if (d < 60) this.hop(0.8);
    }
  }

  draw(screen) {
    const sprite = hasSprite("cricket") ? "cricket" : "icon_cricket";
    screen.anim(sprite, hasAnim(sprite, "idle_down") ? "idle_down" : "idle", this.age, this.x, this.bottom - this.z + 1);
  }
}
register("cricket", Cricket);

/** A way into a house or a cave that is part of a building: a Warp on the door of a prop. */
class Doorway extends Warp {
  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.h = 10;
    this.y -= 3;
  }
}
register("doorway", Doorway);
