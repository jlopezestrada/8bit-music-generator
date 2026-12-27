// Chip plays a melody on the fork, and the player presses its arrows.
//
// Open it with { id } to play a melody of world/melodies.js, or with { id: null } to play
// freely: any melody that Chip knows works then too. It ends with { id, keys, bell }, or with null
// if the player goes away. What the melody does happens by itself after the scene has closed,
// unless "still" is true. A puzzle can ask for its own notes with { keys: ["up", ...], name }.

import { VIEW_W, VIEW_H, HUD_H } from "../core/const.js";
import { tr } from "../core/i18n.js";
import { textWidth, wrapText } from "../gfx/font.js";
import { MELODIES, playMelody } from "../world/melodies.js";
import * as atlas from "../world/atlas.js";
import { drawCursor, drawHints, drawPaper, KEY_COLOURS, lightUp, nextThing, outlined, ownColours } from "../sprites/screens-play.js";
import { Scene, addScene } from "./scene.js";

const KEYS = ["up", "left", "right", "down"];
const HEIGHT = { up: 3, left: 12, right: 20, down: 29 }; // of each note on the staff
const PANEL_H = 74, STAFF = 22, FIRST_X = 58;
const WRONG_TICKS = 44, WON_TICKS = 105;
const LONGEST = 9; // notes that fit on the staff when playing freely
const KIND_WORDS = [
  "Almost! Once more, from the first note.",
  "A brave note, but not that one. Again!",
  "Even wrong notes ring. Try again.",
  "Slowly. The melody will wait for you.",
];

class MelodyScene extends Scene {
  enter() {
    this.transparent = true;
    this.world = this.data.world ?? this.game.world;
    const melody = this.data.id ? MELODIES[this.data.id] : null;
    this.goal = this.data.keys ?? melody?.keys ?? null;
    this.title = tr(this.data.name ?? melody?.name ?? "Play freely");
    this.played = []; // { key, age }
    this.floating = []; // notes that rise from the fork
    this.mode = "play"; // then "wrong", "won" or "bells"
    this.age = this.time = 0;
    this.tries = 0;
    this.message = this.goal ? "Play the arrows, one after another." : "Play whatever you like.";
    this.game.audio.duck(0.25);
    this.world?.player.pose("play");
    const { player, camera } = this.world ?? { player: { y: 0 }, camera: { y: 0 } };
    this.atTop = player.y - camera.y + HUD_H > 104;
  }

  leave() {
    this.game.audio.duck(1);
    this.world?.player.pose(null);
  }

  tick(input) {
    this.age++;
    this.time++;
    if (this.world) this.world.player.age++;
    for (const note of this.played) note.age++;
    for (const note of this.floating) {
      note.age++;
      note.y -= 0.7;
      note.x += Math.sin(note.age * 0.12 + note.turn) * 0.6 + note.push;
    }
    this.floating = this.floating.filter((note) => note.age < 70);
    if (this.mode === "bells") return this.#chooseBell(input);
    if (this.mode === "won") {
      if (this.time % 12 === 0 && this.time < 70) this.#float(KEYS[Math.floor(this.time / 12) % 4]);
      if (this.time >= WON_TICKS || (this.time > 40 && input.pressed.attack)) this.#ended();
      return;
    }
    if (input.pressed.menu || input.pressed.roll) {
      this.sound("menu_back");
      return this.close(null);
    }
    if (this.mode === "wrong") {
      if (this.time < WRONG_TICKS) return;
      this.mode = "play";
      this.played = [];
    }
    for (const key of KEYS) if (input.pressed[key]) return this.#press(key);
  }

  #press(key) {
    const { goal, played } = this;
    this.sound(`play_${key}`);
    this.#float(key);
    played.push({ key, age: 0 });
    if (!goal) {
      if (played.length > LONGEST) played.shift();
      return this.#listen();
    }
    if (goal[played.length - 1] !== key) {
      this.mode = "wrong";
      this.time = 0;
      this.message = KIND_WORDS[this.tries++ % KIND_WORDS.length];
      this.sound("miss");
    } else if (played.length === goal.length) {
      this.#win(this.data.id ?? null);
    }
  }

  /** While playing freely, find out whether the last notes are a melody. */
  #listen() {
    const last = this.played.map(({ key }) => key).join(" ");
    const id = Object.keys(MELODIES).find((one) => last.endsWith(MELODIES[one].keys.join(" ")));
    if (!id) return;
    if (this.world?.state.melodies.includes(id)) {
      this.played = this.played.slice(-MELODIES[id].keys.length);
      this.title = tr(MELODIES[id].name);
      this.#win(id);
    } else {
      this.message = "The fork trembles. There is a secret in these notes...";
      this.sound("star");
    }
  }

  #win(id) {
    this.won = id;
    this.mode = "won";
    this.time = 0;
    this.message = "It rings!";
    this.game.audio.jingle("j_learn");
  }

  #ended() {
    if (this.won !== "home" || this.data.still) return this.#finish();
    this.bells = atlas.rungBells(this.world.state);
    if (!this.bells.length) {
      this.#finish();
      return this.world.showBanner(tr("No bell knows you yet"));
    }
    // Bells that nobody can find on the world wait at the bottom of the map.
    let lost = 0;
    this.places = this.bells.map(({ place }) => place ?? { x: 14 + lost++ * 16, y: 152 });
    this.at = 0;
    this.mode = "bells";
    this.time = 0;
    this.sound("page");
  }

  #chooseBell(input) {
    for (const dir of KEYS) {
      if (!input.repeats(dir)) continue;
      let next = nextThing(this.places, this.at, dir);
      // At the edge, go on with the next one, so that every bell can be reached.
      if (next < 0) next = (this.at + (dir === "left" || dir === "up" ? -1 : 1) + this.bells.length) % this.bells.length;
      if (next !== this.at) this.sound("menu_move");
      this.at = next;
    }
    if (input.pressed.roll || input.pressed.menu) {
      this.sound("menu_back");
      return this.close(null);
    }
    if (!input.pressed.attack || this.time < 6) return;
    this.sound("bell");
    this.#finish(this.bells[this.at]);
  }

  /** Close this scene, and the menu below it, and let the world hear the melody. */
  #finish(bell = null) {
    const { world, won } = this;
    this.close({ id: won, keys: this.played.map(({ key }) => key), bell });
    if (won && !this.data.still && !(won === "home" && !bell)) playMelody(world, won, { bell });
  }

  /** Where Chip's fork is on the screen. */
  get #fork() {
    const { player, camera } = this.world;
    return { x: player.x - camera.x - 6, y: player.y - camera.y + HUD_H - 18 };
  }

  #float(key) {
    if (!this.world) return;
    const { x, y } = this.#fork;
    this.floating.push({ key, x, y, age: 0, turn: this.age, push: ((this.age * 7) % 5) / 10 - 0.2 });
  }

  draw(screen) {
    if (this.mode === "bells") return this.#drawBells(screen);
    if (this.world) {
      screen.shade(0, 0, VIEW_W, HUD_H, 1);
      const { x, y } = this.#fork;
      if (this.mode === "won") {
        for (const shift of [0, 24, 48]) {
          const r = this.time - shift;
          if (r > 0 && r < 60) screen.circle(x + 6, y + 10, r * 1.6, ["7", "p", "o"][Math.floor(r / 20)]);
        }
      }
      for (const note of this.floating) {
        lightUp(screen, Math.round(note.x) - 4, Math.round(note.y) - 2, 9, 11);
        outlined(screen, "♪", note.x - 2, note.y, note.age > 52 ? KEY_COLOURS[note.key][1] : KEY_COLOURS[note.key][2], "0");
      }
    }
    this.#drawStaff(screen, this.atTop ? 2 : VIEW_H - PANEL_H - 3);
  }

  #drawStaff(screen, top) {
    const { goal, mode, time, played, age } = this;
    const slide = Math.max(0, 8 - age) * 10 * (this.atTop ? -1 : 1);
    const y = top + slide, left = 8, w = VIEW_W - 16;
    lightUp(screen, left, y, w + 2, PANEL_H + 3);
    screen.shade(left + 2, y + 3, w, PANEL_H, 2);
    screen.panel(left, y, w, PANEL_H, { fill: "I", inner: "J" });
    const won = mode === "won";
    screen.text(this.title, left + 10, y + 7, "p");
    screen.text(tr(this.message), VIEW_W - left - 10, y + 7, mode === "wrong" ? "Q" : won ? "q" : "5", { align: "right" });

    const line = y + STAFF;
    for (let i = 0; i < 5; i++) {
      for (let x = left + 8; x < left + w - 8; x++) {
        // The lines swing with the note that was played last, like strings.
        const last = played.at(-1);
        const swing = last && last.age < 26 && mode !== "wrong" ? Math.sin(x * 0.09 + last.age * 0.9) * (1 - last.age / 26) * 1.6 : 0;
        const lit = won && Math.abs(x - left - time * 5) < 26;
        screen.px(x, line + i * 8 + swing, lit ? "q" : i === 4 || i === 0 ? "K" : "J");
      }
    }
    screen.sprite("clef", undefined, left + 22, line + 35);

    const count = goal ? goal.length : LONGEST;
    const step = Math.min(34, Math.floor((w - FIRST_X - 14) / Math.max(1, count - 1)));
    const at = (i) => left + FIRST_X + i * step;
    if (goal) goal.forEach((key, i) => { if (i >= played.length) screen.sprite(`key_${key}`, "ghost", at(i), line + HEIGHT[key]); });
    if (mode === "play" && played.length < count) {
      const x = at(played.length), key = goal?.[played.length];
      if (key) drawCursor(screen, x - 7, line + HEIGHT[key] - 7, 15, 15, age);
      else if (age % 40 < 26) screen.rect(x - 5, line + 36, 11, 2, "L");
    }
    played.forEach(({ key, age: old }, i) => {
      let dy = 0, dx = 0;
      if (mode === "wrong" && i === played.length - 1) dx = Math.round(Math.sin(time * 1.1) * Math.max(0, 5 - time / 5));
      if (mode === "wrong" && time > 24) dy = ((time - 24) ** 2) / 6;
      if (won) dy = -Math.max(0, Math.sin((time - i * 6) * 0.17)) * (time - i * 6 > 0 && time - i * 6 < 55 ? 5 : 0);
      const pop = old < 8 ? 1 + (8 - old) * 0.06 : 1;
      if (line + HEIGHT[key] + dy > y + PANEL_H - 9) return;
      screen.sprite(`key_${key}`, old < 8 || (won && (time - i * 6) % 40 < 14) ? "bright" : "idle", at(i) + dx, line + HEIGHT[key] + dy, { scale: pop });
      if (won) for (let s = 0; s < 3; s++) {
        const spark = time - i * 6 - s * 5, turn = s * 2.1 + i;
        if (spark > 0 && spark < 24) screen.px(at(i) + Math.cos(turn) * spark * 0.6, line + HEIGHT[key] + Math.sin(turn) * spark * 0.5, spark < 12 ? "7" : KEY_COLOURS[key][2]);
      }
    });
    if (mode !== "won") drawHints(screen, this.game, VIEW_W - left - 10, y + PANEL_H - 11, [["roll", "Stop"]], { ink: "5" });
  }

  #drawBells(screen) {
    ownColours(screen);
    screen.shade(0, 0, VIEW_W, VIEW_H, 3);
    drawPaper(screen, 4, 2, 312, 176, 7);
    const { image, clouds } = atlas.mapView(this.world.state, 1);
    const left = 8, top = 10, w = 236;
    screen.frame(left - 1, top - 1, w + 2, 162, "c");
    screen.setClip(left, top, w, 160);
    screen.image(image, left - 2, top);
    clouds.forEach(([x, y, kind], i) => screen.sprite("map_cloud", String(kind), left + x + Math.sin(this.time * 0.012 + i * 2) * 4, top + y));
    this.places.forEach(({ x, y }, i) => {
      const chosen = i === this.at;
      const ring = chosen ? Math.sin(this.time * 0.25) * 0.05 : 0;
      if (chosen) screen.circle(left - 2 + x, top + y, 7 + ((this.time >> 1) % 16), "7");
      screen.sprite("map_bell", undefined, left - 2 + x, top + y, { angle: ring });
      if (chosen) drawCursor(screen, left - 2 + x - 5, top + y - 6, 11, 12, this.time);
    });
    screen.resetClip();
    const middle = 280, bell = this.bells[this.at];
    screen.sprite("compass_rose", undefined, middle, 50);
    screen.text(wrapText(tr("Where does the song go?"), 64).join("\n"), middle, 58, "d", { align: "center" });
    const lines = wrapText(tr(bell.name), 66).slice(0, 4);
    lines.forEach((text, i) => screen.text(text, middle, 100 + i * 11, "i", { align: "center" }));
    const count = `${this.at + 1}/${this.bells.length}`;
    screen.text(count, middle - Math.floor(textWidth(count) / 2), 100 + lines.length * 11 + 5, "d");
    drawHints(screen, this.game, 310, 151, [["attack", "Go"]], { ink: "b" });
    drawHints(screen, this.game, 310, 165, [["roll", "Stay"]], { ink: "b" });
  }
}
addScene("melody", MelodyScene);
