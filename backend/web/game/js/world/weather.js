// The sky: rain, snow, leaves, fog, and the light of each time of the day.

import { VIEW_W, PLAY_H, clamp } from "../core/const.js";
import { hash2 } from "../core/rng.js";

const SKIES = {
  day: { tint: [1, 1, 1], dark: 0, darkTint: [0.3, 0.3, 0.5] },
  dusk: { tint: [1, 0.86, 0.86], dark: 0.3, darkTint: [0.42, 0.3, 0.5] },
  night: { tint: [0.8, 0.9, 1], dark: 0.58, darkTint: [0.2, 0.22, 0.46] },
};

/** What each kind of weather throws: how many pieces, and how they move and look. */
const KINDS = {
  rain: { count: 90, vx: -1.2, vy: 5.5, length: 5, colours: "FG", tint: [0.86, 0.92, 1] },
  storm: { count: 150, vx: -2.4, vy: 6.5, length: 7, colours: "FG", tint: [0.72, 0.78, 0.95] },
  snow: { count: 60, vx: -0.35, vy: 0.75, sway: 0.5, colours: "7H6", size: 1 },
  blizzard: { count: 150, vx: -3, vy: 1.4, sway: 0.4, colours: "7H6", size: 2, tint: [0.92, 0.96, 1] },
  leaves: { count: 12, vx: -0.6, vy: 0.5, sway: 1, colours: "uvwo", size: 2 },
  petals: { count: 12, vx: -0.5, vy: 0.45, sway: 1, colours: "QPg", size: 2 },
  ash: { count: 40, vx: 0.3, vy: 0.45, sway: 0.5, colours: "543k", size: 1 },
  embers: { count: 26, vx: 0.25, vy: -0.6, sway: 0.7, colours: "okp", size: 1 },
  sand: { count: 60, vx: -4, vy: 0.4, length: 6, flat: true, colours: "98f", tint: [1, 0.95, 0.85] },
  spores: { count: 24, vx: 0.1, vy: -0.15, sway: 0.6, colours: "ABwP", size: 1 },
  fog: { count: 0, fog: true, tint: [0.92, 1, 0.92] },
  dust: { count: 14, vx: 0.08, vy: -0.05, sway: 0.4, colours: "45", size: 1 },
};

export class Weather {
  constructor(world) {
    this.world = world;
    this.kind = null;
    this.amount = 0; // from 0 to 1. Changes come slowly
    this.tintNow = [1, 1, 1];
    this.darkNow = 0;
    this.darkTintNow = [0.3, 0.3, 0.5];
    this.ready = false;
  }

  /** The weather of this place: that of a cutscene or song, the room, the region or the map. */
  get wanted() {
    const { world } = this;
    if (this.override !== undefined && this.override !== null) return this.override;
    const own = world.room?.weather ?? world.region?.weather ?? world.map?.options.weather ?? null;
    return own;
  }

  get outdoors() {
    const { map } = this.world;
    return Boolean(map && (map.regions.length || map.options.outdoors));
  }

  tick() {
    const sky = SKIES[this.outdoors ? this.world.skyOverride ?? this.world.state.sky : "day"];
    const speed = this.ready ? 0.02 : 1;
    if (this.kind !== this.wanted) {
      this.amount -= this.ready ? 0.02 : 1;
      if (this.amount <= 0) {
        this.kind = this.wanted;
        this.amount = 0;
      }
    } else {
      this.amount = Math.min(1, this.amount + speed);
    }
    const kind = KINDS[this.kind];
    const own = this.world.region?.tint ?? this.world.map?.options.tint ?? [1, 1, 1];
    const goal = sky.tint.map((value, i) => value * own[i] * (kind?.tint ? 1 + (kind.tint[i] - 1) * this.amount : 1));
    this.tintNow = this.tintNow.map((value, i) => snap(value + (goal[i] - value) * Math.max(speed, 0.03), goal[i]));
    const dark = this.outdoors ? clamp(sky.dark + (this.world.region?.dark ?? 0), 0, 1) : 0;
    this.darkNow = snap(this.darkNow + (dark - this.darkNow) * Math.max(speed, 0.03), dark);
    this.darkTintNow = sky.darkTint;
    this.ready = true;
  }

  // Rounded, because the table of colours is made again each time that they change.
  get tint() { return this.tintNow.map((value) => Math.round(value * 32) / 32); }
  get darkTint() { return this.darkTintNow; }
  get darkness() { return Math.round(this.darkNow * 64) / 64; }

  draw(screen, cx, cy) {
    const kind = KINDS[this.kind];
    if (!kind || this.amount <= 0) return;
    const age = this.world.age;
    const count = Math.round(kind.count * this.amount);
    for (let i = 0; i < count; i++) {
      const depth = 0.6 + hash2(i, 3) * 0.8;
      const sway = kind.sway ? Math.sin(age * 0.03 + i) * kind.sway * 12 : 0;
      const x = mod(hash2(i, 1) * 997 + age * kind.vx * depth + sway - cx, VIEW_W + 20) - 10 + cx;
      const y = mod(hash2(i, 2) * 991 + age * kind.vy * depth - cy, PLAY_H + 20) - 10 + cy;
      const colour = kind.colours[i % kind.colours.length];
      if (kind.length) {
        for (let k = 0; k < kind.length; k++) screen.px(x + (kind.flat ? k : (k * kind.vx) / kind.vy), kind.flat ? y : y + k, colour);
      } else {
        screen.rect(x, y, kind.size, kind.size > 1 && (age + i * 7) % 40 < 20 ? 1 : kind.size, colour);
      }
    }
    if (kind.fog) this.#fog(screen, cx, cy);
  }

  /** Bands of mist that drift, drawn as a pattern of points. */
  #fog(screen, cx, cy) {
    const age = this.world.age * 0.25;
    for (let y = 0; y < PLAY_H; y += 2) {
      for (let x = 0; x < VIEW_W; x += 2) {
        const wx = x + cx + age, wy = y + cy;
        const value = Math.sin(wx * 0.021 + Math.sin(wy * 0.05) * 1.4) + Math.sin(wy * 0.037 - wx * 0.009 + age * 0.01);
        if (value > 1.05 && ((x + y) >> 1) % 2 === 0) screen.shade(x + cx, y + cy, 1, 1, -1);
      }
    }
  }
}

const mod = (value, size) => ((value % size) + size) % size;
const snap = (value, goal) => (Math.abs(value - goal) < 0.004 ? goal : value);
