// The Windmill Highlands with the Clockwork Mill, and Frostfell with its cathedral.

import {
  building, defineSprite, part, box, dim, slope, gable, gableWall, pane, door, chimney, footing, beam, ivy, round,
  dome, planks, bricks, rubble, plaster, tufts, stamp, logs, crag, shine, hash2, pick,
} from "./props-kit.js";

/** A cog wheel. turn is how many teeth it has turned. It repeats after teeth / spokes of them. */
export function gear(p, cx, cy, r, { ramp = "bmnop", teeth = 12, spokes = 4, turn = 0, hub = "3456" } = {}) {
  return part(p, (q) => {
    const reach = Math.ceil(r + 3);
    for (let y = -reach; y <= reach; y++) {
      for (let x = -reach; x <= reach; x++) {
        const d = Math.hypot(x, y), angle = Math.atan2(y, x) / (Math.PI * 2) + 1;
        const tooth = (angle * teeth + turn) % 1;
        const edge = tooth < 0.55 ? r + Math.max(2, r * 0.13) : r;
        if (d > edge) continue;
        const spoke = (angle * spokes + (turn * spokes) / teeth) % 1;
        const arm = Math.abs(spoke - 0.5) * d * 2 * Math.PI / spokes;
        const nx = x / r, ny = y / r;
        const lit = (-nx * 0.6 - ny * 0.8) / Math.max(0.3, Math.hypot(nx, ny));
        if (d > r * 0.72) q.px(cx + x, cy + y, pick(ramp, 2.5 + lit * 1.3 - (d > r - 1 && tooth >= 0.55 ? 0.7 : 0) - (d < r * 0.72 + 1.2 ? lit * 2.4 : 0)));
        else if (d < r * 0.26) q.px(cx + x, cy + y, d < r * 0.09 + 0.6 ? "1" : pick(hub, 1.8 + lit * 1.6));
        else if (arm < Math.max(1.2, r * 0.1)) q.px(cx + x, cy + y, pick(ramp, 2.6 + lit * 0.8));
      }
    }
  });
}

// The sails turn a quarter in four frames, because all four of them look the same.
defineSprite("windmill_sails", {
  size: [108, 108],
  anchor: [54, 54],
  frames: Object.fromEntries([0, 1, 2, 3].map((n) => [`turn${n}`, (p) => {
    const turn = ((n + 0.35) * Math.PI) / 8;
    part(p, (q) => {
      for (let y = 0; y < 108; y++) {
        for (let x = 0; x < 108; x++) {
          const dx = x + 0.5 - 54, dy = y + 0.5 - 54;
          for (let blade = 0; blade < 4; blade++) {
            const a = turn + (blade * Math.PI) / 2, cos = Math.cos(a), sin = Math.sin(a);
            const along = dx * cos + dy * sin, side = -dx * sin + dy * cos;
            if (along < 3 || along > 52) continue;
            const facing = [2, 2.4, 1.7, 1.4][blade];
            if (Math.abs(side) <= 1.5) q.px(x, y, side < 0 ? "e" : "c");
            else if (along > 12 && side > 0 && side < 12.5) {
              const rung = (along - 12) % 10, rim = side > 11 || along > 50.6 || along < 13.4;
              if (rim) q.px(x, y, "d");
              else if (rung < 1.4) q.px(x, y, "e");
              else q.px(x, y, pick("89g7", facing + (side < 4 ? 0.7 : side > 9 ? -0.7 : 0) - (rung > 8.4 ? 0.8 : 0)));
            }
          }
        }
      }
    });
    part(p, (q) => q.ball(53.5, 53.5, 5, 5, "bcdef").ellipse(53, 53, 1.4, 1.4, "p"));
  }])),
  anims: { turn: { frames: ["turn0", "turn1", "turn2", "turn3"], rate: 8 } },
});

/** A round wall that gets narrower to its top. half(y) is its half width. */
function roundTower(p, cx, top, bottom, half, paint) {
  return part(p, (q) => {
    for (let y = top; y < bottom; y++) {
      const r = half(y);
      for (let x = Math.round(cx - r); x < Math.round(cx + r); x++) {
        const u = (x + 0.5 - cx) / r, bow = Math.sqrt(1 - Math.min(1, u * u)) * r * 0.14;
        const colour = paint(u, y, bow, Math.asin(Math.max(-1, Math.min(1, u))) * r);
        if (colour) q.px(x, y, colour);
      }
    }
  });
}

building("windmill", [76, 132], (p) => {
  const cx = 38, half = (y) => 16 + ((y - 34) / 97) ** 1.2 * 13;
  const stones = rubble("4567", { size: 8, seed: 5 });
  roundTower(p, cx, 34, 131, half, (u, y, bow, turn) => {
    const lit = 3.6 - Math.abs(u + 0.36) * 1.9 - Math.max(0, u - 0.4) * 1.6;
    if (y > 98 + bow) {
      const colour = stones(Math.round(turn) + 80, Math.round(y - bow));
      return pick("234567", "234567".indexOf(colour) - Math.abs(u + 0.3) * 1.7);
    }
    const flake = hash2(Math.round(turn) >> 2, y >> 1, 4) < 0.05;
    return pick("48f9g7", lit * 1.45 - (flake ? 1 : 0) - (y < 41 ? 1 : 0));
  });
  // A place where the plaster fell off
  for (const [x, y] of [[21, 70], [48, 88]]) part(p, (q) => box(q, x, y, 9, 7, bricks("cdef", { w: 5, h: 3, seed: x })), "8");
  pane(p, 33, 52, 11, 14, { arch: "g", rim: "e" });
  // The balcony
  part(p, (q) => {
    for (let x = 6; x < 70; x++) {
      const u = (x + 0.5 - 38) / 32, y = 92 + Math.round(Math.sqrt(1 - u * u) * 6);
      q.rect(x, y, 1, 5, "d").px(x, y, "f").px(x, y + 1, "e").px(x, y + 4, "b");
      if (x % 8 === 2) q.rect(x, y - 9, 2, 9, "d").rect(x, y - 9, 1, 9, "e").rect(x, y + 5, 2, 3, "c");
      q.rect(x, y - 10, 1, 2, "e").px(x, y - 10, "f");
    }
  });
  dome(p, { cx, y: 8, r: 21, h: 27, ramp: "xxyzAB", ribs: 7 });
  part(p, (q) => q.rect(16, 33, 44, 4, "d").rect(16, 33, 44, 1, "f").rect(16, 36, 44, 1, "b"));
  part(p, (q) => q.rect(37, 1, 2, 8, "5").ellipse(37.5, 3, 2, 2, "p").px(37, 2, "q"));
  part(p, (q) => q.rect(32, 24, 12, 12, "c").rect(32, 24, 12, 1, "e").rect(34, 26, 8, 8, "b"));
  door(p, 30, 107, 24, { ramp: "hijkl", frame: "2456", kind: "arch" });
  tufts(p, 9, 131, 20, { seed: 4 });
  tufts(p, 48, 131, 19, { seed: 6 });
  part(p, (q) => q.ball(12, 124, 6, 6, "89g7").rect(9, 117, 6, 3, "8").rect(10, 116, 4, 1, "9")); // a sack of flour
}, { anchor: [38, 132] });

const millFrame = (turn, night) => (p) => {
  p.night = night;
  const wall = bricks("3456", { w: 9, h: 5, seed: 7, plain: 0.35 });
  // The wings, with planks above stone
  part(p, (q) => {
    box(q, 12, 104, 160, 71, planks("abcd", { w: 7, seed: 3 }));
    box(q, 12, 138, 160, 37, wall);
    footing(q, 12, 167, 160, 8, { size: 9 });
    for (const x of [12, 46, 132, 168]) beam(q, x, 104, 4, 64);
    beam(q, 12, 134, 160, 4);
    dim(q, 12, 104, 160, 6);
  });
  slope(p, { cx: 92, y: 72, top: 126, bottom: 178, h: 36, ramp: "xxyzA", curve: 1.7, sag: 0, seed: 12, w: 7 });
  // Openings that show the works inside
  for (const [x, y, w, h] of [[14, 112, 34, 50], [134, 110, 36, 52]]) part(p, (q) => q.rect(x, y, w, h, "1").rect(x, y, w, 2, "0"), "0");
  gear(p, 29, 140, 21, { turn, teeth: 12, spokes: 6 });
  gear(p, 44, 116, 8, { ramp: "23456", turn: -turn, teeth: 8, hub: "mnop" });
  gear(p, 153, 126, 14, { ramp: "23456", turn: -turn, teeth: 10, spokes: 5, hub: "mnop" });
  gear(p, 158, 154, 11, { turn, teeth: 8 });
  gear(p, 137, 146, 7, { ramp: "bcdef", turn: -turn, teeth: 8 });
  // The tower
  const half = (y) => 26 + ((y - 38) / 137) ** 1.3 * 13;
  roundTower(p, 92, 38, 175, half, (u, y, bow, along) => {
    const row = Math.floor((y - bow) / 6), v = (y - bow) - row * 6, across = along + (row & 1 ? 6 : 0) + 300;
    const seam = v < 1 || across % 12 < 1;
    const lit = 4.4 - Math.abs(u + 0.36) * 2.4 - Math.max(0, u - 0.4) * 1.6 + (hash2(Math.floor(across / 12), row, 5) - 0.5) * 0.9;
    return pick("234567", lit - (seam ? 1.2 : 0) - (y < 46 ? 1.4 : 0));
  });
  dome(p, { cx: 92, y: 4, r: 32, h: 36, ramp: "xxyzAB", ribs: 9 });
  part(p, (q) => q.rect(58, 38, 68, 5, "n").rect(58, 38, 68, 1, "q").rect(58, 39, 68, 1, "o").rect(58, 42, 68, 1, "m"));
  for (let x = 63; x < 126; x += 8) p.rect(x, 40, 2, 2, "q").px(x + 1, 41, "m");
  part(p, (q) => q.rect(91, 0, 2, 6, "o").px(91, 0, "q"));
  part(p, (q) => q.rect(83, 26, 18, 16, "c").rect(83, 26, 18, 1, "e").rect(86, 29, 12, 10, "b"));
  // The clock, and the pipes that feed it
  for (const [x0, x1] of [[61, 72], [112, 123]]) part(p, (q) => q.rect(x0, 118, x1 - x0, 5, "n").rect(x0, 118, x1 - x0, 1, "p").rect(x0, 122, x1 - x0, 1, "m").rect(x0 + 4, 116, 3, 9, "o").rect(x0 + 4, 116, 1, 9, "q"));
  part(p, (q) => {
    q.ellipse(91.5, 118, 18, 18, "n").ellipse(91, 117.4, 17, 17, "p").ellipse(91.5, 118, 15.6, 15.6, "m").ellipse(91.5, 118, 14.4, 14.4, night ? "q" : "g").ellipse(92, 119, 13.4, 13, "7");
    for (let hour = 0; hour < 12; hour++) {
      const a = (hour * Math.PI) / 6;
      q.rect(91.5 + Math.sin(a) * 12 - 0.5, 118 - Math.cos(a) * 12 - 0.5, hour % 3 ? 1 : 2, hour % 3 ? 1 : 2, hour % 3 ? "4" : "b");
    }
    q.line(92, 118, 92, 109, "1", 2).line(92, 118, 99, 121, "1", 2).ellipse(92, 118, 2, 2, "k");
  });
  // The door is under a small roof with a gear on it
  part(p, (q) => q.rect(74, 142, 36, 33, "3"));
  door(p, 79, 144, 30, { w: 26, ramp: "abcde", frame: "mnoq", kind: "double", knob: null });
  for (const x of [88, 95]) p.rect(x, 158, 1, 5, "p");
  part(p, (q) => q.rect(72, 138, 40, 6, "d").rect(72, 138, 40, 1, "f").rect(72, 143, 40, 1, "b"));
  for (const x of [73, 106]) part(p, (q) => beam(q, x, 144, 5, 28));
  gear(p, 92, 140, 6, { turn, teeth: 8 });
  // Two chimneys for the steam
  for (const [x, y, h] of [[20, 62, 22], [156, 58, 26]]) part(p, (q) => box(q, x, y, 9, h, round("mnopq", 9)).rect(x - 1, y, 11, 3, "o").rect(x - 1, y, 11, 1, "q").rect(x + 1, y, 7, 1, "1").rect(x - 1, y + h - 5, 11, 2, "n"));
  // Coal and a crate with spare gears
  gear(p, 119, 169, 5, { ramp: "23456", teeth: 8, turn: 0.2, hub: "mnop" });
  tufts(p, 13, 175, 30, { seed: 4, chance: 0.4 });
  tufts(p, 132, 175, 38, { seed: 6, chance: 0.4 });
};

defineSprite("clockwork_mill", {
  size: [184, 176],
  // Three frames for each tooth, and two teeth until the spokes look the same again.
  frames: {
    day: millFrame(0, false),
    ...Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`turn${n}`, millFrame(n / 3, false)])),
    night: millFrame(0, true),
  },
  anims: { turn: { frames: ["day", "turn1", "turn2", "turn3", "turn4", "turn5"], rate: 10 } },
});

/** A tall stone that has stood for ages: x and y are the middle of its foot. */
function menhir(p, x, y, w, h, seed, { lean = 0, sign = null, glow = false } = {}) {
  part(p, (q) => {
    for (let j = 0; j < h; j++) {
      const t = j / h, r = (w / 2) * Math.min(1, 0.55 + t * 0.5 + (t < 0.12 ? (t - 0.12) * 2.5 : 0)) + Math.sin(j / 4 + seed) * 0.6;
      const mid = x + lean * (1 - t);
      for (let i = Math.round(mid - r); i < Math.round(mid + r); i++) {
        const u = (i + 0.5 - mid) / r;
        const chip = hash2((i + (j >> 2)) >> 1, j >> 2, seed);
        q.px(i, y - h + 1 + j, pick("34567", 3.7 - Math.max(0, u + 0.2) * 2.2 - t * 0.9 + (u < -0.65 || t < 0.08 ? 0.8 : 0) - (chip < 0.13 ? 1 : 0)));
      }
    }
  });
  if (sign) stamp(p, Math.round(x - 2 + lean * 0.5), Math.round(y - h * 0.62), glow ? sign.replaceAll("2", "A") : sign);
  ivy(p, [[x - w * 0.3, y - 2, w * 0.3], [x + w * 0.2, y - h * 0.9, w * 0.25]], { ramp: "sXYZ", seed });
}

const RUNE = `
  222.
  2..2
  2..2
  2.22
  22..`;

building("stone_circle", [90, 74], (p) => {
  p.ellipse(45, 58, 42, 14, "t").ellipse(45, 58, 39, 12, "X").ellipse(45, 57, 36, 10, "t");
  menhir(p, 30, 46, 13, 40, 3);
  menhir(p, 60, 46, 13, 40, 8);
  part(p, (q) => {
    for (let x = 19; x < 71; x++) for (let j = 0; j < 9; j++) {
      const y = 2 + j + Math.round(Math.sin(x / 9));
      if ((x < 21 || x > 68) && (j < 2 || j > 6)) continue;
      q.px(x, y, pick("34567", j < 2 ? 4 : 3 - j * 0.22 - (x > 60 ? 0.8 : 0) - (hash2(x >> 2, j >> 1, 3) < 0.16 ? 1 : 0)));
    }
  });
  ivy(p, [[27, 4, 5], [58, 9, 5]], { ramp: "sXYZ", seed: 9 });
  menhir(p, 10, 58, 13, 30, 5, { lean: -1 });
  menhir(p, 80, 58, 13, 32, 6, { lean: 2 });
  // The table in the middle, with a note that glows
  part(p, (q) => {
    q.rect(35, 56, 20, 10, "4").rect(35, 56, 20, 2, "3").rect(35, 56, 4, 10, "5");
    q.rect(31, 50, 28, 7, "5").rect(31, 50, 28, 3, "6").rect(32, 50, 26, 1, "7").rect(31, 56, 28, 1, "4");
  });
  p.text(`
    ABBB
    A..A
    A..A
    AA.AA
    AA.AA`, 43, 58);
  menhir(p, 18, 72, 13, 24, 12, { lean: 1, sign: RUNE, glow: p.night });
  menhir(p, 72, 72, 13, 22, 11, { lean: -1, sign: RUNE, glow: p.night });
  tufts(p, 6, 73, 78, { ramp: "stuv", seed: 5, chance: 0.4 });
});

for (const [name, seed, w, h, lean] of [["menhir_a", 21, 15, 34, 1], ["menhir_b", 34, 13, 26, -1]]) {
  building(name, [22, h + 3], (p) => {
    menhir(p, 11, h + 1, w, h, seed, { lean, sign: RUNE, glow: p.night });
    tufts(p, 3, h + 2, 16, { seed, chance: 0.6 });
  });
}

building("mine_gate", [68, 66], (p) => {
  crag(p, [[1, 65], [2, 42], [8, 24], [20, 12], [34, 3], [48, 9], [60, 22], [66, 42], [67, 65]], "23456", { seed: 21, size: 11 });
  part(p, (q) => {
    q.rect(20, 28, 28, 37, "0");
    q.rect(22, 30, 24, 6, "1");
  });
  // The rails come out of the dark
  for (let y = 42; y < 65; y += 4) p.rect(25, y, 18, 2, y < 50 ? "a" : "c").rect(25, y, 18, 1, y < 50 ? "b" : "d");
  p.rect(28, 40, 1, 25, "4").rect(39, 40, 1, 25, "4").rect(28, 52, 1, 13, "6").rect(39, 52, 1, 13, "6");
  part(p, (q) => {
    beam(q, 15, 24, 6, 41);
    beam(q, 47, 24, 6, 41);
    beam(q, 11, 21, 46, 7);
  });
  for (const [x, y] of [[17, 23], [49, 23], [17, 44], [49, 44]]) p.rect(x, y, 2, 2, "5").px(x + 1, y + 1, "3");
  part(p, (q) => q.line(21, 38, 27, 28, "d", 3).line(47, 38, 41, 28, "c", 3));
  // A sign with a pick
  part(p, (q) => q.rect(27, 12, 15, 11, "e").rect(27, 12, 15, 1, "f").rect(27, 22, 15, 1, "c"));
  p.line(31, 21, 37, 15, "b").line(32, 14, 38, 16, "4").line(38, 16, 40, 20, "4").px(32, 14, "6").px(33, 14, "6");
  // A lamp
  part(p, (q) => q.rect(56, 30, 5, 7, p.night ? "q" : "p").rect(56, 30, 5, 1, "4").rect(56, 36, 5, 1, "4").rect(58, 27, 1, 3, "4").px(57, 32, "7"));
  part(p, (q) => {
    for (const [x, y, r] of [[8, 60, 4], [13, 62, 3], [60, 61, 4]]) q.ball(x, y, r, r - 1, "3456");
  });
  tufts(p, 2, 65, 14, { seed: 3 });
  tufts(p, 54, 65, 13, { seed: 5 });
});

// Frostfell

/** Snow that lies along an upper edge: top(x) is its first row. */
export function snow(p, x0, x1, top, { thick = 4, seed = 1, line = "0", drips = true } = {}) {
  return part(p, (q) => {
    for (let x = x0; x < x1; x++) {
      const end = Math.min(1, (x - x0 + 1) / 3, (x1 - x) / 3);
      const n = Math.max(1, Math.round((thick + Math.sin(x * 0.55 + seed) * 1.2 + (drips ? hash2(x >> 1, 2, seed) * 2 : 0)) * end));
      const y = Math.round(top(x));
      for (let j = 0; j < n; j++) q.px(x, y + j, j === n - 1 ? "G" : j === n - 2 && n > 3 ? "H" : "7");
    }
  }, line);
}

/** Icicles of different lengths that hang from the row y. */
export function icicles(p, x0, x1, y, { seed = 1, most = 7 } = {}) {
  for (let x = x0; x < x1; x += 3) {
    const n = Math.round(hash2(x, 1, seed) * most);
    for (let j = 0; j < n; j++) {
      p.px(x, y + j, j === n - 1 ? "F" : "H");
      if (j < n - 2) p.px(x + 1, y + j, "G");
    }
  }
  return p;
}

building("igloo", [58, 46], (p) => {
  part(p, (q) => {
    for (let y = 2; y < 45; y++) {
      const t = Math.min(1, (y - 2) / 36), reach = 27 * Math.sqrt(1 - (1 - t) ** 2.2);
      for (let x = Math.round(29 - reach); x < Math.round(29 + reach); x++) {
        const nx = (x + 0.5 - 29) / 27, ny = (y - 36) / 36;
        const bow = Math.sqrt(1 - nx * nx) * 7, height = y - bow;
        const row = Math.floor((height + 50) / 7), v = height + 50 - row * 7;
        const ring = Math.sqrt(Math.max(0.05, 1 - Math.min(1, Math.max(0, (32 - height) / 38)) ** 2));
        const along = Math.asin(Math.max(-1, Math.min(1, nx / ring))) * 9 + (row & 1) * 2.5 + 100;
        const seam = v < 1 || along % 5 < 0.42;
        q.px(x, y, pick("EFGGH7", shine(nx, ny) * 6.4 - (seam ? 1.4 : 0) + (v >= 1 && v < 2 ? 0.5 : 0)));
      }
    }
  });
  // The entrance
  part(p, (q) => {
    for (let y = 16; y < 45; y++) {
      const t = Math.min(1, (y - 16) / 12), reach = 14 * Math.sqrt(1 - (1 - t) ** 2);
      for (let x = Math.round(29 - reach); x < Math.round(29 + reach); x++) {
        const d = Math.hypot((x + 0.5 - 29) / 14, Math.min(0, (y - 28) / 12));
        const angle = Math.atan2(Math.min(0, y - 30), x + 0.5 - 29);
        const seam = y < 30 ? Math.abs(((angle * 3.2) % 1 + 1) % 1) < 0.14 : y % 7 === 0;
        q.px(x, y, d > 0.92 ? "F" : seam ? "F" : x < 27 ? "7" : x < 36 ? "H" : "G");
      }
    }
  });
  part(p, (q) => {
    for (let y = 22; y < 45; y++) {
      const t = Math.min(1, (y - 22) / 9), reach = 8.5 * Math.sqrt(1 - (1 - t) ** 2);
      q.rect(29 - reach, y, reach * 2, 1, y > 40 ? "D" : "C");
    }
    q.rect(24, 34, 10, 11, "o").rect(23, 33, 1, 12, "x").rect(26, 34, 6, 11, "j").rect(24, 34, 10, 1, "q").rect(24, 40, 10, 1, "n").rect(29, 35, 1, 10, "h"); // a carpet for a door
  }, "D");
  snow(p, 1, 13, () => 42, { thick: 3, seed: 3, line: null });
  snow(p, 45, 57, () => 42, { thick: 3, seed: 5, line: null });
});

building("cabin_snow", [86, 84], (p) => {
  chimney(p, 60, 4, 12, 30, { ramp: "2345" });
  snow(p, 59, 73, () => 2, { thick: 3, seed: 4 });
  p.rect(63, 4, 6, 1, "2");
  part(p, (q) => {
    box(q, 8, 46, 70, 37, logs("abcde", { h: 7, seed: 4 }));
    dim(q, 8, 46, 70, 6);
    // The ends of the logs
    for (const x of [4, 76]) for (let y = 46; y < 76; y += 7) q.ellipse(x + 2.5, y + 3, 3, 3, "c").ellipse(x + 2.5, y + 3, 2, 2, "e").px(x + 2, y + 3, "c");
    footing(q, 8, 77, 70, 6, { seed: 8 });
  });
  pane(p, 13, 57, 14, 13, { shutters: null, frame: "a", rim: "f" });
  pane(p, 59, 57, 14, 13, { frame: "a", rim: "f" });
  slope(p, { cx: 43, y: 12, top: 60, bottom: 84, h: 37, ramp: "abcde", curve: 1.6, sag: 2, seed: 4 });
  // Deep snow on the roof
  part(p, (q) => {
    for (let x = 4; x < 82; x++) {
      const u = Math.abs(x + 0.5 - 43), top = u < 30 ? 9 + Math.round(2 * (1 - (u / 30) ** 2)) : 9 + Math.round(((u - 30) / 12) ** 0.62 * 36);
      const low = Math.min(47, 33 + Math.round(Math.sin(x * 0.28) * 4 + Math.sin(x * 0.11 + 1) * 5 + hash2(x >> 1, 1, 3) * 2));
      for (let y = top; y < low; y++) {
        const d = low - y;
        q.px(x, y, d === 1 ? "F" : d < 4 ? "G" : d < 7 || x > 68 ? "H" : "7");
      }
    }
  });
  for (const [x, y] of [[30, 20], [36, 21], [52, 17], [20, 27]]) p.rect(x, y, 4, 1, "H");
  icicles(p, 5, 82, 49, { seed: 6, most: 6 });
  door(p, 35, 59, 24, { ramp: "hijkl", window: true, step: "6HH7" });
  // A wreath over the door, and wood for the fire
  part(p, (q) => q.ellipse(42.5, 54, 4, 3.6, "t").ellipse(42.5, 54, 1.8, 1.4, "b").px(40, 52, "v").px(45, 53, "v").px(41, 57, "k").px(44, 57, "k").px(42, 51, "k"), "r");
  part(p, (q) => {
    for (const [x, y] of [[74, 79], [80, 79], [77, 74]]) q.ellipse(x, y, 2.8, 2.8, "d").ellipse(x, y, 1.8, 1.8, "f").px(x, y, "d");
  });
  snow(p, 71, 84, (x) => 71 + Math.abs(x - 77) * 0.8, { thick: 2, seed: 2 });
  snow(p, 5, 34, () => 80, { thick: 4, seed: 7, line: null });
  snow(p, 52, 72, () => 80, { thick: 4, seed: 9, line: null });
});

/** A pointed arch: how wide it is on each side, at each row from its top. */
const pointed = (w, rise) => (j) => (w / 2) * (j >= rise ? 1 : 1 - (1 - j / rise) ** 1.75);

/** A high pointed window of coloured glass. */
export function stained(p, x, y, w, h, { colours = "jpFLA", frame = "3", rim = "6", seed = 1 } = {}) {
  const outer = pointed(w, w * 0.95), inner = pointed(w - 4, w * 0.95 - 2);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const u = Math.abs(i + 0.5 - w / 2);
      if (u > outer(j + 0.5)) continue;
      const deep = j - 2;
      if (deep < 0 || u > inner(deep + 0.5) || j >= h - 2) {
        p.px(x + i, y + j, i < w / 2 ? rim : frame);
        continue;
      }
      const a = Math.floor((i + j) / 5), b = Math.floor((i - j + 200) / 5);
      const lead = (i + j) % 5 === 0 || (i - j + 200) % 5 === 0;
      const colour = colours[Math.floor(hash2(a, b, seed) * colours.length)];
      p.px(x + i, y + j, lead ? (p.night ? "m" : "1") : p.night && hash2(i, j, 5) < 0.3 ? "q" : (i + j) % 5 === 1 ? { j: "k", p: "q", F: "G", L: "M", A: "B", P: "Q", v: "w" }[colour] ?? colour : colour);
    }
  }
  return p;
}

/** A square spire with snow on its left side. */
function spire(p, cx, y, half, h, ramp = "CDEFG") {
  part(p, (q) => {
    for (let j = 0; j < h; j++) {
      const r = Math.max(1, half * (j / h) ** 1.12);
      for (let x = Math.round(cx - r); x < Math.round(cx + r); x++) {
        const u = (x + 0.5 - cx) / r, row = j % 6;
        q.px(x, y + j, u < 0.05 ? (row === 5 ? ramp[1] : pick(ramp, 2.6 - u * 0.9 + (row === 0 ? 0.6 : 0))) : row === 5 ? ramp[0] : pick(ramp, 1.5 - u * 0.5));
      }
      if (j > h * 0.12 && hash2(j >> 2, cx, 4) < 0.62) q.rect(cx - r, y + j, Math.max(1, r * (0.25 + hash2(j >> 2, 3, 4) * 0.45)), 1, (j & 3) === 3 ? "G" : "7");
    }
  });
  // A star of ice
  stamp(p, cx - 4, y - 8, `
    ...HG...
    ...HG...
    .H.7H.F.
    .HH7HHF.
    7777HHGG
    GH77HGGF
    .GHHHFF.
    .G.HG.F.
    ...HG...`, "0");
}

building("cathedral", [186, 252], (p) => {
  const cx = 93, wall = "34567";
  const stones = bricks("4567", { w: 10, h: 6, seed: 5, plain: 0.55 });
  // The front between the towers
  const roof = { cx, y: 62, half: 47, rise: 62, depth: 10, ramp: "CCDEF", curve: 1.15, edge: 6, trim: "3467", seed: 5 };
  const under = gable(p, roof);
  part(p, (q) => {
    gableWall(q, under, 50, 136, 251, (x, d, y) => pick(wall, wall.indexOf(stones(x, y)) - (d < 7 ? 1 : 0)));
    footing(q, 50, 243, 86, 8, { ramp: "3456", size: 10 });
    q.rect(50, 182, 86, 4, "6").rect(50, 182, 86, 1, "7").rect(50, 185, 86, 1, "4").rect(50, 186, 86, 1, "4");
  });
  gable(p, roof);
  snow(p, 47, 139, (x) => 60 + Math.round(62 * (1 - (1 - Math.min(1, Math.abs(x + 0.5 - cx) / 47)) ** 1.15)), { thick: 6, seed: 8 });
  // The rose of glass
  part(p, (q) => {
    for (let y = -23; y <= 23; y++) {
      for (let x = -23; x <= 23; x++) {
        const d = Math.hypot(x, y);
        if (d > 22.5) continue;
        const angle = (Math.atan2(y, x) / (Math.PI * 2) + 1.0001) * 12, f = angle - Math.floor(angle), slice = Math.floor(angle) % 12;
        const lit = -x * 0.6 - y * 0.8;
        let colour;
        if (d > 20) colour = lit > 4 ? "7" : lit > -10 ? "6" : "4";
        else if (d > 18.6) colour = "3";
        else if (d < 3.4) colour = d < 2 ? "7" : "q";
        else if (d < 4.6) colour = "2";
        else {
          const out = d > 12, wide = (out ? 0.13 : 0.2) * (12 / d);
          const petal = out ? Math.abs(((angle * 1) % 1) - 0.5) : Math.abs(f - 0.5);
          if (petal > 0.5 - wide * 0.55 || Math.abs(d - 12) < 0.7) colour = "2";
          else if (out) colour = ["F", "j", "L", "A"][slice % 4];
          else colour = ["p", "P", "G"][slice % 3];
          if (colour !== "2" && lit > d * 0.35 && f < 0.5) colour = { F: "G", j: "k", L: "M", A: "B", p: "q", P: "Q", G: "H" }[colour];
        }
        if (p.night && "FjLApPG".includes(colour) && (x + y) & 1) colour = "q";
        q.px(cx + x, 150 + y, colour);
      }
    }
  });
  // The towers
  for (const [x0, seed] of [[10, 2], [134, 7]]) {
    const mid = x0 + 21;
    part(p, (q) => {
      box(q, x0, 74, 42, 177, (x, y) => pick(wall, wall.indexOf(stones(x + seed * 10, y)) - (x > 32 ? 1.2 : x < 4 ? -0.8 : 0) - (y < 5 ? 1 : 0)));
      footing(q, x0, 243, 42, 8, { ramp: "3456", size: 10, seed });
      for (const y of [118, 182]) q.rect(x0, y, 42, 4, "6").rect(x0, y, 42, 1, "7").rect(x0, y + 3, 42, 2, "3");
    });
    // Pillars at the corners, with small points
    for (const x of [x0 - 4, x0 + 38]) {
      part(p, (q) => {
        for (let y = 84; y < 251; y++) for (let i = 0; i < 8; i++) q.px(x + i, y, pick("34567", (y % 33 < 1 ? 1 : 3.4) - i * 0.42));
        q.rect(x - 1, 247, 10, 4, "4").rect(x - 1, 247, 10, 1, "6");
      });
      part(p, (q) => { for (let j = 0; j < 18; j++) q.rect(x + 4 - Math.ceil(j / 4), 67 + j, Math.ceil(j / 4) * 2, 1, "6").rect(x + 4 - Math.ceil(j / 4), 67 + j, Math.ceil(j / 4), 1, "7"); });
    }
    // The room of the bells
    part(p, (q) => {
      const reach = pointed(18, 16);
      for (let j = 0; j < 34; j++) for (let i = -9; i < 9; i++) if (Math.abs(i + 0.5) < reach(j + 0.5)) q.px(mid + i, 82 + j, j % 6 < 2 && j > 8 ? "4" : "1");
    }, "3");
    stained(p, mid - 8, 130, 16, 46, { seed: seed + 3 });
    stained(p, mid - 8, 194, 16, 44, { seed: seed + 5, colours: "FLAGp" });
    spire(p, mid, 9, 25, 66);
    snow(p, x0 - 5, x0 + 47, () => 72, { thick: 4, seed });
    icicles(p, x0 + 2, x0 + 40, 77, { seed, most: 7 });
    for (const y of [116, 180]) snow(p, x0 + 1, x0 + 41, () => y, { thick: 2, seed: y, line: null, drips: false });
  }
  spire(p, cx, 24, 8, 38);
  // The great door, inside arch after arch
  part(p, (q) => {
    for (let ring = 0; ring < 5; ring++) {
      const w = 52 - ring * 6, reach = pointed(w, w * 0.8), top = 192 + ring * 4;
      for (let y = top; y < 251; y++) for (let i = -w / 2; i < w / 2; i++) {
        if (Math.abs(i + 0.5) < reach(y - top + 0.5)) q.px(cx + i, y, ["7", "4", "6", "3", "5"][ring] === "7" ? (i < 6 ? "7" : "6") : ["7", "4", "6", "3", "5"][ring]);
      }
    }
    const reach = pointed(24, 18), boards = planks("CDEF", { w: 4, seed: 4 });
    for (let y = 213; y < 251; y++) for (let i = -12; i < 12; i++) if (Math.abs(i + 0.5) < reach(y - 213 + 0.5)) q.px(cx + i, y, Math.abs(i + 0.5) > reach(y - 213 + 0.5) - 1.6 ? "1" : boards(i + 12, y - 213));
    q.rect(cx - 1, 216, 2, 35, "C").rect(cx - 9, 226, 6, 1, "5").rect(cx + 3, 226, 6, 1, "5").rect(cx - 9, 242, 6, 1, "5").rect(cx + 3, 242, 6, 1, "5").rect(cx - 4, 234, 2, 3, "p").rect(cx + 2, 234, 2, 3, "p");
    q.rect(cx - 27, 248, 54, 3, "6").rect(cx - 27, 248, 54, 1, "7");
  });
  // Ice grows at its foot
  const crystal = (x, y, w, h, lean) => part(p, (q) => {
    q.poly([[x - w / 2, y], [x - w / 2 + lean, y - h * 0.7], [x + lean * 1.4, y - h], [x + w / 2 + lean, y - h * 0.62], [x + w / 2, y]], "G");
    q.poly([[x - w / 2, y], [x - w / 2 + lean, y - h * 0.7], [x + lean * 1.4, y - h], [x, y]], "H");
    q.line(x + lean * 1.4, y - h + 1, x, y - 1, "7");
    q.poly([[x + w / 4, y], [x + w / 4 + lean, y - h * 0.6], [x + w / 2 + lean, y - h * 0.62], [x + w / 2, y]], "F");
  }, "D");
  for (const [x, y, w, h, lean] of [[8, 250, 9, 26, -2], [18, 251, 8, 15, 2], [168, 251, 8, 18, -2], [178, 250, 9, 30, 2], [60, 251, 7, 13, -1], [127, 251, 7, 15, 1]]) crystal(x, y, w, h, lean);
  snow(p, 1, 62, () => 247, { thick: 5, seed: 4, line: null });
  snow(p, 124, 185, () => 247, { thick: 5, seed: 6, line: null });
});

defineSprite("snowman", {
  size: [28, 36],
  frames: {
    idle: (p) => {
      part(p, (q) => q.line(5, 20, 1, 14, "c").line(4, 18, 1, 18, "c").line(22, 20, 26, 14, "c").line(24, 17, 27, 18, "c"), null);
      part(p, (q) => q.ball(13.5, 28, 9.5, 7, "FGH77"));
      part(p, (q) => q.ball(13.5, 19, 7, 6, "FGH77"));
      p.px(13, 21, "0").px(14, 21, "0").px(13, 26, "0").px(14, 26, "0");
      part(p, (q) => q.ball(13.5, 11, 5.6, 5, "FGH77"));
      part(p, (q) => q.rect(8, 15, 11, 3, "j").rect(8, 15, 11, 1, "k").rect(16, 17, 3, 6, "j").rect(16, 22, 1, 1, "q").rect(18, 22, 1, 1, "q").rect(18, 17, 1, 5, "i"));
      p.rect(11, 9, 1, 2, "0").rect(15, 9, 1, 2, "0").rect(13, 11, 2, 1, "o").rect(15, 12, 2, 1, "n").px(12, 13, "3").px(13, 14, "3").px(14, 14, "3");
      part(p, (q) => q.rect(8, 5, 12, 2, "2").rect(10, 0, 8, 6, "2").rect(10, 0, 2, 5, "3").rect(10, 4, 8, 1, "k").rect(8, 5, 12, 1, "3"));
    },
  },
});

building("frozen_fountain", [58, 62], (p) => {
  part(p, (q) => {
    q.ellipse(28.5, 46, 26, 9, "6");
    for (let x = 3; x < 55; x++) {
      const d = ((x + 0.5 - 29) / 26) ** 2, y = 46 + Math.round(Math.sqrt(1 - d) * 9);
      q.rect(x, y - 1, 1, 8, pick("34567", 3.4 - ((x - 3) / 52) * 2.6 - (x % 9 === 0 ? 1 : 0))).px(x, y - 1, "7").px(x, y + 6, "3");
    }
    q.ellipse(28.5, 46, 22.5, 6.6, "3").ellipse(28.5, 46.8, 21.5, 5.8, "G").ellipse(22, 45, 12, 2.6, "H").line(34, 48, 44, 45, "7").line(14, 48, 20, 50, "F").line(38, 50, 42, 48, "F");
  });
  part(p, (q) => {
    box(q, 25, 24, 8, 22, round("34567", 8));
    q.rect(23, 42, 12, 4, "5").rect(23, 42, 12, 1, "7");
    q.ellipse(28.5, 25, 12, 4, "5").ellipse(28.5, 24, 12, 3.6, "7").ellipse(28.5, 24, 10, 2.4, "G");
  });
  // The water stopped in the middle of its jump
  part(p, (q) => {
    for (const side of [-1, 1]) {
      for (const [reach, top, low, thick] of [[20, 14, 44, 3], [11, 6, 24, 3]]) {
        for (let i = 0; i <= 40; i++) {
          const t = i / 40, x = 28.5 + side * reach * t, y = 20 - (20 - top) * Math.sin(Math.min(1, t * 1.7) * Math.PI * 0.5) + (low - top) * Math.max(0, t - 0.35) ** 1.6 * 1.9;
          q.ellipse(x, y, thick / 2, thick / 2 + t, side < 0 ? "H" : "G").px(x - 1, y - 1, "7");
          if (i % 7 === 4) for (let j = 0; j < 5 + hash2(i, reach, 3) * 5; j++) q.px(x, y + j, j < 3 ? "H" : "F");
        }
      }
    }
    q.poly([[25, 22], [27, 2], [30, 1], [32, 22]], "G").poly([[25, 22], [27, 2], [29, 1], [28, 22]], "7");
  }, "E");
  snow(p, 6, 26, (x) => 44 + Math.sqrt(Math.max(0, 1 - ((x - 28.5) / 25) ** 2)) * 9 - 1, { thick: 3, seed: 2, line: null });
  snow(p, 1, 57, (x) => 57 + Math.abs(Math.sin(x / 6)) * 1.5, { thick: 3, seed: 6, line: null });
});
