// The credits: Chip walks through all the lands, and more and more friends walk behind them.

import { VIEW_W, VIEW_H, clamp } from "../core/const.js";
import { percent } from "../core/percent.js";
import { hash2 } from "../core/rng.js";
import { tr } from "../core/i18n.js";
import { SPACE, glyph, textWidth } from "../gfx/font.js";
import { Painter } from "../gfx/image.js";
import { getFrame, hasAnim, hasSprite } from "../gfx/sprite.js";
import { gradient, hill, lazy, logoLetter, moon } from "../sprites/screens.js";
import { Scene, addScene } from "./scene.js";
import { buttonOf, drawLogo, inkText, playTimeText } from "./title.js";

/**
 * What the credits say. Each section has a title and lines. A line is a text, or a pair:
 * [name, what they do]. when: a flag of the game. Without it, the name shows as "? ? ?".
 */
export const SECTIONS = [
  { logo: true },
  { title: "Game wished for by", lines: ["José Ángel"], big: true },
  { title: "Music", lines: ["Composed by the generator", "of this project,", "one note at a time"] },
  { title: "Pictures", lines: ["Written as text,", "one letter for each pixel"] },
  {
    title: "The heroes",
    lines: [["{name}", "hums"], ["Tick", "counts, and complains"]],
  },
  {
    title: "The people of Arpeggia",
    lines: [
      ["Granny Viola", "keeper of the bell"], ["Mayor Basso", "speeches"], ["Poppy", "future hero"], ["Fiddle", "sells anything"],
      ["Old Reed", "fish, and patience"], ["Captain Brine", "waves"], ["Morwenna", "soup and spells"], ["Professor Cog", "things that turn"],
      ["Sister Celesta", "candles"], ["Qanun", "the way through the sand"], ["Anvil", "the loud part"], ["Syncope", "borrowed your notes"],
    ],
  },
  {
    title: "The guardians, free again",
    lines: [
      ["Grumbole", "roots and strings", "boss:grumbole"], ["Timpanoak", "kettledrum", "boss:timpanoak"], ["Harmonia", "three voices", "boss:harmonia"],
      ["Choir of the Aurora", "light", "boss:aurora"], ["Repeato", "the same as above", "boss:repeato"], ["Fortissimo", "roar", "boss:fortissimo"],
    ],
  },
  {
    title: "Conducted by",
    lines: [["Maestro Fermata", "and he let go", "won"], ["Aria", "the first note", "won"]],
  },
  {
    title: "Stunts",
    lines: ["The Mumbles", "They do not get hurt.", "They get a day off."],
  },
  {
    title: "In numbers",
    lines: [["62", "colours"], ["57,600", "pixels"], ["6", "Voices"], ["30", "crickets, all of them loud"], ["1", "squirrel"]],
  },
  { title: "Thank you", lines: ["to everybody who hums", "while they wash the dishes,", "and to you, {name},", "for playing until the last bar."] },
  { title: "", lines: ["A song that ends", "can start again."] },
];

/**
 * The lands on the way. sky goes from top to bottom, and far and ground from their edge down.
 * props stand by the road, as [sprite, place from 0 to 1], people join the walk.
 */
const LANDS = [
  { sky: "EFFGGHg", far: "vuutt", ground: "wvuutts", props: [["house_a", 0.2], ["flowerbed", 0.42], ["belltower", 0.62], ["haystack", 0.88]], people: ["viola", "poppy"], bits: "kpM" },
  { sky: "yyzzAAB", far: "tsssr", ground: "uttssrr", props: [["giant_mushroom", 0.1], ["hut_mushroom", 0.36], ["fallen_log", 0.62], ["giant_mushroom", 0.86]], people: ["fiddle"], bits: "PQL", falls: "u" },
  { sky: "EFFGGHH", far: "zzyyx", ground: "g99888e", props: [["hut_beach", 0.16], ["barrels", 0.36], ["harbour_house", 0.6], ["anchor", 0.84]], people: ["reed", "brine"], bits: "7Q9" },
  { sky: "IJWXXYZ", far: "WWrrr", ground: "YXXWWWr", props: [["crooked_grave", 0.12], ["witch_hut", 0.42], ["dead_boat", 0.8]], people: ["morwenna"], bits: "LKv", falls: "v" },
  { sky: "DEEFGHg", far: "3DDDC", ground: "7665544", props: [["city_house_a", 0.14], ["lamp_post", 0.3], ["cafe_table", 0.42], ["city_house_c", 0.62], ["lamp_post", 0.82]], people: ["basso"], bits: "554" },
  { sky: "EFFGHHq", far: "ZYYut", ground: "Zwvvutt", props: [["menhir_a", 0.1], ["windmill", 0.36], ["menhir_b", 0.62], ["haystack", 0.84]], people: ["cog"], bits: "7pw" },
  { sky: "DEFFGHH", far: "HGGFF", ground: "77HHGGF", props: [["snowman", 0.12], ["cabin_snow", 0.36], ["igloo", 0.72]], people: ["celesta"], bits: "HGG", falls: "7" },
  { sky: "Eonppqg", far: "nnmmm", ground: "gf9e88d", props: [["obelisk", 0.1], ["tent_a", 0.34], ["ruin_arch", 0.62], ["oasis_stall", 0.86]], people: ["qanun"], bits: "9ge" },
  { sky: "0hhiimn", far: "10a00", ground: "4332211", props: [["chimney_stack", 0.12], ["forge_house", 0.42], ["slag_heap", 0.8]], people: ["anvil", "syncope"], bits: "nk3", falls: "o" },
  { sky: "0CCDDJKK", far: "sssrr", ground: "vuttssr", props: [["flowerbed", 0.12], ["lamp_post", 0.3], ["everchime", 0.76], ["lamp_post", 0.94]], people: ["fermata"], bits: "pMk", night: true },
];

const ROAD = 158; // where feet touch the ground
const SCROLL = 0.32; // pixels of text per tick
const WALK = 0.75; // pixels of road per tick
const TEXT_LINE = 12;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** A text twice as large, in gold. */
function bigText(screen, text, x, y) {
  let at = Math.round(x - textWidth(text));
  const dots = [];
  for (const letter of text) {
    if (letter !== " ") for (const [px, py] of glyph(letter).points) dots.push([at + px * 2, y + py * 2, "qqpppoonn"[clamp(py + 1, 0, 8)]]);
    at += ((letter === " " ? SPACE : glyph(letter).w) + 1) * 2;
  }
  for (const [px, py] of dots) screen.rect(px - 1, py - 1, 4, 5, "0");
  for (const [px, py, colour] of dots) screen.rect(px, py, 2, 2, colour);
}

const skyOf = lazy((i) => gradient(new Painter(VIEW_W, 150), 0, 0, VIEW_W, 150, LANDS[i].sky).image);
const farOf = lazy((i) => {
  const p = new Painter(VIEW_W * 2, 70), high = 6 + (i * 5) % 11;
  // The two halves are the same, so that it can go on for ever.
  const top = (x) => 26 + Math.sin((x / VIEW_W) * Math.PI * 2 * (1 + (i % 2))) * high + Math.sin((x / VIEW_W) * Math.PI * 2 * (3 + (i % 3)) + i) * high * 0.4;
  return hill(p, top, LANDS[i].far, 7).image;
});
const groundOf = lazy((i) => {
  const { ground, bits } = LANDS[i];
  const p = new Painter(256, 40);
  hill(p, (x) => 3 + Math.sin((x / 128) * Math.PI * 2) * 1.2, ground, 5);
  for (let k = 0; k < 60; k++) {
    const x = hash2(k, i, 1) * 256, y = 6 + hash2(k, i, 2) * 32;
    if (k % 3) p.rect(x, y, 2 + hash2(k, i, 3) * 4, 1, ground[Math.min(ground.length - 1, 3 + (k % 4))]);
    else p.px(x, y, bits[k % bits.length]).px(x + 1, y, bits[k % bits.length]).px(x, y + 1, ground[4]);
  }
  return p.image;
});

class CreditsScene extends Scene {
  enter() {
    const { game } = this;
    this.state = this.data.state ?? game.state;
    this.knows = (flag) => !flag || Boolean(this.state.flags[flag]) || Boolean(this.state.flags.won);
    this.lines = this.#layout();
    this.at = 0; // pixels of text that went by
    this.road = 0;
    this.age = 0;
    this.end = 0; // ticks since "The End"
    this.dark = 1;
    this.closing = false;
    this.chipX = 84; // the more friends, the further to the right Chip walks
    this.land = (this.lines.at(-1).y + 70) / SCROLL * WALK / LANDS.length; // the length of each land, in pixels
    this.friends = LANDS.flatMap(({ people }, i) => people.map((who, k) => ({ who, x: (i + (people.length > 1 ? 0.35 + k * 0.4 : 0.52)) * this.land })))
      .filter(({ who }) => hasSprite(who) && (who !== "fermata" || this.knows("won")));
    // The wind of the last lands would hide its tower, so the walk ends in front of it.
    this.lastRoad = (LANDS.length - 1) * this.land + this.land * 0.76 - 236;
    game.audio.muffle(false);
    game.audio.music("credits", { restart: true });
  }

  leave() {
    this.game.audio.muffle(false);
  }

  /** Every line with its place, from the bottom of the screen on. */
  #layout() {
    const out = [];
    let y = 0;
    const fill = (text) => tr(text).replace("{name}", this.state.name);
    for (const { logo, title, lines = [], big } of SECTIONS) {
      if (logo) {
        out.push({ y, logo: true });
        y += 104;
        continue;
      }
      if (title) out.push({ y, text: tr(title), colour: "p", title: true });
      y += title ? 17 : 0;
      const wide = Math.max(...[...lines.flat(), title].map((text) => textWidth(fill(text)))) + (Array.isArray(lines[0]) ? 0 : 20);
      for (const line of lines) {
        if (big) {
          out.push({ y: y + 2, text: fill(line), big });
          y += 14;
        } else if (typeof line === "string") out.push({ y, text: fill(line), colour: "7", wide });
        else {
          const known = this.knows(line[2]);
          out.push({ y, pair: [known ? fill(line[0]) : "? ? ?", known ? tr(line[1]) : ""], wide: 248 });
        }
        y += TEXT_LINE;
      }
      y += 26;
    }
    return out;
  }

  get beat() { return this.game.audio.beat(); }

  tick(input) {
    this.age++;
    this.dark = clamp(this.dark + (this.closing ? 1 / 50 : -1 / 40), 0, 1);
    if (this.closing) {
      if (this.dark >= 1) this.close({ percent: percent(this.state) });
      return;
    }
    // Holding the button makes everything go faster.
    const speed = input.held.attack > 12 ? 5 : 1;
    const done = this.at > this.lines.at(-1).y + 190;
    if (!done) this.at += SCROLL * speed;
    this.moving = this.road < this.lastRoad;
    if (this.moving) this.road = Math.min(this.lastRoad, this.road + WALK * speed);
    const joined = this.friends.filter(({ x }) => x < this.road + this.chipX + 14).length;
    this.chipX += clamp((84 + joined * 12 - this.chipX) * 0.02, -0.5, 0.5);
    if (done && !this.moving) this.end++;
    if (this.end === 1) this.sound("star");
    if ((input.pressed.menu || input.pressed.roll) && !this.end) {
      // To the end at once
      this.at = this.lines.at(-1).y + 191;
      this.road = this.lastRoad;
      this.dark = 1;
    } else if (this.end > 60 && (input.pressed.attack || input.pressed.menu || input.pressed.roll)) {
      this.closing = true;
      this.sound("menu_ok");
      this.game.audio.stop(0.8);
    }
  }

  draw(screen) {
    screen.tint = [1, 1, 1];
    screen.clear("0");
    this.#drawLand(screen);
    this.#drawWalk(screen);
    if (this.end) this.#drawEnd(screen);
    else this.#drawText(screen);
    screen.fade = this.dark;
  }

  // The lands

  #drawLand(screen) {
    const middle = this.road + VIEW_W / 2;
    const at = clamp(middle / this.land, 0, LANDS.length - 0.001), here = Math.floor(at);
    // Near a border, the sky and the hills of the next land come in, dot by dot.
    const wide = 110 / this.land, next = Math.min(LANDS.length - 1, here + 1);
    const mix = clamp((at - here - (1 - wide)) / wide, 0, 1);
    const last = LANDS[here].night || (LANDS[next].night && mix > 0.5);
    screen.image(skyOf(here), 0, 0);
    if (mix > 0) this.#dissolve(screen, skyOf(next), 0, 0, mix);
    if (last) this.#night(screen);
    const shift = -Math.round((this.road * 0.35) % VIEW_W);
    if (mix < 1) screen.image(farOf(here), shift, 92);
    if (mix > 0) this.#dissolve(screen, farOf(next), shift, 92, mix);
    for (let i = Math.max(0, here - 1); i <= Math.min(LANDS.length - 1, here + 1); i++) {
      const from = i * this.land - this.road, to = i === LANDS.length - 1 ? VIEW_W : from + this.land;
      if (to < -120 || from > VIEW_W + 120) continue;
      for (const [sprite, share] of LANDS[i].props) {
        if (!hasSprite(sprite)) continue;
        const x = from + share * this.land, image = getFrame(sprite);
        if (x < -image.w || x > VIEW_W + image.w) continue;
        screen.sprite(sprite, undefined, x, ROAD - 9);
        if (sprite === "windmill") screen.anim("windmill_sails", "idle", this.age, x, ROAD - 9 - image.h + 74);
      }
    }
    for (let i = Math.max(0, here - 1); i <= Math.min(LANDS.length - 1, here + 1); i++) {
      const from = Math.round(i * this.land - this.road) - (i ? 0 : 400), to = i === LANDS.length - 1 ? VIEW_W : Math.round((i + 1) * this.land - this.road);
      if (to <= 0 || from >= VIEW_W) continue;
      const image = groundOf(i), shiftX = -(Math.round(this.road) % 256);
      screen.setClip(from, 0, to - from, VIEW_H);
      for (let x = shiftX; x < VIEW_W; x += 256) screen.image(image, x, VIEW_H - 38);
      // The border is not straight.
      if (i) for (let y = 0; y < 38; y++) if (hash2(y, i, 8) > 0.4) screen.rect(from, VIEW_H - 36 + y, hash2(y, i, 9) * 7, 1, LANDS[i - 1].ground[Math.min(6, y / 5 | 0)]);
      screen.resetClip();
    }
    const falls = LANDS[here].falls;
    if (falls) this.#falling(screen, falls, falls === "o" || falls === "v" ? -1 : 1);
  }

  #dissolve(screen, image, x, y, mix) {
    for (let j = 0; j < image.h; j++) {
      for (let i = 0; i < VIEW_W; i++) {
        const colour = image.get(i - x, j);
        if (colour && BAYER[(j & 3) * 4 + (i & 3)] / 16 < mix) screen.px(i, y + j, colour);
      }
    }
  }

  #night(screen) {
    for (let i = 0; i < 50; i++) if (Math.sin(this.age * 0.04 + i * 2) > -0.4) screen.px(hash2(i, 71) * VIEW_W, hash2(i, 72) * 100, i % 3 ? "G" : "7");
    screen.image(moon(), 130, 2);
  }

  #falling(screen, colour, way) {
    for (let i = 0; i < 34; i++) {
      const speed = 0.3 + hash2(i, 81) * 0.5;
      const y = (((hash2(i, 82) * 170 + this.age * speed * way) % 170) + 170) % 170;
      const x = (((hash2(i, 83) * VIEW_W + Math.sin(this.age * 0.02 + i) * 12 - this.road) % VIEW_W) + VIEW_W) % VIEW_W;
      screen.rect(x, y, colour === "7" ? 2 - (i % 2) : 1, colour === "7" ? 2 - (i % 2) : 1, colour);
    }
  }

  // Those who walk

  #drawWalk(screen) {
    const { beat, age, moving } = this;
    const { chipX } = this;
    const hop = (i) => (beat.count % 2 === i % 2 ? Math.sin(Math.min(1, beat.phase * 1.7) * Math.PI) * (moving ? 2 : 4) : 0);
    // Those who walk behind, then those who still wait
    [...this.friends].reverse().forEach(({ who, x }, k) => {
      const i = this.friends.length - 1 - k;
      const waits = x - this.road, slot = chipX - 17 * (i + 1);
      const met = clamp((this.road + chipX + 14 - x) / 70, 0, 1);
      const at = met > 0 ? chipX + 14 + (slot - chipX - 14) * met : waits;
      if (at < -20 || at > VIEW_W + 20) return;
      const walks = met > 0 && moving, anim = walks ? "walk_right" : met > 0 ? "idle_down" : "idle_left";
      const y = ROAD - hop(i);
      screen.shadow(at, ROAD, 6, 2);
      screen.anim(who, hasAnim(who, anim) ? anim : "idle_down", age + i * 5, at, y);
      if (!met && waits < chipX + 90) screen.sprite("exclaim", undefined, at, ROAD - 26 - hop(1));
      if (met > 0 && met < 1) screen.sprite("music_note", "abcd"[i % 4], at + 4, ROAD - 24 - met * 22, { ghost: met > 0.6 });
    });
    screen.shadow(chipX, ROAD, 8, 3);
    screen.anim("chip", moving ? "walk_right" : this.end > 40 ? "wave" : "idle_down", age, chipX, ROAD - (moving ? 0 : hop(0)));
    screen.anim("tick", "fly", age, chipX + 17, ROAD - 21 + Math.sin(age * 0.07) * 3);
    // What everybody hums
    for (let k = 0; k < 2; k++) {
      const n = beat.count - k, t = (k + beat.phase) / 2;
      screen.sprite("music_note", "abcd"[((n % 4) + 4) % 4], chipX + 10 + t * 12, ROAD - 22 - t * 22, { ghost: t > 0.7 });
    }
  }

  // Texts

  #drawText(screen) {
    screen.setClip(0, 0, VIEW_W, 128);
    for (const line of this.lines) {
      const y = Math.round(132 + line.y - this.at);
      if (y < -60 || y > 132) continue;
      // A shadow behind the words, so that they can be read on any house
      if (line.wide) screen.shade((VIEW_W - line.wide) / 2, y - 2, line.wide, TEXT_LINE, 2);
      if (line.logo) drawLogo(screen, 200 + this.age, this.beat, undefined, y);
      else if (line.pair) {
        inkText(screen, line.pair[0], VIEW_W / 2 - 8, y, "7", "right");
        inkText(screen, line.pair[1], VIEW_W / 2 + 8, y, "H", "left");
      } else if (line.big) {
        bigText(screen, line.text, VIEW_W / 2, y);
        for (const side of [-1, 1]) screen.sprite("hud_heart", "full", VIEW_W / 2 + side * (textWidth(line.text) + 14), y + 12 - (this.beat.phase < 0.2 ? 1 : 0));
      } else {
        inkText(screen, line.text, VIEW_W / 2, y, line.colour);
        if (line.title) for (const side of [-1, 1]) screen.sprite("music_note", "a", VIEW_W / 2 + side * (textWidth(line.text) / 2 + 12), y + 9, { flipX: side < 0 });
      }
    }
    screen.resetClip();
    if (this.age > 90 && this.age < 330) inkText(screen, tr("{attack}: faster   {roll}: to the end", { attack: buttonOf(this.game, "attack"), roll: buttonOf(this.game, "roll") }), VIEW_W / 2, 169, "5");
  }

  #drawEnd(screen) {
    let x = 16;
    [..."THE END"].forEach((letter, i) => {
      if (letter === " ") return void (x += 16);
      const t = this.end - 10 - i * 7, image = logoLetter(letter);
      if (t > 0) {
        const fall = t < 16 ? -((1 - t / 16) ** 2) * 80 : t < 26 ? -Math.sin(((t - 16) / 10) * Math.PI) * 5 : 0;
        const hop = t > 40 && this.beat.count % 8 === i ? Math.sin(Math.min(1, this.beat.phase * 1.8) * Math.PI) * 3 : 0;
        screen.image(image, x, Math.round(20 + fall - hop));
      }
      x += image.w - 2;
    });
    if (this.end < 80) return;
    const { state } = this;
    inkText(screen, tr("{name} played for {time}", { name: state.name, time: playTimeText(state.ticks) }), 106, 74, "7");
    const share = percent(state);
    inkText(screen, share >= 100 ? tr("and found everything there is. Bravo!") : tr("and found {count}% of the music.", { count: share }), 106, 87, share >= 100 ? "q" : "A");
    // The wren
    if (this.knows("won")) screen.anim("aria", "fly", this.age, 250 + Math.cos(this.age * 0.02) * 40, 60 + Math.sin(this.age * 0.04) * 12);
    if (this.end > 150 && this.beat.phase < 0.65) inkText(screen, tr("Press {attack}", { attack: buttonOf(this.game, "attack") }), VIEW_W / 2, 169, "q");
  }
}
addScene("credits", CreditsScene);
