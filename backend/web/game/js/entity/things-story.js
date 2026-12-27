// What tells the story: large pictures over the whole screen, the grey of the Quiet with a circle
// of colour around who still hums, Tick in the open, and the things of the bell tower.

import { VIEW_W, VIEW_H, clamp, lerp, approach } from "../core/const.js";
import { hash2 } from "../core/rng.js";
import { VOICES } from "../core/state.js";
import { C, LIGHTER, tones } from "../gfx/palette.js";
import { hasAnim } from "../gfx/sprite.js";
import { TALKS } from "../story/talks.js";
import { nightSky, moon, cloud, mountains, tower, city, farHills } from "../sprites/screens.js";
import { GREY, PALE, HAZE, NIGHT, villageHill, nightTree, greatMoon, terrace, maestro, MAESTRO, clockRoom, belfry } from "../sprites/story.js";
import { register, kindOf, Entity } from "./entity.js";
import "./places.js";

const TURN = Math.PI * 2;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((value) => (value + 0.5) / 16);
const VOICE_NOTES = { bass: "d", drums: "c", harmony: "b", pads: "d", echo: "c", lead: "a" };
/** Where each Voice was sent, as seen from the Everchime: to the place of its dungeon. */
const AWAY = { bass: [-1, 0.12], drums: [1, 0.55], harmony: [0.12, -1], pads: [-1, -0.7], echo: [-0.8, 0.7], lead: [1, -0.6] };

/** Turn a part of what is already drawn grey: inside of a circle, or outside of it. */
function greyOut(screen, cx, cy, r, { outside = false, table = GREY, soft = 10, spare = null } = {}) {
  const [left, top, right, bottom] = screen.clip;
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      const edge = (BAYER[(y & 3) * 4 + (x & 3)] - 0.5) * soft * 2;
      const inside = Math.hypot(x - cx, y - cy) + edge < r;
      if (inside === outside) continue;
      if (spare && Math.hypot(x - spare.x, y - spare.y) + edge * 0.6 < spare.r) continue;
      const at = y * screen.w + x;
      screen.pixels[at] = table[screen.pixels[at]];
    }
  }
}

/** Rockets over the city. With the same time, the picture is the same, so it can stop in the air. */
export function fireworks(screen, time, x0, x1, y0, y1) {
  for (let k = 0; k < 3; k++) {
    const t = time + k * 41, n = Math.floor(t / 124) * 3 + k, u = t % 124;
    const x = lerp(x0, x1, hash2(n, 71)), y = lerp(y0, y1, hash2(n, 72));
    if (u < 22) {
      for (let i = 0; i < 5; i++) screen.px(x + Math.sin((u - i) * 0.6), y1 + 24 - ((y1 + 24 - y) * (u - i)) / 22, i ? "o" : "7");
      continue;
    }
    const age = u - 22;
    if (age > 70) continue;
    const colours = ["7qpo", "7QPO", "7GFE", "7Bvu", "7MLK", "7qlk"][n % 6];
    if (age < 4) screen.disc(x, y, 4 - age, "7");
    for (let i = 0; i < 36; i++) {
      const ring = i % 3, angle = (i / 36) * TURN + n, r = (1 - Math.exp(-age / 13)) * [27, 18, 10][ring];
      if (age > 34 && hash2(i, n, Math.floor(age / 5)) < (age - 34) / 36) continue;
      const px = x + Math.cos(angle) * r, py = y + Math.sin(angle) * r + (age * age) / 420;
      screen.px(px, py, colours[clamp(Math.floor(age / 17) + (ring === 2 ? 0 : 1), 0, 3)]);
      if (age < 20 && ring === 0) screen.px(px - Math.cos(angle) * 2, py - Math.sin(angle) * 2, colours[2]);
    }
  }
}

/** One that has stopped in the middle of its bang. */
function stuckRocket(screen, x, y, r) {
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * TURN;
    for (let d = 3; d <= r; d += 2) screen.rect(x + Math.cos(angle) * d, y + Math.sin(angle) * d, d > r - 2 ? 2 : 1, d > r - 2 ? 2 : 1, d > r - 2 ? "j" : i % 2 ? "i" : "D");
  }
  screen.disc(x, y, 1, "7");
}

function stars(screen, count, height, time) {
  for (let i = 0; i < count; i++) {
    const kind = hash2(i, 3), glow = Math.sin(time * (0.02 + kind * 0.03) + i * 2.4);
    screen.px(hash2(i, 1) * VIEW_W, hash2(i, 2) ** 1.3 * height, glow > -0.3 ? (kind > 0.6 ? "7" : "G") : "F");
  }
}

/** A row of flags on a string, from one point to another. */
function flags(screen, x0, x1, y, sag, time) {
  const steps = Math.floor((x1 - x0) / 9);
  for (let i = 0; i <= steps * 3; i++) {
    const t = i / (steps * 3), x = lerp(x0, x1, t), dy = Math.sin(t * Math.PI) * sag;
    for (let k = 0; k < 3; k++) screen.px(x + k, y + dy, "a");
    if (i % 3 !== 1) continue;
    const lean = Math.round(Math.sin(time * 0.05 + i * 0.7) * 1.4), colour = "kpvFL"[((i - 1) / 3) % 5];
    for (let row = 0; row < 7; row++) screen.rect(x - 3 + (row >> 1) + (row > 3 ? lean : 0), y + dy + 1 + row, 7 - (row >> 1) * 2, 1, row === 0 ? "7" : colour);
  }
}

// ---------------------------------------------------------------- pictures

/**
 * A picture over the whole screen, also over the strip of hearts, until remove(). Texts show on top of it.
 * Its fields can change at any time:
 *   picture: "land" (the night of the festival), "everchime" (the Maestro on his tower), "memory"
 *     (the room behind the clock) or "eyes" (in the dark)
 *   voices: those that still sing. lose(voice) sends one away
 *   still: true when time has stopped
 *   grey: how far the Quiet has come, from 0 to 1
 *   pan: pixels that the view of the land is higher up in the sky
 *   pose: of the Maestro ("left", "right", "low", "hold"), or null to follow the music
 *   actors: those of a memory, { name: { sprite, x, y, anim, flipX, z } }
 *   open: how open the eyes are, from 0 to 1, and look, where they go: [-1 to 1, -1 to 1]
 */
class Picture extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.always = true;
    this.cinema = true; // hides the strip of hearts: see scenes/hud.js
    this.layer = "sky";
    this.picture = props.picture;
    this.voices = [...(props.voices ?? VOICES)];
    this.lost = new Map(); // voices on their way out, with the tick in which they left
    this.still = props.still ?? false;
    this.grey = props.grey ?? 0;
    this.pan = props.pan ?? 0;
    this.pose = props.pose ?? null;
    this.actors = props.actors ?? {};
    this.open = 0;
    this.look = [0, 0];
    this.time = props.time ?? 0;
    this.tick();
  }

  lose(voice) {
    this.voices = this.voices.filter((other) => other !== voice);
    this.lost.set(voice, this.age);
  }

  tick() {
    const { camera } = this.world;
    this.x = camera.x + VIEW_W / 2;
    this.y = camera.y + VIEW_H / 2;
    if (!this.still) this.time++;
  }

  drawOver(screen) {
    const { ox, oy, clip } = screen;
    screen.ox = screen.oy = 0;
    screen.resetClip();
    this[`draw_${this.picture}`](screen);
    [screen.ox, screen.oy, screen.clip] = [ox, oy, clip];
  }

  get now() {
    const { beat } = this.world;
    return this.still ? 0.5 : beat.count + beat.phase;
  }

  draw_land(screen) {
    const { time, pan, now } = this;
    const down = (depth) => Math.round(pan * depth);
    screen.rect(0, 0, VIEW_W, VIEW_H, "0");
    screen.image(nightSky("warm"), 0, down(0.12) - 24);
    stars(screen, 90, 100, time);
    screen.image(moon(), 190, 4 + down(0.2));
    const drift = (image, x, y, speed) => screen.image(image, ((x + image.w + time * speed) % (VIEW_W + image.w + 60)) - image.w, y);
    drift(cloud("long KJJ"), 30, 46 + down(0.28), 0.05);
    drift(cloud("big LKJJ"), 210, 30 + down(0.28), 0.1);
    screen.image(mountains(), 0, 28 + down(0.4));
    fireworks(screen, time, 150, 300, 20 + down(0.45), 52 + down(0.45));
    // The capital on its lake
    const base = 100 + down(0.6);
    screen.rect(0, base, VIEW_W, 40, "C");
    screen.rect(0, base, VIEW_W, 1, "E");
    for (let y = 1; y < 14; y++) for (let i = 0; i < 9; i++) if (hash2(y, i) > 0.4) screen.rect(150 + hash2(i, y, 2) * 140 + Math.sin(time * 0.05 + y) * 2, base + y, 3 + hash2(i, y, 3) * 5, 1, "opFLk"[Math.floor(hash2(i, y, 4) * 5)]);
    screen.image(city(), 142, base - 34);
    screen.image(tower(1), 232, base - 80);
    screen.sprite("screen_tower_bell", `swing${Math.round(Math.sin(now * Math.PI))}`, 252, base - 48);
    this.#score(screen, 250, base - 50, 58, 74 + down(1), now);
    screen.image(farHills(), 0, 82 + down(0.75));
    this.#prelude(screen, down(1), now);
    if (this.grey > 0) greyOut(screen, 252, 60, this.grey * 330, { soft: 14, spare: this.grey > 0.4 ? { x: 63, y: 76, r: 17 + Math.sin(this.age * 0.08) * 1.5 } : null });
  }

  /** The village, close to who looks, with the bell tower. */
  #prelude(screen, dy, now) {
    screen.image(villageHill(), 0, 118 + dy);
    for (const [size, x, y] of [[13, 106, 104], [16, 210, 118], [12, 246, 126], [17, 288, 122], [10, -8, 118]]) screen.image(nightTree(size), x, y + dy);
    screen.sprite("viola_house", "night", 152, 186 + dy, { table: NIGHT });
    screen.sprite("house_b", "night", 8, 196 + dy, { table: NIGHT });
    screen.sprite("house_a", "night", 262, 204 + dy, { table: NIGHT });
    screen.sprite("belltower", "night", 63, 172 + dy, { table: NIGHT });
    flags(screen, 84, 124, 112 + dy, 8, this.time);
    // Fireflies, or the lights of those who dance in the square
    for (let i = 0; i < 12; i++) {
      const hop = Math.abs(Math.sin((now + (i % 2) / 2) * Math.PI)) * 3;
      screen.px(98 + hash2(i, 5) * 20 + hash2(i, 9) * 90, 166 + dy + hash2(i, 6) * 12 - hop, i % 3 ? "p" : "q");
    }
  }

  /** The lines of a score that flow from one point to another, with the Voices on them. */
  #score(screen, x0, y0, x1, y1, now) {
    const { voices, time } = this;
    const height = (x) => {
      const t = (x0 - x) / (x0 - x1);
      return lerp(y0, y1, t) - Math.sin(t * Math.PI) * 34 + Math.sin(x * 0.04 + time * 0.02) * 5 * Math.sin(t * Math.PI);
    };
    for (let x = x1; x < x0; x++) {
      const open = Math.min(1, (x0 - x) / 50, (x - x1) / 30);
      for (let k = -2; k <= 2; k++) if ((x + k + (time >> 2)) % 5) screen.px(x, height(x) + k * 3 * open, k % 2 ? "L" : "M");
    }
    if (!voices.length) return;
    for (let i = 0; i < 12; i++) {
      const x = x0 - ((now * 0.5 + i) % 12) * ((x0 - x1) / 12), y = height(x);
      const hop = i % 2 === Math.floor(now) % 2 ? Math.sin((now % 1) * Math.PI) * 3 : 0;
      if (i % 2) screen.anim(`voicelet_${voices[(i >> 1) % voices.length]}`, "idle", time, x, y + 5 - hop);
      else screen.sprite("music_note", VOICE_NOTES[voices[i % voices.length]], x, y + 5 - hop);
    }
  }

  /** Where a Voice dances around the tower. */
  #orbit(voice) {
    const angle = (VOICES.indexOf(voice) / 6) * TURN + this.time * 0.011;
    return { x: 160 + Math.cos(angle) * 122, y: 74 + Math.sin(angle) * 40 + Math.sin(this.now * Math.PI + VOICES.indexOf(voice)) * 4, near: Math.sin(angle) > -0.2 };
  }

  draw_everchime(screen) {
    const { time, now, voices } = this;
    screen.image(nightSky("warm"), 0, 0);
    stars(screen, 80, 130, time);
    fireworks(screen, time, 20, 300, 14, 60);
    // A ring of light around the moon
    for (let dy = -76; dy <= 76; dy++) {
      const wide = Math.floor(Math.sqrt(76 * 76 - dy * dy));
      for (let dx = -wide; dx <= wide; dx++) {
        if ((dx + dy) & 1) continue;
        const at = (80 + dy) * screen.w + 160 + dx;
        if (at >= 0 && at < screen.pixels.length) screen.pixels[at] = LIGHTER[screen.pixels[at]];
      }
    }
    screen.image(greatMoon(), 100, 20);
    const image = cloud("big LKJJ");
    screen.image(image, ((time * 0.12 + 30) % 460) - 110, 92);
    const spots = voices.map((voice) => [voice, this.#orbit(voice)]);
    this.#ribbons(screen, spots);
    for (const [voice, spot] of spots) if (!spot.near) screen.anim(`voice_${voice}`, "idle", time, spot.x, spot.y + 12);
    screen.image(terrace(), 0, 126);
    for (const [i, voice] of VOICES.entries()) {
      if (voices.includes(voice)) continue;
      const x = 76 + i * 30 + (i > 2 ? 6 : 0);
      for (let y = 152; y < 180; y++) screen.rect(x + 1 + (y < 154 ? 2 : 0), y, 11 - (y < 154 ? 4 : 0), 1, (y + x) % 3 ? "1" : "2");
    }
    const pose = this.pose ?? ["left", "right", "low", "right"][Math.floor(now) % 4];
    const lift = this.pose || now % 1 > 0.3 ? 0 : 1;
    screen.image(maestro(pose), 160 - MAESTRO.feet[0], 132 - MAESTRO.feet[1] - lift);
    if (pose === "hold") {
      const x = 160 - MAESTRO.feet[0] + MAESTRO.tip[0], y = 132 - MAESTRO.feet[1] + MAESTRO.tip[1], long = 4 + Math.round(Math.sin(this.age * 0.2) * 2);
      for (let k = -long; k <= long; k++) {
        screen.px(x + k, y, Math.abs(k) < 2 ? "7" : "q");
        screen.px(x, y + k, Math.abs(k) < 2 ? "7" : "q");
      }
    }
    // A tiny wren listens on the rail.
    screen.anim("aria", this.still ? "idle_left" : "sing", time, 212, 128);
    for (const [voice, spot] of spots) if (spot.near) screen.anim(`voice_${voice}`, "idle", time, spot.x, spot.y + 12);
    for (const [voice, since] of this.lost) this.#leave(screen, voice, this.age - since);
    if (this.grey > 0) greyOut(screen, 151, 44, this.grey * 260, { soft: 12 });
  }

  /** Ribbons of notes between the Voices, as long as they sing. */
  #ribbons(screen, spots) {
    for (const [voice] of spots) {
      const at = VOICES.indexOf(voice);
      for (let k = 2; k < 26; k++) {
        const angle = (at / 6) * TURN + (this.time - k * 3.4) * 0.011;
        const x = 160 + Math.cos(angle) * 122, y = 74 + Math.sin(angle) * 40 + Math.sin(k * 0.5 - this.time * 0.1) * 2;
        if (k % 8 === 0) screen.sprite("music_note", VOICE_NOTES[voice], x, y + 4, { ghost: k > 16 });
        else if (k < 18 || k % 2) screen.px(x, y, { bass: "F", drums: "k", harmony: "v", pads: "H", echo: "L", lead: "p" }[voice]);
      }
    }
  }

  /** A Voice trembles, loses its colour, and is thrown over the land. */
  #leave(screen, voice, age) {
    this.from ??= {};
    const from = (this.from[voice] ??= this.#orbit(voice));
    const [dx, dy] = AWAY[voice];
    const fly = Math.max(0, age - 26);
    if (fly > 60) return;
    const far = (t) => t * t * 0.16;
    for (let k = 6; k >= 0; k--) {
      if (k && fly < k * 2) continue;
      const d = far(Math.max(0, fly - k * 2)), shiver = fly ? 0 : Math.round(Math.sin(age * 1.9) * 2);
      const scale = Math.max(0.3, 1 - fly / 80);
      screen.sprite(`voice_${voice}`, "idle0", from.x + dx * d + shiver, from.y + 12 + dy * d, { scale, ghost: k > 0, table: age % 6 < 3 && age < 26 ? null : k ? PALE : GREY });
    }
  }

  draw_memory(screen) {
    const { time } = this;
    screen.image(clockRoom(), 0, 0);
    // The hands of the clock
    for (const [angle, long, wide] of [[time * 0.0009 - 1.9, 34, 2], [time * 0.0108 - 1.2, 48, 1]]) {
      for (let d = 0; d < long; d++) screen.rect(160 + Math.cos(angle) * d - wide / 2, 66 + Math.sin(angle) * d - wide / 2, wide + 1, wide + 1, "J");
    }
    screen.disc(160, 66, 3, "I");
    // Dust in the light
    for (let i = 0; i < 26; i++) {
      const x = 90 + hash2(i, 81) * 140 + Math.sin(time * 0.01 + i) * 8, y = (hash2(i, 82) * 150 + time * 0.08 * (0.5 + hash2(i, 83))) % 150 + 14;
      if (Math.sin(time * 0.03 + i * 2) > -0.2) screen.px(x, y, i % 3 ? "M" : "7");
    }
    for (const actor of Object.values(this.actors)) {
      if (actor.hidden) continue;
      screen.shadow(actor.x, actor.y - 1, actor.sprite === "aria" ? 4 : 8);
    }
    for (const actor of Object.values(this.actors)) {
      if (actor.hidden) continue;
      const y = actor.y - (actor.z ?? 0);
      if (actor.sprite === "aria") {
        for (let dy = -15; dy <= 15; dy++) {
          for (let dx = -15; dx <= 15; dx++) {
            if ((dx + dy) & 1 || Math.hypot(dx, dy) > 12 + Math.sin(this.age * 0.09) * 2) continue;
            const at = (Math.round(y) - 6 + dy) * screen.w + Math.round(actor.x) + dx;
            if (at >= 0 && at < screen.pixels.length) screen.pixels[at] = LIGHTER[screen.pixels[at]];
          }
        }
      }
      screen.anim(actor.sprite, actor.anim, this.age, actor.x, y, { flipX: actor.flipX });
    }
    // The edges of a memory are not sharp.
    for (let y = 0; y < VIEW_H; y++) {
      for (let x = 0; x < VIEW_W; x++) {
        const d = Math.hypot((x - 160) / 178, (y - 90) / 100) + Math.sin(x * 0.05 + time * 0.012) * 0.03 + Math.sin(y * 0.07 - time * 0.01) * 0.03;
        const value = (d - 0.86) * 4 + BAYER[(y & 3) * 4 + (x & 3)] - 0.5;
        if (value > 0.3) screen.pixels[y * screen.w + x] = value > 0.9 ? C["0"] : DREAM[screen.pixels[y * screen.w + x]];
      }
    }
  }

  draw_eyes(screen) {
    screen.rect(0, 0, VIEW_W, VIEW_H, "0");
    // The rim of the bell, all around
    for (let k = 0; k < 3; k++) {
      const r = 132 + k * 17;
      for (let i = 0; i < 700; i++) {
        const angle = (i / 700) * TURN;
        screen.px(160 + Math.cos(angle) * r * 1.1, 84 + Math.sin(angle) * r * 0.62, k === 0 ? "a" : k === 1 ? "a" : "b");
      }
    }
    const { open } = this;
    for (const side of [-1, 1]) {
      const x = 160 + side * 15, y = 84, h = Math.round(open * 9);
      if (h <= 1) {
        for (let dx = -7; dx <= 7; dx++) screen.px(x + dx, y + Math.round((dx * dx) / 24) - 1, "c");
        continue;
      }
      for (let dy = -h; dy <= h; dy++) {
        const half = Math.round(Math.sqrt(1 - (dy / (h + 0.5)) ** 2) * 7);
        screen.rect(x - half, y + dy, half * 2 + 1, 1, "7");
      }
      const px = x + this.look[0] * 3, py = y + this.look[1] * 3;
      for (let dy = -5; dy <= 5; dy++) if (Math.abs(py + dy - y) < h) screen.rect(px - Math.round(Math.sqrt(25 - dy * dy) * 0.8), py + dy, Math.round(Math.sqrt(25 - dy * dy) * 1.6), 1, "a");
      if (h > 4) screen.rect(px - 2, py - 3, 2, 2, "7");
    }
  }
}
register("story_picture", Picture);
const DREAM = tones("0IIJJKL");

/**
 * The view from the top of the bell tower, painted at the left top corner of its room. look is
 * "festival", "quiet" (nothing moves), "day" or "night".
 */
export function drawBelfry(screen, { time, now, voices, look }) {
  const quiet = look === "quiet", party = look === "festival";
  screen.image(nightSky("warm"), 0, -92);
  if (party || look === "night") stars(screen, 60, 50, time);
  if (look !== "day") screen.image(moon(), 214, 0);
  screen.image(mountains(), 0, -14);
  if (party) fireworks(screen, time, 110, 280, 22, 40);
  screen.image(city(), 126, 34);
  screen.image(tower(party ? 1 : 0), 226, -4);
  screen.sprite("screen_tower_bell", quiet ? "swing1" : `swing${Math.round(Math.sin(now * Math.PI))}`, 246, 28);
  for (const [i, voice] of VOICES.entries()) {
    if (!voices.includes(voice)) continue;
    const angle = (i / 6) * TURN + time * 0.014;
    screen.anim(`voicelet_${voice}`, "idle", time, 246 + Math.cos(angle) * 34, 26 + Math.sin(angle) * 9);
  }
  if (quiet || look === "day") {
    const table = quiet ? PALE : HAZE;
    const [left, top, right, bottom] = screen.clip;
    for (let y = Math.max(top, screen.oy); y < Math.min(bottom, screen.oy + 82); y++) for (let x = Math.max(left, screen.ox); x < Math.min(right, screen.ox + VIEW_W); x++) screen.pixels[y * screen.w + x] = table[screen.pixels[y * screen.w + x]];
  }
  if (quiet) for (const [x, y, r] of [[168, 40, 14], [206, 34, 9], [70, 36, 11]]) stuckRocket(screen, x, y, r);
  screen.image(belfry(), 0, 0);
  if (party || quiet) flags(screen, 36, 284, 13, 13, quiet ? 9 : time);
}

// ---------------------------------------------------------------- the Quiet

/**
 * The grey of the Quiet over everything, but not in a circle around the player, who still hums.
 * Properties: r (pixels). Fields: goal (the radius that it grows to), speed (pixels per tick), and
 * cold (a list of things that stay grey inside of it).
 */
class Hush extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.always = true;
    this.keepRoom = true;
    this.r = props.r ?? 0;
    this.goal = props.goal ?? this.r;
    this.speed = props.speed ?? 0.5;
    this.follow();
  }

  follow() {
    const { player } = this.world;
    this.x = player.x;
    this.y = player.y - 8;
  }

  tick() {
    this.follow();
    this.r = approach(this.r, this.goal, this.speed);
    if (this.r > 400) this.dead = true;
  }

  drawOver(screen) {
    // It breathes with the beat, as long as there is one.
    const { beat } = this.world;
    const pulse = beat.playing ? (1 - beat.phase) ** 2 * 3 : Math.sin(this.age * 0.05) * 1.5;
    greyOut(screen, this.x + screen.ox, this.y + screen.oy, this.r + pulse, { outside: true, soft: 5 });
  }
}
register("story_hush", Hush);

/**
 * A scene that starts as soon as the player has arrived at its place. Properties: run (a
 * conversation), silent (no music from the first moment), and hush (grey from the first moment: pixels
 * of colour around the player).
 */
class SceneStart extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.always = true;
    this.started = false;
  }

  get close() {
    return this.distance(this.world.player) < 40;
  }

  onSpawn() {
    const { world, props } = this;
    if (!this.close) return;
    if (props.silent) world.audio.stop();
    if (props.hush !== undefined && !world.all("story_hush").length) world.spawn("story_hush", this.x, this.y, { r: props.hush });
  }

  tick() {
    const { world } = this;
    if (this.started || !this.close || world.warping || world.slide || world.scripts.some((script) => !script.free)) return;
    this.started = true;
    world.run((c) => TALKS[this.props.run](c, this), { then: () => this.remove() });
  }
}
register("story_scene", SceneStart);

const Npc = kindOf("npc");

/** Somebody of the story, who can be cold: grey, and still in the middle of a move. Set cold at any time. */
class Person extends Npc {
  constructor(world, x, y, props) {
    super(world, x, y, props);
    this.cold = props.cold ?? false;
    this.always = true;
  }

  draw(screen) {
    let anim = this.posed ?? this.props.anim ?? "idle";
    if (!hasAnim(this.sprite, anim)) anim = `${anim}_${this.dir}`;
    if (!hasAnim(this.sprite, anim)) anim = `idle_${this.dir}`;
    if (!hasAnim(this.sprite, anim)) anim = "idle_down";
    const lift = this.talking && this.age % 16 < 8 && !this.cold ? 1 : 0;
    screen.anim(this.sprite, anim, this.cold ? 0 : this.age, this.x, this.bottom - this.z + 1 - lift, { table: this.cold ? GREY : null });
  }
}
register("story_person", Person);

/**
 * Tick in the open, who flies around the player. Properties: follow (false to stay). Fields: to ({ x, y }
 * in pixels, a place to fly to instead of the player) and hiding (true to go back into the scarf).
 */
class Beetle extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 8, h: 6, ...props });
    this.always = true;
    this.layer = "sky";
    this.shadow = 3;
    this.z = 10;
    this.to = null;
    this.hiding = false;
  }

  tick() {
    const { player, dialog } = this.world;
    const side = player.dir === "left" ? 1 : -1;
    const goal = this.hiding ? { x: player.x, y: player.y } : this.to ?? { x: player.x + side * 17, y: player.y - 1 };
    const dx = goal.x - this.x, dy = goal.y - this.y;
    this.x += dx * 0.09;
    this.y += dy * 0.09;
    this.z = this.hiding ? approach(this.z, 6, 0.5) : 12 + Math.sin(this.age * 0.1) * 2.5;
    this.flipX = this.x > player.x;
    this.talks = dialog?.who === "tick";
    if (this.hiding && Math.hypot(dx, dy) < 3) this.dead = true;
  }

  draw(screen) {
    screen.anim("tick", this.talks && !this.world.dialog.full ? "talk" : "fly", this.age, this.x, this.bottom - this.z, { flipX: this.flipX });
  }
}
register("story_tick", Beetle);

// ---------------------------------------------------------------- the bell tower

/** The great bell of Prelude. Properties: talk (a conversation). Fields: sleeper (Chip is in it), and ring(). */
class GreatBell extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { w: 44, h: 12, ...props });
    this.solid = true;
    this.shadow = 25;
    this.light = { r: 46, strength: 0.5 };
    this.swing = 0;
    this.sleeper = false;
    this.always = true;
    this.promptY = y - 62;
  }

  interact() {
    const talk = TALKS[this.props.talk];
    this.world.run((c) => talk(c, this));
  }

  ring() {
    this.swing = 90;
    this.world.sound("bell", { pitch: 0.6 });
    this.world.fx("ring_shout", this.x, this.y - 6);
  }

  tick() {
    if (this.swing > 0) this.swing--;
  }

  draw(screen) {
    // The chain between the beam and the bell
    for (let y = 12; y < this.bottom - 66; y++) screen.rect(this.x - 2, y, 4, 1, y % 5 === 4 ? "1" : "3");
    for (let y = 12; y < this.bottom - 66; y++) screen.px(this.x - 1, y, y % 5 === 4 ? "2" : "5");
    const lean = this.swing ? Math.round(Math.cos(this.swing * 0.22) * (this.swing / 90 + 0.3)) : 0;
    screen.sprite("story_bell", ["left", "still", "right"][lean + 1], this.x, this.bottom - 5);
    if (this.sleeper) screen.anim("story_tail", "idle", this.age, this.x + 21, this.bottom + 1);
  }
}
register("story_bell", GreatBell);

/**
 * The pendulum of the clock, which swings through the corridor with the music. It bumps into who
 * walks, and rolls of the player go under it. Properties: long and wide (pixels), still (a condition: it has stopped).
 */
class Pendulum extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { ...props, w: 24, h: 10 });
    this.layer = "sky";
    this.always = true;
    this.shadow = 11;
    this.home = x;
    this.long = props.long ?? 104;
    this.angle = 0;
    this.rest = 0;
    this.bumps = 0;
    this.side = 0;
    this.tick();
  }

  tick() {
    const { world } = this;
    const { beat, player } = world;
    if (this.rest > 0) this.rest--;
    this.stopped = Boolean(world.state.flags.story_quiet);
    const now = beat.count + beat.phase;
    this.angle = this.stopped ? 0.46 : Math.cos((now * Math.PI) / 2) * 0.64;
    this.x = this.home + Math.sin(this.angle) * this.long;
    this.z = this.long * (1 - Math.cos(this.angle)) + 3;
    const side = Math.floor(now / 2) % 2;
    if (side !== this.side && !this.stopped) world.soundAt("count", this, { volume: 0.5, pitch: side ? 0.5 : 0.62 });
    this.side = side;
    if (this.stopped || this.rest || world.busy || Math.abs(player.x - this.x) > 15 || Math.abs(player.y - this.y) > 11) return;
    this.rest = 34;
    if (player.state === "roll") {
      world.fx("glint", player.x, player.y - 10);
      world.sound("star");
      return;
    }
    this.bumps++;
    const way = player.y < this.y ? -1 : 1;
    player.stop();
    if (this.bumps === 1 || this.bumps % 4 === 0) world.run((c) => TALKS.story_bonk(c, this));
    player.push(0, way, 3.3);
    player.hop(1.7);
    world.sound("bounce");
    world.sound("cymbal_hit", { pitch: 0.5, volume: 0.6 });
    world.fx("hit_spark", (player.x + this.x) / 2, player.y - 6);
    world.shake(6, 1);
  }

  draw(screen) {
    const y = this.bottom - this.z - 12, top = this.bottom - this.long - 30;
    for (let d = 0; d < this.long + 10; d++) {
      const x = this.home + Math.sin(this.angle) * d, py = top + Math.cos(this.angle) * d;
      if (py > y - 8) break;
      screen.rect(x - 1, py, 3, 1, "0");
      screen.px(x, py, d % 3 ? "o" : "p");
    }
    screen.sprite("story_pendulum", "idle", this.x, y);
  }
}
register("story_pendulum", Pendulum);

/** A wheel of the clock on the wall, which turns a tooth on each beat until the clock stops. Properties: sprite, way (1 or -1). */
class Cog extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { ...props, w: 8, h: 8 });
    this.turned = 0;
    this.sort = 20;
  }

  tick() {
    const { world } = this;
    if (world.beatTick && !(world.state.flags.story_quiet && !world.state.flags.awake)) this.turned = 6;
    if (this.turned > 0) {
      this.turned--;
      this.angle = (this.angle ?? 0) + (this.props.way ?? 1) / 72;
    }
  }

  draw(screen) {
    screen.sprite(this.props.sprite, undefined, this.x, this.bottom + 8, { angle: this.angle || 0.001 });
  }
}
register("story_gear", Cog);

/** The rope of the great bell, which hangs through every floor. Properties: long (pixels, down from the ceiling), cut (it ends in the air). */
class Rope extends Entity {
  constructor(world, x, y, props) {
    super(world, x, y, { ...props, w: 6, h: 6 });
    this.always = true;
    this.shadow = 0;
  }

  draw(screen) {
    const { cut } = this.props;
    const long = this.props.long ?? 90;
    const calm = this.world.state.flags.story_quiet && !this.world.state.flags.awake;
    const top = this.bottom - long - (cut ? 26 : 0);
    if (!cut) {
      screen.rect(this.x - 6, this.bottom - 2, 13, 4, "0");
      screen.rect(this.x - 5, this.bottom - 3, 11, 5, "0");
      screen.rect(this.x - 6, this.bottom - 4, 13, 1, "b");
    }
    for (let d = 0; d < long; d++) {
      const sway = cut && !calm ? Math.sin(this.age * 0.035) * 5 * (d / long) ** 2 : 0;
      const x = Math.round(this.x + sway);
      screen.rect(x - 2, top + d, 4, 1, "0");
      screen.rect(x - 1, top + d, 2, 1, d % 4 < 2 ? "f" : "d");
      if (d % 4 === 1) screen.px(x, top + d, "9");
      if (cut && d > long - 5) screen.px(x - 2 + ((d * 7) % 5), top + d, "f");
    }
  }
}
register("story_rope", Rope);
