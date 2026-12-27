// A shop. A cutscene opens it:
//
//   yield* c.scene("shop", { who: "fiddle", title: "Fiddle's", items: [
//     { item: "potion_red", price: 40, stock: 3, flag: "bought_tonic", when: "voice:bass", text: "..." },
//   ] });
//
// item is a name of data/items.js, and can have an amount, such as "drums:10" or "notes:5". stock is how
// many there are, and flag is set when the last one is sold (without a stock, there is one). Goods
// without a stock and a flag never run out. text is what the shopkeeper says about it. lines
// changes what the shopkeeper says: { hello, poor, thanks, sold, full, bye }. It ends with the list of
// what was bought.

import { VIEW_W, VIEW_H } from "../core/const.js";
import { tr } from "../core/i18n.js";
import { hasSprite, getSprite } from "../gfx/sprite.js";
import { plain, textWidth, wrapText } from "../gfx/font.js";
import { ITEMS } from "../data/items.js";
import { PEOPLE } from "../data/people.js";
import { check, give, pay, setFlag } from "../world/progress.js";
import { drawCursor, drawHints, fillText, fit, outlined, ownColours } from "../sprites/screens-play.js";
import { Scene, addScene } from "./scene.js";

const DEAR = 100; // things that cost more than this are asked for twice
const COLUMNS = 4, ROWS = 2;
const LINES = {
  hello: "Welcome, welcome! Look as long as you like. Touching costs extra.",
  poor: "Your purse is a little too quiet for that. Come back when it jingles!",
  thanks: ["Sold! A pleasure, as always.", "Good choice. I would have bought it myself.", "All yours! No refunds, only encores."],
  sold: "That was the last one. Somebody has very good taste.",
  full: "You cannot carry more of that. I am honest, sometimes.",
  sure: "That one costs a small fortune. Shall I wrap it up?",
  no: "Nothing is in stock today. That is also a kind of calm.",
};
const OWN_LINES = {
  fiddle: { hello: "Fiddle's! Anything for sale. If you do not see it, I have not found it yet." },
  anvil: { hello: "Hm. Everything here was hot once. Mind your tail.", thanks: ["Hm! It will last.", "Good. Use it well."], poor: "Metal is not cheap. Come back with more notes." },
  morwenna: { hello: "Do not sniff the jars, dear. Some of them sniff back.", thanks: ["Drink it before it wakes up.", "A fine choice. The other one bites."] },
  brine: { hello: "Fresh from the sea! Some of it is still a bit angry.", poor: "Not enough notes, sailor. The tide comes in again tomorrow." },
  qanun: { hello: "Sit in the shade, friend. A good price needs time.", thanks: ["May it sing for you.", "The desert wind will envy you."] },
};

class ShopScene extends Scene {
  enter() {
    this.transparent = true;
    this.world = this.data.world ?? this.game.world;
    this.state = this.world.state;
    this.who = this.data.who ?? "fiddle";
    this.person = PEOPLE[this.who] ?? { name: this.who, voice: 1 };
    this.lines = { ...LINES, ...OWN_LINES[this.who], ...this.data.lines };
    this.goods = (this.data.items ?? []).filter(({ when }) => check(this.world, when));
    this.at = 0;
    this.top = 0;
    this.age = 0;
    this.shown = this.state.notes; // the number runs after the real one
    this.bought = [];
    this.asking = null; // { choice } while the player has to say yes or no
    this.flying = null; // what goes from the shelf to the bag
    this.greeting = true;
    this.speak(this.goods.length ? this.lines.hello : this.lines.no, "happy");
  }

  speak(text, mood = "calm") {
    if (Array.isArray(text)) text = text[this.age % text.length];
    this.speech = { text: fillText(this.game, text, "y"), mood, age: 0 };
  }

  /** The flag that says that a good is sold out. */
  #flagOf(good) {
    return good.flag ?? (good.stock ? `sold:${this.who}:${good.item}` : null);
  }

  #left(good) {
    const flag = this.#flagOf(good);
    if (!flag) return Infinity;
    if (this.state.flags[flag]) return 0;
    return (good.stock ?? 1) - (this.state.flags[`${flag}:count`] ?? 0);
  }

  /** Whether the player already has something that exists only once. */
  #owned(good) {
    const { state } = this, [id, amount] = good.item.split(":"), item = ITEMS[id];
    switch (item.kind) {
      case "tool": return state.tools.includes(id);
      case "gear": return Boolean(state.gear[id]);
      case "fork": return state.fork >= item.level;
      case "scarf": return state.scarf >= item.level;
      case "charm": return state.charms.includes(item.charm);
      case "melody": return state.melodies.includes(item.melody);
      case "record": return state.records.includes(amount ?? item.record);
      case "slot": return state.charmSlots >= 4;
      default: return false;
    }
  }

  soldOut(good) {
    return this.#left(good) <= 0 || this.#owned(good);
  }

  #full(good) {
    const { state } = this, { kind } = ITEMS[good.item.split(":")[0]];
    if (kind === "life") return state.life >= state.maxLife;
    if (kind === "drums") return state.drums >= state.maxDrums;
    return false;
  }

  tick(input) {
    this.age++;
    const { speech } = this;
    speech.age++;
    const length = plain(speech.text).length;
    if (speech.age < length * 0.9 && speech.age % 5 === 0) this.sound("text", { pitch: this.person.voice, volume: 0.4 });
    if (this.shown !== this.state.notes) {
      const gap = this.state.notes - this.shown;
      this.shown += Math.sign(gap) * Math.max(1, Math.floor(Math.abs(gap) / 8));
    }
    if (this.flying && ++this.flying.ticks > 34) this.flying = null;
    if (this.asking) return this.#ask(input);
    if (input.pressed.roll || input.pressed.menu) {
      this.sound("menu_back");
      return this.close(this.bought);
    }
    if (!this.goods.length) return;
    this.#move(input);
    if (input.pressed.attack && this.age > 8) this.#want(this.goods[this.at]);
  }

  #move(input) {
    const { goods } = this;
    let next = this.at;
    if (input.repeats("left")) next--;
    if (input.repeats("right")) next++;
    if (input.repeats("up")) next -= COLUMNS;
    if (input.repeats("down")) next = next + COLUMNS < goods.length ? next + COLUMNS : Math.floor(next / COLUMNS) < Math.floor((goods.length - 1) / COLUMNS) ? goods.length - 1 : next;
    if (next === this.at || next < 0 || next >= goods.length) return;
    this.at = next;
    this.top = Math.max(0, Math.min(this.top, Math.floor(next / COLUMNS)), Math.floor(next / COLUMNS) - ROWS + 1);
    this.sound("menu_move");
    this.#describe();
  }

  #describe() {
    const good = this.goods[this.at];
    this.greeting = false;
    if (this.soldOut(good)) return this.speak(this.lines.sold, "happy");
    this.speak(good.text ?? ITEMS[good.item.split(":")[0]].text, "calm");
  }

  #want(good) {
    if (this.greeting) this.greeting = false;
    if (this.soldOut(good)) {
      this.sound("error");
      return this.speak(this.lines.sold, "calm");
    }
    if (good.item.startsWith("drums") && !this.state.tools.includes("drum")) {
      this.sound("error");
      return this.speak("Small drums without a big one? You would only have a snack.", "happy");
    }
    if (this.#full(good)) {
      this.sound("error");
      return this.speak(this.lines.full, "happy");
    }
    if (this.state.notes < good.price) {
      this.sound("error");
      this.shake = this.age;
      return this.speak(this.lines.poor, "sad");
    }
    if (good.price <= DEAR) return this.#buy(good);
    this.asking = { good, choice: 0 };
    this.sound("menu_ok");
    this.speak(this.lines.sure, "calm");
  }

  #ask(input) {
    const { asking } = this;
    if (["up", "down", "left", "right"].some((dir) => input.pressed[dir])) {
      asking.choice = 1 - asking.choice;
      this.sound("menu_move");
    }
    const no = input.pressed.roll || input.pressed.menu;
    if (!no && !input.pressed.attack) return;
    this.asking = null;
    if (!no && asking.choice === 0) return this.#buy(asking.good);
    this.sound("menu_back");
    this.#describe();
  }

  #buy(good) {
    const { world, state } = this;
    if (!pay(world, good.price)) return;
    give(world, good.item);
    this.bought.push(good.item);
    const flag = this.#flagOf(good);
    if (flag) {
      state.flags[`${flag}:count`] = (state.flags[`${flag}:count`] ?? 0) + 1;
      if (state.flags[`${flag}:count`] >= (good.stock ?? 1)) setFlag(world, flag);
    }
    const { kind } = ITEMS[good.item.split(":")[0]];
    this.sound("note5");
    if (kind === "life") this.sound("heart");
    else if (!["drums", "notes"].includes(kind)) this.game.audio.jingle(["piece", "heart"].includes(kind) ? "j_heart" : "j_item");
    this.flying = { item: good.item, at: this.at, ticks: 0 };
    this.speak(this.lines.thanks, "happy");
  }

  // Drawing

  #place(i) {
    return { x: 98 + (i % COLUMNS) * 54, y: 30 + (Math.floor(i / COLUMNS) - this.top) * 47 };
  }

  draw(screen) {
    ownColours(screen);
    screen.shade(0, 0, VIEW_W, VIEW_H, 3);
    this.#drawRoom(screen);
    this.#drawKeeper(screen);
    this.#drawGoods(screen);
    this.#drawSpeech(screen);
    if (this.flying) {
      const t = this.flying.ticks / 34, from = this.#place(this.flying.at);
      const x = from.x + 16 + (30 - from.x - 16) * t, y = from.y + 22 + (112 - from.y - 22) * t - Math.sin(t * Math.PI) * 34;
      screen.sprite(ITEMS[this.flying.item.split(":")[0]].icon, undefined, x, y, { angle: t });
    }
  }

  #drawRoom(screen) {
    // A wall of planks, two shelves, and an awning over all of it.
    for (let y = 0; y < 124; y++) screen.rect(0, y, VIEW_W, 1, y % 12 === 11 ? "a" : "b");
    for (let y = 0; y < 124; y += 12) for (let x = (y * 7) % 60; x < VIEW_W; x += 60) screen.rect(x, y, 1, 11, "a");
    for (let row = 0; row < ROWS; row++) {
      const y = 60 + row * 47;
      screen.rect(88, y, 226, 4, "e");
      screen.rect(88, y, 226, 1, "f");
      screen.rect(88, y + 4, 226, 1, "c");
      screen.shade(88, y + 5, 226, 3, 1);
      for (const x of [98, 296]) screen.rect(x, y + 5, 5, 5, "c");
    }
    for (let x = 0; x < VIEW_W; x += 32) screen.sprite("shop_awning", undefined, x + 16, 17);
    screen.shade(0, 17, VIEW_W, 3, 1);
    const title = tr(this.data.title ?? "Shop"), w = Math.max(70, textWidth(title) + 24);
    screen.rect(202 - w / 2 + 6, 0, 1, 4, "7");
    screen.rect(202 + w / 2 - 7, 0, 1, 4, "7");
    screen.panel(Math.round(202 - w / 2), 3, w, 17, { fill: "c", border: "a", inner: "e" });
    screen.text(title, 202, 8, "g", { align: "center", shadow: "a" });
  }

  #drawKeeper(screen) {
    const { speech, person } = this;
    const x = 8, y = 22, talking = speech.age < plain(speech.text).length * 0.9 && this.age % 12 < 6;
    const face = `face_${person.face ?? this.who}`;
    screen.panel(x, y, 70, 70, { fill: "a", border: "e", inner: "c" });
    screen.setClip(x + 3, y + 3, 64, 64);
    if (hasSprite(face)) {
      const mood = speech.mood in getSprite(face).frames ? speech.mood : undefined;
      screen.sprite(face, mood, x + 35, y + 51 - (talking ? 2 : 0), { scale: 2 });
    } else if (hasSprite(this.who)) {
      screen.anim(this.who, "idle_down", this.age, x + 35, y + 50 - (talking ? 2 : 0), { scale: 3 });
    }
    screen.resetClip();
    const jolt = this.shake && this.age - this.shake < 24 ? Math.round(Math.sin(this.age * 1.4) * 2) : 0;
    screen.panel(x + jolt, y + 73, 70, 23, { inner: null });
    screen.sprite("pickup_note5", undefined, x + 13 + jolt, y + 92);
    screen.text(String(this.shown), x + 24 + jolt, y + 81, this.shown > this.state.notes ? "k" : "7");
    this.#drawOwn(screen, x + jolt, y + 73);
  }

  /** What the player already has of the chosen thing. */
  #drawOwn(screen, x, y) {
    const { state } = this, good = this.goods[this.at];
    if (!good) return;
    const id = good.item.split(":")[0], { kind, icon } = ITEMS[id];
    const own = kind === "life" ? state.life / 2 : kind === "drums" ? state.drums : kind === "piece" ? state.pieces : kind === "thing" ? state.items[id] ?? 0 : null;
    if (own === null || (kind === "drums" && !state.tools.includes("drum"))) return;
    if (kind === "life") screen.sprite("hud_heart", "full", x + 48, y + 16);
    else if (kind === "drums") screen.sprite("hud_drum", undefined, x + 48, y + 15);
    else screen.sprite(icon, undefined, x + 49, y + 19);
    outlined(screen, String(own), x + 66, y + 8, "7", "0", { align: "right" });
  }

  #drawGoods(screen) {
    const { goods, age } = this;
    goods.forEach((good, i) => {
      const row = Math.floor(i / COLUMNS) - this.top;
      if (row < 0 || row >= ROWS) return;
      const { x, y } = this.#place(i), chosen = i === this.at, [id, amount] = good.item.split(":"), item = ITEMS[id];
      const sold = this.soldOut(good), poor = this.state.notes < good.price;
      const hop = chosen && !sold ? Math.round(Math.abs(Math.sin(age * 0.09)) * 3) : 0;
      if (!sold) {
        screen.shadow(x + 16, y + 29, 7, 2);
        if (chosen) for (let s = 0; s < 6; s++) {
          const turn = age * 0.02 + s * 1.047;
          screen.line(x + 16 + Math.cos(turn) * 11, y + 19 + Math.sin(turn) * 9, x + 16 + Math.cos(turn) * 15, y + 19 + Math.sin(turn) * 12, "e");
        }
        screen.sprite(item.icon, undefined, x + 16, y + 30 - hop);
        const count = this.#left(good);
        if (Number(amount) > 1) outlined(screen, `x${amount}`, x + 33, y + 21, "7", "0", { align: "right" });
        else if (count > 1 && count < Infinity) for (let k = 0; k < Math.min(5, count); k++) screen.rect(x + 28, y + 27 - k * 3, 3, 2, "p");
        // The price tag hangs from the shelf.
        const w = textWidth(String(good.price)) + 14, left = Math.round(x + 16 - w / 2);
        screen.rect(left, y + 32, w, 11, "a");
        screen.rect(left + 1, y + 32, w - 2, 10, poor ? "8" : "g");
        screen.sprite("hud_note", undefined, left + 6, y + 41);
        screen.text(String(good.price), left + 11, y + 34, poor ? "i" : "a");
      } else {
        screen.sprite("sold_stamp", undefined, x + 16, y + 23);
      }
      if (chosen) drawCursor(screen, x + 2, y + 6, 29, 37, age);
    });
    if (this.top > 0) outlined(screen, "↑", 306, 32, "p");
    if ((this.top + ROWS) * COLUMNS < goods.length) outlined(screen, "↓", 306, 112, "p");
  }

  #drawSpeech(screen) {
    const x = 6, y = 127, good = this.goods[this.at];
    screen.rect(0, 124, VIEW_W, 56, "c");
    screen.rect(0, 124, VIEW_W, 1, "f");
    screen.rect(0, 125, VIEW_W, 1, "e");
    screen.panel(x, y, 308, 50);
    const { speech } = this;
    let line = y + 7;
    if (good && !this.greeting) {
      const [id, amount] = good.item.split(":");
      const name = `${tr(ITEMS[id].name)}${Number(amount) > 1 ? ` x${amount}` : ""}`;
      screen.text(fit(name, 170), x + 9, line, "p");
    } else {
      screen.text(tr(this.person.name), x + 9, line, "p");
    }
    line += 14;
    screen.text(wrapText(speech.text, 288).slice(0, 2).join("\n"), x + 9, line, "7", { max: speech.age * 1.6 });
    if (this.asking) {
      const w = 78, left = VIEW_W - w - 8, top = y - 38;
      screen.panel(left, top, w, 36);
      [tr("Yes, please"), tr("Not today")].forEach((text, i) => {
        const on = i === this.asking.choice;
        if (on) screen.text("→", left + 7, top + 7 + i * 13, "p");
        screen.text(text, left + 17, top + 7 + i * 13, on ? "7" : "5");
      });
    } else {
      drawHints(screen, this.game, x + 299, y + 7, [...(good && !this.soldOut(good) ? [["attack", "Buy"]] : []), ["roll", "Leave"]], { ink: "5" });
    }
  }
}
addScene("shop", ShopScene);
