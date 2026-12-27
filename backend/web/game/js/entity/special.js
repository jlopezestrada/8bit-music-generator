// Things of guardians and secrets: seals, the light that leads out, song stones, sprouts...

import { TILE } from "../core/const.js";
import { getSprite } from "../gfx/sprite.js";
import { check, setFlag } from "../world/progress.js";
import { TALKS } from "../story/talks.js";
import { register, Entity } from "./entity.js";

/** Five lines of music that close a way while there is a fight. Properties: w, h (pixels). */
class Seal extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.solid = true;
    this.wall = true;
    this.across = this.w > this.h;
    this.light = { r: 24, strength: 0.6 };
  }

  ignores(entity) {
    return entity === this.world.player && this.overlaps(entity, -1);
  }

  draw(screen) {
    const grow = Math.min(1, this.age / 14);
    const colours = "PQNpk";
    for (let i = 0; i < 5; i++) {
      for (let k = 0; k < (this.across ? this.w : this.h) * grow; k++) {
        const wave = Math.round(Math.sin(k * 0.3 + this.age * 0.14 + i) * 1.2);
        if (this.across) screen.px(this.left + k, this.bottom - 3 - i * 3 + wave, colours[i]);
        else screen.px(this.left + 2 + i * 3 + wave, this.top + k, colours[i]);
      }
    }
  }
}
register("seal", Seal);

/** A light that takes the player somewhere. Properties: to, spot. */
class Beam extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { ...props, w: 18, h: 14 });
    this.layer = "floor";
    this.light = { r: 60, strength: 1 };
    this.shut = true;
  }

  tick() {
    if (this.shut && this.age > 40 && !this.overlaps(this.world.player)) this.shut = false;
    if (this.age % 8 === 0) this.world.burst(this.x + (this.age * 7 % 17) - 8, this.y, { count: 1, colours: "7pgH", speed: 0.2, up: 1.4, gravity: 0, life: 40 });
  }

  onTouch(player) {
    if (this.shut) return;
    this.shut = true;
    const { world, props } = this;
    world.sound("teleport");
    world.run(function* (c) {
      player.pose("get");
      world.fx("teleport", player.x, player.bottom);
      yield* c.travel(props.to, props.spot);
      player.pose(null);
      if (props.then) yield* props.then(c);
    });
  }

  draw(screen) {
    const grow = Math.min(1, this.age / 40);
    const pulse = Math.sin(this.age * 0.08) * 1.5;
    screen.disc(this.x, this.y, (9 + pulse) * grow, "p");
    screen.disc(this.x, this.y, (6 + pulse) * grow, "7");
  }

  drawOver(screen) {
    const h = Math.min(90, this.age * 2);
    for (let i = -7; i <= 7; i += 2) {
      const tall = h * (0.5 + 0.5 * Math.abs(Math.sin(this.age * 0.05 + i)));
      for (let k = (this.age >> 1) % 3; k < tall; k += 3) screen.px(this.x + i, this.y - k, k % 2 ? "p" : "7");
    }
  }
}
register("beam", Beam);

/** Something that falls on a mark on the floor. Properties: sprite, ticks, damage, r, after (called when it lands). */
class Falling extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 12, h: 12, ...props });
    this.ticks = props.ticks ?? 50;
  }

  tick() {
    const { world, props } = this;
    this.z = Math.max(0, (this.ticks - this.age) * 4.5);
    this.shadow = Math.min(9, 2 + this.age / 7);
    if (this.age < this.ticks) return;
    this.dead = true;
    const r = props.r ?? 10;
    if (props.damage) world.strike({ x: this.x - r, y: this.y - r, w: r * 2, h: r * 2 }, { kind: "blast", damage: props.damage, team: "foe", x: this.x, y: this.y, source: this });
    world.soundAt("land", this);
    world.scatter(this.x, this.y, props.bits ?? "stone", 6);
    world.fx("dust", this.x, this.bottom);
    props.after?.(this);
  }

  draw(screen) {
    if (this.age % 6 < 3) for (let i = 0; i < 4; i++) screen.px(this.x + [-8, 8, 0, 0][i], this.y + [0, 0, -6, 6][i], "k");
    if (this.z < 170 && this.props.sprite) screen.sprite(this.props.sprite, undefined, this.x, this.bottom - this.z);
  }
}
register("falling", Falling);

/** A stone that teaches a melody. Properties: melody ("home", "rain", "dusk" or "sleep"), text (a list said before). */
class SongStone extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 16, h: 10, ...props });
    this.solid = true;
    this.shadow = 8;
    this.light = { r: 44, strength: 0.7 };
  }

  get known() {
    return check(this.world, `melody:${this.props.melody}`);
  }

  interact() {
    const { world, props, known } = this;
    world.run(function* (c) {
      for (const line of [props.text ?? "Notes are carved into the stone."].flat()) yield* c.say(line);
      if (known) return;
      world.audio.jingle("j_learn");
      yield 60;
      yield* c.give(`melody_${props.melody}`);
      yield* c.say("tick", "We can play it from the {menu} menu, under Songs.");
    });
  }

  tick() {
    if (!this.known && this.age % 46 === 0) this.world.fx("music_note", this.x + (this.age % 3) * 5 - 5, this.top - 10, { rise: 0.4, life: 34 });
  }

  draw(screen) {
    const [sprite, anim] = this.world.map.regions.length ? ["song_stone", "glow"] : ["song_stone_small", "lit"];
    if (this.known) screen.anim(sprite, anim, this.age, this.x, this.bottom + 1);
    else screen.sprite(sprite, "idle", this.x, this.bottom + 1);
  }
}
register("songstone", SongStone);

/**
 * A sprout that grows with rain, or with the Rain Song. Properties: item (it opens with it),
 * flag, tiles ([[dx, dy, { ground, over }], ...]: tiles that change when it grows, such as a bridge of leaves).
 */
class Sprout extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 12, h: 8, ...props });
    this.flag = props.flag ?? `sprout:${world.map.id}:${Math.floor(x / TILE)},${Math.floor(y / TILE)}`;
    this.grown = check(world, this.flag);
    this.solid = true;
    this.shadow = 6;
  }

  onSpawn() {
    if (this.grown) this.#leaves();
  }

  #leaves() {
    for (const [dx, dy, tile] of this.props.tiles ?? []) this.world.setTile(this.tx + dx, this.ty + dy, tile);
  }

  tick() {
    const { world, props } = this;
    if (this.grown || !["rain", "storm"].includes(world.weather.kind) || world.weather.amount < 0.8 || !world.sees(this)) return;
    if (this.growing === undefined) this.growing = 0;
    if (++this.growing < 60) return;
    this.grown = true;
    setFlag(world, this.flag);
    world.sound("secret");
    world.scatter(this.x, this.y, "leaf", 16);
    this.#leaves();
    if (props.item) world.spawn("item", this.x, this.y + 14, { item: props.item, flag: `${this.flag}:item`, pop: true });
  }

  interact() {
    const { grown } = this;
    this.world.run(function* (c) { yield* c.say(grown ? "It nods to the music." : "A dry sprout. It looks thirsty."); });
  }

  draw(screen) {
    const frames = Object.keys(getSprite("sprout").frames);
    const step = this.grown ? frames.length - 1 : Math.floor(((this.growing ?? 0) / 60) * (frames.length - 1));
    const shake = this.growing && !this.grown ? (this.age >> 1) % 2 : 0;
    screen.sprite("sprout", frames[step], this.x + shake, this.bottom + 1);
  }
}
register("sprout", Sprout);

/** Something that shines on the floor until it is looked at. Properties: item, count, flag, run (a cutscene, or the name of a conversation). */
class Glint extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 12, h: 12, ...props });
    this.flag = props.flag ?? `glint:${world.map.id}:${Math.floor(x / TILE)},${Math.floor(y / TILE)}`;
    if (check(world, this.flag)) this.dead = true;
    this.layer = "floor";
  }

  interact() {
    const { world, props, flag } = this;
    this.dead = true;
    setFlag(world, flag);
    world.run(function* (c) {
      if (props.item) yield* c.give(props.item, { count: props.count ?? 1 });
      if (props.run) yield* (typeof props.run === "string" ? TALKS[props.run] : props.run)(c);
    });
  }

  draw(screen) {
    if (this.age % 70 === 1) this.world.fx("glint", this.x, this.y + 4);
    if (this.age % 70 < 24) screen.px(this.x, this.y, "7");
  }
}
register("glint", Glint);
