// The picture that the player sees: 320 x 180 colour numbers, drawn without the browser's
// help, so that tests and tools can draw the game too.

import { VIEW_W, VIEW_H, clamp } from "../core/const.js";
import { C, RGB, COUNT, DARKER, LIGHTER } from "./palette.js";
import { animFrame, getFrame, getSprite } from "./sprite.js";
import { glyph, SPACE, LINE, textWidth, plain } from "./font.js";

const LEVELS = 16; // steps of light
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((value) => (value + 0.5) / 16);
const TEXT_COLOURS = { r: "k", g: "v", b: "F", y: "p", p: "L", o: "o", c: "A", w: "7", d: "4", "/": null };

const num = (colour) => (typeof colour === "string" ? C[colour] : colour);

export class Screen {
  constructor(w = VIEW_W, h = VIEW_H) {
    this.w = w;
    this.h = h;
    this.pixels = new Uint8Array(w * h);
    this.light = new Float32Array(w * h);
    // Everything is drawn relative to this point. The world moves it with the camera.
    this.ox = 0;
    this.oy = 0;
    this.clip = [0, 0, w, h]; // left, top, right, bottom
    this.lit = false; // whether the light matters in this frame
    this.unlit = 0; // rows at the top that are always bright, such as the hearts
    this.tint = [1, 1, 1]; // colour of the world, such as orange at sunset
    this.darkTint = [0.16, 0.14, 0.34]; // colour of the dark
    this.fade = 0; // from 0 to 1, how close to black everything is
    this.fadeColour = "0";
    this.wave = 0; // pixels that rows move sideways, as if under water
    this.tick = 0;
  }

  clear(colour = "0") {
    this.pixels.fill(num(colour));
    this.lit = false;
  }

  setClip(x, y, w, h) {
    this.clip = [clamp(x, 0, this.w), clamp(y, 0, this.h), clamp(x + w, 0, this.w), clamp(y + h, 0, this.h)];
  }

  resetClip() {
    this.clip = [0, 0, this.w, this.h];
  }

  px(x, y, colour) {
    x = Math.round(x) + this.ox;
    y = Math.round(y) + this.oy;
    const [left, top, right, bottom] = this.clip;
    if (x >= left && y >= top && x < right && y < bottom) this.pixels[y * this.w + x] = num(colour);
  }

  rect(x, y, w, h, colour) {
    const c = num(colour);
    this.#area(x, y, w, h, (at) => { this.pixels[at] = c; });
  }

  frame(x, y, w, h, colour) {
    this.rect(x, y, w, 1, colour);
    this.rect(x, y + h - 1, w, 1, colour);
    this.rect(x, y, 1, h, colour);
    this.rect(x + w - 1, y, 1, h, colour);
  }

  line(x0, y0, x1, y1, colour) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= steps; i++) this.px(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, colour);
  }

  circle(cx, cy, r, colour) {
    const steps = Math.max(8, Math.ceil(r * 7));
    for (let i = 0; i < steps; i++) {
      const angle = (i / steps) * Math.PI * 2;
      this.px(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r, colour);
    }
  }

  disc(cx, cy, r, colour) {
    for (let y = -Math.floor(r); y <= r; y++) {
      const half = Math.floor(Math.sqrt(r * r - y * y));
      this.rect(cx - half, cy + y, half * 2 + 1, 1, colour);
    }
  }

  /** Make what is already drawn in an area darker, or lighter. Shadows and panels use it. */
  shade(x, y, w, h, steps = 1) {
    const table = steps > 0 ? DARKER : LIGHTER;
    this.#area(x, y, w, h, (at) => {
      let colour = this.pixels[at];
      for (let i = Math.abs(steps); i > 0; i--) colour = table[colour];
      this.pixels[at] = colour;
    });
  }

  /** The round shadow below something that stands or flies. */
  shadow(cx, cy, rx, ry = rx * 0.45) {
    for (let y = -Math.floor(ry); y <= ry; y++) {
      const half = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y / (ry + 0.01)) ** 2)));
      this.shade(cx - half, cy + y, half * 2 + 1, 1, 1);
    }
  }

  #area(x, y, w, h, paint) {
    const [left, top, right, bottom] = this.clip;
    const x0 = Math.max(Math.round(x) + this.ox, left), y0 = Math.max(Math.round(y) + this.oy, top);
    const x1 = Math.min(Math.round(x) + this.ox + Math.round(w), right), y1 = Math.min(Math.round(y) + this.oy + Math.round(h), bottom);
    for (let row = y0; row < y1; row++) for (let at = row * this.w + x0; at < row * this.w + x1; at++) paint(at);
  }

  /**
   * Draw a picture with its left top corner at a point.
   * Options: flipX, flipY, table (swaps colours, see remap and solid in palette.js),
   * ghost (draws every other pixel, so it looks see-through).
   */
  image(image, x, y, options) {
    x = Math.round(x) + this.ox;
    y = Math.round(y) + this.oy;
    const [left, top, right, bottom] = this.clip;
    const { w, h, data } = image;
    if (x >= right || y >= bottom || x + w <= left || y + h <= top) return;
    const flipX = options?.flipX, flipY = options?.flipY, table = options?.table, ghost = options?.ghost;
    const x0 = Math.max(0, left - x), x1 = Math.min(w, right - x);
    const y0 = Math.max(0, top - y), y1 = Math.min(h, bottom - y);
    for (let j = y0; j < y1; j++) {
      const row = (flipY ? h - 1 - j : j) * w;
      let at = (y + j) * this.w + x + x0;
      for (let i = x0; i < x1; i++, at++) {
        const colour = data[row + (flipX ? w - 1 - i : i)];
        if (!colour || (ghost && (i + j + this.tick) & 1)) continue;
        this.pixels[at] = table ? table[colour] : colour;
      }
    }
  }

  /**
   * Draw a frame of a sprite, with the point where it touches the ground at x, y.
   * Options are those of image(), and angle (in turns) and scale around its middle.
   */
  sprite(name, frame, x, y, options) {
    const image = getFrame(name, frame);
    const anchor = getSprite(name).anchor;
    const ax = anchor ? (options?.flipX ? image.w - anchor[0] : anchor[0]) : image.w / 2;
    const ay = anchor ? anchor[1] : image.h;
    if (options?.angle || (options?.scale ?? 1) !== 1) this.turned(image, x - ax + image.w / 2, y - ay + image.h / 2, options);
    else this.image(image, Math.round(x) - Math.floor(ax), Math.round(y) - ay, options);
  }

  /** Draw an animation of a sprite. See sprite() for the options. */
  anim(name, anim, ticks, x, y, options) {
    this.sprite(name, animFrame(name, anim, ticks), x, y, options);
  }

  /** Draw a picture turned and scaled, with its middle at a point. */
  turned(image, cx, cy, { angle = 0, scale = 1, flipX, table, ghost } = {}) {
    const cos = Math.cos(angle * Math.PI * 2), sin = Math.sin(angle * Math.PI * 2);
    const reach = Math.ceil((Math.hypot(image.w, image.h) / 2) * scale) + 1;
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        let u = Math.floor((dx * cos + dy * sin) / scale + image.w / 2);
        const v = Math.floor((-dx * sin + dy * cos) / scale + image.h / 2);
        if (flipX) u = image.w - 1 - u;
        const colour = image.get(u, v);
        if (colour && !(ghost && (dx + dy + this.tick) & 1)) this.px(cx + dx, cy + dy, table ? table[colour] : colour);
      }
    }
  }

  /**
   * Write a text. "\n" starts a new line, and marks such as {y}these{/} change the colour:
   * r red, g green, b blue, y yellow, p purple, o orange, c cyan, w white, d dim.
   * Options: align ("left", "center" or "right"), shadow (a colour), max (letters to show).
   */
  text(text, x, y, colour = "7", { align = "left", shadow = null, max = Infinity } = {}) {
    let shown = 0;
    let ink = num(colour);
    String(text).split("\n").forEach((line, row) => {
      const width = textWidth(plain(line));
      let at = x - (align === "center" ? Math.floor(width / 2) : align === "right" ? width : 0);
      for (let i = 0; i < line.length; i++) {
        const mark = /^\{([a-z/])\}/.exec(line.slice(i, i + 3));
        if (mark) {
          ink = TEXT_COLOURS[mark[1]] ? C[TEXT_COLOURS[mark[1]]] : num(colour);
          i += 2;
          continue;
        }
        if (shown++ >= max) return;
        if (line[i] === " ") {
          at += SPACE + 1;
          continue;
        }
        const { w, points } = glyph(line[i]);
        for (const [px, py] of points) {
          if (shadow) this.px(at + px + 1, y + row * LINE + py + 1, shadow);
        }
        for (const [px, py] of points) this.px(at + px, y + row * LINE + py, ink);
        at += w + 1;
      }
    });
  }

  /** A box for texts and menus. */
  panel(x, y, w, h, { fill = "1", border = "7", inner = "3" } = {}) {
    this.rect(x + 1, y + 1, w - 2, h - 2, fill);
    this.rect(x + 2, y, w - 4, 1, border);
    this.rect(x + 2, y + h - 1, w - 4, 1, border);
    this.rect(x, y + 2, 1, h - 4, border);
    this.rect(x + w - 1, y + 2, 1, h - 4, border);
    for (const [px, py] of [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]]) this.px(x + px, y + py, border);
    if (inner) this.frame(x + 2, y + 2, w - 4, h - 4, inner);
  }

  // Light. Call beginLight, then addLight for each lamp, after drawing the world.

  /** Start the light of this frame. level is how bright it is without lamps, from 0 to 1. */
  beginLight(level) {
    this.lit = true;
    this.light.fill(level);
  }

  /** Add a round light. It is full in its inner part, and gets weaker towards its radius. */
  addLight(x, y, radius, strength = 1) {
    x = Math.round(x) + this.ox;
    y = Math.round(y) + this.oy;
    const x0 = Math.max(0, Math.floor(x - radius)), x1 = Math.min(this.w, Math.ceil(x + radius));
    const y0 = Math.max(0, Math.floor(y - radius)), y1 = Math.min(this.h, Math.ceil(y + radius));
    for (let j = y0; j < y1; j++) {
      for (let i = x0; i < x1; i++) {
        const d = Math.hypot(i - x, j - y) / radius;
        if (d < 1) this.light[j * this.w + i] += strength * Math.min(1, (1 - d) * 1.8);
      }
    }
  }

  /** Keep an area readable in the dark, for texts over the world. */
  brighten(x, y, w, h) {
    if (!this.lit) return;
    const x0 = clamp(Math.round(x), 0, this.w), x1 = clamp(Math.round(x + w), 0, this.w);
    for (let j = clamp(Math.round(y), 0, this.h); j < Math.min(this.h, Math.round(y + h)); j++) this.light.fill(2, j * this.w + x0, j * this.w + x1);
  }

  /**
   * Turn the picture into red, green, blue and opacity.
   * @param {Uint32Array} out One number per pixel, as ImageData stores them.
   */
  present(out) {
    const key = [this.tint, this.darkTint, this.fade, this.fadeColour].join();
    if (this.tableKey !== key) {
      this.tableKey = key;
      this.table = this.#table();
    }
    const { table, pixels, light, w, h } = this;
    const wavy = this.wave > 0;
    for (let y = 0; y < h; y++) {
      const shift = wavy && y >= this.unlit ? Math.round(Math.sin(y * 0.12 + this.tick * 0.06) * this.wave) : 0;
      const flat = !this.lit || y < this.unlit;
      const plainRow = y < this.unlit ? LEVELS + 1 : LEVELS; // the strip at the top keeps its own colours
      for (let x = 0; x < w; x++) {
        const at = y * w + x;
        const from = shift ? y * w + clamp(x + shift, 0, w - 1) : at;
        let level = plainRow;
        if (!flat) {
          level = Math.floor(light[at] * (LEVELS - 1) + BAYER[(y & 3) * 4 + (x & 3)]);
          level = level < 0 ? 0 : level > LEVELS ? LEVELS : level;
        }
        out[at] = table[level * COUNT + pixels[from]];
      }
    }
  }

  #table() {
    const table = new Uint32Array(COUNT * (LEVELS + 2));
    const target = RGB[C[this.fadeColour]];
    // Old consoles faded in a few steps, not smoothly.
    const fade = Math.round(clamp(this.fade, 0, 1) * 8) / 8;
    for (let level = 0; level <= LEVELS + 1; level++) {
      const bright = Math.min(level / (LEVELS - 1), 1);
      for (let colour = 0; colour < COUNT; colour++) {
        const [r, g, b] = RGB[colour].map((value, i) => {
          const full = level > LEVELS ? 1 : this.tint[i];
          const factor = this.darkTint[i] + (full - this.darkTint[i]) * bright;
          return Math.round(clamp(value * factor * (1 - fade) + target[i] * fade, 0, 255));
        });
        table[level * COUNT + colour] = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
      }
    }
    return table;
  }
}
