// Cutscenes and conversations. They are generator functions that get a Cutscene, c:
//
//   world.run(function* (c) {
//     yield* c.say("viola", "Chip! You are awake!");
//     const answer = yield* c.ask("viola", "Will you go?", ["Yes", "Not yet"]);
//     if (answer === 0) yield* c.give("fork");
//     yield* c.walk("viola", 12, 8);
//     yield 30; // wait half a second
//   });

import { TILE, VIEW_W, VIEW_H, dirOf } from "../core/const.js";
import { tr } from "../core/i18n.js";
import { hasSprite, getSprite } from "../gfx/sprite.js";
import { textWidth, wrapText, plain, LINE } from "../gfx/font.js";
import { ITEMS } from "../data/items.js";
import { PEOPLE } from "../data/people.js";
import * as progress from "./progress.js";

const LINES = 3; // rows of text in the box
const BOX_W = 292, BOX_H = 48;

/** The box with what somebody says. */
export class Dialog {
  constructor(world, { who = null, text, mood = "calm", options = null, top = false, name = null, quick = false }) {
    this.world = world;
    const person = who ? PEOPLE[who] : null;
    this.who = who;
    this.name = tr(name ?? person?.name ?? "");
    this.voice = person?.voice ?? 1;
    this.face = who && hasSprite(`face_${person?.face ?? who}`) ? `face_${person?.face ?? who}` : null;
    this.mood = this.face && mood in getSprite(this.face).frames ? mood : undefined;
    this.width = BOX_W - 16 - (this.face ? 40 : 0);
    const lines = wrapText(this.#fill(tr(text)), this.width);
    this.pages = [];
    for (let i = 0; i < lines.length; i += LINES) this.pages.push(lines.slice(i, i + LINES).join("\n"));
    this.page = 0;
    this.shown = 0;
    this.options = options?.map((option) => tr(option)) ?? null;
    this.choice = 0;
    this.done = false;
    this.top = top;
    this.age = 0;
    this.quick = quick; // for signs: the text appears at once
  }

  /** Put the names of the buttons and of the player into a text. */
  #fill(text) {
    const { state, game } = this.world;
    return text.replace(/\{(name|attack|tool|roll|menu|map)\}/g, (match, key) => (key === "name" ? state.name : `{y}${game.buttonName?.(key) ?? key}{/}`));
  }

  get full() {
    return this.shown >= plain(this.pages[this.page]).length;
  }

  get last() {
    return this.page === this.pages.length - 1;
  }

  tick(input) {
    this.age++;
    const { world } = this;
    if (!this.full) {
      const speed = this.quick ? 99 : (input.held.roll ? 3 : 1) * world.settings.speed;
      const before = Math.floor(this.shown);
      this.shown += speed * 0.7;
      const letter = plain(this.pages[this.page])[Math.floor(this.shown)];
      if (Math.floor(this.shown) !== before && this.age % 4 === 0 && letter && letter !== " " && !this.quick) world.sound("text", { pitch: this.voice, volume: 0.5 });
      if (input.pressed.attack && this.age > 4) {
        this.shown = 9999;
        input.consume("attack");
      }
      return;
    }
    if (this.options && this.last) {
      if (input.repeats("up") || input.repeats("left")) this.#choose(-1);
      if (input.repeats("down") || input.repeats("right")) this.#choose(1);
    }
    if (input.pressed.attack || (input.pressed.roll && !(this.options && this.last))) {
      input.flush();
      if (this.last) {
        this.done = true;
        if (this.options) world.sound("menu_ok");
      } else {
        this.page++;
        this.shown = 0;
        world.sound("menu_move", { volume: 0.4 });
      }
    }
  }

  #choose(step) {
    this.choice = (this.choice + step + this.options.length) % this.options.length;
    this.world.sound("menu_move");
  }

  /** What the text shows now, for tests. */
  get text() {
    return plain(this.pages.join(" "));
  }

  draw(screen) {
    const x = (VIEW_W - BOX_W) / 2, y = this.top ? 24 : VIEW_H - BOX_H - 5;
    screen.brighten(x, y, BOX_W, BOX_H);
    screen.shade(x + 2, y + 3, BOX_W, BOX_H, 2);
    screen.panel(x, y, BOX_W, BOX_H);
    let left = x + 9;
    if (this.face) {
      screen.frame(x + 6, y + 7, 34, 34, "5");
      const talking = !this.full && this.age % 12 < 6 ? 1 : 0;
      screen.sprite(this.face, this.mood, x + 23, y + 40 - talking);
      screen.frame(x + 6, y + 7, 34, 34, "5");
      left += 40;
    }
    if (this.name) {
      const width = textWidth(this.name) + 10;
      screen.brighten(left - 3, y - 8, width, 14);
      screen.panel(left - 3, y - 8, width, 14, { inner: null });
      screen.text(this.name, left + 2, y - 5, "p");
    }
    screen.text(this.pages[this.page], left, y + 9, "7", { max: this.shown });
    if (!this.full) return;
    if (this.options && this.last) this.#drawOptions(screen, x, y);
    else if (this.age % 30 < 18) screen.text("↓", x + BOX_W - 14, y + BOX_H - 13, "p");
  }

  #drawOptions(screen, x, y) {
    const w = Math.max(...this.options.map(textWidth)) + 26, h = this.options.length * 13 + 8;
    const left = x + BOX_W - w, top = this.top ? y + BOX_H + 3 : y - h - 3;
    screen.brighten(left, top, w, h);
    screen.panel(left, top, w, h);
    this.options.forEach((option, i) => {
      if (i === this.choice) screen.text("→", left + 7, top + 6 + i * 13, "p");
      screen.text(option, left + 18, top + 6 + i * 13, i === this.choice ? "7" : "5");
    });
  }
}

export class Cutscene {
  constructor(world, options = {}) {
    this.world = world;
    this.options = options;
  }

  get state() { return this.world.state; }
  get player() { return this.world.player; }

  /** Whether a condition is true: see check() in progress.js. */
  is(when) {
    return progress.check(this.world, when);
  }

  flag(name, value = true) {
    progress.setFlag(this.world, name, value);
  }

  #thing(who) {
    if (typeof who !== "string") return who;
    return this.world.find(who) ?? this.world.entities.find((entity) => entity.props.who === who && !entity.dead);
  }

  /**
   * Show what somebody says, and wait until it is read.
   * say("viola", "Hello!", { mood: "happy" }) or say("Just a text."), for signs and thoughts.
   */
  *say(who, text, options = {}) {
    if (text === undefined || typeof text === "object") [who, text, options] = [null, who, text ?? {}];
    const { world } = this;
    const speaker = who ? this.#thing(who) : null;
    const dialog = new Dialog(world, { who, text, ...options, top: options.top ?? this.#hidden(speaker) });
    world.dialog = dialog;
    if (speaker) speaker.talking = true;
    while (!dialog.done) yield;
    if (speaker) speaker.talking = false;
    world.dialog = null;
    yield;
    return dialog.choice;
  }

  /** Ask something. Returns the number of the answer, from 0. */
  *ask(who, text, answers, options = {}) {
    return yield* this.say(who, text, { ...options, options: answers });
  }

  /** The box goes to the top if it would hide who is talking or the player. */
  #hidden(speaker) {
    const y = Math.max(speaker?.y ?? 0, this.world.player.y) - this.world.camera.y;
    return y > 100;
  }

  *wait(ticks) {
    yield ticks;
  }

  /** Wait for a number of beats of the music, or as long as they would take in silence. */
  *beats(count) {
    for (let i = 0; i < count; i++) {
      let ticks = 0;
      do yield; while (!this.world.beatTick && ++ticks < 40);
    }
  }

  /** Walk somebody to a tile (x and y can have decimals). They go through others. */
  *walk(who, x, y, { speed = 1, dir = null, anim = "walk" } = {}) {
    const thing = this.#thing(who);
    if (!thing) return;
    const goal = { x: (x + 0.5) * TILE, y: (y + 0.5) * TILE };
    for (let i = 0; i < 900; i++) {
      const dx = goal.x - thing.x, dy = goal.y - thing.y;
      const d = Math.hypot(dx, dy);
      if (d <= speed) break;
      thing.x += (dx / d) * speed;
      thing.y += (dy / d) * speed;
      thing.dir = dirOf(dx, dy);
      thing.pose?.(anim);
      yield;
    }
    thing.x = goal.x;
    thing.y = goal.y;
    if (dir) thing.dir = dir;
    thing.pose?.(null);
  }

  /** Do several things at once: yield* c.together(c.walk(...), c.walk(...)). */
  *together(...parts) {
    const waits = parts.map(() => 0);
    const alive = new Set(parts);
    while (alive.size) {
      parts.forEach((part, i) => {
        if (!alive.has(part)) return;
        if (waits[i] > 0) {
          waits[i]--;
          return;
        }
        const { value, done } = part.next();
        if (done) alive.delete(part);
        else if (typeof value === "number") waits[i] = Math.max(0, value - 1);
      });
      if (alive.size) yield;
    }
  }

  face(who, dir) {
    const thing = this.#thing(who);
    if (!thing) return;
    const other = typeof dir === "string" && !["up", "down", "left", "right"].includes(dir) ? this.#thing(dir) : null;
    thing.dir = other ? dirOf(other.x - thing.x, other.y - thing.y) : dir;
  }

  /** Give somebody a pose, such as "get", "sleep" or "baton_up", until pose(who, null). */
  pose(who, anim) {
    this.#thing(who)?.pose?.(anim);
  }

  /** Show a mark over somebody: "exclaim", "question", "ellipsis" or "heart_pop". */
  *emote(who, mark = "exclaim", ticks = 40) {
    const thing = this.#thing(who);
    if (!thing) return;
    this.world.fx(mark, thing.x, thing.top - 14, { life: ticks });
    this.world.sound(mark === "exclaim" ? "star" : "menu_move");
    yield ticks;
  }

  *hop(who, times = 1) {
    const thing = this.#thing(who);
    if (!thing) return;
    for (let i = 0; i < times; i++) {
      for (let t = 0; t <= 16; t++) {
        thing.z = Math.sin((t / 16) * Math.PI) * 7;
        yield;
      }
      thing.z = 0;
    }
  }

  spawn(type, x, y, props = {}) {
    return this.world.spawn(type, (x + 0.5) * TILE, (y + 0.5) * TILE, { always: true, ...props });
  }

  remove(who) {
    this.#thing(who)?.remove();
  }

  find(who) {
    return this.#thing(who);
  }

  /** Move the view to a tile and wait for it. panBack() returns it to the player. */
  *pan(x, y, ticks = 60) {
    this.world.cameraTarget = { x: (x + 0.5) * TILE, y: (y + 0.5) * TILE };
    yield ticks;
  }

  *panBack(ticks = 50) {
    this.world.cameraTarget = null;
    yield ticks;
  }

  /** Fade to black, or to another colour. */
  *fadeOut(ticks = 30, colour = "0") {
    this.world.fadeColour = colour;
    this.world.fadeTarget = 1;
    yield ticks;
  }

  *fadeIn(ticks = 30) {
    this.world.fadeTarget = 0;
    yield ticks;
  }

  /** Go to another map in the middle of a cutscene. */
  *travel(map, spot = "start") {
    this.world.fadeTarget = 1;
    while (this.world.fade < 1) yield;
    this.world.load(map, spot);
    this.world.fadeTarget = 0;
    yield 20;
  }

  /** Play a song until song(null), which brings back the one of the place. */
  song(id, options) {
    this.world.playSong(id, options);
  }

  sound(name, options) {
    this.world.sound(name, options);
  }

  *shake(ticks = 30, size = 2) {
    this.world.shake(ticks, size);
    yield ticks;
  }

  /**
   * Receive something: Chip holds it up, and its text is shown.
   * The first word can have an amount: "notes:50", "record:village".
   */
  *give(id, { count = 1, quiet = false } = {}) {
    const { world, player } = this;
    const item = ITEMS[id.split(":")[0]];
    if (!item) throw new Error(`There is no item called ${id}`);
    progress.give(world, id, count);
    if (quiet) return;
    player.holdUp(item.icon);
    world.audio.jingle(item.kind === "voice" ? "j_voice" : ["piece", "heart"].includes(item.kind) ? "j_heart" : ["key", "notes", "drums", "map", "compass", "life"].includes(item.kind) ? "j_secret" : "j_item");
    yield 24;
    const amount = Number(id.split(":")[1]) || count;
    const title = amount > 1 ? tr("{item} x{amount}", { item: item.name, amount }) : tr(item.name);
    yield* this.say(`{y}${title}{/}\n${tr(item.text)}${item.kind === "piece" && world.state.pieces ? ` (${world.state.pieces}/4)` : ""}`);
    player.holdUp(null);
  }

  /** Receive something large, such as a Voice: it comes down in a light, and everybody can hear it. */
  *reward(id) {
    const { world, player } = this;
    const item = ITEMS[id.split(":")[0]];
    if (item.kind !== "voice") return yield* this.give(id);
    const { left, right, top, bottom } = world.bounds;
    const at = { x: (left + right) / 2, y: (top + bottom) / 2 };
    const start = { x: at.x, y: at.y - 100 };
    const spirit = world.fx(item.icon, start.x, start.y, { loop: true });
    world.sound("star");
    const goal = { x: player.x, y: player.y - 22 };
    for (let i = 0; i <= 110; i++) {
      const t = i / 110, ease = t * t * (3 - 2 * t);
      if (spirit) {
        spirit.x = start.x + (goal.x - start.x) * ease + Math.sin(i * 0.12) * 14 * (1 - t);
        spirit.y = start.y + (goal.y - start.y) * ease;
      }
      if (i % 4 === 0) world.burst(spirit?.x ?? goal.x, spirit?.y ?? goal.y, { count: 2, colours: "7pgFP", speed: 0.6, up: 0.3, life: 34 });
      yield;
    }
    if (spirit) spirit.done = true;
    world.flash(14);
    yield* this.give(id);
    world.game.event("voice", { voice: item.voice });
  }

  take(id, count = 1) {
    return progress.take(this.world, id, count);
  }

  pay(price) {
    return progress.pay(this.world, price);
  }

  /** Open another scene, such as a shop, and wait until it closes. Returns its result. */
  *scene(name, data = {}) {
    let result, closed = false;
    this.world.game.openScene(name, { world: this.world, ...data, done: (value) => { result = value; closed = true; } });
    while (!closed) yield;
    return result;
  }
}
