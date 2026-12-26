// Pictures made of colour numbers, and a painter to draw them with code.

import { C, DARKER, LIGHTER } from "./palette.js";
import { hash2 } from "../core/rng.js";

export class Image {
  constructor(w, h, data = new Uint8Array(w * h)) {
    this.w = w;
    this.h = h;
    this.data = data;
  }

  get(x, y) {
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.data[y * this.w + x];
  }

  set(x, y, colour) {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.data[y * this.w + x] = colour;
  }

  clone() {
    return new Image(this.w, this.h, this.data.slice());
  }

  flipX() {
    const out = new Image(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) out.set(this.w - 1 - x, y, this.get(x, y));
    return out;
  }

  flipY() {
    const out = new Image(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) out.set(x, this.h - 1 - y, this.get(x, y));
    return out;
  }

  /** Put another picture on top. Its transparent pixels leave this one as it is. */
  paste(image, dx, dy, table = null) {
    for (let y = 0; y < image.h; y++) {
      for (let x = 0; x < image.w; x++) {
        const colour = image.data[y * image.w + x];
        if (colour) this.set(dx + x, dy + y, table ? table[colour] : colour);
      }
    }
    return this;
  }

  crop(x0, y0, w, h) {
    const out = new Image(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out.set(x, y, this.get(x0 + x, y0 + y));
    return out;
  }

  /**
   * Read a picture from text, one line per row and one character per pixel. Blank lines at
   * the start and end, and the spaces before each row, are ignored, so use "." for
   * transparent pixels.
   */
  static parse(text, name = "image") {
    const rows = text.split("\n").map((row) => row.trim()).filter((row) => row);
    const w = Math.max(...rows.map((row) => row.length));
    const out = new Image(w, rows.length);
    rows.forEach((row, y) => {
      [...row].forEach((char, x) => {
        const colour = C[char];
        if (colour === undefined) throw new Error(`${name}: "${char}" in row ${y + 1} is not a colour`);
        out.data[y * w + x] = colour;
      });
    });
    return out;
  }
}

const num = (colour) => (typeof colour === "string" ? C[colour] : colour);

/** Draws shapes on a picture. Colours are characters of the palette, or numbers. */
export class Painter {
  constructor(w, h) {
    this.image = w instanceof Image ? w : new Image(w, h);
    this.w = this.image.w;
    this.h = this.image.h;
  }

  px(x, y, colour) {
    this.image.set(Math.round(x), Math.round(y), num(colour));
    return this;
  }

  rect(x, y, w, h, colour) {
    const c = num(colour);
    for (let j = Math.round(y); j < Math.round(y + h); j++) {
      for (let i = Math.round(x); i < Math.round(x + w); i++) this.image.set(i, j, c);
    }
    return this;
  }

  frame(x, y, w, h, colour) {
    return this.rect(x, y, w, 1, colour).rect(x, y + h - 1, w, 1, colour).rect(x, y, 1, h, colour).rect(x + w - 1, y, 1, h, colour);
  }

  /** A filled ellipse around a centre. Radii can have decimals. */
  ellipse(cx, cy, rx, ry, colour) {
    const c = num(colour);
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if (((x - cx) / (rx + 0.01)) ** 2 + ((y - cy) / (ry + 0.01)) ** 2 <= 1) this.image.set(x, y, c);
      }
    }
    return this;
  }

  /**
   * An ellipse with light from the top left. Give the colours from the darkest to the
   * lightest, such as "stuv".
   */
  ball(cx, cy, rx, ry, ramp) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x - cx) / (rx + 0.01), ny = (y - cy) / (ry + 0.01);
        const d = nx * nx + ny * ny;
        if (d > 1) continue;
        const light = (-nx * 0.55 - ny * 0.75 + Math.sqrt(1 - d) * 0.65 + 0.55) / 1.75;
        const level = Math.max(0, Math.min(ramp.length - 1, Math.floor(light * ramp.length)));
        this.image.set(x, y, C[ramp[level]]);
      }
    }
    return this;
  }

  line(x0, y0, x1, y1, colour, width = 1) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= steps; i++) {
      const x = x0 + ((x1 - x0) * i) / steps, y = y0 + ((y1 - y0) * i) / steps;
      if (width === 1) this.px(x, y, colour);
      else this.ellipse(x, y, (width - 1) / 2, (width - 1) / 2, colour);
    }
    return this;
  }

  /** A filled polygon. Points are [x, y] pairs. */
  poly(points, colour) {
    const c = num(colour);
    const ys = points.map((point) => point[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
      const cuts = [];
      points.forEach(([x0, y0], i) => {
        const [x1, y1] = points[(i + 1) % points.length];
        if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) cuts.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
      });
      cuts.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i += 2) {
        for (let x = Math.round(cuts[i]); x < Math.round(cuts[i + 1]); x++) this.image.set(x, y, c);
      }
    }
    return this;
  }

  /** Paint a text picture on top. */
  text(rows, x, y) {
    this.image.paste(Image.parse(rows), x, y);
    return this;
  }

  paste(image, x, y, table) {
    this.image.paste(image, x, y, table);
    return this;
  }

  /** Copy the left half onto the right half, for things that look the same on both sides. */
  mirror() {
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w >> 1; x++) this.image.set(this.w - 1 - x, y, this.image.get(x, y));
    }
    return this;
  }

  /** Put a line of one pixel around everything that is painted, outside or inside of it. */
  outline(colour = "0", inside = false) {
    const c = num(colour);
    const before = this.image.clone();
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const empty = !before.get(x, y);
        if (empty === inside) continue;
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !before.get(x + dx, y + dy) === inside);
        if (near) this.image.set(x, y, c);
      }
    }
    return this;
  }

  /** Change some pixels to a darker or lighter colour. chance is how many, from 0 to 1. */
  noise(chance, seed = 1, x0 = 0, y0 = 0, w = this.w, h = this.h) {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        const colour = this.image.get(x, y);
        const value = hash2(x, y, seed);
        if (colour && value < chance) this.image.set(x, y, value < chance / 2 ? DARKER[colour] : LIGHTER[colour]);
      }
    }
    return this;
  }

  /** Replace colours: swap("uv", "jk"). */
  swap(from, to) {
    const { data } = this.image;
    [...from].forEach((char, i) => {
      const a = C[char], b = C[to[i]];
      for (let at = 0; at < data.length; at++) if (data[at] === a) data[at] = b + 64;
    });
    for (let at = 0; at < data.length; at++) if (data[at] >= 64) data[at] -= 64;
    return this;
  }
}
