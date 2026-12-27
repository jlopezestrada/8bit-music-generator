// Things that only Whisperwood has: the paths that get lost, the mushroom choir, the log of the
// lumberjack, jars with sounds, and what makes the forest feel old.

import { TILE, VIEW_W, PLAY_H } from "../core/const.js";
import { getFrame } from "../gfx/sprite.js";
import { check, setFlag } from "../world/progress.js";
import { TALKS } from "../story/talks.js";
import { register, Entity } from "./entity.js";

const middle = (tile) => (tile + 0.5) * TILE;

/** Mist that drifts to and fro. Properties: speed, reach (pixels), seed. */
class Mist extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.layer = "sky";
    this.start = (props.seed ?? x * 7 + y) % 600;
  }

  draw(screen) {
    const t = (this.age + this.start) * 0.006 * (this.props.speed ?? 1);
    screen.sprite("wood_mist", "idle", Math.round(this.x + Math.sin(t) * (this.props.reach ?? 40)), Math.round(this.y + Math.cos(t * 0.7) * 6), { flipX: this.start % 2 > 1 });
  }
}
register("wood_mist", Mist);

/** Sunlight that falls through the leaves, by day. Its foot is at its tile. Properties: wide, tall (pixels). */
class Ray extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.layer = "sky";
  }

  draw(screen) {
    if (this.world.state.sky !== "day") return;
    const { wide = 22, tall = 96 } = this.props;
    const breath = Math.sin((this.age + this.x) * 0.012) * 3;
    for (let j = 0; j < tall; j++) {
      const x = Math.round(this.x + (tall - j) * 0.42 - wide / 2), y = Math.round(this.y - tall + j);
      const w = wide + Math.round(breath + j * 0.1) - ((j & 1) * 3);
      if (j < 14 && j & 1) continue;
      screen.shade(x + (j & 1), y, w, 1, -1);
    }
    for (let i = 0; i < 4; i++) {
      const t = ((this.age * 0.25 + i * 37 + this.x) % tall) / tall;
      screen.px(this.x + (1 - t) * tall * 0.42 + Math.sin(this.age * 0.02 + i * 2) * wide * 0.4, this.y - tall + t * tall, "q");
    }
  }
}
register("wood_ray", Ray);

/**
 * How people feel, as far as the picture goes. Before the first Voice they nod off, and then
 * they hop on the beat: every second one first, and all of them at the end.
 */
class Mood extends Entity {
  tick() {
    const { world } = this;
    if (world.all("wood_mood")[0] !== this) return;
    const people = world.all("npc").filter((npc) => npc.props.who !== "wood_owl" && !npc.props.awake);
    if (!check(world, "voice:bass")) {
      if (this.age % 90 === 20 && people.length) {
        const npc = people[Math.floor(this.age / 90) % people.length];
        if (npc.props.dozes !== false) world.fx("zzz", npc.x + 6, npc.top - 12, { rise: 0.25, life: 50 });
      }
      return;
    }
    if (!world.beatTick) return;
    const all = check(world, "won") || check(world, "voices:3");
    people.forEach((npc, i) => {
      if (npc.z === 0 && !npc.talking && (all || (world.beat.count + i) % 2 === 0)) npc.hop(1.2);
      if (world.beat.count % 8 === (i * 3) % 8) world.fx("music_note", npc.x + 7, npc.top - 10, { rise: 0.35, life: 30 });
    });
  }
}
register("wood_mood", Mood);

// The lost paths

/**
 * A glade that comes again and again. Who leaves it by the way that its mushrooms lean to gets
 * further, and who follows the music finds something else. Any other way starts it again.
 * All tiles are those of the map. Properties:
 *   exits: { n: [x, y, w, h], ... }, arrive: { n: [x, y, dir], ... }: where one comes in after leaving by a side
 *   lean, song: lists of sides. out, pool: { x, y, dir } at the end of each
 */
class Lost extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.layer = "floor";
    this.history = [];
    this.wrong = 0;
    this.guests = [];
  }

  /** The ways that count now. Who has been through once finds it easy. */
  get lean() { return check(this.world, "wood_path") ? this.props.lean.slice(-1) : this.props.lean; }
  get song() { return check(this.world, "wood_truffle") ? this.props.song.slice(0, 1) : this.props.song; }

  #next(list) {
    return this.history.every((side, i) => side === list[i]) ? list[this.history.length] : null;
  }

  /** Where the mushrooms lean to, or null. */
  get way() { return this.#next(this.lean); }
  get music() { return this.#next(this.song); }

  tick() {
    const { world, props } = this;
    const { player } = world;
    if (world.scripts.length) return;
    for (const [side, [x, y, w, h]] of Object.entries(props.exits)) {
      if (player.tx >= x && player.ty >= y && player.tx < x + w && player.ty < y + h) return this.leave(side);
    }
    const { music } = this;
    if (!music || this.age % 48) return;
    const [x, y, w, h] = props.exits[music];
    const from = { x: (x + w / 2) * TILE, y: (y + h / 2) * TILE };
    const far = Math.hypot(this.x - from.x, this.y - from.y) || 1;
    world.fx("music_note", from.x + ((this.age / 48) % 3 - 1) * 9, from.y, { rise: -((this.y - from.y) / far) * 0.55, vx: ((this.x - from.x) / far) * 0.55, life: 110 });
    const close = { x: (from.x + player.x) / 2, y: (from.y + player.y) / 2 };
    world.soundAt(check(world, "wood_truffle") ? "cricket" : ["play_up", "play_left", "play_right"][(this.age / 48) % 3], close, { volume: 0.3 });
  }

  leave(side) {
    const { world, props } = this;
    const history = [...this.history, side];
    const fits = (list) => history.every((one, i) => one === list[i]);
    let goal = null;
    if (fits(this.lean) && history.length === this.lean.length) {
      goal = props.out;
      setFlag(world, "wood_path");
    } else if (fits(this.song) && history.length === this.song.length) goal = props.pool;
    const good = fits(this.lean) || fits(this.song);
    const lost = !good && !goal;
    const [x, y, dir] = goal ? [goal.x, goal.y, goal.dir] : props.arrive[side];
    this.history = good && !goal ? history : [];
    if (lost) this.wrong++;
    const lines = lost && this.wrong === 1 ? "wood_lost_again" : lost && this.wrong === 3 ? "wood_lost_hint" : null;
    mistTo(world, x, y, dir, { then: () => this.#guests(), sound: good ? "wood" : "lost", talk: lines });
  }

  /** On the first way through, some of the forest is not asleep. */
  #guests() {
    for (const guest of this.guests) guest.remove();
    this.guests = [];
    const { world } = this;
    if (this.history.length !== 2 || check(world, "wood_path")) return;
    for (const dx of [-4, 4]) this.guests.push(world.spawn("sporeling", this.x + dx * TILE, this.y, {}));
  }

  draw(screen) {
    // Spores show the way to who has gone wrong some times.
    const { way, wrong, world } = this;
    if (!way || wrong < 2) return;
    const [x, y, w, h] = this.props.exits[way];
    const goal = { x: (x + w / 2) * TILE, y: (y + h / 2) * TILE };
    for (let i = 0; i < 12; i++) {
      const t = (this.age / 160 + i / 12) % 1;
      const wave = Math.sin(t * 9 + i * 2) * 7;
      screen.disc(this.x + (goal.x - this.x) * t + (way === "w" ? 0 : wave), this.y + (goal.y - this.y) * t + (way === "w" ? wave : 0), world.age % 30 < 15 ? 1 : 1.6, i % 2 ? "Q" : "7");
    }
  }
}
register("wood_lost", Lost);

/** Go to another tile of this map through the mist. */
export function mistTo(world, x, y, dir, { then = null, sound = "wood", talk = null } = {}) {
  world.run(function* (c) {
    c.sound("wind");
    if (sound === "wood") c.sound("good", { volume: 0.5 });
    yield* c.fadeOut(26, "B");
    const { player } = world;
    player.place(middle(x), middle(y), dir);
    player.safeSpot = { x: player.x, y: player.y };
    world.camera.x = player.x - VIEW_W / 2;
    world.camera.y = player.y - PLAY_H / 2;
    then?.();
    yield* c.fadeIn(26);
    world.fadeColour = "0";
    if (talk) yield* TALKS[talk](c);
  });
}

/** An invisible place that leads through the mist to another tile of the map. Properties: w, h (tiles), goal: { x, y, dir }. */
class MistWay extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { ...props, w: (props.w ?? 1) * TILE, h: (props.h ?? 1) * TILE });
    this.x += ((props.w ?? 1) - 1) * TILE / 2;
    this.y += ((props.h ?? 1) - 1) * TILE / 2;
    this.layer = "floor";
  }

  onTouch() {
    if (this.world.scripts.length) return;
    const { x, y, dir } = this.props.goal;
    mistTo(this.world, x, y, dir);
  }
}
register("wood_mistway", MistWay);

/** A mushroom that leans to where the glade can be left. */
class Leaner extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 14, h: 9, ...props });
    this.solid = true;
    this.shadow = 9;
    this.light = { r: 40, strength: 0.6 };
    this.shown = null;
    this.turned = 0;
  }

  interact() {
    const { world } = this;
    const way = world.find("wood_lost")?.way;
    world.run(function* (c) {
      yield* c.say(way ? "It leans, as if it listened to somebody far away." : "It stands quite straight. It has no idea either.");
    });
  }

  onHit(hit) {
    if (hit.kind !== "fork" && hit.kind !== "spin") return false;
    this.turned = 14;
    this.world.sound("bounce");
    this.world.burst(this.x, this.y - 24, { count: 6, colours: "PQ7" });
    return true;
  }

  tick() {
    if (this.turned > 0) this.turned--;
    if (this.age % 80 === 10) this.world.burst(this.x, this.y - 26, { count: 1, colours: "Q", speed: 0.4, gravity: 0.01, life: 60 });
  }

  draw(screen) {
    const way = this.world.find("wood_lost")?.way;
    const frame = { n: "up", s: "down", w: "left", e: "right" }[way] ?? "still";
    const sway = this.turned ? Math.round(Math.sin(this.turned) * 2) : this.age % 120 < 8 ? 1 : 0;
    screen.sprite("wood_leaner", frame, this.x + sway, this.bottom + 2);
  }
}
register("wood_leaner", Leaner);

// The mushroom choir

export const NOTES = ["play_a", "play_down", "play_right", "play_left", "play_up"];

/** One of the singers. Properties: n, from 0 (large and low) to 4 (small and high). */
class Singer extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 14, h: 10, ...props });
    this.solid = true;
    this.shadow = 8;
    this.singing = 0;
    this.shaking = 0;
  }

  get choir() { return this.world.find("wood_choir"); }

  sing(volume = 1) {
    this.singing = 24;
    this.world.sound(NOTES[this.props.n], { volume });
    this.world.fx("music_note", this.x + 6, this.y - 34 + this.props.n * 3, { rise: 0.5, life: 34 });
  }

  interact() { this.#touched(); }

  onHit(hit) {
    if (hit.team !== "hero") return false;
    this.#touched();
    return true;
  }

  #touched() {
    if (this.choir?.hear(this) === false) return;
    this.sing();
  }

  tick() {
    if (this.singing > 0) this.singing--;
    if (this.shaking > 0) this.shaking--;
    const { world } = this;
    // Awake, they sing along for ever.
    if (check(world, "wood_choir") && world.beatTick && world.beat.count % 5 === this.props.n && !this.singing) this.sing(0.12);
  }

  draw(screen) {
    const awake = check(this.world, "wood_choir") || (this.choir?.state ?? "idle") !== "idle";
    const shake = this.shaking ? ((this.shaking >> 1) & 1) * 2 - 1 : 0;
    screen.sprite(`wood_singer_${this.props.n}`, this.singing > 4 ? "sing" : awake ? "awake" : "sleep", this.x + shake, this.bottom + 2);
  }
}
register("wood_singer", Singer);

const ROUNDS = [3, 4, 5];

/** Who leads the choir. start() lets it sing a tune, and the player has to repeat it on the singers. */
class Choir extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.layer = "floor";
    this.state = "idle"; // "idle", "sings" or "listens"
    this.round = 0;
    this.heard = 0;
    this.tune = [];
  }

  get singers() { return this.world.all("wood_singer").sort((a, b) => a.props.n - b.props.n); }

  start() {
    const { rng } = this.world;
    this.tune = [];
    while (this.tune.length < ROUNDS.at(-1)) {
      const n = rng.int(0, 4);
      if (n !== this.tune.at(-1)) this.tune.push(n);
    }
    this.round = 0;
    this.#sing(50);
  }

  #sing(wait) {
    const choir = this;
    this.state = "sings";
    this.heard = 0;
    this.world.run(function* () {
      yield wait;
      for (const n of choir.tune.slice(0, ROUNDS[choir.round])) {
        choir.singers[n]?.sing();
        yield 34;
      }
      choir.state = "listens";
    }, { free: true });
  }

  /** A singer was touched. Returns false if it should stay quiet. */
  hear(singer) {
    const { world } = this;
    if (this.state === "sings") return false;
    if (this.state === "idle") return true;
    if (singer.singing > 14) return false;
    if (singer.props.n !== this.tune[this.heard]) {
      world.sound("miss");
      for (const one of this.singers) one.shaking = 24;
      this.#sing(70);
      return false;
    }
    this.heard++;
    if (this.heard < ROUNDS[this.round]) return true;
    this.round++;
    if (this.round < ROUNDS.length) {
      world.sound("good");
      this.#sing(80);
    } else {
      this.state = "idle";
      setFlag(world, "wood_choir");
      world.run((c) => TALKS.wood_choir_done(c, this));
    }
    return true;
  }

  tick() {
    if (this.state !== "idle" && this.distance(this.world.player) > 190) {
      this.state = "idle";
      this.round = 0;
    }
  }

  draw(screen) {
    screen.sprite("wood_ring", "idle", this.x, this.bottom + 18);
    if (this.state !== "listens") return;
    // Dots for the notes of this round
    const n = ROUNDS[this.round];
    for (let i = 0; i < n; i++) screen.disc(this.x + (i - (n - 1) / 2) * 9, this.y, 2.6, i < this.heard ? "p" : "2");
  }
}
register("wood_choir", Choir);

// The lumberjack

/**
 * A stump with logs to split. Once it is started with start(), a number of hits in a row have to
 * be in time, or at least as steady as a clock.
 */
class Chop extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 16, h: 10, ...props });
    this.solid = true;
    this.shadow = 8;
    this.active = false;
    this.count = 0;
    this.need = 8;
    this.tries = 0;
    this.last = 0;
    this.gap = 0;
    this.cut = 0;
  }

  start() {
    this.active = true;
    this.count = 0;
    this.last = 0;
  }

  onHit(hit) {
    if (hit.team !== "hero" || this.cut > 14) return false;
    const { world } = this;
    this.cut = 26;
    world.scatter(this.x, this.y - 12, "wood", 6);
    world.sound("break", { volume: 0.5 });
    if (!this.active) return true;
    const gap = this.age - this.last;
    const steady = this.last && gap < 70 && Math.abs(gap - this.gap) <= 5;
    this.gap = gap;
    this.last = this.age;
    if (hit.inTime || steady) {
      this.count++;
      world.sound(NOTES[Math.min(4, this.count >> 1)], { volume: 0.8 });
      world.fx("beat_spark", this.x, this.y - 16);
      if (this.count >= this.need) {
        this.active = false;
        world.run((c) => TALKS.wood_chop_done(c, this));
      }
    } else {
      if (this.count > 1 && ++this.tries % 3 === 0) this.need = Math.max(4, this.need - 2); // it gets easier
      this.count = 0;
      world.sound("miss");
    }
    return true;
  }

  tick() {
    if (this.cut > 0) this.cut--;
    if (this.active && this.distance(this.world.player) > 130) this.active = false;
  }

  draw(screen) {
    screen.sprite("wood_chop", this.cut > 12 ? "split" : this.cut > 4 ? "empty" : "log", this.x, this.bottom + 2);
    if (!this.active) return;
    const { beat } = this.world;
    const y = this.y - 36;
    // Two dots that meet on the beat, and the hits so far
    const apart = Math.round((1 - beat.phase) * 22);
    screen.rect(this.x - 1, y - 4, 2, 8, beat.phase < 0.15 ? "p" : "5");
    screen.disc(this.x - apart - 2, y, 3, "q");
    screen.disc(this.x + apart + 2, y, 3, "q");
    for (let i = 0; i < this.need; i++) screen.rect(this.x - this.need * 3 + i * 6, y + 8, 4, 4, i < this.count ? "p" : "2");
  }
}
register("wood_chop", Chop);

/** The tall tree while it falls to the west. It turns around its foot. */
class Timber extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.done = false;
  }

  tick() {
    if (this.age < 95 || this.done) return;
    this.done = true;
    this.world.sound("quake");
    this.world.shake(26, 3);
    for (let i = 1; i < 6; i++) this.world.fx("splash", this.x - i * TILE, this.y + (i % 2) * 6);
    this.world.scatter(this.x - 90, this.y, "leaf", 24);
  }

  draw(screen) {
    const image = getFrame("wood_timber", "idle");
    const t = Math.min(1, this.age / 95), turn = -0.25 * t * t * t;
    const creak = this.age < 40 ? Math.sin(this.age) * 0.004 : 0;
    const angle = (turn + creak) * Math.PI * 2, half = image.h / 2;
    screen.turned(image, this.x + Math.sin(angle) * half, this.bottom - Math.cos(angle) * half, { angle: turn + creak });
  }
}
register("wood_timber", Timber);

/** A jar with a sound in it. Properties: n, talk (what happens when it is opened). */
class Jar extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 10, h: 8, ...props });
    this.flag = `wood_jar_${props.n}`;
    if (check(world, this.flag)) this.dead = true;
    this.solid = true;
    this.shadow = 5;
    this.light = { r: 26, strength: 0.6 };
  }

  interact() {
    if (this.dead) return;
    this.dead = true;
    setFlag(this.world, this.flag);
    this.world.run((c) => TALKS.wood_jar(c, this));
  }

  tick() {
    if (this.age % 90 === 0) this.world.fx("glint", this.x + 3, this.y - 6);
  }

  draw(screen) {
    screen.anim("wood_jar", "idle", this.age, this.x, this.bottom + 1);
  }
}
register("wood_jar", Jar);
