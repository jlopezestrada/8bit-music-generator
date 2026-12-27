// When all the hearts are gone. It is kind, and it is fast.

import { VIEW_W, VIEW_H, HUD_H, clamp, lerp } from "../core/const.js";
import { tr } from "../core/i18n.js";
import { C, DARKER, tones } from "../gfx/palette.js";
import { Scene, addScene } from "./scene.js";
import { inkText } from "./title.js";

const GREY = tones("01234567");
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const READY = 40; // ticks until a button can be pressed
const CHOICES = ["Hum again", "To the title"];
const KIND_WORDS = [
  "Even a rest is part of the song.",
  "You are allowed to take a breath.",
  "The melody waits for you.",
  "Every great song has a wrong note.",
  "Tick is still counting. Listen.",
];

class GameOverScene extends Scene {
  enter() {
    this.transparent = true;
    this.age = 0;
    this.choice = 0;
    this.leaving = 0;
    if (this.game.world) this.game.world.banner = null;
    const lost = this.game.state.stats.lost ?? 0;
    this.words = KIND_WORDS[lost % KIND_WORDS.length];
    // As a song, and not over another one: who hums again after a second must not hear its end.
    this.game.audio.music("gameover", { restart: true });
  }

  tick(input) {
    this.age++;
    if (this.leaving) {
      this.leaving++;
      if (this.leaving > (this.choice ? 34 : 46)) this.#go();
      return;
    }
    if (this.age < READY) return;
    if (["up", "down", "left", "right"].some((dir) => input.repeats(dir))) {
      this.choice = 1 - this.choice;
      this.sound("menu_move");
    }
    if (input.pressed.attack || input.pressed.menu) {
      this.leaving = 1;
      this.game.audio.stop(0.5);
      this.sound(this.choice ? "menu_ok" : "secret");
    }
  }

  /** Go on from the last place that was saved, with some hearts. */
  #go() {
    const { game } = this;
    const { state } = game;
    state.life = Math.min(state.maxLife, Math.max(6, Math.floor(state.maxLife / 2)));
    game.save();
    if (this.choice) game.switchScene("title");
    else game.continueGame(game.slot);
  }

  draw(screen) {
    const { world } = this.game;
    const chip = world?.player;
    const x = chip ? clamp(chip.x - world.camera.x, 20, VIEW_W - 20) : VIEW_W / 2;
    const y = chip ? clamp(chip.bottom - world.camera.y + HUD_H, HUD_H + 24, VIEW_H - 6) : 100;
    const back = this.leaving && !this.choice ? this.leaving / 46 : 0; // the colours return
    this.#quiet(screen, x, y - 9, back);
    const anim = back > 0.15 ? "wave" : "dead";
    screen.anim("chip", anim, back > 0.15 ? this.leaving : this.age + 80, x, y);
    // A note tries to rise, and falls down again.
    const t = this.age % 130;
    if (!this.leaving && t < 66) {
      const rise = t < 30 ? Math.sin((t / 30) * Math.PI / 2) * 20 : 20 - ((t - 30) / 26) ** 2 * 24;
      screen.sprite("music_note", "d", x + 11 + t * 0.12, y - 14 - Math.max(-12, rise), { table: t > 26 ? GREY : undefined, ghost: t > 54 });
    }
    if (back) {
      for (let k = 0; k < 7; k++) {
        const angle = (k / 7) * Math.PI * 2, far = back * 60;
        screen.sprite("music_note", "abcd"[k % 4], x + Math.cos(angle) * far, y - 8 + Math.sin(angle) * far * 0.8, { ghost: back > 0.75 });
      }
    }
    this.#texts(screen, y < 104);
    if (this.leaving) screen.fade = clamp((this.leaving - 14) / 20, 0, 1);
  }

  /** Take the colours and the light away, except around Chip. */
  #quiet(screen, x, y, back) {
    const grey = clamp(this.age / 44, 0, 1), close = clamp((this.age - 8) / 50, 0, 1);
    const radius = lerp(230, 34, 1 - (1 - close) ** 2) + Math.sin(this.age * 0.05) * 1.5 + back * 260;
    const { pixels, light, w, h, lit } = screen;
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const at = j * w + i, dots = (BAYER[(j & 3) * 4 + (i & 3)] + 0.5) / 16;
        let colour = pixels[at];
        // The light of the world becomes part of the picture, as this one has its own.
        if (lit && j >= HUD_H) for (let k = Math.floor((1 - Math.min(1, light[at])) * 3 + dots); k > 0; k--) colour = DARKER[colour];
        const d = Math.hypot(i - x, j - y);
        if (dots < grey && d > back * 230) colour = GREY[colour];
        for (let k = Math.floor((d - radius) / 15 + dots); k > 0 && colour !== C["0"]; k--) colour = colour === C["1"] ? C["0"] : DARKER[colour];
        pixels[at] = colour;
      }
    }
    screen.lit = false;
    screen.wave = 0;
    screen.tint = [1, 1, 1];
  }

  #texts(screen, below) {
    if (this.leaving) return;
    const top = below ? 122 : 34;
    const title = tr("Everything goes quiet...");
    const letters = Math.floor((this.age - 12) / 1.2);
    if (letters > 0) inkText(screen, title.slice(0, letters) + " ".repeat(Math.max(0, title.length - letters)), VIEW_W / 2, top, "7");
    if (this.age < READY) return;
    inkText(screen, tr(this.words), VIEW_W / 2, top + 13, "4");
    CHOICES.forEach((word, i) => {
      const x = VIEW_W / 2 + (i ? 50 : -50), on = i === this.choice;
      screen.panel(x - 42, top + 28, 84, 17, { fill: on ? "J" : "1", border: on ? "p" : "3", inner: null });
      screen.text(tr(word), x, top + 33, on ? "p" : "5", { align: "center" });
      if (on) screen.sprite("screen_hand", undefined, x - 46 - ((this.age >> 4) & 1), top + 41);
    });
  }
}
addScene("gameover", GameOverScene);
