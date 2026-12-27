// The title: the land at night, the menu of saved games, and the questions for a new one.

import { VIEW_W, VIEW_H, clamp, lerp, approach } from "../core/const.js";
import { VOICES } from "../core/state.js";
import { SLOTS } from "../core/save.js";
import { percent } from "../core/percent.js";
import { hash2 } from "../core/rng.js";
import { tr } from "../core/i18n.js";
import { textWidth, wrapText } from "../gfx/font.js";
import { C, LIGHTER } from "../gfx/palette.js";
import {
  LOGO_LETTERS, LOGO_W, logoLetter, subtitle, nightSky, moon, cloud, mountains, tower, city, farHills, nearHill, nearTop, mill, hillChip,
} from "../sprites/screens.js";
import { Scene, addScene } from "./scene.js";

const TURN = Math.PI * 2;
const VOICE_NOTES = { bass: "d", drums: "c", harmony: "b", pads: "d", echo: "c", lead: "a" };

/** Hours and minutes of some ticks, such as "3:05 h". */
export function playTimeText(ticks) {
  const minutes = Math.floor(ticks / 3600);
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")} h`;
}

/** Text that shows on any picture: with a line of ink all around it. */
export function inkText(screen, text, x, y, colour = "7", align = "center", ink = "0") {
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, 1]]) screen.text(text.replace(/\{[a-z/]\}/g, ""), x + dx, y + dy, ink, { align });
  screen.text(text, x, y, colour, { align });
}

/**
 * The land at night. Each Voice in the list brings something back: the bass moves the lake
 * and the flowers, the drums turn the mill, the harmony plays from the tower, the pads light
 * the sky, the echo throws stars, and the lead lights the tower.
 */
export class NightLand {
  constructor() {
    this.stars = Array.from({ length: 84 }, (_, i) => ({ x: hash2(i, 1) * VIEW_W, y: hash2(i, 2) ** 1.3 * 118 - 4, kind: hash2(i, 3), i }));
    this.flies = Array.from({ length: 16 }, (_, i) => ({ x: hash2(i, 11) * VIEW_W, y: 112 + hash2(i, 12) * 50, i }));
    this.flowers = Array.from({ length: 15 }, (_, i) => ({ x: 6 + i * 21.5 + hash2(i, 21) * 10, dy: 4 + hash2(i, 22) * 16, look: Math.floor(hash2(i, 23) * 5) })).filter(({ x }) => Math.abs(x - 78) > 34);
  }

  /**
   * @param {object} view age (ticks), beat ({ count, phase }), voices, and pan: from 0 (the hill)
   *   to 1 (up in the sky).
   */
  draw(screen, { age, beat, voices, pan = 0 }) {
    const has = (voice) => voices.includes(voice);
    const down = (depth) => Math.round(pan * depth);
    screen.image(nightSky(voices.length ? "warm" : "quiet"), 0, 0);
    if (has("pads")) this.#aurora(screen, age);
    this.#stars(screen, beat, age);
    if (has("echo")) this.#shootingStar(screen, age);
    this.#moon(screen, 258, 90 + down(14));
    this.#clouds(screen, age, "long KJJ", 0.05, [[20, 98], [200, 84]], down(18));
    screen.image(mountains(), 0, 62 + down(30));
    this.#clouds(screen, age, "big LKJJ", 0.11, [[70, 78], [262, 100]], down(24));
    this.#clouds(screen, age, "small LKJ", 0.15, [[10, 96], [150, 88], [290, 92]], down(24));
    if (has("harmony")) this.#staff(screen, age, beat, voices, down(40));
    this.#city(screen, age, beat, has, down(42));
    screen.image(farHills(), 0, 110 + down(52));
    this.#mill(screen, beat, has("drums"), 6, 102 + down(52));
    this.#hill(screen, age, beat, voices, down(82));
  }

  #stars(screen, beat, age) {
    for (const { x, y, kind, i } of this.stars) {
      const sing = i % 12 === beat.count % 12 && beat.phase < 0.7;
      if (sing && kind > 0.3) {
        // On its beat, a star is a note for a moment.
        const lift = beat.phase < 0.15 ? 0 : 1;
        screen.rect(x + 1, y - 3 - lift, 1, 5, "q");
        screen.px(x + 2, y - 2 - lift, "q");
        screen.rect(x - 1, y + 1 - lift, 2, 2, "7");
        continue;
      }
      const glow = Math.sin(age * (0.02 + kind * 0.03) + i * 2.4);
      screen.px(x, y, glow > -0.3 ? (kind > 0.6 ? "7" : "G") : "F");
      if (kind > 0.72 && glow > 0.2) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) screen.px(x + dx, y + dy, glow > 0.75 ? "G" : "E");
    }
  }

  #moon(screen, x, y) {
    // A ring of light around it
    for (let dy = -40; dy <= 40; dy++) {
      const wide = Math.sqrt(1600 - dy * dy);
      for (let dx = -Math.floor(wide); dx <= wide; dx++) {
        if ((dx + dy) & 1 || dx * dx + dy * dy < 26 * 26) continue;
        const at = (Math.round(y) + dy) * screen.w + Math.round(x) + dx;
        if (x + dx >= 0 && x + dx < screen.w && y + dy >= 0 && y + dy < screen.h) screen.pixels[at] = LIGHTER[screen.pixels[at]];
      }
    }
    screen.image(moon(), x - 32, y - 32);
  }

  #clouds(screen, age, key, speed, places, dy) {
    const image = cloud(key), round = VIEW_W + image.w + 60;
    for (const [x, y] of places) screen.image(image, ((x + image.w + age * speed) % round) - image.w, y + dy);
  }

  #aurora(screen, age) {
    for (let x = 0; x < VIEW_W; x++) {
      const top = 34 + Math.sin(x * 0.021 + age * 0.006) * 15 + Math.sin(x * 0.053 - age * 0.009) * 6;
      const tall = 30 + Math.sin(x * 0.11 + age * 0.02) * 9;
      const thin = 1.2 + Math.sin(x * 0.3 + age * 0.03) * 0.5;
      for (let y = 0; y < tall; y++) {
        const near = 1 - y / tall;
        if (((x * 3 + y * 5) % 8) / 8 > near * thin * 0.62) continue;
        screen.px(x, top + tall - y - 14, y < 4 ? "B" : y < 13 ? "A" : y < 21 ? "z" : "K");
      }
    }
  }

  #shootingStar(screen, age) {
    const t = age % 260, n = Math.floor(age / 260);
    if (t > 40) return;
    const x = 60 + hash2(n, 41) * 240 - t * 3.4, y = 8 + hash2(n, 42) * 50 + t * 1.3;
    for (let k = 0; k < 16; k++) if (k < 5 || (k + t) & 1) screen.px(x + k * 2.2, y - k * 0.85, k < 3 ? "7" : k < 8 ? "G" : "F");
  }

  /** The five lines of a score that flow from the tower, with notes and the free Voices on them. */
  #staff(screen, age, beat, voices, dy) {
    const now = beat.count + beat.phase;
    const height = (x) => 82 + dy - (258 - x) * 0.02 + Math.sin(x * 0.024 + age * 0.013) * 7 * Math.min(1, (258 - x) / 60);
    for (let x = 0; x < 254; x++) {
      const y = height(x), open = Math.min(1, (258 - x) / 70);
      for (let k = -2; k <= 2; k++) if ((x + k + (age >> 3)) % 4 !== 0) screen.px(x, y + k * 3 * open, x > 190 ? "M" : "L");
    }
    const speed = 14; // pixels in each beat
    for (let i = 0; i < 20; i++) {
      const x = 256 - ((now + i) % 20) * speed;
      if (x < -10) continue;
      const y = height(x), rise = Math.round((hash2(i, 31) - 0.5) * 9), hop = i % 2 === beat.count % 2 ? Math.sin(beat.phase * Math.PI) * 3 : 0;
      const voice = i % 3 === 0 ? voices[(i / 3) % voices.length] : null;
      if (voice && x < 235) screen.anim(`voicelet_${voice}`, "idle", age, x, y + 5 - hop * 1.4);
      else if (i % 3) screen.sprite("music_note", VOICE_NOTES[voices[i % voices.length]], x, y + rise + 4 - hop, { ghost: x > 238 });
    }
  }

  #city(screen, age, beat, has, dy) {
    const base = 128 + dy;
    // The lake, with the light of the moon on it
    screen.rect(0, base, VIEW_W, 40, "C");
    screen.rect(0, base, VIEW_W, 1, "E");
    const moves = has("bass");
    for (let y = 1; y < 16; y++) {
      const shift = moves ? Math.sin(y * 1.7 + age * 0.06) * 3 : 0, wide = 23 - Math.abs(y - 7) * 0.8 - (y % 3) * 4;
      if (y % 2) screen.rect(258 + shift - wide / 2, base + y, wide, 1, y % 3 ? "g" : "q");
      const x = hash2(y, 51) * 280 + (moves ? Math.sin(age * 0.03 + y) * 5 : 0);
      screen.rect(x, base + y, 6 + hash2(y, 52) * 12, 1, "D");
      if (moves && Math.sin(age * 0.05 + y * 2.1) > 0.3) screen.rect(x + 3, base + y, 4, 1, "F");
    }
    screen.image(city(), 134, base - 33);
    if (has("lead")) this.#rays(screen, age, 258, base - 41);
    screen.image(tower(has("lead") ? 1 : 0), 238, base - 78);
    const swing = has("lead") ? Math.round(Math.sin((beat.count + beat.phase) * Math.PI)) : 0;
    screen.sprite("screen_tower_bell", `swing${swing}`, 258, base - 46);
  }

  #rays(screen, age, x, y) {
    for (let k = 0; k < 12; k++) {
      const angle = (k / 12) * TURN + age * 0.004, from = 18 + (k & 1) * 4, to = 40 + (k & 1) * 12 + Math.sin(age * 0.05 + k) * 4;
      for (let d = from; d < to; d += 2) screen.px(x + Math.cos(angle) * d, y + Math.sin(angle) * d, d < to * 0.7 ? "q" : "p");
    }
  }

  #mill(screen, beat, turns, x, y) {
    screen.image(mill(), x, y);
    const turn = turns ? (beat.count + beat.phase * phaseEase(beat.phase)) / 16 : 0.04;
    for (let k = 0; k < 4; k++) {
      const angle = (turn + k / 4) * TURN, dx = Math.cos(angle), dy = Math.sin(angle);
      for (let d = 1; d < 15; d++) {
        screen.px(x + 11 + dx * d, y + 9 + dy * d, "6");
        if (d > 4) for (const s of [1, 2, 3]) screen.px(x + 11 + dx * d - dy * s, y + 9 + dy * d + dx * s, d % 4 === 0 ? "4" : s === 3 ? "4" : "5");
      }
    }
    screen.rect(x + 10, y + 8, 2, 2, "p");
  }

  #hill(screen, age, beat, voices, dy) {
    const top = 124 + dy;
    screen.image(nearHill(), 0, top);
    if (dy > 40) return;
    const now = beat.count + beat.phase, nods = voices.includes("bass");
    for (const { x, dy: deep, look } of this.flowers) screen.sprite("screen_flower", `f${look}${nods ? (beat.count + look) % 2 : 0}`, x, top + nearTop(x) + deep + 2);
    const ground = top + nearTop(74) + 2;
    // The tail swings to one side on each beat.
    const swing = Math.sin((now - 0.12) * Math.PI);
    const sway = Math.round(Math.sign(swing) * Math.abs(swing) ** 0.6 * 4);
    const singing = beat.count % 4 < 3 && beat.phase < 0.55;
    screen.shadow(80, ground - 1, 28, 4);
    screen.image(hillChip(`${sway}${singing ? "o" : ""}${age % 230 < 7 || beat.count % 16 > 12 ? "b" : ""}`), 36, ground - 64);
    screen.anim("tick", "idle", age, 118, top + nearTop(118) + 3);
    // What Chip hums
    for (let k = 0; k < 3; k++) {
      const n = beat.count - k, t = (k + beat.phase) / 3;
      if (n < 0 || n % 4 === 3) continue;
      screen.sprite("music_note", "abcd"[Math.floor(hash2(n, 61) * 4)], 104 + t * 22 + Math.sin(t * 7 + n) * 4, ground - 32 - t * 26, { ghost: t > 0.7 });
    }
    for (const { x, y, i } of this.flies) {
      if (i > 5 + voices.length * 2) continue;
      const fx = x + Math.sin(age * 0.011 + i * 2) * 16 + Math.sin(age * 0.027 + i) * 6, fy = y + dy + Math.sin(age * 0.019 + i * 1.7) * 9;
      const glow = Math.sin(age * 0.05 + i * 1.9);
      if (glow < -0.2) continue;
      screen.px(fx, fy, "q");
      if (glow > 0.3) for (const [dx, dy2] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) screen.px(fx + dx, fy + dy2, glow > 0.8 ? "p" : "v");
    }
  }
}

const phaseEase = (phase) => Math.min(1, phase * 1.6) / (phase || 1);

/** The logo. age is the ticks since its letters started to fall. */
export function drawLogo(screen, age, beat, x = Math.round((VIEW_W - LOGO_W) / 2), y = 4) {
  LOGO_LETTERS.forEach(({ letter, x: dx, y: dy }, i) => {
    const t = age - i * 5;
    if (t < 0) return;
    const fall = t < 14 ? -((1 - t / 14) ** 2) * 70 : t < 24 ? -Math.sin(((t - 14) / 10) * Math.PI) * 5 : 0;
    const hop = age > 70 && beat.count % 8 === i ? Math.sin(Math.min(1, beat.phase * 1.8) * Math.PI) * 3 : 0;
    const image = logoLetter(letter);
    const lx = x + dx, ly = y + dy + Math.round(fall - hop);
    screen.image(image, lx, ly);
    // Now and then a shine runs over it.
    const shine = ((age * 3.2) % 1100) - 40;
    if (age > 90 && shine > lx - 30 && shine < lx + image.w + 50) {
      for (let row = 0; row < 41; row += 1) {
        screen.setClip(shine - row * 0.5, ly + row, row % 3 ? 7 : 6, 1);
        screen.image(image, lx, ly, { table: SHINE });
      }
      screen.resetClip();
    }
    // The fork rings.
    if (letter === "fork" && hop > 1) for (const side of [-1, 1]) for (const k of [0, 1]) for (let j = -2 - k; j <= 2 + k; j++) screen.px(lx + 9 + side * (12 + k * 3 - (Math.abs(j) > 1 + k ? 1 : 0)), ly + 7 + j, k ? "F" : "7");
  });
  if (age > 58) {
    const image = subtitle();
    screen.image(image, x + (LOGO_W - image.w) / 2 - 8, y + 47, { ghost: age < 82 });
  }
}
const SHINE = LIGHTER.map((_, i) => ([C["0"], C.a, C.b, C.c].includes(i) ? i : LIGHTER[LIGHTER[i]]));

// The scene. It has one page at a time, and each page is an object with tick and draw.

class TitleScene extends Scene {
  enter() {
    this.land = new NightLand();
    this.age = 0;
    this.pan = 0;
    this.dark = 1;
    this.leaving = null;
    this.page = null; // null while it waits for the first press
    this.focus = 0;
    this.refresh();
    const best = this.saves.reduce((most, save, i) => ((save?.savedAt ?? -1) > (this.saves[most]?.savedAt ?? -1) ? i : most), 0);
    this.focus = best;
    this.#hear();
  }

  resume() {
    this.refresh();
    this.#hear();
  }

  /** Before any game has started the land is as it was before the Quiet, with all its music. */
  refresh() {
    this.saves = Array.from({ length: SLOTS }, (_, slot) => this.game.store.load(slot));
    this.shares = this.saves.map((save) => (save ? percent(save) : 0));
    const best = this.shares.indexOf(Math.max(...this.shares.map((share, i) => (this.saves[i] ? share : -1))));
    this.best = this.saves[best] ?? null;
    this.voices = this.best?.voices ?? [...VOICES];
  }

  #hear() {
    const { audio } = this.game;
    audio.muffle(false);
    audio.voices(this.voices);
    audio.music("title");
  }

  tick(input) {
    this.age++;
    if (this.leaving) {
      this.dark += 1 / 45;
      if (this.dark >= 1.2) this.leaving();
      return;
    }
    this.dark = Math.max(0, this.dark - 1 / 30);
    this.pan = approach(this.pan, this.page ? 1 : 0, 1 / 32);
    if (this.page) return this.page.tick(input);
    if (!input.any()) return;
    if (this.age < 90) this.age = 90; // the logo is there at once
    else if (input.pressed.attack || input.pressed.menu) {
      this.sound("star");
      this.open(new SlotsPage(this));
    }
  }

  open(page) {
    this.page = page;
    this.game.input.flush();
  }

  /** Close the title with a slow fade, and then do something. */
  leaveWith(action) {
    this.leaving = action;
    this.dark = 0;
    this.sound("secret");
    this.game.audio.stop(0.7);
  }

  draw(screen) {
    screen.tint = [1, 1, 1];
    const beat = this.game.audio.beat();
    const pan = this.pan < 0.5 ? 2 * this.pan ** 2 : 1 - 2 * (1 - this.pan) ** 2;
    this.land.draw(screen, { age: this.age, beat, voices: this.voices, pan });
    drawLogo(screen, this.age - 10, beat, undefined, Math.round(lerp(4, 0, pan)));
    if (this.page) {
      if (this.pan > 0.6) this.page.draw(screen);
    } else if (this.age > 90 && beat.phase < 0.65) {
      inkText(screen, tr("Press {attack}", { attack: buttonOf(this.game, "attack") }), VIEW_W / 2 + 40, 160, "q");
    }
    screen.fade = clamp(this.dark, 0, 1);
  }
}
addScene("title", TitleScene);

export const buttonOf = (game, button) => game.buttonName?.(button) ?? { attack: "A", tool: "B", roll: "C" }[button] ?? button;

const CARD = { x: 26, y: 66, w: 236, h: 26, step: 28 };
const DIFFICULTIES = [
  { id: "easy", name: "Story", icon: "charm_leaf", text: "Hits hurt half as much, guardians tire sooner, and the beat is patient with you." },
  { id: "normal", name: "Adventure", icon: "icon_fork", text: "The journey as it was meant to be. Some bruises, some naps, much music." },
  { id: "hard", name: "Fortissimo", icon: "icon_horn", text: "Everything hits harder, guardians last longer, and the beat forgives nobody." },
];
const difficultyName = (id) => tr(DIFFICULTIES.find((one) => one.id === id)?.name ?? "Adventure");

/** A dark see-through box for menus on top of a picture. */
export function glassPanel(screen, x, y, w, h, { on = false, border = on ? "p" : "4" } = {}) {
  screen.shade(x + 1, y + 1, w - 2, h - 2, 4);
  for (let j = 1; j < h - 1; j++) for (let i = 1 + ((x + y + j) & 1); i < w - 1; i += 2) screen.px(x + i, y + j, on ? "C" : "1");
  screen.rect(x + 2, y, w - 4, 1, border);
  screen.rect(x + 2, y + h - 1, w - 4, 1, border);
  screen.rect(x, y + 2, 1, h - 4, border);
  screen.rect(x + w - 1, y + 2, 1, h - 4, border);
  for (const [px, py] of [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]]) screen.px(x + px, y + py, border);
}

/** The saved games, and the way to the options, the jukebox and the credits. */
class SlotsPage {
  constructor(title, copyFrom = null) {
    this.title = title;
    this.copyFrom = copyFrom; // the slot that is being copied
    this.row = copyFrom === null ? title.focus : (copyFrom + 1) % SLOTS;
    this.col = 0; // on a saved game: play, copy, erase. Below: options, jukebox, credits
    this.age = 0;
  }

  get rows() { return this.copyFrom === null ? SLOTS + 1 : SLOTS; }
  get cols() { return this.row === SLOTS ? BELOW.length : this.copyFrom === null && this.title.saves[this.row] ? 3 : 1; }

  tick(input) {
    const { title } = this;
    this.age++;
    const down = (input.repeats("down") ? 1 : 0) - (input.repeats("up") ? 1 : 0);
    const right = (input.repeats("right") ? 1 : 0) - (input.repeats("left") ? 1 : 0);
    if (down) {
      do this.row = (this.row + down + this.rows) % this.rows; while (this.row === this.copyFrom);
      this.col = 0;
      if (this.row < SLOTS) title.focus = this.row;
      title.sound("menu_move");
    } else if (right && this.cols > 1) {
      this.col = (this.col + right + this.cols) % this.cols;
      title.sound("menu_move");
    }
    if (input.pressed.attack || (input.pressed.menu && this.copyFrom === null)) this.#choose();
    else if (input.pressed.roll) {
      title.sound("menu_back");
      title.open(this.copyFrom === null ? null : new SlotsPage(title));
    }
  }

  #choose() {
    const { title, row, col } = this;
    const { game } = title;
    if (row === SLOTS) {
      title.sound("menu_ok");
      const { scene, data } = BELOW[col];
      return void game.openScene(scene, { state: title.best, ...data });
    }
    if (this.copyFrom !== null) return this.#copy();
    title.focus = row;
    const save = title.saves[row];
    if (!save) {
      title.sound("menu_ok");
      return title.open(new DifficultyPage(title, row));
    }
    if (col === 0) return title.leaveWith(() => game.continueGame(row));
    title.sound("menu_ok");
    if (col === 1) return title.open(new SlotsPage(title, row));
    title.open(new QuestionPage(title, tr("Erase the adventure of {name}? It cannot come back.", { name: save.name }), () => {
      game.store.erase(row);
      title.sound("break");
      title.refresh();
      game.audio.voices(title.voices);
    }));
  }

  #copy() {
    const { title, row, copyFrom } = this;
    const { store } = title.game;
    const copy = () => {
      store.save(row, store.load(copyFrom));
      title.focus = row;
      title.sound("chest");
      title.refresh();
    };
    if (title.saves[row]) return title.open(new QuestionPage(title, tr("Write over the adventure of {name}?", { name: title.saves[row].name }), copy));
    copy();
    title.open(new SlotsPage(title));
  }

  draw(screen) {
    const { title } = this;
    for (let i = 0; i < SLOTS; i++) this.#card(screen, i, i === this.row);
    if (this.copyFrom !== null) {
      inkText(screen, tr("Copy {name} to which place?", { name: title.saves[this.copyFrom].name }), VIEW_W / 2, 160, "q");
      return;
    }
    let x = 26;
    BELOW.forEach(({ name }, i) => {
      const on = this.row === SLOTS && this.col === i, w = 76;
      glassPanel(screen, x, 151, w, 15, { on });
      screen.text(tr(name), x + w / 2, 155, on ? "p" : "6", { align: "center" });
      x += w + 4;
    });
    const save = title.saves[this.row];
    const hint = this.row === SLOTS ? BELOW[this.col].hint : !save ? "A new adventure starts here." : ["Go on with this adventure.", "Copy it to another place.", "Erase it."][this.col];
    inkText(screen, tr(hint), VIEW_W / 2, 169, "5");
  }

  #card(screen, i, on) {
    const { title } = this;
    const save = title.saves[i], { x, w, h } = CARD, y = CARD.y + i * CARD.step;
    const source = i === this.copyFrom;
    glassPanel(screen, x, y, w, h, { on: on && this.col === 0, border: source ? "A" : on ? (this.col ? "o" : "p") : "4" });
    if (on && this.col === 0) screen.sprite("screen_hand", undefined, x - 8 + (this.age % 40 < 20 ? 0 : 1), y + 17);
    if (!save) {
      screen.sprite("chip", "sleep0", x + 17, y + h - 1, { table: QUIET });
      screen.text(tr(this.copyFrom === null ? "New game" : "Empty"), x + 36, y + 9, on ? "7" : "5");
      return;
    }
    const anim = on ? "walk_down" : "idle_down";
    screen.anim("chip", anim, this.age, x + 17, y + h - 1);
    screen.text(save.name, x + 36, y + 4, on ? "p" : "7");
    screen.text(difficultyName(save.difficulty), x + 42 + textWidth(save.name), y + 4, "4");
    const hearts = save.maxLife / 2;
    for (let k = 0; k < hearts; k++) screen.sprite("screen_heart", save.life >= k * 2 + 2 ? "full" : save.life > k * 2 ? "half" : "empty", x + 38 + (k % 20) * 6, y + 21);
    VOICES.forEach((voice, k) => {
      const free = save.voices.includes(voice);
      screen.sprite(`voicelet_${voice}`, free ? (Math.floor(this.age / 24) + k) % 2 ? "idle0" : "idle1" : "off", x + w - 66 + k * 11, y + 12);
    });
    screen.text(playTimeText(save.ticks), x + w - 32, y + 15, "5", { align: "right" });
    screen.text(`${title.shares[i]}%`, x + w - 5, y + 15, title.shares[i] >= 100 ? "p" : "A", { align: "right" });
    if (!on || this.copyFrom !== null) return;
    ["screen_copy", "screen_erase"].forEach((icon, k) => {
      const chosen = this.col === k + 1;
      glassPanel(screen, x + w + 3 + k * 18, y + 4, 17, 17, { on: chosen });
      screen.sprite(icon, undefined, x + w + 11 + k * 18, y + 17);
    });
  }
}

const QUIET = LIGHTER.map((_, i) => (i ? C[i % 2 ? "2" : "3"] : 0));

const BELOW = [
  { name: "Options", scene: "options", hint: "Sound, texts, language and more." },
  { name: "Jukebox", scene: "jukebox", data: { back: true }, hint: "Listen to the songs of Arpeggia." },
  { name: "Credits", scene: "credits", data: {}, hint: "Who to blame for all this." },
];

/** A question with "No" and "Yes". */
class QuestionPage {
  constructor(title, text, yes) {
    Object.assign(this, { title, text, yes, choice: 0, below: title.page });
  }

  tick(input) {
    const { title } = this;
    if (["left", "right", "up", "down"].some((dir) => input.repeats(dir))) {
      this.choice = 1 - this.choice;
      title.sound("menu_move");
    }
    if (input.pressed.roll || (input.pressed.attack && !this.choice)) title.sound("menu_back");
    else if (input.pressed.attack) this.yes();
    else return;
    title.open(new SlotsPage(title));
  }

  draw(screen) {
    this.below?.draw(screen);
    screen.shade(0, 0, VIEW_W, VIEW_H, 2);
    const lines = wrapText(this.text, 176);
    const h = 34 + lines.length * 11, y = 112 - h / 2;
    screen.panel(58, y, 204, h);
    screen.text(lines.join("\n"), VIEW_W / 2, y + 9, "7", { align: "center" });
    ["No", "Yes"].forEach((word, i) => {
      const x = 118 + i * 84, on = this.choice === i;
      screen.text(tr(word), x, y + h - 17, on ? "p" : "4", { align: "center" });
      if (on) screen.sprite("screen_hand", undefined, x - 18, y + h - 9);
    });
  }
}

class DifficultyPage {
  constructor(title, slot, choice = 1) {
    Object.assign(this, { title, slot, choice, age: 0 });
  }

  tick(input) {
    const { title } = this;
    this.age++;
    const step = (input.repeats("down") || input.repeats("right") ? 1 : 0) - (input.repeats("up") || input.repeats("left") ? 1 : 0);
    if (step) {
      this.choice = (this.choice + step + 3) % 3;
      title.sound("menu_move");
    }
    if (input.pressed.attack) {
      title.sound("menu_ok");
      title.open(new NamePage(title, this.slot, this.choice));
    } else if (input.pressed.roll) {
      title.sound("menu_back");
      title.open(new SlotsPage(title));
    }
  }

  draw(screen) {
    screen.shade(0, 0, VIEW_W, VIEW_H, 1);
    inkText(screen, tr("How should it sound?"), VIEW_W / 2, 66, "7");
    DIFFICULTIES.forEach(({ name, icon }, i) => {
      const x = 28 + i * 90, on = i === this.choice, lift = on ? 2 : 0;
      glassPanel(screen, x, 80 - lift, 84, 40, { on });
      // One, two or three small forks, or how loud it gets
      for (let k = 0; k <= i; k++) screen.sprite("voicelet_lead", on ? `idle${(this.age >> 4) % 2}` : "off", x + 42 + (k - i / 2) * 13, 100 - lift - (on && (this.age >> 3) % 3 === k ? 2 : 0));
      screen.text(tr(name), x + 42, 106 - lift, on ? "p" : "5", { align: "center" });
    });
    glassPanel(screen, 28, 126, 264, 32);
    wrapText(tr(DIFFICULTIES[this.choice].text), 250).forEach((line, i) => screen.text(line, VIEW_W / 2, 132 + i * 11, "7", { align: "center" }));
    drawKeys(screen, this.title.game, "Choose", "Back");
  }
}

/** Remind the player of the buttons, at the bottom of a page. */
export function drawKeys(screen, game, attack, roll, y = 167) {
  inkText(screen, `{y}${buttonOf(game, "attack")}{/} ${tr(attack)}     {y}${buttonOf(game, "roll")}{/} ${tr(roll)}`, VIEW_W / 2, y, "6");
}

const CAPITALS = ["ABCDEFGHIJKLM", "NOPQRSTUVWXYZ", "ÁÉÍÓÚÑÜ'-.♪★♥"];
const SMALL = ["abcdefghijklm", "nopqrstuvwxyz", "áéíóúñü'-.♪★♥"];
const LONGEST = 8;

class NamePage {
  constructor(title, slot, difficulty) {
    Object.assign(this, { title, slot, difficulty, name: "Chip", small: true, age: 0 });
    // It starts on "Done", so that who likes "Chip" only has to press once.
    this.row = 3;
    this.col = 3;
  }

  get words() { return [this.small ? "ABC" : "abc", tr("Space"), tr("Delete"), tr("Done")]; }

  tick(input) {
    const { title } = this;
    this.age++;
    const down = (input.repeats("down") ? 1 : 0) - (input.repeats("up") ? 1 : 0);
    const right = (input.repeats("right") ? 1 : 0) - (input.repeats("left") ? 1 : 0);
    if (down) {
      const row = (this.row + down + 4) % 4;
      if (row === 3) this.col = Math.min(3, Math.floor(this.col / 3.25));
      else if (this.row === 3) this.col = Math.round(this.col * 3.25 + 1.3);
      this.row = row;
    }
    if (right) this.col = (this.col + right + (this.row === 3 ? 4 : 13)) % (this.row === 3 ? 4 : 13);
    if (down || right) title.sound("menu_move");
    if (input.pressed.menu) return this.#done();
    if (input.pressed.roll) return this.#delete(true);
    if (!input.pressed.attack) return;
    if (this.row < 3) return this.#write((this.small ? SMALL : CAPITALS)[this.row][this.col]);
    [() => this.#shift(), () => this.#write(" "), () => this.#delete(false), () => this.#done()][this.col]();
  }

  #shift() {
    this.small = !this.small;
    this.title.sound("menu_ok");
  }

  #write(letter) {
    if (this.name.length >= LONGEST || (letter === " " && !this.name)) return this.title.sound("error");
    this.name += letter;
    if (this.name.length === 1) this.small = true;
    this.title.sound("text", { pitch: 1 + this.name.length * 0.08 });
  }

  /** Roll takes the last letter away, and goes back when there is none. */
  #delete(back) {
    const { title } = this;
    title.sound("menu_back");
    if (!this.name && back) return title.open(new DifficultyPage(title, this.slot, this.difficulty));
    this.name = this.name.slice(0, -1);
    if (!this.name) this.small = false;
  }

  #done() {
    const { title } = this;
    const name = this.name.trim() || "Chip";
    title.leaveWith(() => title.game.newGame(this.slot, { name, difficulty: DIFFICULTIES[this.difficulty].id }));
  }

  draw(screen) {
    screen.shade(0, 0, VIEW_W, VIEW_H, 1);
    const left = 44;
    inkText(screen, tr("And what do friends call you?"), VIEW_W / 2, 64, "7");
    // The name on its line, next to who will carry it
    const width = Math.max(40, textWidth(this.name)), middle = VIEW_W / 2;
    screen.anim("chip", "wave", this.age, middle - 50, 96);
    screen.text(this.name, middle, 82, "p", { align: "center" });
    screen.rect(middle - width / 2 - 4, 92, width + 8, 1, "4");
    if (this.name.length < LONGEST && this.age % 40 < 24) screen.rect(middle + Math.ceil(textWidth(this.name) / 2) + 2, 82, 1, 8, "7");
    glassPanel(screen, left - 6, 97, 244, 66);
    (this.small ? SMALL : CAPITALS).forEach((letters, row) => [...letters].forEach((letter, col) => {
      const x = left + 11 + col * 17.5, y = 102 + row * 15, on = this.row === row && this.col === col;
      if (on) this.#mark(screen, x - 7, y - 3, 14, 14);
      screen.text(letter, x, y, on ? "p" : "6", { align: "center" });
    }));
    this.words.forEach((word, i) => {
      const x = left + 28 + i * 58.5, on = this.row === 3 && this.col === i;
      if (on) this.#mark(screen, x - 25, 146, 50, 14);
      screen.text(word, x, 149, on ? "p" : i === 3 ? "A" : "5", { align: "center" });
    });
    drawKeys(screen, this.title.game, "Choose", this.name ? "Delete" : "Back", 168);
  }

  #mark(screen, x, y, w, h) {
    screen.rect(x + 1, y + 1, w - 2, h - 2, "J");
    screen.frame(x, y, w, h, this.age % 30 < 15 ? "p" : "o");
  }
}
