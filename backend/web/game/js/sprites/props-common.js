// Things that stand in many regions: caves, bell shrines, song stones and statues.

import { building, defineSprite, part, crag, ivy, round, bell, slope, tufts, column, hash2, pick } from "./props-kit.js";
import { defineRecolour } from "../gfx/sprite.js";

/** The dark inside of a cave: an opening with a round top, its middle at cx. */
function hole(p, cx, top, bottom, half) {
  part(p, (q) => {
    for (let y = top; y < bottom; y++) {
      const t = Math.min(1, (y - top) / (half * 0.9)), wobble = Math.sin(y * 0.7) * 0.8;
      const reach = half * Math.sqrt(1 - (1 - t) ** 2.2) + wobble * t;
      for (let x = Math.round(cx - reach); x < Math.round(cx + reach); x++) {
        const deep = (y - top) / (bottom - top), near = Math.abs(x + 0.5 - cx) / Math.max(1, reach);
        q.px(x, y, deep > 0.86 && near < 0.9 ? "2" : deep > 0.7 && near < 0.8 ? "1" : "0");
      }
    }
  }, "1");
}

defineSprite("cave_mouth", {
  size: [44, 38],
  frames: {
    idle: (p) => {
      crag(p, [[1, 37], [2, 20], [7, 10], [15, 3], [28, 2], [37, 9], [42, 20], [43, 37]], "23456", { seed: 5, size: 9 });
      hole(p, 22, 11, 37, 14);
      // A few teeth of stone above, and stones at its sides
      for (const [x, h] of [[14, 4], [20, 6], [27, 5], [31, 3]]) for (let j = 0; j < h; j++) p.rect(x + (j >> 1), 12 + (x === 14 || x === 31 ? 3 : 0) + j, Math.max(1, 3 - j * 0.7), 1, j < 2 ? "4" : "3");
      part(p, (q) => q.ball(6, 34, 4.5, 3, "23456").ball(38, 34, 4, 3, "23456"));
      p.rect(11, 37, 22, 1, "2");
    },
  },
});

defineSprite("cave_mouth_b", {
  size: [60, 54],
  frames: {
    idle: (p) => {
      crag(p, [[1, 53], [2, 34], [8, 20], [17, 8], [30, 2], [42, 6], [52, 18], [58, 34], [59, 53]], "23456", { seed: 12, size: 11 });
      hole(p, 30, 24, 53, 13);
      crag(p, [[1, 53], [2, 44], [8, 39], [14, 43], [17, 53]], "23456", { seed: 3, size: 8 });
      crag(p, [[43, 53], [45, 44], [51, 40], [57, 44], [59, 53]], "23456", { seed: 9, size: 8 });
      ivy(p, [[14, 16, 7], [9, 24, 5], [44, 12, 7], [36, 7, 5], [52, 26, 5]], { seed: 4, ramp: "rstuv" });
      for (const [x, n] of [[20, 7], [25, 4], [38, 8]]) for (let j = 0; j < n; j++) p.px(x + (j & 1), 24 + j, j % 3 === 2 ? "u" : "t");
      tufts(p, 2, 53, 15, { seed: 2 });
      tufts(p, 44, 53, 14, { seed: 5 });
    },
  },
});

// The same caves in the rock of other regions
for (const name of ["cave_mouth", "cave_mouth_b"]) {
  defineRecolour(`${name}_sand`, name, "23456rstuv", "bcde9bcde8");
  defineRecolour(`${name}_snow`, name, "3456rstuv", "EFGHFGHH7");
  defineRecolour(`${name}_ash`, name, "23456rstuv", "0abb20abbm");
}

/** A stone with a song on it. glow goes from 0 (asleep) to 2 (bright). */
const songStone = (glow) => (p) => {
  part(p, (q) => {
    for (let y = 2; y < 38; y++) {
      const t = (y - 2) / 36, r = y < 14 ? 10 * Math.sqrt(1 - ((14 - y) / 12.5) ** 2) : 10 + (t - 0.33) * 1.6;
      for (let x = Math.round(14 - r); x < Math.round(14 + r); x++) {
        const u = (x + 0.5 - 14) / r;
        const chip = hash2((x + (y >> 2)) >> 1, y >> 1, 6) < 0.07 && Math.abs(u) > 0.5;
        const edge = Math.abs(u) > 0.78 || y < 5;
        q.px(x, y, pick("23456", (edge ? (u < 0.1 ? 4 : 1.6) : 2.4) - t * 0.5 - (chip ? 1 : 0)));
      }
    }
    q.rect(1, 36, 26, 5, "4").rect(1, 36, 26, 1, "6").rect(1, 40, 26, 1, "3").rect(9, 37, 1, 3, "3").rect(18, 37, 1, 3, "3");
  });
  const light = ["3", "A", "B"][glow], bright = ["3", "B", "7"][glow], dim = ["3", "z", "A"][glow];
  // Lines and notes, cut into it
  for (let n = 0; n < 5; n++) p.rect(7, 15 + n * 3, 14, 1, glow ? dim : "3");
  for (const [x, y] of [[8, 24], [12, 19], [17, 22]]) p.rect(x, y, 3, 2, light).rect(x + 2, y - 5, 1, 6, light).px(x, y, bright);
  p.rect(14, 14, 5, 1, light);
  p.rect(12, 8, 4, 4, dim).rect(13, 7, 2, 6, light).rect(13, 9, 2, 2, bright);
  if (glow) for (const [x, y] of glow === 1 ? [[2, 12], [25, 20], [22, 3]] : [[3, 8], [24, 14], [25, 28], [5, 1]]) p.px(x, y, "B").px(x, y - 1, "A");
  ivy(p, [[4, 37, 4], [23, 34, 4]], { seed: 6 });
  tufts(p, 2, 41, 24, { seed: 4, chance: 0.4 });
};

defineSprite("song_stone", {
  size: [28, 42],
  frames: { idle: songStone(0), glow0: songStone(1), glow1: songStone(2) },
  anims: { idle: { frames: ["idle"] }, glow: { frames: ["glow0", "glow1"], rate: 24 } },
});

/** The shrine of a bell. Before it has been rung, the bell is dull and has cobwebs. */
const shrine = (rung, tilt = 0, ring = 0) => (p) => {
  const cx = 27;
  // Round steps
  part(p, (q) => {
    for (const [y, r, h] of [[56, 25, 6], [51, 21, 5]]) {
      for (let x = Math.round(cx - r); x < Math.round(cx + r); x++) {
        const u = (x + 0.5 - cx) / r, bow = Math.round(Math.sqrt(1 - u * u) * 4);
        q.rect(x, y - bow, 1, bow * 2 + h, pick("3456", 2.6 - Math.max(0, u + 0.2) * 1.6)).rect(x, y - bow, 1, bow * 2, "6").px(x, y + bow - 1, "7").px(x, y + bow + h - 1, "3");
      }
    }
  });
  if (rung) for (let a = 0; a < 40; a++) p.px(cx - 0.5 + Math.cos((a * Math.PI) / 20) * 14, 51 + Math.sin((a * Math.PI) / 20) * 3, a % 4 < 2 ? "A" : "B");
  // Behind the bell
  if (rung) {
    for (let y = 18; y < 48; y++) for (let x = 14; x < 41; x++) {
      const d = Math.hypot(x + 0.5 - cx, y - 32);
      if (d < 12 && (d < 9 || (x + y) & 1)) p.px(x, y, d < 9 ? "B" : "A");
    }
  }
  for (const x of [9, 40]) part(p, (q) => column(q, x, 20, 6, 33, { ramp: "34567", head: 4, base: 4, flutes: false }));
  part(p, (q) => q.rect(8, 17, 38, 4, "o").rect(8, 17, 38, 1, "q").rect(8, 20, 38, 1, "m"));
  part(p, (q) => q.rect(cx - 1, 20, 2, 5, "d"));
  bell(p, cx, 25, 16, rung ? "345667" : "23345", { tilt });
  if (!rung) {
    // Cobwebs, and a small crack of silence
    for (const [x0, y0, x1, y1] of [[15, 21, 22, 26], [15, 26, 20, 23], [15, 31, 25, 22], [39, 21, 33, 27], [39, 27, 34, 23]]) p.line(x0, y0, x1, y1, "5");
  } else {
    p.rect(cx - 5 + tilt, 30, 2, 5, "7");
    if (ring) for (const side of [-1, 1]) for (let j = -5; j <= 5; j++) {
      const x = cx - 0.5 + side * (10 + ring * 4 - j * j * 0.12);
      p.px(x, 34 + j, ring === 1 ? "q" : "p");
    }
  }
  slope(p, { cx, y: 5, top: 6, bottom: 48, h: 14, ramp: rung ? "CDEFG" : "CCDE4", curve: 1.5, sag: 0, course: 4, w: 5, ridge: false, seed: 5 });
  part(p, (q) => q.rect(cx - 3, 4, 6, 2, rung ? "o" : "4").ellipse(cx - 0.5, 2.5, 2, 2, rung ? "p" : "5").px(cx - 1, 2, rung ? "7" : "6"));
  if (!rung) ivy(p, [[10, 50, 5], [44, 46, 5], [12, 18, 4], [38, 14, 5]], { seed: 3 });
  else for (const [x, y] of [[4, 14], [49, 24], [6, 40], [50, 8]]) p.px(x, y, "7").px(x - 1, y, "B").px(x + 1, y, "B").px(x, y - 1, "B").px(x, y + 1, "B");
};

defineSprite("bell_shrine", {
  size: [54, 68],
  frames: {
    silent: shrine(false),
    rung: shrine(true),
    ring0: shrine(true, 1, 1),
    ring1: shrine(true, 0, 2),
    ring2: shrine(true, -1, 1),
  },
  anims: {
    silent: { frames: ["silent"] },
    rung: { frames: ["rung"] },
    ring: { frames: ["ring0", "ring1", "ring2", "ring1"], rate: 6 },
  },
});

/** An owl of stone that guards a hall, with a harp in its wings. */
building("dungeon_statue", [26, 46], (p) => {
  part(p, (q) => {
    q.rect(2, 36, 22, 9, "3").rect(2, 36, 22, 2, "5").rect(2, 36, 3, 9, "4").rect(2, 44, 22, 1, "2").rect(8, 39, 10, 3, "2").rect(8, 39, 10, 1, "1");
    q.rect(4, 33, 18, 3, "4").rect(4, 33, 18, 1, "6");
  });
  part(p, (q) => {
    for (let y = 3; y < 34; y++) {
      const r = y < 17 ? 9 - ((y - 10) / 8) ** 2 * (y > 10 ? 1.4 : 0) : 9.6 - ((y - 23) / 11) ** 2 * 2.6;
      const top = y < 10 ? Math.sqrt(1 - ((10 - y) / 7.5) ** 2) : 1;
      for (let x = Math.round(13 - r * top); x < Math.round(13 + r * top); x++) {
        const u = (x + 0.5 - 13) / r, v = (y - 10) / 22;
        const feather = y > 16 && Math.abs(u) > 0.5 && (y + Math.round(Math.abs(u) * 4)) % 4 === 0;
        q.px(x, y, pick("23456", 4.1 - Math.max(0, u + 0.4) * 1.9 - Math.max(0, v) * 1 - (feather ? 1.2 : 0)));
      }
    }
    q.poly([[4, 10], [3, 0], [11, 5]], "5").line(3, 1, 10, 5, "6").poly([[22, 10], [23, 0], [15, 5]], "4");
  });
  const eye = p.night ? "A" : "1";
  for (const x of [8.5, 17]) p.ellipse(x - 0.5, 10, 3.4, 3.4, x < 10 ? "7" : "6").ellipse(x - 0.5, 10, 2, 2, eye).px(x - 1, 9, p.night ? "7" : "4");
  p.rect(12, 11, 2, 3, "2").px(12, 11, "6");
  // The harp
  part(p, (q) => q.line(9, 17, 9, 30, "4").line(9, 30, 17, 27, "4").line(9, 17, 17, 20, "6").line(17, 20, 17, 27, "3"), "2");
  for (const x of [11, 13, 15]) p.rect(x, 19, 1, 10, x === 13 ? "6" : "5");
  for (const x of [8, 11, 15, 18]) p.rect(x, 32, 2, 2, "5").px(x, 34, "2");
});
