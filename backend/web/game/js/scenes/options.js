// The options, on top of the title or of the game, and the screen that measures how late the sound is.

import { VIEW_W, VIEW_H, clamp } from "../core/const.js";
import { SLOTS } from "../core/save.js";
import { listLanguages, tr } from "../core/i18n.js";
import { percent } from "../core/percent.js";
import { textWidth, wrapText } from "../gfx/font.js";
import { animFrame, getFrame } from "../gfx/sprite.js";
import { Scene, addScene } from "./scene.js";
import { buttonOf, drawKeys, inkText, playTimeText } from "./title.js";

const SPEEDS = [[0.6, "Slow"], [1, "Normal"], [1.8, "Fast"], [50, "At once"]];

/** The place in a list of the number that is closest to a value. */
const closest = (list, value) => list.reduce((best, one, i) => (Math.abs(one - value) < Math.abs(list[best] - value) ? i : best), 0);

const volume = (key, name, hint) => ({
  name, hint, sound: null,
  bar: ({ settings }) => settings[key],
  turn(scene, step) {
    const { settings } = scene.game;
    settings[key] = clamp(Math.round(settings[key] * 10 + step) / 10, 0, 1);
    scene.sound(key === "sound" ? "note5" : "menu_move");
  },
});
const toggle = (key, name, hint) => ({
  name, hint,
  value: ({ settings }) => (settings[key] ? "On" : "Off"), on: ({ settings }) => settings[key],
  turn({ game: { settings } }) { settings[key] = !settings[key]; },
  press(scene) { this.turn(scene); },
});

/** Every row: name, hint, bar or value (what it shows), turn (left and right) and press. */
const ROWS = [
  volume("music", "Music", "How loud the music is."),
  volume("sound", "Sounds", "How loud everything else is."),
  {
    name: "Texts", hint: "How fast people talk.",
    value: ({ settings }) => SPEEDS[closest(SPEEDS.map(([speed]) => speed), settings.speed)][1],
    turn({ game: { settings } }, step) {
      const at = closest(SPEEDS.map(([speed]) => speed), settings.speed);
      settings.speed = SPEEDS[(at + step + SPEEDS.length) % SPEEDS.length][0];
    },
    press(scene) { this.turn(scene, 1); },
  },
  {
    name: "Language", hint: "The language of all the texts.",
    value: ({ settings }) => (listLanguages().find(({ id }) => id === (settings.language ?? "en")) ?? listLanguages()[0]).name,
    turn({ game: { settings } }, step) {
      const ids = listLanguages().map(({ id }) => id);
      settings.language = ids[(ids.indexOf(settings.language ?? "en") + step + ids.length) % ids.length];
    },
    press(scene) { this.turn(scene, 1); },
  },
  toggle("beat", "Beat meter", "The notes at the top that show when to hit."),
  toggle("shake", "Screen shake", "The picture shakes when something big happens."),
  toggle("flashes", "Flashes", "Turn them off if bright light bothers you."),
  toggle("scanlines", "Scan lines", "Like an old television, without its weight."),
  {
    name: "Tune the beat", hint: "For slow speakers: teach the game when you hear it.",
    value: ({ settings }) => `${settings.latency} ms`,
    press(scene) { scene.game.openScene("calibrate"); },
  },
  {
    name: "Save as a code", hint: "Take a saved game to another computer.", more: true,
    press(scene) { scene.page = new CodePage(scene, "export"); },
  },
  {
    name: "Load a code", hint: "Bring a saved game from another computer.", more: true,
    off: ({ world }) => (world ? "Only from the title screen." : null),
    press(scene) { scene.page = new CodePage(scene, "import"); },
  },
  { name: "Back", hint: "Everything is saved by itself.", back: true, press(scene) { scene.close(); } },
];

const BOX = { x: 40, y: 3, w: 240, h: 174 };
const STEP = 12, FIRST = 21;

class OptionsScene extends Scene {
  enter() {
    this.transparent = true;
    this.row = 0;
    this.age = 0;
    this.page = null; // the page of codes
  }

  tick(input) {
    this.age++;
    if (this.page) return this.page.tick(input);
    const row = ROWS[this.row];
    const down = (input.repeats("down") ? 1 : 0) - (input.repeats("up") ? 1 : 0);
    const right = (input.repeats("right") ? 1 : 0) - (input.repeats("left") ? 1 : 0);
    if (down) {
      this.row = (this.row + down + ROWS.length) % ROWS.length;
      this.sound("menu_move");
    } else if (right && row.turn) {
      row.turn(this, right);
      this.#changed(row);
    } else if (input.pressed.attack && row.press) {
      if (row.off?.(this.game)) return this.sound("error");
      if (!row.turn) this.sound(row.back ? "menu_back" : "menu_ok");
      row.press(this);
      if (row.turn) this.#changed(row);
    } else if (input.pressed.roll || input.pressed.menu) {
      this.sound("menu_back");
      this.close();
    }
  }

  #changed(row) {
    this.game.saveSettings();
    if (row.sound !== null) this.sound("menu_move");
  }

  draw(screen) {
    const { game } = this;
    screen.lit = false;
    screen.shade(0, 0, VIEW_W, VIEW_H, 2);
    const { x, y, w, h } = BOX;
    screen.panel(x, y, w, h, { fill: "1", border: "6", inner: null });
    screen.rect(x + 1, y + 4, w - 2, 13, "J");
    screen.text(tr(this.page ? this.page.title : "Options"), VIEW_W / 2, y + 7, "p", { align: "center" });
    for (const side of [-1, 1]) screen.anim("music_note", "a", 0, VIEW_W / 2 + side * 50, y + 16 - ((this.age >> 4) & 1), { flipX: side < 0 });
    if (this.page) return this.page.draw(screen);
    ROWS.forEach((row, i) => {
      const on = i === this.row, top = y + FIRST + i * STEP, off = row.off?.(game);
      if (on) screen.rect(x + 5, top - 3, w - 10, STEP, "C");
      if (on) screen.sprite("screen_hand", undefined, x + 6 + ((this.age >> 4) & 1), top + 7);
      const ink = off ? "3" : on ? "p" : "6";
      if (row.back) return screen.text(tr(row.name), VIEW_W / 2, top, ink, { align: "center" });
      screen.text(tr(row.name), x + 16, top, ink);
      const right = x + w - 12;
      if (row.bar) {
        const level = Math.round(row.bar(game) * 10);
        for (let k = 0; k < 10; k++) screen.rect(right - 78 + k * 7, top + 6 - Math.floor(k / 2), 5, 1 + Math.floor(k / 2), k < level ? (k > 7 ? "o" : "v") : "3");
        screen.text(String(level), right, top, ink, { align: "right" });
      } else if (row.more) {
        screen.text("→", right, top, ink, { align: "right" });
      } else {
        const text = tr(row.value(game)), wide = textWidth(text);
        const colour = off ? "3" : row.on ? (row.on(game) ? "v" : "4") : on ? "7" : "5";
        screen.text(text, right - 40, top, colour, { align: "center" });
        if (on && row.turn) {
          const reach = Math.max(18, wide / 2 + 4) + ((this.age >> 4) & 1);
          screen.text("←", right - 40 - reach, top, "p", { align: "right" });
          screen.text("→", right - 40 + reach, top, "p");
        }
      }
    });
    const row = ROWS[this.row];
    screen.rect(x + 20, y + h - 13, w - 40, 1, "2");
    screen.text(tr(row.off?.(game) ?? row.hint), VIEW_W / 2, y + h - 10, "4", { align: "center" });
  }
}
addScene("options", OptionsScene);

/**
 * Show a saved game as a code, or read one. The code goes through game.prompt, if there is one:
 * game.prompt({ title, text, value, readOnly }) shows a box with text that can be copied or
 * written, and returns the text, null, or a promise of it. Without it, the box of the browser does.
 */
class CodePage {
  constructor(scene, way) {
    this.scene = scene;
    this.way = way;
    this.title = way === "export" ? "Save as a code" : "Load a code";
    this.message = null;
    this.row = 0;
    this.waiting = false;
    this.#read();
  }

  #read() {
    const { store } = this.scene.game;
    this.saves = Array.from({ length: SLOTS }, (_, slot) => store.load(slot));
  }

  tick(input) {
    const { scene } = this;
    if (this.waiting) return;
    const down = (input.repeats("down") ? 1 : 0) - (input.repeats("up") ? 1 : 0);
    if (down) {
      this.row = (this.row + down + SLOTS) % SLOTS;
      this.message = null;
      this.sure = false;
      scene.sound("menu_move");
    }
    if (input.pressed.roll || input.pressed.menu) {
      scene.sound("menu_back");
      scene.page = null;
    } else if (input.pressed.attack) this.#choose();
  }

  #choose() {
    const { scene, row } = this;
    const save = this.saves[row];
    if (this.way === "export") {
      if (!save) return this.#say("There is nothing here yet.", "error");
      const code = scene.game.store.exportCode(row);
      return this.#ask({ text: "Copy this code and keep it somewhere safe:", value: code, readOnly: true }, () => this.#say("Keep it safe. It is a whole adventure!", "chest"));
    }
    if (save && !this.sure) {
      this.sure = true;
      return this.#say("This game will be written over. Press again if you are sure.", "error");
    }
    this.sure = false;
    this.#ask({ text: "Paste the code of your saved game:", value: "", readOnly: false }, (code) => {
      if (!code) return this.#say("No code, no change.", "menu_back");
      const good = scene.game.store.importCode(row, code);
      this.#read();
      this.#say(good ? "Welcome back! Your adventure is here." : "Hmm. That is not a code that we know.", good ? "chest" : "error");
    });
  }

  async #ask(question, then) {
    const { game } = this.scene;
    const box = game.prompt ?? (typeof globalThis.prompt === "function" ? ({ text, value }) => globalThis.prompt(text, value) : null);
    if (!box) return this.#say("There is no place to write here.", "error");
    this.waiting = true;
    game.input.releaseAll();
    let answer = null;
    try {
      answer = await box({ title: tr(this.title), ...question, text: tr(question.text) });
    } catch {
      // Closed without an answer
    }
    this.waiting = false;
    game.input.releaseAll();
    game.input.flush();
    then(answer);
  }

  #say(text, sound) {
    this.message = text;
    this.scene.sound(sound);
  }

  draw(screen) {
    const { x, y, w } = BOX;
    screen.text(tr(this.way === "export" ? "Which game?" : "Where should it go?"), VIEW_W / 2, y + 26, "7", { align: "center" });
    this.saves.forEach((save, i) => {
      const top = y + 42 + i * 24, on = i === this.row;
      screen.panel(x + 14, top, w - 28, 20, { fill: on ? "C" : "1", border: on ? "p" : "3", inner: null });
      if (save) {
        screen.anim("chip", on ? "walk_down" : "idle_down", this.scene.age, x + 30, top + 20);
        screen.text(save.name, x + 46, top + 6, on ? "p" : "6");
        screen.text(`${playTimeText(save.ticks)}   ${percent(save)}%`, x + w - 22, top + 6, "5", { align: "right" });
      } else screen.text(tr("Empty"), x + 46, top + 6, "3");
    });
    if (this.message) screen.text(wrapText(tr(this.message), w - 30).join("\n"), VIEW_W / 2, y + 120, "A", { align: "center" });
    drawKeys(screen, this.scene.game, "Choose", "Back", y + 158);
  }
}

// How late the sound is

const PRESSES = 8, FIRST_CLICKS = 4;

/** The average without the two that are furthest away. Offsets are in milliseconds. */
export function averageOffset(offsets) {
  const middle = [...offsets].sort((a, b) => a - b)[offsets.length >> 1];
  const kept = [...offsets].sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle)).slice(0, Math.max(1, offsets.length - 2));
  return Math.round(kept.reduce((sum, value) => sum + value, 0) / kept.length);
}

class CalibrateScene extends Scene {
  enter() {
    const { audio } = this.game;
    this.before = this.game.settings.latency;
    audio.latency = 0; // the clicks are measured as they are
    audio.duck(0.25);
    audio.muffle(false);
    this.age = 0;
    this.#start();
  }

  leave() {
    this.game.audio.duck(1);
    this.game.saveSettings();
  }

  #start() {
    this.offsets = [];
    this.clicks = 0;
    this.pressAge = 99;
    this.result = null;
    this.choice = 0;
    this.last = this.game.audio.beat().count;
  }

  tick(input) {
    this.age++;
    this.pressAge++;
    if (this.result) return this.#tickResult(input);
    const beat = this.game.audio.beat();
    if (beat.count !== this.last) {
      this.last = beat.count;
      this.clicks++;
      this.sound("drum_tick", { pitch: beat.count % 4 ? 1 : 1.5 });
    }
    if (input.pressed.roll || input.pressed.menu) {
      this.sound("menu_back");
      return this.close();
    }
    if (!input.pressed.attack || this.clicks < 1) return;
    // Sound can be a lot late, but nobody hears it before it plays, so most of the beat is for late.
    const late = ((beat.phase + 0.25) % 1) - 0.25;
    this.offsets.push((late * 60000) / beat.tempo);
    this.pressAge = 0;
    if (this.offsets.length < PRESSES) return;
    const average = averageOffset(this.offsets);
    const spread = Math.sqrt(this.offsets.reduce((sum, one) => sum + (one - average) ** 2, 0) / PRESSES);
    this.result = { late: clamp(average, -60, 350), wild: spread > 95 };
    this.game.settings.latency = this.result.late;
    this.sound(this.result.wild ? "miss" : "perfect");
  }

  #tickResult(input) {
    const step = (input.repeats("right") || input.repeats("down") ? 1 : 0) - (input.repeats("left") || input.repeats("up") ? 1 : 0);
    if (step) {
      this.choice = (this.choice + step + 3) % 3;
      this.sound("menu_move");
    }
    if (input.pressed.roll) this.choice = 0;
    else if (!input.pressed.attack) return;
    this.sound("menu_ok");
    if (this.choice === 1) return this.#start();
    if (this.choice === 2) this.game.settings.latency = 0;
    this.close();
  }

  draw(screen) {
    screen.clear("C");
    screen.tint = [1, 1, 1];
    // Rings that grow from each press, and not from the beat: eyes must not help here.
    for (let k = 0; k < 9; k++) screen.circle(VIEW_W / 2, 84, 24 + k * 20, k % 2 ? "D" : "1");
    if (this.pressAge < 26) for (const extra of [0, 4]) screen.circle(VIEW_W / 2, 84, 20 + this.pressAge * 3 + extra, "p");
    inkText(screen, tr("Tune the beat"), VIEW_W / 2, 10, "p");
    const lines = this.result
      ? [tr(this.result.wild ? "That was... jazz. But we can work with it." : "Lovely. You have a clock inside.")]
      : wrapText(tr("Listen, and press {attack} with each click. You can close your eyes.", { attack: buttonOf(this.game, "attack") }), 260);
    lines.forEach((line, i) => inkText(screen, line, VIEW_W / 2, 26 + i * 11, "7"));
    const talking = this.result ? "talk" : "idle";
    screen.turned(tickPicture(talking, this.age), VIEW_W / 2, 82 + (this.pressAge < 8 ? 2 : 0), { scale: 3 });
    for (let i = 0; i < PRESSES; i++) {
      const x = VIEW_W / 2 + (i - (PRESSES - 1) / 2) * 16, done = i < this.offsets.length;
      screen.disc(x, 122, 5, "0");
      screen.disc(x, 122, 4, done ? "o" : "2");
      if (done) screen.disc(x - 1, 121, 1, "q");
    }
    if (!this.result) {
      inkText(screen, this.clicks < FIRST_CLICKS && !this.offsets.length ? tr("Get ready...") : tr("Now it is {count} ms", { count: this.before }), VIEW_W / 2, 138, "5");
      return inkText(screen, `{y}${buttonOf(this.game, "roll")}{/} ${tr("Back")}`, VIEW_W / 2, 164, "6");
    }
    const { late } = this.result;
    inkText(screen, late > 8 ? tr("You hear the music {count} ms late. Tick will wait for it.", { count: late })
      : late < -8 ? tr("You press {count} ms early. Tick will hurry up.", { count: -late }) : tr("Your sound is right on time."), VIEW_W / 2, 136, "A");
    ["Good", "Again", "Set to 0"].forEach((word, i) => {
      const x = VIEW_W / 2 + (i - 1) * 76, on = this.choice === i;
      screen.panel(x - 34, 153, 68, 17, { fill: on ? "J" : "1", border: on ? "p" : "4", inner: null });
      screen.text(tr(word), x, 158, on ? "p" : "6", { align: "center" });
    });
  }
}
addScene("calibrate", CalibrateScene);

const tickPicture = (anim, age) => getFrame("tick", animFrame("tick", anim, age));
