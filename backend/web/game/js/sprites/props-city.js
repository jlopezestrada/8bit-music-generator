// Cadence, the capital: its houses and walls, the Everchime and the Opera.

import {
  building, defineSprite, part, box, dim, slope, gable, pane, door, chimney, footing, beam, ivy, round, cone, dome,
  bricks, tiles, awning, bell, stamp, column, shine, hash2, pick, Painter,
} from "./props-kit.js";

const BLUE = "CDEFG", CREAM = "89g7";

/** Walls of cut stone in cream, with fine lines. */
const ashlar = (ramp = "89g", { w = 12, h = 7, seed = 1, plain = 0.6 } = {}) => {
  const cut = bricks("0123", { w, h, seed, plain });
  return (x, y) => ({ 0: ramp[1], 1: ramp[2], 2: ramp[2], 3: ramp[2] })[cut(x, y)];
};

/** A ledge of stone that runs along a wall, with its shadow below. */
function cornice(p, x, y, w, { ramp = CREAM, teeth = true } = {}) {
  p.rect(x, y, w, 1, ramp[3]).rect(x, y + 1, w, 1, ramp[2]).rect(x, y + 2, w, 1, ramp[1]).rect(x, y + 3, w, 1, ramp[0]);
  if (teeth) for (let i = x + 1; i < x + w - 1; i += 4) p.rect(i, y + 3, 2, 2, ramp[2]).rect(i + 2, y + 3, 2, 2, ramp[0]);
  return p;
}

/** A balcony with a rail of iron, and flowers if there are colours for them. */
function balcony(p, x, y, w, { flowers = null, rail = "2", seed = 1 } = {}) {
  part(p, (q) => {
    q.rect(x, y + 9, w, 4, "9").rect(x, y + 9, w, 1, "7").rect(x, y + 12, w, 1, "8");
    q.rect(x + 3, y + 13, 3, 3, "8").rect(x + w - 6, y + 13, 3, 3, "8");
  });
  p.rect(x, y, w, 1, rail).rect(x, y + 1, w, 1, "4");
  for (let i = 0; i < w; i += 3) p.rect(x + i, y + 1, 1, 8, rail);
  for (let i = 1; i < w - 2; i += 6) p.px(x + i, y + 4, rail).px(x + i + 1, y + 5, "p").px(x + i, y + 6, rail);
  p.rect(x + w - 1, y, 1, 9, rail);
  if (flowers) {
    for (let i = 0; i < w; i++) {
      const value = hash2(i, 3, seed);
      p.rect(x + i, y - (value < 0.6 ? 2 : 1), 1, value < 0.4 ? 5 : 3, value < 0.5 ? "t" : "u");
      if (i % 3 === 1) p.rect(x + i, y - 2 + Math.floor(value * 4), 2, 2, flowers[Math.floor(hash2(i, 5, seed) * flowers.length)]);
    }
  }
  return p;
}

/** A lamp on a wall. */
function lantern(p, x, y) {
  return part(p, (q) => q.rect(x, y, 5, 1, "3").rect(x + 1, y - 1, 3, 1, "4").rect(x, y + 1, 5, 5, p.night ? "q" : "p").rect(x + 1, y + 2, 2, 3, "7").rect(x, y + 6, 5, 1, "3").rect(x + 4, y + 1, 1, 5, "o"));
}

/** A tall window with a stone frame and a small roof over it. */
function sash(p, x, y, w, h, { arch = null, key = true, seed = 1, box: flowers = null } = {}) {
  pane(p, x, y, w, h, { frame: "8", rim: "7", arch, box: flowers, seed });
  if (key && !arch) p.rect(x - 2, y - 3, w + 4, 1, "7").rect(x - 2, y - 2, w + 4, 1, "9").rect(x - 1, y - 1, w + 2, 1, "8");
  return p;
}

/** A steep roof of slate with a flat top, as large houses in a city have. */
function mansard(p, { cx, y, top, bottom, h, seed = 1, ramp = BLUE }) {
  slope(p, { cx, y: y + 3, top, bottom, h, ramp, curve: 2.1, sag: 0, seed, ridge: false, w: 5, course: 4 });
  part(p, (q) => {
    q.rect(cx - top / 2 - 2, y, top + 4, 4, "o").rect(cx - top / 2 - 2, y, top + 4, 1, "q").rect(cx - top / 2 - 2, y + 3, top + 4, 1, "m");
    for (let x = cx - top / 2; x < cx + top / 2; x += 6) q.rect(x, y - 3, 1, 3, "p").px(x, y - 4, "q");
  });
}

/** A window that looks out of a roof. */
function dormer(p, cx, y, { w = 16, round: bow = false, ramp = BLUE } = {}) {
  const half = w / 2;
  part(p, (q) => q.rect(cx - half + 1, y + 6, w - 2, 16, "g").rect(cx + half - 3, y + 6, 2, 16, "9"));
  pane(p, cx - half + 3, y + 8, w - 6, 13, { frame: "8", rim: "7", arch: bow ? "g" : false });
  if (bow) part(p, (q) => {
    for (let x = -half - 1; x < half + 1; x++) {
      const up = Math.round(Math.sqrt(1 - ((x + 0.5) / (half + 1)) ** 2) * 7);
      q.rect(cx + x, y + 8 - up, 1, 3, x < 1 ? ramp[3] : ramp[1]).px(cx + x, y + 8 - up, x < 3 ? ramp[4] : ramp[2]);
    }
  });
  else gable(p, { cx, y, half: half + 2, rise: 7, depth: 3, ramp, edge: 3, trim: "8997", curve: 1 });
}

building("city_house_a", [68, 122], (p) => {
  chimney(p, 8, 4, 8, 26, { ramp: "8f9g", cap: "3456" });
  chimney(p, 52, 4, 8, 26, { ramp: "8f9g", cap: "3456" });
  const wall = ashlar("89g", { seed: 4 });
  part(p, (q) => {
    box(q, 6, 44, 56, 77, wall);
    dim(q, 58, 44, 4, 77);
    q.rect(6, 48, 56, 3, "8");
    // The ground floor, of larger stones
    for (let y = 92; y < 115; y += 6) q.rect(6, y, 56, 1, "8").rect(6, y + 1, 56, 1, "7");
    footing(q, 6, 115, 56, 6, { size: 9 });
    cornice(q, 6, 84, 56);
  });
  sash(p, 12, 60, 11, 18);
  sash(p, 45, 60, 11, 18);
  sash(p, 28, 60, 12, 24, { key: false });
  p.rect(26, 57, 16, 1, "7").rect(26, 58, 16, 1, "9").rect(27, 59, 14, 1, "8");
  mansard(p, { cx: 34, y: 14, top: 44, bottom: 64, h: 32, seed: 3 });
  dormer(p, 20, 21);
  dormer(p, 48, 21);
  part(p, (q) => cornice(q, 2, 47, 64));
  balcony(p, 22, 74, 24, { flowers: "jkP", seed: 2 });
  sash(p, 44, 95, 11, 15, { arch: "g", box: "PQ7", seed: 5 });
  door(p, 18, 97, 24, { ramp: "CCDEF", frame: "8899", kind: "arch" });
  lantern(p, 11, 97);
  lantern(p, 36, 97);
});

building("city_house_b", [84, 116], (p) => {
  chimney(p, 62, 14, 9, 30, { ramp: "8f9g", cap: "3456" });
  slope(p, { cx: 42, y: 26, top: 66, bottom: 82, h: 30, ramp: BLUE, curve: 1.6, sag: 0, seed: 7 });
  const wall = ashlar("8UV", { seed: 7, h: 6 });
  part(p, (q) => {
    box(q, 6, 54, 72, 61, wall);
    dim(q, 74, 54, 4, 61);
    q.rect(6, 54, 72, 4, "8");
  });
  // The front rises in steps, with curls at its sides
  part(p, (q) => {
    for (let y = 5; y < 115; y++) {
      const half = y < 10 ? 7 : y < 18 ? 10 : y < 28 ? 15 : y < 40 ? 20 : 25;
      for (let x = 42 - half; x < 42 + half; x++) q.px(x, y, x > 42 + half - 4 ? "U" : wall(x, y));
    }
    for (const [y, half] of [[5, 7], [10, 10], [18, 15], [28, 20], [40, 25]]) q.rect(42 - half, y, half * 2, 1, "7").rect(42 - half, y + 1, half * 2, 1, "9").rect(42 - half, y + 2, half * 2, 1, "8");
    footing(q, 17, 109, 50, 6, { size: 9 });
  });
  part(p, (q) => q.ellipse(41.5, 2.5, 2, 2, "p").px(41, 2, "q"));
  part(p, (q) => { footing(q, 6, 109, 11, 6, { size: 9 }); footing(q, 67, 109, 11, 6, { size: 9 }); }, null);
  part(p, (q) => q.ellipse(41.5, 23, 6, 6, "8").ellipse(41.5, 23, 5, 5, "7").ellipse(41.5, 23, 3.8, 3.8, p.night ? "p" : "E").rect(39, 21, 2, 2, p.night ? "7" : "H").rect(41, 19, 1, 9, "7").rect(37, 23, 9, 1, "7"), null);
  sash(p, 23, 48, 11, 18, { box: "opq" });
  sash(p, 37, 48, 11, 18, { box: "opq", seed: 3 });
  sash(p, 51, 48, 11, 18, { box: "opq", seed: 7 });
  part(p, (q) => cornice(q, 16, 76, 52));
  awning(p, 20, 80, 28, 10, { ramps: ["DEF", "567"], stripe: 6, slant: 2 });
  part(p, (q) => {
    q.rect(21, 91, 26, 16, "8").rect(22, 92, 24, 14, p.night ? "o" : "D").rect(23, 93, 22, 12, p.night ? "p" : "E");
    for (let i = 0; i < 10; i++) q.rect(38 - i, 94 + i, 3, 1, p.night ? "q" : "G");
    // Cakes in the window
    for (const [x, c] of [[24, "Q"], [31, "g"], [38, "k"]]) q.rect(x, 101, 6, 4, c).rect(x, 101, 6, 1, "7").px(x + 2, 100, "j").rect(x - 1, 105, 8, 1, "7");
    q.rect(34, 92, 1, 9, "8");
  });
  door(p, 50, 91, 24, { ramp: "nnopq", frame: "8899", window: true });
  for (const x of [9, 70]) sash(p, x, 66, 7, 14, { key: false });
  for (const x of [9, 70]) sash(p, x, 91, 7, 14, { key: false });
});

building("city_house_c", [70, 134], (p) => {
  const wall = ashlar("567", { seed: 9, plain: 0.5 });
  chimney(p, 44, 18, 8, 26, { ramp: "4567", cap: "3456" });
  part(p, (q) => {
    box(q, 20, 56, 44, 77, wall);
    q.rect(20, 56, 44, 6, "5");
    dim(q, 60, 56, 4, 77);
    footing(q, 20, 127, 44, 6, { size: 9 });
    cornice(q, 20, 94, 44, { ramp: "4567" });
  });
  slope(p, { cx: 43, y: 27, top: 38, bottom: 52, h: 32, ramp: BLUE, curve: 1.8, sag: 0, seed: 11 });
  dormer(p, 48, 34, { w: 16, round: true });
  sash(p, 36, 70, 10, 17, { arch: "7" });
  sash(p, 50, 70, 10, 17, { arch: "7" });
  balcony(p, 33, 80, 29, { flowers: "LMK", seed: 9 });
  // The round tower at the corner
  part(p, (q) => {
    const shade = round("34567", 28);
    for (let y = 46; y < 133; y++) for (let x = 0; x < 28; x++) {
      const bow = Math.round(Math.sqrt(1 - ((x + 0.5 - 14) / 14) ** 2) * 2), v = (y - bow) % 38;
      const level = "34567".indexOf(shade(x)) + (v === 10 ? 1 : v === 12 ? -1 : v === 13 ? -1.6 : 0) - (y < 51 ? 1 : 0) - (y > 126 ? 1.4 : 0);
      q.px(3 + x, y, pick("34567", level));
    }
  });
  for (const y of [55, 74, 103]) sash(p, 11, y, 11, 15, { arch: "7" });
  part(p, (q) => q.rect(1, 45, 32, 3, "6").rect(1, 45, 32, 1, "7").rect(1, 47, 32, 1, "4"));
  cone(p, { cx: 17, y: 8, r: 18, h: 36, ramp: BLUE, curve: 1.35, seed: 4, course: 4, w: 5 });
  part(p, (q) => q.rect(16, 1, 2, 9, "o").px(16, 1, "q").ellipse(16.5, 6, 1.6, 1.6, "p"));
  door(p, 35, 109, 24, { ramp: "hhijk", frame: "3567", kind: "arch" });
  part(p, (q) => q.rect(32, 101, 22, 4, "6").rect(32, 101, 22, 1, "7").rect(32, 104, 22, 1, "4"));
  lantern(p, 56, 110);
  ivy(p, [[62, 126, 7], [61, 114, 6], [63, 104, 5]], { seed: 4, flowers: "LM" });
});

building("city_house_d", [84, 116], (p) => {
  chimney(p, 38, 0, 9, 22, { ramp: "8f9g", cap: "3456" });
  part(p, (q) => {
    box(q, 6, 44, 72, 71, ashlar("8fg", { seed: 14 }));
    q.rect(6, 44, 72, 6, "8");
    dim(q, 74, 44, 4, 71);
    footing(q, 6, 109, 72, 6, { size: 9 });
    for (const x of [6, 74]) for (let y = 50, n = 0; y < 108; y += 6, n++) q.rect(x - (n & 1 && x > 40 ? 3 : 0), y, n & 1 ? 7 : 4, 5, "7").rect(x - (n & 1 && x > 40 ? 3 : 0), y + 4, n & 1 ? 7 : 4, 1, "9");
  });
  slope(p, { cx: 42, y: 12, top: 60, bottom: 82, h: 36, ramp: BLUE, curve: 1.7, sag: 2, seed: 17 });
  dormer(p, 22, 20, { w: 18 });
  dormer(p, 62, 20, { w: 18 });
  for (const x of [15, 36, 57]) sash(p, x, 58, 12, 19, { key: true });
  balcony(p, 11, 70, 62, { flowers: "jkQ7", seed: 21 });
  part(p, (q) => cornice(q, 5, 84, 74, { teeth: false }), null);
  sash(p, 13, 91, 13, 15, { arch: "g" });
  sash(p, 58, 91, 13, 15, { arch: "g" });
  door(p, 34, 91, 24, { ramp: "rstuv", frame: "8899", kind: "round", window: true });
  lantern(p, 28, 92);
  lantern(p, 51, 92);
  for (const x of [11, 68]) part(p, (q) => q.rect(x - 2, 108, 9, 6, "d").rect(x - 2, 108, 9, 1, "f").ball(x + 2, 103, 4.6, 5, "rstuv"));
});

building("palace_gate", [118, 112], (p) => {
  const wall = ashlar("89g", { seed: 3, w: 10, h: 6, plain: 0.45 });
  for (const x of [3, 83]) part(p, (q) => {
    box(q, x, 34, 32, 77, wall);
    dim(q, x + 27, 34, 5, 77);
    footing(q, x, 103, 32, 8, { size: 8 });
    q.rect(x, 34, 32, 3, "8");
    cornice(q, x, 60, 32);
  });
  // The arch between the towers. What is behind it can be seen
  part(p, (q) => {
    for (let y = 26; y < 111; y++) for (let x = 34; x < 84; x++) {
      const dx = (x + 0.5 - 59) / 24.5, dy = Math.min(0, y - 62) / 25, d = Math.hypot(dx, dy);
      if (d < 0.86) continue;
      if (d < 1) q.px(x, y, d < 0.89 ? "8" : d > 0.97 ? "9" : y < 62 && Math.abs((((Math.atan2(dy, dx) * 4) % 1) + 1) % 1) < 0.1 ? "8" : "7");
      else if (y < 62) q.px(x, y, wall(x, y));
    }
    cornice(q, 34, 26, 50);
  });
  // The gate stands open: gold and iron, folded to both sides
  for (const x0 of [38, 73]) part(p, (q) => {
    for (let i = 0; i < 7; i++) {
      const top = 66 + Math.round(Math.abs(i - 3) * 1.4);
      q.rect(x0 + i, top, 1, 44, i & 1 ? 0 : "3");
      if (!(i & 1)) q.px(x0 + i, top - 1, "p").px(x0 + i, top - 2, "q");
    }
    for (const y of [72, 88, 105]) q.rect(x0, y, 7, 1, "o");
  }, null);
  // Shields and towers
  for (const cx of [19, 99]) {
    part(p, (q) => {
      q.rect(cx - 17, 29, 34, 6, "g").rect(cx - 17, 29, 34, 1, "7").rect(cx - 17, 34, 34, 1, "8");
      for (let x = cx - 17; x < cx + 15; x += 9) q.rect(x, 24, 6, 6, "g").rect(x, 24, 6, 1, "7").rect(x + 5, 24, 1, 6, "8");
    });
    cone(p, { cx, y: 5, r: 14, h: 20, ramp: BLUE, curve: 1.2, course: 4, w: 5, seed: cx });
    part(p, (q) => {
      q.rect(cx - 1, 1, 1, 6, "o");
      for (let x = 0; x < 8; x++) q.rect(cx + x, 2 + Math.round(Math.sin(x / 2)), 1, Math.max(1, 4 - (x >> 1)), "K");
    });
    // Purple cloth with a golden note
    part(p, (q) => {
      q.rect(cx - 7, 66, 14, 24, "K").rect(cx - 7, 66, 3, 24, "L").rect(cx + 4, 66, 3, 24, "J").rect(cx - 7, 66, 14, 2, "o");
      q.poly([[cx - 7, 90], [cx, 90], [cx - 7, 96]], "K").poly([[cx, 90], [cx + 7, 90], [cx + 7, 96]], "J");
    });
    p.text(`
      pppp
      p..p
      p..o
      p..o
      pp.oo
      po.on`, cx - 3, 73);
    pane(p, cx - 4, 43, 9, 13, { frame: "8", rim: "7", arch: "g" });
  }
  part(p, (q) => q.ellipse(58.5, 27, 9, 9, "o").ellipse(58.5, 27, 7.4, 7.4, "K").ellipse(57.5, 26, 5, 5, "L"));
  p.text(`
    .qqqq
    .q..p
    .q..p
    .q..p
    qq.pp
    qp.po`, 56, 24);
}, { anchor: [59, 112] });

// The walls join each other without a gap, so they have no line at the ends that touch.
building("city_wall_h", [32, 50], (p) => {
  const wall = ashlar("89g", { seed: 8, w: 8, h: 6, plain: 0.35 });
  box(p, 0, 10, 32, 40, wall);
  p.rect(0, 10, 32, 5, "9").rect(0, 9, 32, 1, "7").rect(0, 14, 32, 1, "8").rect(0, 15, 32, 1, "8");
  for (let x = 0; x < 32; x += 16) {
    p.rect(x + 2, 1, 11, 11, "g").rect(x + 2, 1, 11, 3, "7").rect(x + 11, 4, 2, 8, "9").rect(x + 2, 11, 11, 1, "8");
    p.rect(x + 2, 0, 11, 1, "0").rect(x + 1, 0, 1, 10, "0").rect(x + 13, 0, 1, 10, "0").rect(x + 14, 9, 2, 1, "0").rect(x, 9, 1, 1, "0");
    p.rect(x + 14, 10, 2, 1, "7").rect(x, 10, 1, 1, "7");
  }
  footing(p, 0, 43, 32, 6, { size: 9 });
  for (let x = 0; x < 32; x++) p.px(x, 49, "0");
  p.rect(0, 44, 1, 5, "2");
  p.rect(15, 22, 2, 9, "1").px(14, 22, "8").px(17, 24, "7");
});

building("city_wall_v", [18, 72], (p) => {
  // The way along the top of the wall, and its front, which the next piece covers
  p.rect(0, 0, 18, 72, "0");
  for (let y = 0; y < 32; y++) for (let x = 1; x < 17; x++) p.px(x, y, x > 4 && x < 13 ? ((y % 8 === 7 || (x + (y >> 3) * 4) % 8 === 7) ? "8" : "9") : "9");
  for (let y = 0; y < 32; y += 16) for (const x of [1, 13]) {
    p.rect(x, y + 1, 4, 11, "g").rect(x, y + 1, 4, 7, "7").rect(x, y + 11, 4, 1, "8").rect(x, y + 12, 4, 1, "8").rect(x, y + 8, 4, 1, "9");
  }
  p.rect(5, 0, 1, 32, "8");
  const wall = ashlar("89g", { seed: 8, w: 8, h: 6, plain: 0.35 });
  box(p, 1, 32, 16, 39, wall);
  p.rect(1, 32, 16, 2, "7").rect(1, 34, 16, 2, "8");
  footing(p, 1, 65, 16, 6, { size: 9 });
});

building("city_tower", [56, 128], (p) => {
  const cx = 28;
  part(p, (q) => {
    const shade = round("389g7", 44, { at: 0.34 }), cut = bricks("0123", { w: 9, h: 6, seed: 3, plain: 0.4 });
    for (let y = 46; y < 127; y++) for (let x = 0; x < 44; x++) {
      const u = (x + 0.5 - 22) / 22, bow = Math.round(Math.sqrt(1 - u * u) * 3), line = cut(Math.round(Math.asin(u) * 20) + 80, y - bow);
      q.px(6 + x, y, pick("889g7", "389g7".indexOf(shade(x)) - (line === "0" ? 1 : 0) - (y < 53 ? 1 : 0)));
    }
    for (let x = 6; x < 50; x++) {
      const y = 120 + Math.round(Math.sqrt(1 - ((x + 0.5 - 28) / 22) ** 2) * 3) - 2;
      q.rect(x, y, 1, 127 - y, x % 8 === 0 ? "2" : pick("3456", 2.8 - Math.max(0, (x - 20) / 14))).px(x, y, "6");
    }
  });
  part(p, (q) => {
    for (let x = 2; x < 54; x++) {
      const u = (x + 0.5 - cx) / 26, bow = Math.round(Math.sqrt(1 - u * u) * 4);
      q.rect(x, 38 + bow, 1, 8, u < 0.4 ? "g" : "9").px(x, 38 + bow, "7").px(x, 45 + bow, "8");
      if ((x + 1) % 9 < 6) q.rect(x, 32 + bow, 1, 7, u < 0.4 ? "g" : "9").rect(x, 32 + bow, 1, 2, "7");
    }
  });
  cone(p, { cx, y: 7, r: 21, h: 28, ramp: BLUE, curve: 1.25, seed: 9, course: 4, w: 5, bulge: 4 });
  part(p, (q) => {
    q.rect(27, 1, 1, 8, "o");
    for (let x = 0; x < 12; x++) q.rect(28 + x, 2 + Math.round(Math.sin(x / 2.6)), 1, Math.max(1, 6 - Math.floor(x / 2.2)), x > 7 ? "J" : "K");
  });
  pane(p, 23, 60, 10, 16, { frame: "8", rim: "7", arch: "g" });
  for (const x of [15, 39]) p.rect(x, 88, 2, 9, "1").rect(x - 1, 88, 1, 9, "8").rect(x + 2, 89, 1, 9, "7");
  part(p, (q) => q.poly([[20, 84], [36, 84], [36, 98], [28, 106], [20, 98]], "E").poly([[20, 84], [28, 84], [28, 106], [20, 98]], "F").rect(20, 84, 16, 2, "o"));
  p.text(`
    qqqq
    q..p
    q..p
    qq.pp
    qp.po`, 26, 89);
}, { anchor: [28, 128] });

/** Heavy cloth that hangs in folds from x0 to x1. */
export function drape(p, x0, x1, top, low, { ramp = "IJKLM", fold = 1.15, hem = "o" } = {}) {
  for (let x = x0; x < x1; x++) {
    const end = Math.round(typeof low === "function" ? low(x) : low);
    const wave = Math.sin(x * fold) * 0.9 + Math.sin(x * fold * 0.41 + 2) * 0.6;
    for (let y = top; y < end; y++) p.px(x, y, y >= end - 1 && hem ? hem : pick(ramp, 2.2 + wave - (y < top + 2 ? 1 : 0)));
  }
  return p;
}

/** A lyre of gold, the sign of the opera. */
const LYRE = `
  .q.....p.
  qp.....oo
  qp.p.p.oo
  .qppppoo.
  .q.p.o.o.
  .qp.p.oo.
  ..q.p.o..
  ..qpooo..
  ...ppo...
  ..qppoo..`;

/** A lamp of the opera: two globes of light on a golden stand, y is its foot. */
function globes(p, x, y) {
  part(p, (q) => q.rect(x - 1, y - 22, 2, 20, "o").rect(x - 1, y - 22, 1, 20, "q").rect(x - 3, y - 3, 6, 3, "n").rect(x - 3, y - 3, 6, 1, "p").rect(x - 5, y - 20, 10, 1, "o").rect(x - 2, y - 14, 4, 2, "p"));
  for (const d of [-5, 0, 5]) part(p, (q) => q.ball(x + d - 0.5, y - 23 - (d ? 0 : 4), 2.6, 2.6, p.night ? "pq777" : "9g777"));
}

building("opera", [308, 250], (p) => {
  const cx = 154, wall = ashlar("89g", { seed: 5, w: 14, h: 8, plain: 0.65 });
  const gold = "mnopq";
  // The dome in the middle
  part(p, (q) => {
    box(q, cx - 54, 74, 108, 40, (x) => pick("89gg", 3.3 - Math.abs(x - 40) / 26));
    cornice(q, cx - 57, 74, 114);
    for (let x = cx - 50; x < cx + 48; x += 14) {
      q.rect(x + 1, 84, 8, 20, "8").rect(x + 2, 85, 6, 19, p.night ? "p" : "J").rect(x + 2, 85, 2, 10, p.night ? "7" : "L").rect(x + 4, 85, 1, 19, "9");
    }
  });
  part(p, (q) => {
    const r = 53, h = 54;
    for (let j = 0; j < h; j++) {
      const t = 1 - (j + 0.5) / h, reach = r * Math.sqrt(1 - t ** 2.1);
      for (let x = Math.round(cx - reach); x < Math.round(cx + reach); x++) {
        const u = (x + 0.5 - cx) / reach, a = Math.asin(u) / Math.PI + 0.5;
        const slice = a * 10, near = Math.abs(slice - Math.round(slice)) * (reach / 10) * 2.6;
        const lit = shine(u * 0.92, -t * 0.95);
        const scale = tiles("0123", { w: 6, h: 5, seed: 3 })(Math.round(a * 90), j);
        const purple = pick("IJKLM", lit * 5 - 0.95 + ({ 0: -0.9, 1: -0.4, 2: 0, 3: 0.35 })[scale]);
        q.px(x, 21 + j, near < 1.3 ? pick(gold, lit * 6 - 0.4) : purple);
      }
    }
  });
  // Round windows in the dome, with golden frames
  for (const [x, r] of [[cx - 30, 5], [cx, 6], [cx + 30, 5]]) part(p, (q) => q.ellipse(x - 0.5, 58, r, r + 1, "o").ellipse(x - 1, 57.5, r - 1, r, "q").ellipse(x - 0.5, 58, r - 2, r - 1, p.night ? "p" : "E").rect(x - 2, 55, 2, 2, "7"));
  // The lantern on the dome, and Aria's bird of gold
  part(p, (q) => {
    q.rect(cx - 9, 13, 18, 10, "g").rect(cx + 5, 13, 4, 10, "9").rect(cx - 10, 21, 20, 3, "o").rect(cx - 10, 21, 20, 1, "q");
    for (let x = cx - 7; x < cx + 7; x += 5) q.rect(x, 14, 3, 7, p.night ? "q" : "J");
  });
  dome(p, { cx, y: 6, r: 11, h: 9, ramp: gold, ribs: 5 });
  stamp(p, cx - 6, 0, `
    ....qq.....
    ...qq0.....
    q..qpp...pp
    .qqppppppp.
    ..qppppoo..
    ....poo....`, "0");
  // The long wall of the house
  part(p, (q) => {
    box(q, 12, 118, 284, 131, wall);
    q.rect(12, 118, 284, 8, "8");
    dim(q, 290, 118, 6, 131);
    footing(q, 12, 238, 284, 11, { size: 13, ramp: "3567" });
    // The ground floor is of large blocks
    for (let y = 190; y < 238; y += 8) q.rect(12, y, 284, 1, "8").rect(12, y + 1, 284, 1, "7");
  });
  slope(p, { cx, y: 98, top: 236, bottom: 284, h: 22, ramp: "CDEFG", curve: 1.3, sag: 0, seed: 6, ridge: false });
  part(p, (q) => {
    q.rect(cx - 120, 95, 240, 5, "o").rect(cx - 120, 95, 240, 1, "q").rect(cx - 120, 99, 240, 1, "m");
    for (let x = cx - 116; x < cx + 118; x += 8) q.rect(x, 91, 2, 5, "p").px(x, 90, "q");
  });
  part(p, (q) => cornice(q, 9, 118, 290));
  // Statues of singers on the roof
  for (const x of [66, 80, 226, 240]) {
    part(p, (q) => {
      q.rect(x - 4, 112, 9, 6, "9").rect(x - 4, 112, 9, 1, "7");
      q.poly([[x - 3, 112], [x - 2, 101], [x + 3, 101], [x + 4, 112]], "g").rect(x + 2, 102, 2, 10, "9").ball(x + 0.5, 98, 2.6, 2.8, "8g77").line(x - 2, 102, x - 5, x % 4 ? 98 : 106, "g").line(x + 3, 102, x + 5, x % 4 ? 106 : 97, "9");
    });
  }
  // High windows with purple curtains
  const window = (x, y, w, h) => {
    part(p, (q) => {
      const r = w / 2;
      for (let j = -Math.round(r); j < h; j++) for (let i = 0; i < w; i++) {
        const d = Math.hypot(i + 0.5 - r, Math.min(0, j)) / r;
        if (d > 1) continue;
        const rim = i < 2 || i >= w - 2 || (j < 0 && d > 1 - 2 / r);
        const u = Math.abs(i + 0.5 - r) / r, open = 0.28 + Math.max(0, 1 - Math.abs(j - h * 0.62) / (h * 0.5)) * 0.12 + (j < 2 ? -0.4 : 0) + (j < h * 0.5 ? j / h * 0.25 : 0.12);
        if (rim) q.px(x + i, y + j, i < r ? "q" : "o");
        else if (u > open || j < 1) q.px(x + i, y + j, pick("IJKLM", 2.1 + Math.sin(i * 1.9) * 1 - (j < 0 ? -j / r : 0) - (Math.abs(j - Math.round(h * 0.62)) < 1 ? -9 : 0)));
        else q.px(x + i, y + j, p.night ? (i + j) % 19 < 3 ? "7" : j < h * 0.4 ? "p" : "q" : (i + j) % 19 < 3 ? "G" : (i + j) % 19 === 4 ? "F" : j < h * 0.5 ? "D" : "E");
      }
      for (let i = 2; i < w - 2; i++) if (Math.abs(i + 0.5 - r) / r > 0.34) q.px(x + i, y + Math.round(h * 0.62), "p");
    }, "8");
    p.rect(x - 2, y + h, w + 4, 2, "7").rect(x - 2, y + h + 2, w + 4, 1, "8");
  };
  for (const x of [62, 82, 211, 231]) window(x, 142, 15, 34);
  part(p, (q) => cornice(q, 12, 184, 284, { teeth: false }), null);
  // The arches of the ground floor, with posters behind glass
  for (const [n, x] of [62, 82, 211, 231].entries()) {
    part(p, (q) => {
      for (let y = 197; y < 236; y++) for (let i = 0; i < 15; i++) if (Math.hypot((i + 0.5 - 7.5) / 7.5, Math.min(0, y - 204) / 7.5) < 1) q.px(x + i, y, y < 205 ? "I" : "1");
      q.rect(x + 2, 208, 11, 22, "o").rect(x + 3, 209, 9, 20, ["j", "z", "K", "D"][n]).rect(x + 3, 209, 9, 1, "7").ellipse(x + 7, 216, 3, 3, "p").rect(x + 6, 219, 3, 6, "g").rect(x + 4, 226, 7, 1, "7");
    }, "8");
  }
  // The wings at both ends, each with its own dome
  for (const x of [4, 254]) {
    const mid = x + 25;
    part(p, (q) => {
      box(q, x, 100, 50, 149, (i, j) => (i > 43 ? "9" : wall(i + x, j)));
      footing(q, x, 238, 50, 11, { size: 13, ramp: "3567" });
      for (let y = 192; y < 238; y += 8) q.rect(x, y, 50, 1, "8").rect(x, y + 1, 50, 1, "7");
      q.rect(x, 100, 50, 6, "8");
    });
    part(p, (q) => cornice(q, x - 2, 184, 54));
    dome(p, { cx: mid, y: 72, r: 24, h: 26, ramp: "IJKLM", ribs: 6 });
    part(p, (q) => cornice(q, x - 3, 97, 56));
    part(p, (q) => q.rect(mid - 1, 60, 2, 13, "o").px(mid - 1, 60, "q").ellipse(mid - 0.5, 67, 2.4, 2.4, "p").px(mid - 2, 66, "q"));
    for (const i of [x + 4, x + 40]) part(p, (q) => column(q, i, 108, 6, 76, { ramp: "89g77", head: 4, base: 3 }), "8");
    window(mid - 10, 126, 20, 44);
    // A long banner over the ground floor
    part(p, (q) => {
      drape(q, mid - 11, mid + 11, 192, (i) => 228 + Math.abs(i + 0.5 - mid) * 0.6, { fold: 0.5 });
      q.rect(mid - 12, 190, 24, 3, "o").rect(mid - 12, 190, 24, 1, "q");
    });
    stamp(p, mid - 5, 203, LYRE);
  }
  // The front: columns under a pointed gable
  part(p, (q) => {
    q.rect(cx - 53, 134, 106, 90, "J");
    // The hall behind the columns is in the shade
    for (let y = 134; y < 224; y++) for (let x = cx - 53; x < cx + 53; x++) q.px(x, y, y < 142 ? "I" : (x * 7 + (y >> 3) * 5) % 13 === 0 ? "I" : "J");
  });
  for (const x of [cx - 45, cx + 30]) {
    part(p, (q) => {
      for (let y = 150; y < 196; y++) for (let i = 0; i < 15; i++) if (Math.hypot((i + 0.5 - 7.5) / 7.5, Math.min(0, y - 158) / 8) < 1) q.px(x + i, y, i < 2 ? "q" : i > 12 ? "o" : p.night ? "q" : (i + y) % 8 < 2 ? "q" : "p");
      q.rect(x + 7, 150, 1, 46, "n").rect(x + 2, 170, 11, 1, "n").rect(x + 2, 184, 11, 1, "n");
    });
  }
  // The great door, with curtains drawn to its sides
  part(p, (q) => {
    for (let y = 160; y < 226; y++) for (let i = -22; i < 22; i++) {
      const d = Math.hypot((i + 0.5) / 22, Math.min(0, y - 182) / 22);
      if (d > 1) continue;
      const wide = Math.abs(i + 0.5);
      if (d > 0.9 || wide > 19.6) { q.px(cx + i, y, i < 0 ? (d > 0.96 || wide > 21 ? "o" : "q") : d > 0.96 || wide > 21 ? "n" : "p"); continue; }
      if (y < 184) { // a fan of golden rays over the door
        const ray = Math.atan2(y - 184, i + 0.5) * 3.6, f = ray - Math.floor(ray), near = Math.hypot(i + 0.5, y - 184);
        q.px(cx + i, y, near < 5 ? "q" : f < 0.24 || Math.abs(near - 12) < 0.8 ? "o" : p.night ? "p" : near < 12 ? "L" : "K");
        continue;
      }
      const leaf = i < 0 ? -i - 1 : i, panel = leaf > 2 && leaf < 16 && [[188, 200], [204, 220]].some(([a, b]) => y > a && y < b);
      const edge = panel && (leaf === 3 || leaf === 15 || [189, 199, 205, 219].includes(y));
      q.px(cx + i, y, leaf === 0 ? "a" : edge ? "o" : panel ? (i < 0 ? "i" : "h") : y < 186 ? "o" : i < 0 ? "c" : "b");
    }
    q.rect(cx - 4, 201, 2, 5, "q").rect(cx + 2, 201, 2, 5, "p");
  });
  for (const side of [-1, 1]) part(p, (q) => {
    for (let y = 164; y < 224; y++) {
      const t = (y - 164) / 60, tie = 0.55, inner = 27 - (t < tie ? 22 * (1 - t / tie) ** 0.7 : 0) - (t > tie ? Math.sin((t - tie) * 3.2) * 6 : 0) - 1;
      if (y < 170 && inner < 6) continue;
      for (let d = Math.max(8, Math.round(inner)); d < 30; d++) {
        const x = side < 0 ? cx - d - 1 : cx + d;
        q.px(x, y, Math.abs(t - tie) < 0.02 ? "p" : pick("IJKLM", 2 + Math.sin(d * 1.25 + t * 1.2) * 1.4 - (side > 0 ? 0.5 : 0)));
      }
    }
  });
  part(p, (q) => {
    // A short curtain with golden fringes hangs over the whole hall
    for (let x = cx - 53; x < cx + 53; x++) {
      const f = ((x - cx + 53) % 21.2) / 21.2, low = 143 + Math.sin(f * Math.PI) * 9;
      for (let y = 134; y < low; y++) q.px(x, y, y > low - 2 ? "p" : pick("IJKLM", 3.2 - Math.abs(f - 0.4) * 2.4 + Math.sin(y * 1.1 + f * 6) * 0.7));
      if (x % 3 === 0) q.px(x, Math.ceil(low), "o");
    }
  });
  for (const x of [cx - 56, cx - 34, cx + 26, cx + 48]) part(p, (q) => column(q, x, 134, 9, 90, { ramp: "89g77", head: 6, base: 5 }));
  for (const x of [cx - 56, cx - 34, cx + 26, cx + 48]) p.rect(x - 2, 134, 13, 1, "q").rect(x - 1, 138, 11, 1, "o").rect(x - 2, 220, 13, 1, "o");
  part(p, (q) => {
    q.rect(cx - 63, 124, 126, 11, "g").rect(cx - 63, 124, 126, 1, "7").rect(cx - 63, 134, 126, 1, "8").rect(cx - 63, 133, 126, 1, "9");
    q.rect(cx - 56, 127, 112, 5, "J").rect(cx - 56, 127, 112, 1, "I");
  });
  // Its name in gold
  p.text(`
    ooo.ppp.ppp.ppp..o.
    o.o.p.p.p...p.p.o.o
    o.o.ppp.pp..pp..ooo
    ooo.p...ppp.p.p.o.o`, cx - 9, 128);
  for (const x of [cx - 50, cx - 34, cx + 18, cx + 34]) for (let i = 0; i < 12; i += 4) p.px(x + i, 129, "p").px(x + i + 1, 130, "o");
  part(p, (q) => {
    q.poly([[cx - 65, 124], [cx, 93], [cx + 65, 124]], "g");
    for (let i = 0; i < 65; i++) {
      const y = 123 - Math.round((i * 31) / 65);
      q.rect(cx - 65 + i, y, 1, 4, "9").px(cx - 65 + i, y, "7").px(cx - 65 + i, y + 1, "g").px(cx - 65 + i, y + 3, "8");
      q.rect(cx + 64 - i, y, 1, 4, "8").px(cx + 64 - i, y, "g").px(cx + 64 - i, y + 1, "9");
    }
    q.rect(cx - 63, 121, 126, 3, "9").rect(cx - 63, 121, 126, 1, "7");
  });
  // The lyre in the gable, between two branches
  part(p, (q) => q.ellipse(cx - 0.5, 112, 10, 8.4, "J"), "o");
  stamp(p, cx - 5, 107, LYRE);
  for (const side of [-1, 1]) for (let i = 0; i < 7; i++) {
    const x = cx + side * (14 + i * 4), y = 117 - Math.round(Math.sin(i / 2) * 2) + (i > 4 ? 1 : 0);
    p.rect(side < 0 ? x - 2 : x, y, 2, 1, "o").px(side < 0 ? x - 1 : x, y - 1, "p").px(side < 0 ? x - 1 : x, y + 1, "n");
  }
  part(p, (q) => q.ellipse(cx - 0.5, 91, 3, 3, "p").px(cx - 2, 89, "q").rect(cx - 4, 94, 8, 2, "o"));
  // The steps, with a carpet in the middle
  part(p, (q) => {
    for (let i = 0; i < 5; i++) {
      const half = 60 + i * 5, y = 224 + i * 5;
      q.rect(cx - half, y, half * 2, 5, "g").rect(cx - half, y, half * 2, 1, "7").rect(cx - half, y + 3, half * 2, 1, "9").rect(cx - half, y + 4, half * 2, 1, "8");
      q.rect(cx - 17, y, 34, 5, "K").rect(cx - 17, y, 34, 1, "L").rect(cx - 17, y + 4, 34, 1, "J").rect(cx - 17, y, 2, 4, "p").rect(cx + 15, y, 2, 4, "o");
    }
  });
  for (const x of [cx - 73, cx + 73]) {
    part(p, (q) => q.rect(x - 9, 226, 18, 23, "g").rect(x - 9, 226, 18, 2, "7").rect(x + 5, 228, 4, 21, "9").rect(x - 9, 247, 18, 2, "8"));
    globes(p, x, 226);
  }
});

/** The Everchime without its spire, from the bell room to the steps. */
function chime(p) {
  const cx = 46, wall = ashlar("89g", { seed: 12, w: 10, h: 7, plain: 0.6 });
  const face = (x, y, u) => (u > 0.62 ? "9" : u < -0.9 ? "7" : wall(x, y));
  const shaft = (top, bottom, half, more) => part(p, (q) => {
    for (let y = top; y < bottom; y++) for (let x = cx - half; x < cx + half; x++) q.px(x, y, y < top + 5 ? "8" : face(x, y, (x + 0.5 - cx) / half));
    more?.(q);
  });
  // The foot
  shaft(222, 299, 38, (q) => {
    for (let y = 228; y < 288; y += 8) q.rect(cx - 38, y, 76, 1, "8").rect(cx - 38, y + 1, 76, 1, "7");
    footing(q, cx - 38, 288, 76, 11, { size: 12, ramp: "3567" });
  });
  // The high middle, with pilasters that lead the eye up
  shaft(116, 218, 24, (q) => {
    for (const x of [cx - 24, cx - 8, cx + 4, cx + 20]) q.rect(x, 121, 4, 97, "7").rect(x + 3, 121, 1, 97, "8").rect(x + 2, 121, 1, 97, "9");
  });
  part(p, (q) => cornice(q, cx - 41, 218, 82));
  // Six windows, one in the colour of each Voice
  const voices = [["b", "e", "f"], ["i", "j", "l"], ["s", "u", "w"], ["J", "L", "M"], ["x", "z", "B"], ["m", "o", "q"]];
  voices.forEach(([dark, mid, light], n) => {
    const x = n & 1 ? cx + 8 : cx - 19, y = 132 + (n >> 1) * 28;
    part(p, (q) => {
      for (let j = 0; j < 20; j++) for (let i = 0; i < 11; i++) if (Math.hypot((i + 0.5 - 5.5) / 5.5, Math.min(0, j - 6) / 6) < 1) {
        const rim = i < 2 || i > 8 || j < 2 || j > 17;
        q.px(x + i, y + j, rim ? (i < 5 ? "q" : "o") : (i + j) % 6 < 2 ? light : p.night ? (j & 1 ? mid : light) : j < 9 ? dark : mid);
      }
      q.rect(x + 5, y + 2, 1, 16, "o");
    }, "8");
  });
  for (let y = 138; y < 214; y += 14) p.rect(cx - 2, y, 4, 4, "o").rect(cx - 2, y, 4, 1, "q").rect(cx - 1, y + 5, 2, 5, "9");
  // The clock
  shaft(76, 118, 29, null);
  part(p, (q) => cornice(q, cx - 32, 114, 64));
  part(p, (q) => {
    q.ellipse(cx - 0.5, 94.5, 19, 19, "n").ellipse(cx - 1, 94, 18.4, 18.4, "p").ellipse(cx - 0.5, 94.5, 16.6, 16.6, "m").ellipse(cx - 0.5, 94.5, 15.4, 15.4, p.night ? "q" : "7");
    for (let hour = 0; hour < 12; hour++) {
      const a = (hour * Math.PI) / 6, x = cx - 0.5 + Math.sin(a) * 13, y = 94.5 - Math.cos(a) * 13;
      if (hour % 3) q.px(x, y, "K").px(x, y + 1, "K");
      else q.rect(x - 0.5, y - 1, 2, 3, "J");
    }
    q.ellipse(cx - 0.5, 94.5, 6, 6, p.night ? "p" : "g").line(cx, 94, cx - 7, 90, "C", 2).line(cx, 94, cx + 1, 83, "C", 2).ellipse(cx - 0.5, 94.5, 1.6, 1.6, "o");
  });
  for (const x of [cx - 26, cx + 22]) for (const y of [82, 104]) p.rect(x, y, 4, 4, "o").rect(x, y, 4, 1, "q").px(x + 3, y + 3, "m");
  // The room of the great bell, open to all sides
  part(p, (q) => {
    q.rect(cx - 25, 40, 50, 34, "C");
    for (let y = 40; y < 74; y++) for (let x = cx - 25; x < cx + 25; x++) q.px(x, y, y > 66 ? "F" : y > 57 ? "E" : (y > 55 && (x + y) & 1) ? "E" : "D");
  });
  part(p, (q) => beam(q, cx - 25, 41, 50, 3, "bcde"));
  bell(p, cx, 46, 23, "mnopq");
  p.rect(cx - 10, 63, 20, 1, "m").rect(cx - 9, 63, 6, 1, "o");
  for (const [x, size] of [[cx - 17, 8], [cx + 18, 8]]) bell(p, x, 47, size, "34567");
  for (const x of [cx - 28, cx + 22]) part(p, (q) => column(q, x, 40, 6, 34, { ramp: "89g77", head: 4, base: 4 }));
  part(p, (q) => {
    q.rect(cx - 31, 70, 62, 7, "g").rect(cx - 31, 70, 62, 1, "7").rect(cx - 31, 76, 62, 1, "8").rect(cx - 31, 73, 62, 2, "o").rect(cx - 31, 73, 62, 1, "q");
    q.rect(cx - 31, 36, 62, 6, "g").rect(cx - 31, 36, 62, 1, "7").rect(cx - 31, 41, 62, 1, "8");
  });
  // The arch between the columns
  part(p, (q) => {
    for (let x = cx - 22; x < cx + 22; x++) {
      const u = (x + 0.5 - cx) / 22, low = 42 + (1 - Math.sqrt(1 - u * u)) * 14;
      if (low > 43) q.rect(x, 42, 1, low - 42, "g").px(x, Math.floor(low), "8");
    }
  }, null);
  // The door, under a small gable of its own
  part(p, (q) => {
    q.rect(cx - 20, 246, 40, 53, "g").rect(cx + 15, 246, 5, 53, "9");
    q.poly([[cx - 25, 247], [cx, 232], [cx + 25, 247]], "g").line(cx - 25, 246, cx, 232, "7").line(cx, 232, cx + 24, 246, "9").rect(cx - 25, 246, 50, 3, "o").rect(cx - 25, 246, 50, 1, "q");
    q.ellipse(cx - 0.5, 241, 3, 3, "o").px(cx - 2, 240, "q");
  });
  for (const x of [cx - 21, cx + 15]) part(p, (q) => column(q, x, 249, 6, 46, { ramp: "89g77", head: 3, base: 3, flutes: false }), "8");
  door(p, cx - 13, 262, 36, { w: 26, ramp: "CCDEF", frame: "mopq", kind: "arch", knob: null, step: "5677" });
  p.rect(cx - 1, 266, 2, 31, "C").rect(cx - 4, 280, 2, 3, "p").rect(cx + 2, 280, 2, 3, "p");
  for (const x of [cx - 33, cx + 23]) sash(p, x, 252, 10, 20, { arch: "g" });
  part(p, (q) => q.rect(cx - 30, 294, 60, 5, "g").rect(cx - 30, 294, 60, 1, "7").rect(cx - 30, 298, 60, 1, "8"), null);
  door(p, cx - 13, 262, 36, { w: 26, ramp: "CCDEF", frame: "mopq", kind: "arch", knob: null, step: "5677" });
  p.rect(cx - 1, 266, 2, 31, "C").rect(cx - 4, 280, 2, 3, "p").rect(cx + 2, 280, 2, 3, "p");
}

building("everchime", [92, 328], (p) => {
  const cx = 46, body = new Painter(92, 300);
  body.night = p.night;
  chime(body);
  p.paste(body.image, 0, 28);
  part(p, (q) => {
    for (let j = 0; j < 56; j++) {
      const t = j / 55, r = 1.2 + 14 * t + 14 * t ** 4;
      for (let x = Math.round(cx - r); x < Math.round(cx + r); x++) {
        const u = (x + 0.5 - cx) / r, rib = Math.abs(Math.abs(u) - 0.52) * r < 0.7;
        const tile = tiles("CDEFG", { w: 5, h: 4, seed: 6 })(x, j);
        q.px(x, 10 + j, rib ? (u < 0 ? "p" : "n") : pick("CDEFG", "CDEFG".indexOf(tile) + (u < -0.2 ? 0.6 : u > 0.5 ? -1.2 : 0)));
      }
    }
  });
  part(p, (q) => q.ellipse(cx - 0.5, 42, 5, 5, "o").ellipse(cx - 1, 41.5, 3.6, 3.6, "q").ellipse(cx - 0.5, 42, 2.4, 2.4, p.night ? "7" : "K"));
  part(p, (q) => q.rect(cx - 32, 63, 64, 3, "o").rect(cx - 32, 63, 64, 1, "q"));
  for (const x of [cx - 30, cx + 27]) part(p, (q) => q.rect(x, 54, 3, 9, "g").rect(x, 52, 3, 2, "o").px(x + 1, 50, "q").px(x + 1, 51, "p"));
  stamp(p, cx - 5, 1, `
    ....qp....
    ....qp....
    .q..qp..o.
    ..q.qp.o..
    ...qppo...
    qqqqppoooo
    qqqqppoooo
    ...qppo...
    ..q.po.o..
    .q..po..o.
    ....po....
    ....po....`, "0");
}, { anchor: [46, 328] });

const fountain = (n, night) => (p) => {
  const cx = 40;
  // The large basin
  part(p, (q) => {
    for (let x = 3; x < 77; x++) {
      const u = (x + 0.5 - cx) / 37, y = 60 + Math.round(Math.sqrt(1 - u * u) * 13);
      const shade = 3.6 - Math.max(0, u + 0.3) * 2;
      q.rect(x, 60, 1, y - 60 + 9, pick("89g7", shade - 1)).rect(x, y, 1, 2, pick("89g7", shade)).px(x, y - 1, "7").px(x, y + 8, "8").px(x, y + 5, pick("89g7", shade - 1.8));
    }
    q.ellipse(39.5, 60, 37, 13, "g").ellipse(39.5, 60, 36.4, 12.4, "7").ellipse(39.5, 60.6, 33.5, 10.6, "8").ellipse(39.5, 61.4, 33, 9.8, "E");
  });
  // Rings that move on the water
  for (let y = 52; y < 72; y++) for (let x = 7; x < 74; x++) {
    const d = Math.hypot((x - 39.5) / 33, (y - 61.4) / 9.8);
    if (d > 0.98) continue;
    const ring = (d * 5 - n / 4 + 4) % 1;
    if (ring < 0.17 && hash2(x >> 1, y, 3) < 0.75) p.px(x, y, d < 0.45 ? "H" : "G");
    else if (ring < 0.4) p.px(x, y, "F");
  }
  // The stem and the upper bowl
  part(p, (q) => {
    box(q, cx - 5, 34, 10, 28, round("89g77", 10));
    q.rect(cx - 8, 56, 16, 5, "9").rect(cx - 8, 56, 16, 1, "7").rect(cx + 3, 57, 5, 4, "8").rect(cx - 6, 47, 12, 2, "o").rect(cx - 6, 47, 12, 1, "q");
  });
  part(p, (q) => {
    for (let x = cx - 18; x < cx + 18; x++) {
      const u = (x + 0.5 - cx) / 18, d = Math.sqrt(1 - u * u);
      q.rect(x, 31, 1, 3 + d * 8, pick("89g7", 3 - Math.max(0, u + 0.3) * 1.8));
    }
    q.ellipse(39.5, 31, 18, 4.6, "7").ellipse(39.5, 31.4, 16, 3.4, "E").ellipse(37, 31, 9, 1.6, "F");
  });
  // Water falls over its edge
  const curtain = (x, top, low, seed) => {
    for (let y = top; y < low; y++) {
      const flow = (y + n * 3 + Math.floor(hash2(x, 1, seed) * 12)) % 12;
      p.px(x, y, flow < 3 ? "7" : flow < 7 ? "H" : "G");
    }
    p.px(x, low, "7").px(x + (n & 1 ? 1 : -1), low - (n >> 1), "H");
  };
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
    const x = side < 0 ? cx - 19 + i : cx + 18 - i;
    curtain(x, 32 + (i > 1 ? i : 0), 58 + (i & 1) * 2, 4);
  }
  for (const x of [cx - 10, cx - 9, cx + 9, cx + 10]) curtain(x, 35, 64 + (x & 1), 7);
  // The little bird of gold that sings water
  part(p, (q) => q.rect(cx - 2, 22, 4, 9, "9").rect(cx - 2, 22, 1, 9, "7").rect(cx - 4, 28, 8, 3, "9"));
  stamp(p, cx - 9, 10, `
    .......qq........
    ......qqqp.......
    .....oqq0p.......
    ....ooqqpp.......
    qp....qppo.....pp
    .qqp.qqpppo..ppo.
    ..qqqqpppppppoo..
    ...qqpppppoooo...
    ....qppppoon.....
    .....ppooon......
    ......oon........
    ......n.n........`, "0");
  for (let i = 0; i < 12; i++) {
    const t = i / 11, x = cx - 6 - t * 11, y = 13 - Math.sin(t * Math.PI * 0.8) * 7 + t * t * 13;
    if ((i + n) % 4 !== 3) p.px(x, y, (i + n) % 4 ? "H" : "7").px(x, y + 1, "G");
  }
  const spark = [[12, 58], [30, 66], [52, 55], [64, 62]][n];
  p.px(spark[0], spark[1], "7").px(spark[0] + 1, spark[1], "7");
  if (night) {
    p.night = true;
    for (let y = 50; y < 74; y++) for (let x = 5; x < 76; x++) if (p.image.get(x, y) && hash2(x, y, 9) < 0.03) p.px(x, y, "q");
  }
};

defineSprite("fountain", {
  size: [80, 84],
  frames: { flow0: fountain(0), flow1: fountain(1), flow2: fountain(2), flow3: fountain(3), night: fountain(0, true) },
  anims: { flow: { frames: ["flow0", "flow1", "flow2", "flow3"], rate: 8 } },
});

building("bandstand", [86, 96], (p) => {
  const cx = 43;
  // The stage
  part(p, (q) => {
    for (let x = 4; x < 82; x++) {
      const u = (x + 0.5 - cx) / 39, y = 74 + Math.round(Math.min(1, (1 - Math.abs(u)) * 2.2) * 9);
      const panel = Math.abs(u) > 0.55 ? 0.6 : 0;
      q.rect(x, y, 1, 12, pick("89g7", 3 - Math.max(0, u) * 1.6 - panel)).px(x, y, "7").px(x, y + 1, "9").rect(x, y + 11, 1, 1, "8");
      if (x % 9 === 0) q.rect(x, y + 3, 1, 7, "8");
      q.rect(x, 66, 1, y - 66, "d");
    }
    for (let y = 66; y < 84; y += 3) for (let x = 5; x < 81; x++) if (q.image.get(x, y) && x % 11 !== (y % 4) * 2) q.px(x, y, "e");
  });
  // Behind: the rail and the posts at the back
  part(p, (q) => {
    q.rect(12, 56, 62, 2, "7").rect(12, 58, 62, 1, "8");
    for (let x = 13; x < 74; x += 4) q.rect(x, 58, 1, 11, "g");
    for (const x of [22, 61]) q.rect(x, 34, 3, 34, "9");
  });
  // Music stands and a drum that wait for the players
  part(p, (q) => q.rect(37, 66, 1, 9, "3").rect(33, 60, 9, 7, "2").rect(34, 59, 7, 6, "7").px(35, 61, "1").px(38, 60, "1").px(37, 62, "1").px(39, 62, "1"));
  part(p, (q) => q.ellipse(49, 68, 5, 5, "j").ellipse(48.5, 68, 3.8, 4, "7").rect(47, 66, 2, 2, "p").px(49, 69, "o"));
  for (const x of [6, 76]) part(p, (q) => q.rect(x, 34, 4, 48, "7").rect(x + 3, 34, 1, 48, "9").rect(x - 1, 78, 6, 4, "g").rect(x - 1, 78, 6, 1, "7").rect(x - 1, 34, 6, 3, "o"));
  for (const x of [26, 56]) part(p, (q) => q.rect(x, 36, 4, 52, "7").rect(x + 3, 36, 1, 52, "9").rect(x - 1, 84, 6, 4, "g").rect(x - 1, 84, 6, 1, "7").rect(x - 1, 36, 6, 3, "o"));
  for (const [x0, x1, y] of [[11, 26, 70], [60, 76, 70]]) part(p, (q) => {
    for (let x = x0; x < x1; x++) {
      const dy = Math.round(x0 < 40 ? (x - x0) * 0.42 : (x1 - x) * 0.42);
      q.rect(x, y - 6 + dy, 1, 2, "7").px(x, y + 5 + dy, "g");
      if ((x - x0) % 4 === 1) q.rect(x, y - 4 + dy, 1, 9, "g");
    }
  });
  // Steps up to it
  part(p, (q) => { for (let i = 0; i < 3; i++) q.rect(33 - i * 2, 83 + i * 4, 20 + i * 4, 4, "g").rect(33 - i * 2, 83 + i * 4, 20 + i * 4, 1, "7").rect(33 - i * 2, 86 + i * 4, 20 + i * 4, 1, "8"); });
  // The roof, like a bell of blue, with gold along its ribs
  part(p, (q) => {
    for (let j = 0; j < 32; j++) {
      const t = j / 31, r = 2 + 39 * t ** 1.5;
      for (let x = Math.round(cx - r); x < Math.round(cx + r); x++) {
        const u = (x + 0.5 - cx) / r, side = Math.abs(u) > 0.46, bow = Math.round((side ? (1 - Math.abs(u)) * 2 : 1.08) * t * 5);
        if (j > 31 - 5 + bow) continue;
        const rib = Math.abs(Math.abs(u) - 0.46) * r < 0.8;
        const row = (j - bow + 40) % 5;
        q.px(x, 9 + j, rib ? (u < 0 ? "q" : "o") : pick(BLUE, 2.6 + (u < -0.46 ? 0.9 : u > 0.46 ? -1.4 : 0) - (row === 4 ? 1 : 0) + (row === 0 ? 0.5 : 0) - (hash2(x >> 2, (j - bow) / 5 | 0, 3) < 0.12 ? 0.7 : 0)));
      }
    }
  });
  part(p, (q) => {
    for (let x = 3; x < 83; x++) {
      const u = Math.abs((x + 0.5 - cx) / 40), y = 34 + Math.round(Math.min(1, (1 - u) * 2.1) * 5), v = (x + 1) % 8;
      q.rect(x, y, 1, 4 - (v === 0 || v === 7 ? 2 : 0), "g").px(x, y, "o").px(x, y - 1, "q");
    }
  });
  part(p, (q) => q.rect(42, 0, 2, 9, "o").px(42, 0, "q").ellipse(42.5, 7, 2.4, 2.4, "p").px(42, 6, "q"));
});

building("theatre_poster", [28, 42], (p) => {
  part(p, (q) => {
    for (const x of [3, 22]) q.rect(x, 6, 3, 35, "3").rect(x, 6, 1, 35, "5");
    q.rect(1, 3, 26, 33, "o").rect(1, 3, 26, 1, "q").rect(26, 3, 1, 33, "m").rect(1, 35, 26, 1, "m").rect(3, 5, 22, 29, "J");
  });
  // A crane conducts below a large moon
  p.rect(3, 5, 22, 29, "I").rect(3, 5, 22, 12, "J").ellipse(14, 16, 7.4, 7.4, "p").ellipse(13, 15, 6, 6, "q");
  p.text(`
    .....11......
    ....1111.....
    ....11.111...
    ....1........
    ....11......7
    ....11.....7.
    ...1111..11..
    ..1111111....
    ..11111......
    ..1.111......
    .1..111......
    ....111......
    ....1.1......
    ...11.11.....`, 7, 12);
  p.rect(4, 27, 20, 6, "K").rect(6, 28, 16, 1, "7").rect(8, 30, 12, 1, "p").px(5, 6, "7").px(21, 8, "7").px(23, 13, "M").px(5, 13, "M");
  part(p, (q) => q.rect(5, 0, 18, 5, "j").rect(5, 0, 18, 1, "k").rect(8, 2, 3, 1, "q").rect(12, 2, 4, 1, "q").rect(17, 2, 3, 1, "q"));
  if (p.night) for (let x = 2; x < 26; x += 4) p.px(x, 3, "7").px(x, 35, "7");
});

defineSprite("cafe_table", {
  size: [48, 52],
  frames: {
    idle: (p) => {
      const chair = (x, back) => part(p, (q) => {
        q.rect(back, 26, 2, 24, "c").rect(back, 26, 1, 24, "e").rect(x, 37, 10, 3, "k").rect(x, 37, 10, 1, "l").rect(x + 1, 40, 1, 10, "c").rect(x + 8, 40, 1, 10, "b");
        q.rect(Math.min(back, x), 28, 1, 1, "f");
      });
      chair(3, 2);
      chair(35, 44);
      part(p, (q) => q.rect(23, 14, 2, 36, "5").rect(23, 14, 1, 36, "7"));
      part(p, (q) => {
        q.rect(18, 47, 12, 3, "3").rect(18, 47, 12, 1, "5");
        q.ellipse(23.5, 33, 13, 4.6, "7").ellipse(23.5, 34, 13, 4.6, "7");
        for (let x = 11; x < 37; x++) q.rect(x, 35 + Math.round(Math.sqrt(Math.max(0, 1 - ((x - 23.5) / 13.4) ** 2)) * 4), 1, 3 + (x % 5 < 3 ? 1 : 0), x % 5 < 2 ? "5" : "6");
      });
      part(p, (q) => q.rect(16, 28, 5, 4, "7").rect(17, 28, 3, 1, "c").px(21, 29, "6").rect(15, 32, 7, 1, "6"));
      part(p, (q) => q.rect(28, 30, 7, 2, "6").poly([[28, 30], [34, 30], [32, 26]], "P").rect(28, 29, 6, 1, "g").px(32, 25, "j"));
      // The parasol
      part(p, (q) => {
        for (let x = 1; x < 47; x++) {
          const u = (x + 0.5 - 24) / 23, top = 17 - Math.round(Math.sqrt(1 - Math.abs(u) ** 1.7) * 13), turn = (Math.asin(u) / Math.PI + 0.5) * 7, band = Math.floor(turn), f = turn - band;
          const low = 18 + Math.round(Math.sin(f * Math.PI) * 3);
          for (let y = top; y < low; y++) q.px(x, y, pick(band & 1 ? "567" : "DEF", 2.7 - Math.max(0, u + 0.1) * 1.6 - (y > low - 2 ? 0.8 : 0) - (f < 0.1 ? 0.8 : 0)));
        }
      });
      part(p, (q) => q.rect(23, 1, 2, 4, "p").px(23, 1, "q"));
    },
  },
});

building("concert_hall", [152, 132], (p) => {
  const cx = 76, wall = ashlar("89g", { seed: 17, w: 12, h: 7, plain: 0.6 });
  dome(p, { cx, y: 8, r: 40, h: 36, ramp: "CDEFG", ribs: 9 });
  part(p, (q) => q.rect(cx - 7, 4, 14, 6, "g").rect(cx - 7, 4, 14, 1, "7").rect(cx + 3, 5, 4, 5, "9"));
  part(p, (q) => q.ellipse(cx - 0.5, 3, 3, 3, "p").px(cx - 2, 2, "q"));
  part(p, (q) => {
    box(q, cx - 44, 42, 88, 20, wall);
    cornice(q, cx - 47, 41, 94);
    for (let x = cx - 38; x < cx + 36; x += 13) q.rect(x, 49, 8, 10, "8").rect(x + 1, 50, 6, 9, p.night ? "p" : "E").rect(x + 1, 50, 2, 4, p.night ? "7" : "G");
  });
  // The long low house
  part(p, (q) => {
    box(q, 5, 62, 142, 69, wall);
    q.rect(5, 62, 142, 7, "8");
    dim(q, 142, 62, 5, 69);
    footing(q, 5, 123, 142, 8, { size: 11 });
  });
  part(p, (q) => {
    cornice(q, 2, 60, 148);
    for (let x = 5; x < 148; x += 5) q.rect(x, 54, 2, 6, "g").px(x + 1, 55, "8");
    q.rect(3, 53, 146, 2, "7").rect(3, 55, 146, 1, "8");
  });
  for (const x of [14, 34, 104, 124]) {
    part(p, (q) => {
      for (let y = 74; y < 112; y++) for (let i = 0; i < 14; i++) {
        const d = Math.hypot((i + 0.5 - 7) / 7, Math.min(0, y - 81) / 7);
        if (d < 1) q.px(x + i, y, d > 0.78 || i < 2 || i > 11 || y > 109 ? "7" : p.night ? ((i + y) % 17 < 3 ? "7" : "p") : (i + y) % 17 < 3 ? "H" : (i + y) % 17 === 4 ? "F" : y < 90 ? "D" : "E");
      }
      q.rect(x + 7, 74, 1, 37, "9").rect(x + 1, 92, 12, 1, "9");
    }, "8");
  }
  for (const x of [8, 28, 50, 96, 118, 138]) part(p, (q) => column(q, x, 70, 5, 53, { ramp: "89g77", head: 3, base: 3, flutes: false }), "8");
  // The entrance and its bright board
  part(p, (q) => q.rect(cx - 21, 84, 42, 47, "J"));
  for (const x of [cx - 20, cx + 14]) part(p, (q) => drape(q, x, x + 6, 86, 128), null);
  door(p, cx - 13, 95, 36, { w: 26, ramp: "hhijk", frame: "mopq", kind: "double", knob: null, step: "5677" });
  for (const x of [cx - 4, cx + 2]) p.rect(x, 112, 2, 4, "p").px(x, 112, "q");
  for (const x of [cx - 9, cx + 4]) part(p, (q) => q.ellipse(x + 2, 104, 2.6, 2.6, p.night ? "q" : "G").px(x + 1, 103, "7"), "m");
  part(p, (q) => {
    q.rect(cx - 27, 68, 54, 18, "j").rect(cx - 27, 68, 54, 1, "l").rect(cx - 27, 85, 54, 1, "h").rect(cx - 24, 71, 48, 11, "7").rect(cx - 24, 71, 48, 1, "6");
    for (let x = cx - 26; x < cx + 27; x += 4) for (const y of [69, 84]) q.px(x, y, p.night || x % 8 ? "q" : "p");
    for (const y of [73, 77, 81]) q.px(cx - 26, y, "q").px(cx + 25, y, "q");
  });
  // Notes on five lines
  for (let y = 73; y < 81; y += 2) p.rect(cx - 22, y, 44, 1, "5");
  for (const [x, y] of [[cx - 18, 78], [cx - 9, 76], [cx - 1, 74], [cx + 7, 77], [cx + 15, 75]]) p.rect(x, y, 3, 2, "1").rect(x + 2, y - 4, 1, 5, "1");
  for (const x of [cx - 32, cx + 28]) part(p, (q) => q.rect(x - 1, 121, 8, 9, "d").rect(x - 1, 121, 8, 1, "f").ball(x + 2.5, 114, 4.6, 6, "rstuv"));
});

building("inn", [116, 112], (p) => {
  chimney(p, 88, 8, 10, 30, { ramp: "3456" });
  // The upper floor stands out over the lower one
  part(p, (q) => {
    box(q, 9, 72, 98, 39, bricks("4567", { w: 9, h: 6, seed: 4, plain: 0.25 }));
    dim(q, 9, 72, 98, 8);
    footing(q, 9, 104, 98, 7, { size: 9 });
  });
  part(p, (q) => {
    box(q, 5, 44, 106, 30, (x, y) => (y < 6 ? "8" : hash2(x >> 2, y >> 1, 3) < 0.04 ? "9" : "g"));
    beam(q, 5, 70, 106, 5);
    for (const x of [5, 31, 57, 81, 107]) beam(q, x, 44, 4, 27);
    for (const x of [9, 85]) for (let i = 0; i < 20; i++) q.rect(x + i, 70 - i, 3, 1, "c").px(x + i, 70 - i, "d");
    for (let x = 7; x < 108; x += 12) q.rect(x, 75, 5, 3, "c").rect(x, 75, 5, 1, "d");
  });
  for (const x of [16, 92]) pane(p, x - 2, 52, 13, 13, { box: "kpQ", seed: x });
  for (const x of [39, 65]) pane(p, x, 52, 13, 13, { box: "QPk", seed: x });
  slope(p, { cx: 58, y: 14, top: 86, bottom: 114, h: 34, ramp: BLUE, curve: 1.7, sag: 3, seed: 25 });
  dormer(p, 36, 18, { w: 18 });
  dormer(p, 80, 18, { w: 18 });
  // Below: wide windows of small panes, warm from the fire
  const was = p.night;
  p.night = true;
  for (const x of [16, 72]) {
    pane(p, x, 84, 26, 16, { frame: "a", rim: "d", bars: false });
    for (let i = 5; i < 25; i += 5) p.rect(x + i, 86, 1, 12, "d");
    p.rect(x + 2, 91, 22, 1, "d");
  }
  p.night = was;
  part(p, (q) => q.rect(22, 93, 3, 5, "c").rect(28, 94, 4, 4, "a").rect(80, 93, 5, 5, "b").px(82, 91, "b"), null);
  door(p, 50, 87, 24, { ramp: "abcde", window: true });
  lantern(p, 44, 88);
  lantern(p, 67, 88);
  // The sign: a moon that sleeps on a note
  part(p, (q) => q.rect(98, 74, 17, 2, "3").rect(98, 74, 17, 1, "5"));
  part(p, (q) => q.rect(100, 78, 14, 16, "D").rect(100, 78, 14, 1, "o").rect(100, 93, 14, 1, "o").rect(100, 78, 1, 16, "o").rect(113, 78, 1, 16, "o").ellipse(107, 85.5, 4.4, 4.8, "q").ellipse(109.4, 84, 3.4, 3.8, "D").px(110, 90, "7").px(103, 80, "7").px(111, 82, "7"));
  p.rect(102, 76, 1, 2, "3").rect(111, 76, 1, 2, "3");
});

building("arch", [86, 92], (p) => {
  const cx = 43, wall = ashlar("89g", { seed: 23, w: 10, h: 6, plain: 0.5 });
  part(p, (q) => {
    for (let y = 26; y < 91; y++) for (let x = 5; x < 81; x++) {
      const d = Math.hypot((x + 0.5 - cx) / 24, Math.min(0, y - 56) / 22);
      if (d < 0.88) continue;
      const angle = (((Math.atan2(Math.min(0, y - 56), x + 0.5 - cx) * 4) % 1) + 1) % 1;
      q.px(x, y, d < 1.02 ? (d < 0.92 ? "8" : y < 56 && angle < 0.1 ? "8" : "7") : x > 76 ? "9" : wall(x, y));
    }
    footing(q, 5, 83, 14, 8, { size: 8 });
    footing(q, 67, 83, 14, 8, { size: 8 });
    cornice(q, 5, 30, 76);
  });
  part(p, (q) => {
    q.rect(3, 12, 80, 16, "g").rect(3, 12, 80, 1, "7").rect(76, 13, 7, 15, "9").rect(3, 26, 80, 2, "8");
    q.rect(10, 16, 66, 8, "E").rect(10, 16, 66, 1, "D").rect(10, 23, 66, 1, "F");
  });
  for (let x = 14; x < 72; x += 8) p.text(`
    .qp.
    .q.o
    qq..
    qp..`, x, 18);
  part(p, (q) => cornice(q, 1, 9, 84));
  for (const x of [8, 72]) part(p, (q) => column(q, x, 38, 6, 45, { ramp: "89g77", head: 4, base: 4 }), "8");
  // Two trumpets and a wreath on the top
  part(p, (q) => q.ellipse(cx - 0.5, 34, 5, 5, "o").ellipse(cx - 1, 33.5, 3.6, 3.6, "q").ellipse(cx - 0.5, 34, 2, 2, "K"));
  for (const side of [-1, 1]) part(p, (q) => {
    const x = (n) => cx + side * n - (side > 0 ? 1 : 0);
    q.line(x(5), 8, x(22), 2, side < 0 ? "p" : "o").line(x(5), 7, x(22), 1, side < 0 ? "q" : "p").poly([[x(21), 3], [x(27), 7], [x(27), 0], [x(21), 1]], side < 0 ? "p" : "o").line(x(27), 1, x(27), 6, "m");
  });
  part(p, (q) => q.ellipse(cx - 0.5, 5, 5, 4, "t").ellipse(cx - 0.5, 5, 3, 2.2, "p").px(cx - 2, 4, "q").px(cx - 5, 3, "v").px(cx - 4, 2, "v"));
}, { anchor: [43, 92] });
