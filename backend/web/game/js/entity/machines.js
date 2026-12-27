// The machines of the dungeons. Most of them follow the beat of the music, which they get from
// one of these properties:
//
//   beat: 4            in one beat of every four
//   beat: [1, 3]       on for one beat, then off for three
//   beat: [0, 2, 3]    on in these beats of the bar (0 is the first one)
//   bar: 8             how many beats a bar has (4). With it, two numbers are a list of beats too
//   offset: 1          that many beats later
//
// Those with "signal" only work while that signal of the room is on ("switch:a", or "!switch:a"
// for while it is off).

import { TILE, DIRS, clamp } from "../core/const.js";
import { hasSprite } from "../gfx/sprite.js";
import { Screen } from "../gfx/screen.js";
import { Image } from "../gfx/image.js";
import { drawGround } from "../gfx/terrain.js";
import { V, THEMES } from "../world/tiles.js";
import { check, setFlag } from "../world/progress.js";
import { FLOOR_GEAR_STEPS, BEAT_COLOURS, TONES } from "../sprites/machines.js";
import { register, Entity } from "./entity.js";
import { Block } from "./objects.js";

const TURN = Math.PI * 2;
const SIDE = { right: "e", left: "w", down: "s", up: "n" };
const mod = (value, size) => ((value % size) + size) % size;

/** The time in beats, such as 12.5. Without music it goes on at 120 beats per minute. */
export function beatClock(world) {
  const { playing, count, phase } = world.beat;
  return playing ? count + phase : world.age / 30;
}

/** Whether something with the properties beat, bar and offset is on in a beat, given by its number. */
export function beatRule({ beat, bar, offset = 0 }, fallback) {
  const list = beat ?? fallback;
  if (typeof list === "number") return (n) => mod(n - offset, list) === 0;
  if (list.length === 2 && !bar) return (n) => mod(n - offset, list[0] + list[1]) < list[0];
  return (n) => list.includes(mod(n - offset, bar ?? 4));
}

/** Whether a signal of the room is on. "!name" is true while it is off, and no name is always true. */
export function signalOn(world, name) {
  if (!name) return true;
  if (name.startsWith("!")) return !signalOn(world, name.slice(1));
  return Boolean(world.signals.get(name.startsWith("map:") ? name : `${world.room?.id}/${name}`));
}

/** Things that let light and wind pass over them. */
const LOW = new Set(["pot", "chest", "crystal", "lever", "sign", "torch", "npc", "item", "tone_stone", "bounce_shroom", "spinner"]);

/** What stops light and wind in a tile: "wall", a thing, or null. */
function inTheWay(world, tx, ty, skip) {
  if (world.tileBlocks(tx, ty, { mover: "fly" })) return "wall";
  const x = (tx + 0.5) * TILE, y = (ty + 0.5) * TILE;
  return world.entities.find((thing) => thing !== skip && !thing.dead && (thing.solid || thing.stopsLight) && !LOW.has(thing.type)
    && x > thing.left && x < thing.right && y > thing.top && y < thing.bottom) ?? null;
}

const walks = (actor) => actor.z < 2 && !["hook", "fall", "dead", "hop"].includes(actor.state);

/** Put something of an even number of tiles so that the tile of the map is its left top one. */
function centre(entity, tiles) {
  if (tiles % 2) return;
  entity.x += TILE / 2;
  entity.y += TILE / 2;
}

// ---------------------------------------------------------------- gears

/**
 * A gear that turns, as decoration. Properties: size ("small", or "big" for 2 x 2 tiles, whose
 * left top one is its own), dir ("right" or "left", where it turns to), solid, speed (1), beat
 * (true: it moves by one tooth on each beat), signal, layer.
 */
class Gear extends Entity {
  constructor(world, x, y, props) {
    const big = props.size === "big";
    super(world, x, y, { ...props, w: big ? 30 : 14, h: big ? 28 : 12 });
    centre(this, big ? 2 : 1);
    this.solid = Boolean(props.solid);
    this.wall = this.solid;
    this.layer = props.layer ?? (this.solid ? "stand" : "floor");
    this.sprite = big ? "gear_big" : "gear_small";
    this.turned = 0;
  }

  tick() {
    const { world, props } = this;
    if (!signalOn(world, props.signal)) return;
    const phase = mod(beatClock(world), 1);
    const step = props.beat ? (phase < 0.3 ? 0.35 : 0) : 0.14;
    this.turned += step * (props.speed ?? 1) * (props.dir === "left" ? -1 : 1);
  }

  draw(screen) {
    screen.sprite(this.sprite, `turn${mod(Math.floor(this.turned), 4)}`, this.x, this.y + (this.sprite === "gear_big" ? 16 : 8));
  }
}
register("gear", Gear);

/**
 * A large gear on the floor that turns whoever stands on it. It also carries over pits, water
 * and lava. Properties: size (2, 3 or 4 tiles; an even one has its left top tile at its place),
 * dir ("right" is clockwise, or "left"), speed (1), signal.
 */
class SpinGear extends Entity {
  constructor(world, x, y, props) {
    const size = clamp(props.size === "big" ? 3 : props.size === "small" ? 2 : props.size ?? 3, 2, 4);
    super(world, x, y, { ...props, w: size * TILE, h: size * TILE });
    centre(this, size);
    this.tiles = size;
    this.layer = "floor";
    this.isPlatform = true;
    this.angle = 0;
    this.swing = 0; // how far it has turned the player, to turn where they look too
  }

  touchesPoint(x, y) {
    return Math.hypot(x - this.x, y - this.y) < this.w / 2;
  }

  tick() {
    const { world, props } = this;
    if (!signalOn(world, props.signal)) return;
    const turn = 0.018 * (props.speed ?? 1) * (props.dir === "left" ? -1 : 1);
    this.angle += turn;
    if (this.age % 40 === 0) world.soundAt("gear", this, { volume: 0.25 });
    const riders = [world.player, ...world.entities.filter((one) => one.hp !== undefined && one.mover === "walk" && !one.solid && !one.carried)];
    for (const rider of riders) {
      if (!walks(rider) || !this.touchesPoint(rider.x, rider.y + 1)) continue;
      const dx = rider.x - this.x, dy = rider.y + 1 - this.y;
      world.move(rider, dx * Math.cos(turn) - dy * Math.sin(turn) - dx, dx * Math.sin(turn) + dy * Math.cos(turn) - dy);
      if (rider === world.player) this.#turnPlayer(rider, turn);
    }
  }

  #turnPlayer(player, turn) {
    if (player.state !== "walk" || player.world.input.direction().force > 0) {
      this.swing = 0;
      return;
    }
    this.swing += turn;
    if (Math.abs(this.swing) < TURN / 4) return;
    const round = ["up", "right", "down", "left"];
    player.dir = round[mod(round.indexOf(player.dir) + Math.sign(turn), 4)];
    this.swing = 0;
  }

  draw(screen) {
    const step = mod(Math.floor((this.angle / (TURN / 4)) * FLOOR_GEAR_STEPS), FLOOR_GEAR_STEPS);
    screen.sprite(`gear_floor_${this.tiles}`, `turn${step}`, this.x, this.y);
  }
}
register("spin_gear", SpinGear);

// ---------------------------------------------------------------- blocks of the beat

/**
 * A block that comes and goes with the beat. It blinks half a beat before, and never comes up
 * below somebody. Properties: on (list of the beats of the bar in which it is there, [0, 1]),
 * bar (4), offset, colour ("red", "blue", "green", "yellow" or "purple"; choose one for each
 * rhythm), floor (true: a floor over a pit instead of a wall), wall (true: it stops shots too).
 */
class BeatBlock extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { ...props, w: 16, h: 16 });
    const colour = props.colour in BEAT_COLOURS ? props.colour : "blue";
    this.sprite = `beat_${props.floor ? "floor" : "block"}_${colour}`;
    this.rule = beatRule({ beat: props.on ?? props.beat, bar: props.bar ?? 4, offset: props.offset }, [0, 1]);
    this.wall = props.wall ?? false;
    this.grown = 0;
    this.up = false;
    this.#set(this.rule(Math.floor(beatClock(world))));
  }

  touchesPoint(x, y) {
    return x >= this.left && x <= this.right && y >= this.top && y <= this.bottom;
  }

  #set(up) {
    const { world, props } = this;
    if (up !== this.up && this.age > 1 && world.sees(this)) world.soundAt("plate", this, { volume: 0.22, pitch: up ? 1.3 : 0.9 });
    this.up = up;
    this.solid = up && !props.floor;
    this.isPlatform = up && Boolean(props.floor);
    this.stopsLight = this.solid;
    this.layer = this.solid ? "stand" : "floor";
    if (!up) this.grown = 0;
  }

  tick() {
    const { world, props } = this;
    const clock = beatClock(world), beat = Math.floor(clock);
    const wanted = this.rule(beat);
    this.soon = this.rule(beat + 1) !== wanted && clock - beat > 0.5;
    if (this.up && this.grown < 3) this.grown++;
    if (wanted === this.up) return;
    if (wanted && !props.floor && [world.player, ...world.foes].some((one) => one.overlaps(this, 1))) return;
    this.#set(wanted);
  }

  draw(screen) {
    const blink = this.soon && this.age % 6 < 3;
    if (!this.up) return screen.sprite(this.sprite, blink ? "soon" : "down", this.x, this.y + 8);
    const y = this.y + 8 + (this.props.floor ? 0 : 3 - this.grown);
    screen.sprite(this.sprite, "up", this.x, y, blink && this.props.floor ? { ghost: true } : undefined);
  }
}
register("beat_block", BeatBlock);

// ---------------------------------------------------------------- hammers

const RAM_SPEED = 5;

/**
 * A hammer that falls on the beat, hurts who is below, and blocks the way until it goes up. It
 * trembles for a beat before. Properties: beat ([1, 3] by default, see the top of this file),
 * bar, offset, dir ("down" falls on its own tile; with another one it comes out of a wall),
 * length (tiles that it comes out, 2), damage (2), signal.
 */
class Crusher extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { ...props, w: 16, h: 14 });
    this.dir = props.dir ?? "down";
    this.fallsDown = this.dir === "down";
    this.reach = this.fallsDown ? 1 : (props.length ?? 2) * TILE;
    this.rule = beatRule(props, [1, 3]);
    this.out = 0; // how far it is out: 0 is in, and this.reach is all the way
    this.warned = 0;
    this.solid = !this.fallsDown;
    this.wall = this.solid;
    this.base = { x, y };
    this.hitSet = new Set();
    this.down = false;
  }

  get stopsLight() { return this.fallsDown ? this.down : true; }

  tick() {
    const { world, props } = this;
    const clock = beatClock(world), beat = Math.floor(clock);
    const works = signalOn(world, props.signal);
    const wanted = works && this.rule(beat);
    this.warned = !this.down && works && this.rule(beat + 1) ? this.warned + 1 : wanted ? this.warned : 0;
    if (wanted && !this.down && this.warned > 10) {
      this.down = true;
      this.warned = 0;
      this.hitSet.clear();
      this.struck = 0;
    } else if (!wanted) {
      this.down = false;
    }
    if (this.fallsDown) this.#tickFall();
    else this.#tickRam();
  }

  #tickFall() {
    const { world } = this;
    if (!this.down) {
      this.solid = false;
      return;
    }
    this.struck++;
    if (this.struck === 4) {
      if (world.sees(this)) {
        world.soundAt("land", this, { volume: 0.8 });
        for (const side of [-1, 1]) world.fx("dust", this.x + side * 9, this.bottom + 2, { vx: side * 0.4 });
        if (this.distance(world.player) < 60) world.shake(5, 1);
      }
    }
    if (this.struck >= 3 && this.struck < 9) this.#hurt({ x: this.left, y: this.top, w: 16, h: 14 });
    this.solid = this.struck >= 3;
  }

  #tickRam() {
    const { x, y } = DIRS[this.dir];
    const before = this.out;
    this.out = clamp(this.out + (this.down ? RAM_SPEED : -0.8), 0, this.reach);
    if (this.out > before) {
      const at = { x: this.base.x + x * this.out, y: this.base.y + y * this.out };
      this.#hurt({ x: at.x - 8, y: at.y - 8, w: 16, h: 16 }, true);
      if (this.out === this.reach && this.world.sees(this)) this.world.soundAt("land", this, { volume: 0.7 });
    }
    // Its box covers the base and everything that is out.
    const px = this.out * x, py = this.out * y;
    this.x = this.base.x + px / 2;
    this.y = this.base.y + py / 2;
    this.w = 16 + Math.abs(px);
    this.h = 14 + Math.abs(py);
  }

  #hurt(area, shove = false) {
    const { world, props } = this;
    const from = { x: shove ? this.base.x : this.x, y: shove ? this.base.y : this.y - 6 };
    const { player } = world;
    if (player.touches(area) && !player.dodging) {
      player.hurt(props.damage ?? 2, from);
      if (shove) world.move(player, DIRS[this.dir].x * RAM_SPEED, DIRS[this.dir].y * RAM_SPEED);
    }
    world.strike(area, { kind: "blast", team: "machine", damage: 3, ...from, source: this }, this.hitSet);
  }

  draw(screen) {
    const tremble = this.warned && !this.down ? (this.age % 4 < 2 ? 1 : 0) * (this.warned > 12 ? 1 : this.age % 8 < 4 ? 1 : 0) : 0;
    if (this.fallsDown) {
      const frame = this.down ? (this.struck < 2 ? "mid" : "down") : "up";
      screen.sprite("hammer_piston", frame, this.x + tremble, this.y + 8);
      if (this.warned > 0 && this.age % 8 < 4) screen.frame(this.x - 7, this.y - 5, 14, 11, "k");
      return;
    }
    const { x, y } = DIRS[this.dir];
    const at = { x: this.base.x + x * (this.out + 1) + (y ? tremble : 0), y: this.base.y + y * (this.out + 1) + (x ? tremble : 0) - 1 };
    // The rod, and then its head in front of the box that it comes out of.
    if (this.out > 4) {
      const long = this.out - 2;
      const left = x ? Math.min(this.base.x, this.base.x + x * long) : this.base.x - 3;
      const top = y ? Math.min(this.base.y, this.base.y + y * long) - 1 : this.base.y - 4;
      const w = x ? long : 6, h = y ? long : 6;
      screen.rect(left, top - (x ? 1 : 0), w, h + (x ? 2 : 0), "0");
      screen.rect(left + (y ? 1 : 0), top, w - (y ? 2 : 0), h, "4");
      if (x) screen.rect(left, top + 1, w, 1, "7");
      else screen.rect(left + 1, top, 1, h, "7");
    }
    const head = () => screen.sprite("ram_head", SIDE[this.dir], at.x, at.y);
    if (this.dir === "up") head();
    screen.sprite("ram_base", SIDE[this.dir], this.base.x, this.base.y - 1);
    if (this.dir !== "up") head();
  }
}
register("crusher", Crusher);

// ---------------------------------------------------------------- wind

/**
 * Wind that pushes the player, light enemies, pots and everything that flies. Walls, blocks and
 * closed doors stop it, so a block is a good shelter. Properties: dir, length (tiles, 5), strength
 * (1 slows down who walks against it, 2 is too much for walking), beat (on and off, see the
 * top of this file; it always blows without it), bar, offset, signal, wide (tiles, 1).
 */
class Wind extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { ...props, w: 14, h: 12 });
    this.dir = props.dir ?? "right";
    this.solid = props.solid ?? true;
    this.wall = this.solid;
    this.rule = props.beat ? beatRule(props) : null;
    this.on = false;
    this.area = [];
    this.power = 0;
  }

  /** The boxes with wind, one for each tile of its width. */
  #measure() {
    const { world, props } = this;
    const { x, y } = DIRS[this.dir];
    const { length = 5, wide = 1 } = props;
    this.area = [];
    for (let i = 0; i < wide; i++) {
      const shift = i - Math.floor((wide - 1) / 2);
      const tx = this.tx + (y ? shift : 0), ty = this.ty + (x ? shift : 0);
      let long = 0;
      while (long < length && !inTheWay(world, tx + x * (long + 1), ty + y * (long + 1), this)) long++;
      if (!long) continue;
      const x0 = Math.min(tx + x, tx + x * long), y0 = Math.min(ty + y, ty + y * long);
      this.area.push({ x: x0 * TILE, y: y0 * TILE, w: (Math.abs(x) * (long - 1) + 1) * TILE, h: (Math.abs(y) * (long - 1) + 1) * TILE });
    }
  }

  tick() {
    const { world, props } = this;
    const clock = beatClock(world), beat = Math.floor(clock);
    const works = signalOn(world, props.signal);
    this.on = works && (!this.rule || this.rule(beat));
    this.soon = works && !this.on && this.rule?.(beat + 1) && clock - beat > 0.4;
    this.power = clamp(this.power + (this.on ? 0.12 : -0.12), 0, 1);
    if (this.age % 6 === 1) this.#measure();
    if (!this.power) return;
    if (this.on && this.age % 50 === 1) world.soundAt("wind", this, { volume: 0.3 });
    const { x, y } = DIRS[this.dir];
    const force = 0.72 * (props.strength ?? 1) * this.power;
    const inside = (thing) => this.area.some((box) => thing.touches(box));
    const { player } = world;
    if (!world.busy && walks(player) && inside(player)) world.move(player, x * force, y * force);
    for (const thing of world.entities) {
      if (thing === this || thing.dead || thing.carried || !inside(thing)) continue;
      if (thing.type === "shot" || thing.type === "flame") {
        thing.vx = clamp((thing.vx ?? 0) + x * force * 0.09, -4, 4);
        thing.vy = clamp((thing.vy ?? 0) + y * force * 0.09, -4, 4);
      } else if (thing.type === "pot" || thing.type === "boomdrum" || (thing.team === "foe" && thing.stats && !thing.stats.heavy && !thing.boss && thing.w <= 14)) {
        world.move(thing, x * force * 0.8, y * force * 0.8);
      }
    }
  }

  draw(screen) {
    this.drawBody(screen);
    if (!this.power) return;
    const across = DIRS[this.dir].x !== 0;
    const forward = DIRS[this.dir].x + DIRS[this.dir].y > 0;
    const speed = 1.6 + (this.props.strength ?? 1) * 0.9;
    // Streaks of air that move along, and fade at both ends.
    for (const [row, box] of this.area.entries()) {
      const long = across ? box.w : box.h;
      for (let i = 0; i < Math.ceil(long / 12); i++) {
        const lane = ((i * 7 + row * 5) % 13) + 1, size = 5 + ((i * 5) % 7);
        const at = mod(i * 29 + this.age * speed * (0.8 + (i % 3) * 0.2), long + size) - size;
        const from = Math.max(0, at), to = Math.min(long, at + size * this.power);
        if (to - from < 1) continue;
        const place = forward ? from : long - to;
        const colour = ["7", "F", "H"][i % 3];
        if (across) screen.rect(box.x + place, box.y + lane, to - from, 1, colour);
        else screen.rect(box.x + lane, box.y + place, 1, to - from, colour);
      }
    }
  }
}

/** Bellows that breathe with the music. The properties are those of Wind, above. */
class Bellows extends Wind {
  constructor(world, x, y, props) {
    super(world, x, y, props.beat || props.signal ? props : { ...props, beat: [2, 2] });
  }

  drawBody(screen) {
    const pump = this.on ? ["half", "shut", "half"][Math.min(2, Math.floor(mod(beatClock(this.world), 1) * 3))] : this.soon ? (this.age % 6 < 3 ? "open" : "half") : "open";
    const shake = this.soon && this.age % 4 < 2 ? 1 : 0;
    if (this.dir === "left" || this.dir === "right") screen.sprite("bellows", pump, this.x + shake, this.y + 8, { flipX: this.dir === "left" });
    else screen.sprite(`bellows_${SIDE[this.dir]}`, pump, this.x + shake, this.y + 9);
  }
}
register("bellows", Bellows);

/** A fan that blows all the time, or with a beat or signal. The properties are those of Wind, above. */
class Fan extends Wind {
  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.turned = 0;
  }

  drawBody(screen) {
    this.turned += this.power + (this.soon ? 0.3 : 0);
    screen.sprite("fan", `${SIDE[this.dir]}${Math.floor(this.turned / 2.5) % 4}`, this.x, this.y + 9);
  }
}
register("fan", Fan);

// ---------------------------------------------------------------- cannons

/**
 * A brass pipe that shoots on the beat. It swells and shines for a beat before. Properties: dir,
 * beat (4, one shot every four beats: see the top of this file), bar, offset, sprite (of the
 * shot, "shot_note"), speed (1.7), damage (1), signal, shot (more options of entity/shot.js).
 */
class Cannon extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { ...props, w: 14, h: 14 });
    this.dir = props.dir ?? "down";
    this.solid = props.solid ?? true;
    this.wall = this.solid;
    this.rule = beatRule(props, 4);
    this.last = Math.floor(beatClock(world));
    this.kick = 0;
    this.soon = 0;
  }

  tick() {
    const { world, props } = this;
    const clock = beatClock(world), beat = Math.floor(clock);
    const works = signalOn(world, props.signal) && world.sees(this, 48);
    if (this.kick > 0) this.kick--;
    const warned = this.soon;
    this.soon = works && this.rule(beat + 1) ? clock - beat : 0;
    if (beat === this.last) return;
    this.last = beat;
    if (works && warned && this.rule(beat)) this.#shoot();
  }

  #shoot() {
    const { world, props } = this;
    const { x, y } = DIRS[this.dir];
    const speed = props.speed ?? 1.7;
    this.kick = 10;
    world.soundAt("shoot", this, { volume: 0.6 });
    world.fx("dust", this.x + x * 10, this.y + y * 10 + 4);
    world.spawn("shot", this.x + x * 9, this.y + y * 9 + 2, {
      sprite: props.sprite ?? "shot_note", vx: x * speed, vy: y * speed, damage: props.damage ?? 1, life: 400, turn: false, source: this, ...props.shot,
    });
  }

  draw(screen) {
    const { x, y } = DIRS[this.dir];
    const swell = this.soon > 0.35 ? 1 + (this.soon - 0.35) * 0.22 : 1;
    const back = this.kick > 5 ? 2 : this.kick > 0 ? 1 : 0;
    screen.sprite("pipe_vent", SIDE[this.dir], this.x - x * back, this.y + 8 - y * back, swell > 1.03 ? { scale: swell } : undefined);
    if (this.soon > 0.2) {
      const r = 1 + Math.floor(this.soon * 2.4);
      screen.disc(this.x + x * 5, this.y + y * 5 - (y ? 0 : 1), r, this.age % 6 < 3 ? "q" : "k");
    }
  }
}
register("cannon", Cannon);

// ---------------------------------------------------------------- light

const FACES = ["se", "sw", "nw", "ne"]; // clockwise
/** Where a mirror sends light that travels in a direction, by where its glass looks. */
const BOUNCE = {
  se: { left: "down", up: "right" }, sw: { right: "down", up: "left" },
  nw: { right: "up", down: "left" }, ne: { left: "up", down: "right" },
};
const CHARGE = 24; // ticks of light that wake a crystal up
const LENS = 6; // pixels above the middle of the tile where the light goes along

/**
 * A lamp with a ray of light, which goes on until a wall, a block or a closed door. Mirrors turn
 * it, and it wakes up a beam_target. It also lights the dark. Properties: dir, signal (it only
 * shines while it is on), turns (true: hits turn the lamp).
 */
class BeamSource extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { ...props, w: 14, h: 12 });
    this.dir = props.dir ?? "right";
    this.solid = true;
    this.wall = true;
    this.path = [];
    this.glows = [];
    this.rest = 0;
    this.light = { r: 34, strength: 0.8 };
  }

  onHit(hit) {
    if (!this.props.turns || hit.team !== "hero" || this.rest) return false;
    const round = ["up", "right", "down", "left"];
    this.dir = round[(round.indexOf(this.dir) + 1) % 4];
    this.rest = 14;
    this.world.sound("gear");
    return true;
  }

  tick() {
    if (this.rest) this.rest--;
    this.on = signalOn(this.world, this.props.signal);
    this.light = this.on ? { r: 34, strength: 0.8 } : null;
    this.path = this.on ? this.#trace() : [];
    this.#shine();
    const end = this.path.at(-1);
    if (end && this.age % 7 === 0 && this.world.sees(end)) this.world.burst(end.x, end.y, { count: 1, colours: "pq7", speed: 0.7, life: 14, z: LENS });
  }

  /** Follow the light from tile to tile. Returns the corners of its way. */
  #trace() {
    const { world } = this;
    let { tx, ty, dir } = this, from = this;
    const path = [{ x: this.x, y: this.y }];
    const seen = new Set();
    for (let i = 0; i < 120; i++) {
      const { x, y } = DIRS[dir];
      tx += x;
      ty += y;
      const at = { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE };
      const thing = inTheWay(world, tx, ty, from);
      if (thing?.type === "mirror" && !thing.way) {
        const next = BOUNCE[thing.face][dir];
        const key = `${tx},${ty},${dir}`;
        if (next && !seen.has(key)) {
          seen.add(key);
          thing.shining = 4;
          path.push(at);
          dir = next;
          from = thing;
          continue;
        }
        path.push({ x: at.x - x * 4, y: at.y - y * 4 });
        return path;
      }
      if (thing?.type === "beam_target") {
        thing.shone = 3;
        path.push(at);
        return path;
      }
      if (thing || !world.map.inside(tx, ty) || !this.#here(at)) {
        path.push({ x: at.x - x * (thing === "wall" ? 7 : 8), y: at.y - y * (thing === "wall" ? 7 : 8) });
        return path;
      }
    }
    return path;
  }

  /** Whether a point is in this room. */
  #here({ x, y }) {
    const { left, top, right, bottom } = this.world.bounds;
    return x > left && x < right && y > top && y < bottom;
  }

  /** Small lights along the ray, for dark rooms. */
  #shine() {
    const { world, path, glows } = this;
    let count = 0;
    if (world.darkness > 0) {
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1], b = path[i];
        const steps = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 24));
        for (let k = 1; k <= steps && count < 60; k++, count++) {
          glows[count] ??= world.spawn("beam_glow", a.x, a.y);
          if (glows[count].dead) glows[count] = world.spawn("beam_glow", a.x, a.y);
          glows[count].x = a.x + ((b.x - a.x) * k) / steps;
          glows[count].y = a.y + ((b.y - a.y) * k) / steps;
        }
      }
    }
    while (glows.length > count) glows.pop().remove();
  }

  draw(screen) {
    const kick = this.rest > 9 ? 1 : 0;
    screen.sprite("beam_lamp", `${SIDE[this.dir]}_${this.on ? "on" : "off"}`, this.x + kick, this.y + 8);
  }

  drawOver(screen) {
    const { path } = this;
    const pulse = this.age % 8 < 4 ? 1 : 0;
    for (const [grow, colour] of [[2 + pulse, "o"], [2, "p"], [1, "q"], [0, "7"]]) {
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1], b = path[i];
        const first = i === 1 ? 6 : 0;
        const x0 = Math.min(a.x + Math.sign(b.x - a.x) * first, b.x), x1 = Math.max(a.x + Math.sign(b.x - a.x) * first, b.x);
        const y0 = Math.min(a.y + Math.sign(b.y - a.y) * first, b.y), y1 = Math.max(a.y + Math.sign(b.y - a.y) * first, b.y);
        const flat = a.y === b.y;
        // The outer glow is only a row of dots, so that the ray seems to tremble.
        if (colour === "o") {
          for (let k = this.age % 6; k < (flat ? x1 - x0 : y1 - y0); k += 6) {
            screen.px(flat ? x0 + k : x0 - grow - 1, y0 - LENS + (flat ? -grow - 1 : k), colour);
            screen.px(flat ? x0 + k + 3 : x0 + grow, y0 - LENS + (flat ? grow : k + 3), colour);
          }
          continue;
        }
        if (flat) screen.rect(x0 - grow, y0 - LENS - grow - 1, x1 - x0 + grow * 2, grow * 2 + 2, colour);
        else screen.rect(x0 - grow - 1, y0 - LENS - grow, grow * 2 + 2, y1 - y0 + grow * 2, colour);
      }
    }
  }
}
register("beam_source", BeamSource);

/** One of the lights along a ray. Lamps make them by themselves. */
class BeamGlow extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.layer = "floor";
    this.light = { r: 30, strength: 0.55 };
  }
}
register("beam_glow", BeamGlow);

/**
 * A mirror that turns light by 90 degrees. The attack button or any hit turns it. Its back
 * stops the light. Properties: face (where its glass looks at the start: "se", "sw", "nw" or "ne"),
 * fixed (true: it cannot be turned), push (true: it can be pushed like a block), id (then its
 * signal is "face:<id>:<se...>").
 */
class Mirror extends Block {
  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.w = this.h = props.push ? 16 : 14;
    this.weight = Boolean(props.push);
    this.stopsLight = true;
    this.face = FACES.includes(props.face) ? props.face : "se";
    this.quiet = 0;
    this.shining = 0;
    if (!props.fixed) this.interact = () => this.turn();
  }

  onPush(dir, player) {
    if (this.props.push) super.onPush(dir, player);
  }

  turn() {
    if (this.quiet || this.props.fixed) return;
    const { world, props } = this;
    if (props.id) world.signal(`face:${props.id}:${this.face}`, false);
    this.face = FACES[(FACES.indexOf(this.face) + 1) % 4];
    if (props.id) world.signal(`face:${props.id}:${this.face}`, true);
    this.quiet = 12;
    world.sound("switch", { pitch: 1.1 });
    world.fx("glint", this.x, this.y - 6);
  }

  onHit(hit) {
    if (hit.team !== "hero" || hit.kind === "ice" || hit.kind === "sun") return false;
    this.turn();
    return !this.props.fixed;
  }

  tick() {
    super.tick();
    if (this.quiet) this.quiet--;
    if (this.shining) this.shining--;
  }

  draw(screen) {
    const lift = this.quiet > 8 ? 2 : this.quiet > 4 ? 1 : 0;
    screen.sprite("mirror_stand", this.face, this.x, this.y + 8 - lift);
    if (this.shining && this.age % 20 < 10) screen.px(this.x - 3, this.y - 10 - lift, "7");
  }
}
register("mirror", Mirror);

/**
 * A crystal that opens when a ray reaches it. Properties: id (its signal is "beam:<id>"), stay
 * (true: it stays awake without the light), time (ticks that it stays awake without it, 0).
 */
class BeamTarget extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { ...props, w: 14, h: 12 });
    this.solid = true;
    this.wall = true;
    this.name = `beam:${props.id}`;
    this.shone = 0; // ticks that the light still counts. The lamps set it
    this.charge = 0;
    this.lasts = 0; // ticks that it stays awake without light
    this.on = Boolean(props.id) && signalOn(world, this.name);
    if (this.on) this.charge = CHARGE;
  }

  tick() {
    const { world, props } = this;
    if (this.shone > 0) {
      this.shone--;
      if (this.charge < CHARGE && this.charge % 8 === 0) world.soundAt("note1", this, { volume: 0.5, pitch: 0.8 + this.charge / 40 });
      this.charge = Math.min(CHARGE, this.charge + 1);
      this.lasts = props.time ?? 0;
    } else if (this.lasts > 0) {
      this.lasts--;
    } else if (!(props.stay && this.on)) {
      this.charge = Math.max(0, this.charge - 2);
    }
    const on = this.charge >= CHARGE || (this.on && this.charge > 0);
    this.light = this.charge ? { r: 14 + this.charge, strength: 0.8 } : null;
    if (on === this.on) return;
    this.on = on;
    world.sound(on ? "star" : "switch", { pitch: on ? 1 : 0.7 });
    if (on) world.burst(this.x, this.y, { count: 14, colours: "opq7", speed: 1.6, z: 10 });
    if (props.id) world.signal(this.name, on);
  }

  draw(screen) {
    const shake = this.charge && !this.on && this.age % 4 < 2 ? 1 : 0;
    if (this.on) screen.anim("beam_target", "on", this.age, this.x, this.y + 8);
    else screen.sprite("beam_target", "off", this.x + shake, this.y + 8);
  }
}
register("beam_target", BeamTarget);

// ---------------------------------------------------------------- the song of a statue

const toneOf = (name) => (name in TONES ? name : "a");

/**
 * An owl of stone that plays some tones, which the player repeats by hitting tone_stones in
 * the same order. It plays when the player comes close, talks to it, or makes a mistake.
 * Properties: id (its signal is "song:<id>"), notes (3 to 5 of "a", "up", "down", "left" and
 * "right", as a list or a text with spaces), flag (remembers that it was solved).
 */
class EchoStatue extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { ...props, w: 14, h: 12 });
    this.solid = true;
    this.wall = true;
    this.notes = (typeof props.notes === "string" ? props.notes.split(/[\s,]+/) : props.notes ?? ["a", "up", "down"]).map(toneOf);
    this.name = `song:${props.id}`;
    this.solved = Boolean((props.id && signalOn(world, this.name)) || (props.flag && check(world, props.flag)));
    this.heard = 0; // how many tones are right so far
    this.playing = -1; // the tone that it plays
    this.wait = 0; // ticks until it plays again
    this.said = 0; // ticks that its eyes still shine
    this.shake = 0;
    this.met = false;
    this.light = { r: 20, strength: 0.5 };
  }

  onSpawn() {
    if (this.solved && this.props.id) this.world.signal(this.name, true);
  }

  usable() {
    return !this.solved && this.playing < 0;
  }

  interact() {
    this.#start(10);
  }

  #start(wait) {
    this.playing = -1;
    this.heard = 0;
    this.wait = wait;
  }

  #stones() {
    return this.world.all("tone_stone").filter((stone) => !stone.props.statue || stone.props.statue === this.id);
  }

  tick() {
    const { world } = this;
    if (this.said > 0) this.said--;
    if (this.shake > 0) this.shake--;
    if (this.solved) return;
    if (!this.met && this.distance(world.player) < 72) {
      this.met = true;
      this.#start(30);
    }
    if (this.wait > 0 && !--this.wait) {
      this.playing = 0;
      this.beat = null;
    }
    if (this.playing < 0) return;
    // One tone on each beat.
    const beat = Math.floor(beatClock(world));
    if (beat === this.beat) return;
    const first = this.beat === null;
    this.beat = beat;
    if (first) return;
    if (this.playing >= this.notes.length) {
      this.playing = -1;
      return;
    }
    const tone = this.notes[this.playing++];
    this.said = 18;
    this.tone = tone;
    world.sound(TONES[tone].sound);
    world.fx("music_note", this.x + 6, this.y - 14, { rise: 0.4 });
    for (const stone of this.#stones()) if (stone.tone === tone) stone.glow = 18;
  }

  /** A stone was hit. */
  hear(tone) {
    const { world } = this;
    if (this.solved) return;
    if (this.playing >= 0 || this.wait) this.#start(0);
    this.met = true;
    if (tone !== this.notes[this.heard]) {
      world.sound("miss");
      this.shake = 24;
      for (const stone of this.#stones()) stone.wrong = 16;
      this.#start(56);
      return;
    }
    this.heard++;
    this.tone = tone;
    if (this.heard < this.notes.length) return;
    this.solved = true;
    world.sound("perfect");
    world.burst(this.x, this.y, { count: 20, colours: "opq7AL", speed: 1.8, z: 14 });
    for (const stone of this.#stones()) stone.glow = 60;
    if (this.props.flag) setFlag(world, this.props.flag);
    if (this.props.id) world.signal(this.name, true);
  }

  draw(screen) {
    const x = this.x + (this.shake && this.age % 4 < 2 ? 1 : 0);
    screen.sprite("statue_owl", this.solved ? "talk1" : this.said > 0 ? "talk0" : "idle", x, this.y + 8);
    if (this.solved || !this.met) return;
    // A dot for each tone. They fill up while the player repeats them.
    const count = this.notes.length, left = Math.round(this.x - count * 3);
    for (let i = 0; i < count; i++) {
      const done = i < this.heard, now = this.said > 0 && this.playing - 1 === i;
      screen.rect(left + i * 6, this.y - 22, 5, 5, "0");
      screen.rect(left + i * 6 + 1, this.y - 21, 3, 3, now ? "7" : done ? TONES[this.notes[i]].ramp[3] : "3");
    }
  }
}
register("echo_statue", EchoStatue);

/**
 * A stone that sings when it is hit. Properties: tone ("a", "up", "down", "left" or "right"),
 * statue (the id of the echo_statue that hears it; by default all of the room hear it).
 */
class ToneStone extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { ...props, w: 14, h: 12 });
    this.tone = toneOf(props.tone);
    this.solid = true;
    this.glow = 0;
    this.wrong = 0;
    this.rest = 0;
    this.light = { r: 18, strength: 0.5 };
  }

  onHit(hit) {
    if (hit.team !== "hero" || this.rest || hit.kind === "ice") return false;
    this.rest = 16;
    this.glow = 18;
    const { world } = this;
    world.sound(TONES[this.tone].sound);
    world.fx("music_note", this.x, this.y - 12, { rise: 0.5 });
    for (const statue of world.all("echo_statue")) if (!this.props.statue || this.props.statue === statue.id) statue.hear(this.tone);
    return true;
  }

  tick() {
    for (const clock of ["glow", "wrong", "rest"]) if (this[clock] > 0) this[clock]--;
  }

  draw(screen) {
    const shake = this.wrong ? (this.age % 4 < 2 ? 1 : -1) : 0;
    const hop = this.glow > 12 ? 1 : 0;
    screen.sprite(`tone_stone_${this.tone}`, this.glow && !this.wrong ? "lit" : "idle", this.x + shake, this.y + 8 - hop);
  }
}
register("tone_stone", ToneStone);

// ---------------------------------------------------------------- balls on chains

/**
 * Balls on chains that turn around a post. Only the balls hurt. Properties: length (tiles, 2),
 * count (chains, 1), speed (turns in eight beats of the music, 1; less than 0 turns the other
 * way), start (0 to 1, where it begins: 0 is right, 0.25 down), sprite ("ball" or "blade"), damage (1),
 * signal.
 */
class Spinner extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { ...props, w: 12, h: 10 });
    this.solid = true;
    this.angle = (props.start ?? 0) * TURN;
    this.balls = [];
    this.#place();
  }

  #place() {
    const { length = 2, count = 1 } = this.props;
    this.balls = Array.from({ length: count }, (_, i) => {
      const angle = this.angle + (i / count) * TURN;
      return { x: this.x + Math.cos(angle) * length * TILE, y: this.y + Math.sin(angle) * length * TILE };
    });
  }

  tick() {
    const { world, props } = this;
    if (!signalOn(world, props.signal)) return;
    this.angle += ((world.beat.tempo || 120) / 3600 / 8) * TURN * (props.speed ?? 1);
    this.#place();
    const { player } = world;
    for (const ball of this.balls) {
      if (player.touches({ x: ball.x - 5, y: ball.y - 5, w: 10, h: 10 })) player.hurt(props.damage ?? 1, ball);
    }
    if (this.age % 45 === 0) world.soundAt("swing", this, { volume: 0.18, pitch: 0.6 });
  }

  draw(screen) {
    const behind = this.balls.filter((ball) => ball.y < this.y), before = this.balls.filter((ball) => ball.y >= this.y);
    this.#drawBalls(screen, behind);
    screen.sprite("spinner_post", undefined, this.x, this.y + 7);
    this.#drawBalls(screen, before);
  }

  #drawBalls(screen, balls) {
    const { length = 2, sprite } = this.props;
    for (const ball of balls) {
      const links = Math.floor((length * TILE) / 7);
      screen.shadow(ball.x, ball.y + 5, 5);
      for (let i = 1; i < links; i++) screen.sprite("spinner_link", undefined, this.x + ((ball.x - this.x) * i) / links, this.y - 5 + ((ball.y - this.y) * i) / links + (i / links) * 1);
      screen.anim(sprite === "blade" ? "spinner_blade" : "spinner_ball", "idle", this.age, ball.x, ball.y - 4);
    }
  }
}
register("spinner", Spinner);

// ---------------------------------------------------------------- secret ways

/**
 * A wall that is not there: it looks like the others, but the player walks through it. Put it
 * on a tile of floor, in a hole of a wall. Its only clue is a thin crack, and dust that a
 * breath of air blows out of it. Properties: tile ("wall" indoors and "cliff" outdoors by
 * default, or another one, such as "tree"), clue (false: none).
 */
class GhostWall extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { ...props, w: 16, h: 16 });
    const { map } = world;
    this.tile = props.tile ?? (THEMES[map.theme(this.tx, this.ty)]?.outdoors ? "cliff" : "wall");
    this.at = this.ty * map.w + this.tx;
    this.flag = `ghost:${map.id}:${this.tx},${this.ty}`;
    this.found = check(world, this.flag);
    world.setTile(this.tx, this.ty, { over: this.tile });
    openFor(world).add(`${map.id}:${this.at}`);
    this.picture = null;
  }

  onTouch(player) {
    if (this.found || Math.abs(player.x - this.x) > 9 || Math.abs(player.y - this.y) > 9) return;
    this.found = true;
    setFlag(this.world, this.flag);
    this.world.sound("secret");
  }

  tick() {
    if (this.props.clue === false || this.age % 110 !== 60) return;
    const { map } = this.world;
    // Dust falls out on the side where there is floor.
    const way = [[0, 1], [1, 0], [-1, 0], [0, -1]].find(([x, y]) => map.over(this.tx + x, this.ty + y) !== V[this.tile]);
    if (way) for (let i = 0; i < 3; i++) this.world.bits.push({ x: this.x + way[0] * 8 + (way[0] ? 0 : (i - 1) * 3), y: this.y + way[1] * 8 + (way[1] ? 0 : 4), z: 3, vx: way[0] * 0.25, vy: way[1] * 0.25, vz: 0.3, colour: "5", life: 26 + i * 6, gravity: 0.03, size: 1 });
  }

  /** The picture of the wall, taken from the ground of the map, with the wall behind it too. */
  #look() {
    const { world, tx, ty } = this;
    const { map } = world;
    const rows = map.over(tx, ty - 1) === V[this.tile] ? 2 : 1;
    const small = new Screen(16, 16 * rows);
    small.ox = -tx * TILE;
    small.oy = -(ty - rows + 1) * TILE;
    drawGround(small, map, tx, ty - rows + 1, tx, ty, world.age);
    this.picture = new Image(16, 16 * rows, Uint8Array.from(small.pixels));
  }

  draw(screen) {
    if (this.props.clue !== false) for (const [x, y] of [[2, -5], [2, -4], [3, -3], [3, -2], [2, -1]]) screen.px(this.x + x, this.y + y, "1");
    const { player } = this.world;
    if (!["wall", "cliff"].includes(this.tile) || Math.abs(player.x - this.x) > 20 || Math.abs(player.y - this.y) > 30) return;
    if (!this.picture || this.age % 30 === 0) this.#look();
    // Whoever is inside of it shines through a little.
    const inside = player.overlaps(this, -3);
    screen.image(this.picture, this.x - 8, this.y + 8 - this.picture.h, inside ? { ghost: true } : undefined);
  }
}
register("ghost_wall", GhostWall);

/** The tiles that only look solid. The world asks them first when the player walks. */
function openFor(world) {
  if (!world.ghostTiles) {
    world.ghostTiles = new Set();
    const plain = world.tileBlocks;
    world.tileBlocks = function (tx, ty, entity) {
      if (entity === this.player && this.ghostTiles.has(`${this.map.id}:${ty * this.map.w + tx}`)) return false;
      return plain.call(this, tx, ty, entity);
    };
  }
  return world.ghostTiles;
}

// ---------------------------------------------------------------- floors that fall

/**
 * A slab over a pit that falls a moment after somebody stepped on it, and comes back later. The
 * tile below becomes a pit, unless it is water or lava already. Properties: time (ticks until it
 * falls, 36), back (ticks until it is there again, 200; 0 for never), sprite, theme (its colours).
 */
class Crumble extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { ...props, w: 16, h: 16 });
    this.layer = "floor";
    this.isPlatform = true;
    this.state = "whole";
    this.clock = 0;
    this.sprite = props.sprite ?? "crumble";
    const theme = `crumble_${props.theme ?? world.map.theme(this.tx, this.ty)}`;
    if (!props.sprite && hasSprite(theme)) this.sprite = theme;
    const ground = world.map.groundTile(this.tx, this.ty);
    if (!ground.fall && !ground.deep) world.setTile(this.tx, this.ty, { ground: "pit" });
  }

  touchesPoint(x, y) {
    return x >= this.left && x <= this.right && y >= this.top && y <= this.bottom;
  }

  #loaded() {
    const { player, decoy, entities } = this.world;
    if (walks(player) && player.state !== "swim" && this.touchesPoint(player.x, player.y + 1)) return true;
    return Boolean(decoy && !decoy.dead && this.touches(decoy.box())) || entities.some((one) => one.weight && this.touchesPoint(one.x, one.y));
  }

  tick() {
    const { world, props } = this;
    this.clock++;
    if (this.state === "whole") {
      if (!this.#loaded()) return;
      this.#go("shaking");
      world.soundAt("rumble", this, { volume: 0.4 });
    } else if (this.state === "shaking") {
      if (this.clock % 8 === 0) world.burst(this.x, this.y + 4, { count: 2, colours: "345", speed: 0.6, z: 1, life: 16 });
      if (this.clock < (props.time ?? 36)) return;
      this.#go("fallen");
      this.isPlatform = false;
      world.soundAt("break", this, { volume: 0.5, pitch: 0.7 });
    } else if (this.state === "fallen") {
      const { back = 200 } = props;
      if (!back || this.clock < back || (this.touches(world.player.box(2)))) return;
      this.#go("rising");
    } else if (this.clock > 14) {
      this.#go("whole");
      this.isPlatform = true;
      world.fx("dust", this.x, this.y + 6);
    }
  }

  #go(state) {
    this.state = state;
    this.clock = 0;
  }

  draw(screen) {
    const at = [this.x, this.y + 8];
    if (this.state === "whole") screen.sprite(this.sprite, "whole", ...at);
    else if (this.state === "shaking") screen.sprite(this.sprite, "shaking", at[0] + (this.clock % 4 < 2 ? 1 : -1) * (this.clock > 10 ? 1 : 0), at[1]);
    else if (this.state === "fallen" && this.clock < 15) screen.anim(this.sprite, "fall", this.clock, ...at);
    else if (this.state === "rising") screen.sprite(this.sprite, "whole", at[0], at[1] + 7 - this.clock / 2, { scale: 0.4 + this.clock / 24, ghost: this.clock < 8 });
  }
}
register("crumble", Crumble);

// ---------------------------------------------------------------- mushrooms that throw

/**
 * A mushroom that throws the player over a gap when they step on it. It looks where it throws.
 * Properties: dir, tiles (how far, 3: from its own tile to that of the landing), high.
 */
class BounceShroom extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { ...props, w: 14, h: 12 });
    this.dir = props.dir ?? "up";
    this.shadow = 9;
    this.sort = -6;
    this.pressed = 0;
    this.rest = 0;
  }

  onTouch(player) {
    if (this.pressed || this.rest || !["walk", "roll", "carry", "attack"].includes(player.state) || !player.overlaps(this, -4)) return;
    const goal = this.#landing(player);
    if (!goal) return;
    const flight = { from: { x: this.x, y: this.y }, to: goal, load: 9, ticks: 14 + goal.tiles * 6, time: 0, high: this.props.high ?? 16 + goal.tiles * 5, held: player.held };
    this.pressed = flight.load;
    // The player flies in the state of a jump, in which nothing hurts.
    player.become("hop");
    player.dir = this.dir;
    player.jump = flight;
    player.tick_hop = () => this.#carry(player, flight);
    this.world.sound("push", { pitch: 1.4 });
  }

  /** Where the player lands: as far as it says, or closer if there is a wall. */
  #landing(player) {
    const { x, y } = DIRS[this.dir];
    for (let tiles = this.props.tiles ?? 3; tiles > 0; tiles--) {
      const goal = { x: this.x + x * tiles * TILE, y: this.y + y * tiles * TILE, tiles };
      if (!this.world.blocks(player, goal.x, goal.y)) return goal;
    }
    return null;
  }

  #carry(player, flight) {
    if (player.jump !== flight) {
      delete player.tick_hop; // something else moved the player
      return player.tick_hop();
    }
    const { from, to } = flight;
    if (flight.load > 0) {
      flight.load--;
      player.x += (from.x - player.x) * 0.4;
      player.y += (from.y - player.y) * 0.4;
      player.play(`idle_${this.dir}`);
      if (!flight.load) {
        this.rest = 24;
        this.world.sound("bounce", { pitch: 0.8 });
        this.world.fx("dust", this.x, this.bottom);
      }
      return;
    }
    const t = Math.min(1, ++flight.time / flight.ticks);
    player.x = from.x + (to.x - from.x) * t;
    player.y = from.y + (to.y - from.y) * t;
    player.z = Math.sin(t * Math.PI) * flight.high;
    player.vz = 0;
    player.play(flight.held ? `carry_idle_${this.dir}` : `roll_${this.dir}`);
    if (flight.held) Object.assign(flight.held, { x: player.x, y: player.y + 0.5, z: 17 + player.z });
    if (t < 1) return;
    player.z = 0;
    delete player.tick_hop;
    this.world.sound("land");
    this.world.fx("dust", player.x, player.bottom);
    player.become(player.held ? "carry" : "walk");
  }

  tick() {
    if (this.pressed > 0) this.pressed--;
    if (this.rest > 0) this.rest--;
  }

  draw(screen) {
    const frame = this.pressed ? "squash" : this.rest > 14 ? "stretch" : "idle";
    screen.sprite("bounce_shroom", frame, this.x, this.y + 8);
    const { x, y } = DIRS[this.dir];
    const beat = mod(beatClock(this.world), 1);
    const far = 13 + Math.round((1 - beat) * 2);
    if (!this.pressed && !this.rest) screen.sprite("way_arrow", this.dir, this.x + x * far, this.y - 1 + y * far);
  }
}
register("bounce_shroom", BounceShroom);
