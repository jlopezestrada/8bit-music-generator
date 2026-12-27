// The Golden Dunes with their tomb, and Cinder with its forges.

import {
  building, defineSprite, part, box, dim, slope, twice, pane, door, chimney, footing, beam, round, bricks, rubble,
  limb, patch, crag, shine, hash2, pick, C,
} from "./props-kit.js";

/** A heap of sand against the foot of something, from x0 to x1. */
export function drift(p, x0, x1, base, h, { ramp = "de89g", seed = 1, peak = 0.5 } = {}) {
  for (let x = x0; x < x1; x++) {
    const t = (x + 0.5 - x0) / (x1 - x0), up = t < peak ? t / peak : (1 - t) / (1 - peak);
    const top = base - Math.round(h * Math.sin((up * Math.PI) / 2) ** 1.3 + Math.sin(x / 5 + seed) * 0.6);
    for (let y = top; y < base; y++) p.px(x, y, pick(ramp, y === top ? 4 : t < peak + 0.1 ? 3 : (y - top) < 2 ? 3 : 2.4 - (hash2(x >> 2, y, seed) < 0.1 ? 1 : 0)));
  }
  return p;
}

building("tent_a", [74, 72], (p) => {
  const colours = ["mno", "89g"], cx = 37;
  const wide = (y) => (y < 40 ? 2 + ((y - 10) / 30) ** 1.45 * 31 : 31 + ((y - 40) / 31) * 1.5);
  // The poles and ropes
  p.line(6, 42, 1, 70, "c").line(68, 42, 73, 70, "c");
  part(p, (q) => {
    for (let y = 40; y < 71; y++) {
      const r = wide(y);
      for (let x = Math.round(cx - r); x < Math.round(cx + r); x++) {
        const u = (x + 0.5 - cx) / r, turn = (Math.asin(u) / Math.PI + 0.5) * 9, band = Math.floor(turn), f = turn - band;
        q.px(x, y, pick(colours[band & 1], 2.4 - Math.max(0, u + 0.1) * 1.9 - (f < 0.14 || f > 0.88 ? 0.8 : 0) - (y < 47 ? 1 : 0)));
      }
    }
  });
  // The opening, with its cloth tied to both sides
  part(p, (q) => {
    q.poly([[37, 42], [49, 71], [25, 71]], "a").rect(25, 66, 24, 5, "j").rect(25, 66, 24, 1, "k");
    for (let i = 0; i < 5; i++) q.rect(28 + i * 4, 68, 2, 1, "p");
    q.px(33, 58, "p").px(41, 60, "p").rect(32, 60, 3, 4, "m").px(33, 59, "q");
  });
  part(p, (q) => {
    for (const side of [-1, 1]) {
      q.poly([[37, 41], [37 + side * 5, 41], [37 + side * 15, 58], [37 + side * 13, 71], [37 + side * 8, 71], [37 + side * 11, 58]], side < 0 ? "g" : "9");
      q.line(37 + side * 3, 44, 37 + side * 12, 58, side < 0 ? "9" : "8").rect(37 + side * 12 - 2, 57, 5, 2, "p");
    }
  });
  part(p, (q) => {
    for (let y = 10; y < 45; y++) {
      const r = y < 40 ? wide(y) + 2 : 33.5;
      for (let x = Math.round(cx - r); x < Math.round(cx + r); x++) {
        const u = (x + 0.5 - cx) / r, turn = (Math.asin(Math.max(-1, Math.min(1, u))) / Math.PI + 0.5) * 9, band = Math.floor(turn), f = turn - band;
        const drop = 40 + Math.sin(f * Math.PI) * 5;
        if (y > drop) continue;
        q.px(x, y, y > drop - 1.5 ? "p" : pick(colours[band & 1], 2.7 - Math.max(0, u) * 2.1 - (f < 0.12 ? 1 : 0) + (y < 24 ? 0.3 : 0)));
      }
    }
  });
  part(p, (q) => {
    q.rect(36, 2, 2, 10, "d").rect(35, 9, 4, 2, "p");
    for (let x = 0; x < 13; x++) q.rect(38 + x, 2 + Math.round(Math.sin(x / 2.4)), 1, Math.max(1, 6 - Math.floor(x / 2.4)), "z").px(38 + x, 2 + Math.round(Math.sin(x / 2.4)), "A");
  });
  drift(p, 1, 23, 72, 4, { seed: 2 });
  drift(p, 51, 73, 72, 5, { seed: 5 });
});

building("tent_b", [82, 54], (p) => {
  const ridge = (x) => 14 + Math.min(Math.abs(x - 24), Math.abs(x - 57)) ** 1.25 * 0.22 + Math.max(0, 16 - x) * 0.55 + Math.max(0, x - 66) * 0.7;
  for (const [x0, y0, x1, y1] of [[8, 26, 1, 52], [74, 26, 81, 52]]) p.line(x0, y0, x1, y1, "8");
  for (const x of [24, 57]) part(p, (q) => q.rect(x - 1, 5, 2, 12, "d").px(x - 1, 5, "p").px(x, 5, "p"));
  // Inside: the back wall, cushions and a lamp
  part(p, (q) => {
    for (let x = 8; x < 75; x++) for (let y = Math.round(ridge(x)); y < 53; y++) q.px(x, y, x % 8 === 0 ? "h" : "a");
  });
  part(p, (q) => {
    q.rect(24, 46, 34, 6, "D").rect(24, 46, 34, 1, "F").rect(24, 51, 34, 1, "p");
    for (let x = 26; x < 57; x += 4) q.rect(x, 48, 2, 2, "p");
  }, null);
  for (const [x, ramp] of [[27, "NOP"], [36, "mno"], [45, "xyz"]]) part(p, (q) => q.ellipse(x + 3, 42, 5, 3.6, ramp[1]).ellipse(x + 2, 41, 3.4, 2, ramp[2]).px(x + 3, 42, ramp[0]));
  part(p, (q) => q.rect(40, 22, 1, 6, "8").rect(38, 28, 5, 6, "p").rect(39, 29, 2, 4, "7").rect(38, 28, 5, 1, "n").rect(38, 33, 5, 1, "n"));
  // The cloth: a wide roof that hangs over the front, and its sides
  const cloth = (x, y, top, low) => {
    const band = Math.floor((y - top + 60 + Math.round(Math.sin(x / 9) * 1.2)) / 5);
    const fold = Math.sin(x / 3.1 + Math.sin(y / 7));
    const level = 2.2 - (x - 10) / 60 + (fold > 0.75 ? 0.7 : fold < -0.7 ? -0.8 : 0) + (y - top < 2 ? 0.8 : 0) - (y > low - 2 ? 1 : 0);
    return band % 4 === 3 ? pick("mnop", level + 0.6) : pick("hijk", level);
  };
  part(p, (q) => {
    for (let x = 3; x < 79; x++) {
      const top = Math.round(ridge(x)), side = x < 22 || x > 60;
      const low = side ? 53 : 27 + Math.round(Math.sin(((x - 22) / 38) * Math.PI) * -4 + (x % 6 < 3 ? 1 : 0));
      for (let y = top; y < low; y++) q.px(x, y, cloth(x, y, top, low));
      if (!side && x % 6 === 1) q.px(x, low, "p");
    }
  });
  part(p, (q) => beam(q, 22, 24, 2, 28), null);
  part(p, (q) => beam(q, 59, 24, 2, 28), null);
  // A jar and a carpet
  part(p, (q) => q.ellipse(67, 46, 5, 5, "S").ellipse(66, 45, 3, 3, "T").rect(64, 39, 6, 3, "T").rect(63, 38, 8, 1, "U").rect(63, 46, 8, 1, "z"));
  drift(p, 1, 22, 54, 4, { seed: 3 });
  drift(p, 62, 81, 54, 4, { seed: 7 });
});

building("oasis_stall", [56, 58], (p) => {
  part(p, (q) => box(q, 6, 20, 44, 20, (x, y) => (x % 4 === 3 ? "a" : pick("abc", 1.6 - y / 20))));
  for (const x of [4, 48]) part(p, (q) => limb(q, [[x + 1.5, 14, 1.6], [x + 1.5, 56, 1.8]], "cde8", { bark: 0.25 }));
  part(p, (q) => {
    q.rect(4, 36, 48, 4, "8").rect(4, 36, 48, 1, "g");
    for (let x = 5; x < 51; x++) for (let y = 40; y < 56; y++) q.px(x, y, pick("cde8f", ((x + y) % 6 < 3 ? 3 : 2) - (y > 53 ? 1 : 0) - (y === 40 ? 2 : 0) + ((x - y + 60) % 6 === 0 ? -1 : 0)));
  });
  // Melons, dates and bottles
  for (const [x, y] of [[11, 32], [20, 33]]) part(p, (q) => {
    q.ball(x, y, 5, 4, "stuvw");
    for (const d of [-2, 1]) for (let j = -3; j <= 3; j++) q.px(x + d, y + j, "s");
  });
  part(p, (q) => q.ellipse(16, 28, 4, 2, "j").rect(12, 27, 9, 1, "w").px(14, 29, "0").px(17, 29, "0"));
  for (const [x, ramp] of [[28, "mop"], [33, "xzA"], [38, "NPQ"]]) part(p, (q) => q.rect(x, 29, 4, 7, ramp[1]).rect(x, 29, 1, 7, ramp[2]).rect(x + 3, 30, 1, 6, ramp[0]).rect(x + 1, 26, 2, 3, "8"));
  part(p, (q) => q.rect(43, 32, 7, 4, "d").rect(43, 32, 7, 1, "f").ellipse(46, 31, 3, 1.6, "o").px(45, 30, "q").px(47, 31, "n"));
  // The roof of palm leaves
  part(p, (q) => {
    for (let n = 0; n < 11; n++) {
      const x0 = 28, a = -1.25 + (n / 10) * 2.5, long = 26 + (n % 3) * 1.5;
      for (let i = 0; i < long; i++) {
        const t = i / long, x = x0 + Math.sin(a) * i * 1.05, y = 8 - Math.cos(a) * i * 0.12 + t * t * 15 - Math.sin(t * 3) * 4;
        const thick = 3.6 * Math.sin(Math.min(1, t * 1.5 + 0.25) * Math.PI * 0.62);
        for (let j = -Math.round(thick * 0.5); j < thick * 1.5; j++) q.px(x, y + j, j <= -thick * 0.4 ? "w" : (i + j) % 3 === 0 ? "s" : pick("stuv", 2.8 - j * 0.45 - (n > 6 ? 0.8 : 0)));
      }
    }
    q.ellipse(28, 7, 4, 2.6, "t").ellipse(27, 6, 2.4, 1.4, "v");
  });
  for (const x of [23, 31]) part(p, (q) => q.ball(x, 11, 3, 3, "bcde"));
  drift(p, 0, 20, 58, 3, { seed: 2 });
  drift(p, 36, 56, 58, 3, { seed: 4 });
});

const SAND = "cde89g";
const block = (seed, w = 11, h = 7) => {
  const stones = bricks("0123", { w, h, seed, plain: 0.12 });
  return (x, y) => ({ 0: 1, 1: 2.6, 2: 3.4, 3: 4.6 })[stones(x, y)];
};

/** Small signs cut into stone: notes, eyes and waves. */
const GLYPHS = [
  "111./1.1./1.1./11.11/11.11", ".111./1.1.1/.111./...../.111.", "1..1./.1..1/...../1..1./.1..1", "..1../..1../.111./1...1/.111.", "1.1.1/1.1.1/11111/..1../..1..",
];
function glyphs(p, x, y, n, colour, { step = 7, down = false, seed = 1 } = {}) {
  for (let i = 0; i < n; i++) {
    const rows = GLYPHS[Math.floor(hash2(i, 1, seed) * GLYPHS.length)].split("/");
    rows.forEach((row, j) => [...row].forEach((dot, k) => { if (dot === "1") p.px(x + k + (down ? 0 : i * step), y + j + (down ? i * step : 0), colour); }));
  }
  return p;
}

defineSprite("ruin_wall", {
  size: [52, 40],
  frames: {
    idle: (p) => {
      const cut = block(3), top = [8, 8, 7, 9, 9, 14, 14, 15, 13, 13, 6, 6, 5, 5, 5, 11, 12, 19, 19, 20, 26, 26, 27, 27, 31];
      part(p, (q) => {
        for (let x = 2; x < 50; x++) {
          for (let y = top[(x - 2) >> 1]; y < 39; y++) q.px(x, y, pick(SAND, cut(x, y) - (x > 40 ? 0.7 : 0) + (y === top[(x - 2) >> 1] ? 1.5 : 0) - (hash2(x >> 1, y >> 1, 4) < 0.05 ? 1 : 0)));
        }
      });
      glyphs(p, 6, 22, 4, "c", { step: 8, seed: 4 });
      part(p, (q) => q.poly([[40, 38], [41, 32], [47, 31], [50, 35], [49, 39]], "8").rect(42, 32, 5, 1, "g").rect(46, 34, 3, 4, "e"));
      drift(p, 0, 30, 40, 5, { seed: 2, peak: 0.35 });
      drift(p, 26, 52, 40, 4, { seed: 5, peak: 0.6 });
    },
  },
});

defineSprite("ruin_arch", {
  size: [54, 64],
  frames: {
    idle: (p) => {
      const cut = block(6, 9, 6);
      part(p, (q) => {
        for (let y = 5; y < 63; y++) {
          for (let x = 3; x < 51; x++) {
            const opening = Math.hypot((x + 0.5 - 27) / 11, y < 32 ? (y - 32) / 12 : 0) < 1;
            if (opening) continue;
            if (y < 5 + Math.max(0, x - 36) * 0.9 + Math.round(hash2(x >> 2, 1, 3) * 3)) continue;
            const ring = Math.hypot((x + 0.5 - 27) / 16, y < 32 ? (y - 32) / 17 : 0) < 1;
            const angle = Math.atan2(Math.min(0, y - 32), x + 0.5 - 27);
            const level = ring ? (y < 32 ? ((((angle * 3) % 1) + 1) % 1 < 0.14 ? 1.5 : 4) : y % 8 === 0 ? 1.5 : 4) : cut(x, y);
            q.px(x, y, pick(SAND, level - (x > 40 ? 0.9 : x > 34 && x < 40 && ring ? 0.8 : 0) + (x < 5 ? 0.6 : 0)));
          }
        }
      });
      p.text(`
        zAAA
        z..A
        z..A
        zz.AA
        zz.AA`, 25, 15);
      dim(p, 14, 32, 3, 31, 1);
      drift(p, 0, 17, 64, 5, { seed: 3, peak: 0.6 });
      drift(p, 37, 54, 64, 4, { seed: 6, peak: 0.4 });
    },
  },
});

building("obelisk", [28, 84], (p) => {
  part(p, (q) => {
    for (let y = 14; y < 78; y++) {
      const r = 5.5 + ((y - 14) / 64) * 3;
      for (let x = Math.round(14 - r); x < Math.round(14 + r); x++) q.px(x, y, x < 14 + r * 0.35 ? (x < 14 - r + 1.4 ? "g" : hash2(x, y >> 2, 3) < 0.06 ? "8" : "9") : hash2(x, y >> 2, 3) < 0.08 ? "d" : "e");
    }
    q.rect(3, 75, 22, 8, "8").rect(3, 75, 22, 2, "g").rect(17, 77, 8, 6, "d").rect(3, 82, 22, 1, "c");
  });
  part(p, (q) => q.poly([[14, 2], [20, 15], [8, 15]], "p").poly([[14, 2], [20, 15], [15.5, 15]], "n").line(13, 5, 10, 13, "q"));
  const ink = p.night ? "A" : "d";
  glyphs(p, 9, 21, 7, ink, { step: 7, down: true, seed: 9 });
  drift(p, 0, 28, 84, 4, { seed: 3, peak: 0.3 });
}, { anchor: [14, 84] });

building("tomb", [190, 168], (p) => {
  const cx = 95;
  // The pyramid, step by step, with one side in the shade
  part(p, (q) => {
    for (let y = 15; y < 167; y++) {
      const step = Math.floor((y - 4) / 11), v = (y - 4) - step * 11, r = Math.min(93, 7 + step * 6.6);
      for (let x = Math.round(cx - r); x < Math.round(cx + r); x++) {
        const right = x > cx + r * 0.42 + Math.sin(step * 2) * 2;
        const across = x + (step & 1 ? 7 : 0) + 200;
        const seam = across % 15 === 0 || v === 10;
        const level = (right ? 2 : 4) + (v < 2 ? 1 : 0) - (seam ? 1 : 0) - (v > 8 ? 0.5 : 0) + (hash2(Math.floor(across / 15), step, 3) - 0.5) * 0.9;
        q.px(x, y, pick(SAND, level));
      }
    }
  });
  part(p, (q) => q.poly([[95, 1], [104, 16], [86, 16]], "p").poly([[95, 1], [104, 16], [98, 16]], "n").line(94, 4, 89, 13, "q"));
  // The body: a chest with the door, and two long legs
  part(p, (q) => {
    for (let y = 104; y < 167; y++) for (let x = 58; x < 132; x++) q.px(x, y, pick(SAND, 3.4 - Math.max(0, (x - 90) / 30) - (y < 112 ? 1.4 : 0) - (hash2(x >> 2, y >> 1, 6) < 0.08 ? 1 : 0)));
  });
  for (const x0 of [40, 116]) {
    part(p, (q) => {
      for (let y = 112; y < 167; y++) {
        const t = (y - 112) / 55, r = 12 + (t > 0.72 ? Math.sin(Math.min(1, (t - 0.72) / 0.2) * Math.PI * 0.5) * 4 : 0), mid = x0 + 17;
        const cap = y < 122 ? Math.sqrt(Math.max(0, 1 - ((122 - y) / 11) ** 2)) : 1;
        for (let x = Math.round(mid - r * cap); x < Math.round(mid + r * cap); x++) {
          const u = (x + 0.5 - mid) / r;
          q.px(x, y, pick(SAND, 4.6 - Math.max(0, u + 0.15) * 2.4 - (y > 163 ? 1 : 0) - (hash2(x >> 2, y >> 1, 8) < 0.06 ? 1 : 0)));
        }
      }
      for (const d of [-7, 0, 7]) q.rect(x0 + 17 + d, 157, 1, 9, "d").rect(x0 + 18 + d, 157, 1, 4, "e");
      // Golden rings
      for (const y of [134, 139]) q.rect(x0 + 5, y, 24, 3, "o").rect(x0 + 5, y, 24, 1, "q").rect(x0 + 22, y, 7, 3, "n").rect(x0 + 5, y + 2, 24, 1, "m");
      for (let i = 0; i < 4; i++) q.rect(x0 + 8 + i * 6, 135, 2, 1, "E");
    });
  }
  // The cloth on its head, striped blue and gold
  part(p, (q) => {
    for (let y = 40; y < 118; y++) {
      const t = (y - 40) / 78, r = t < 0.3 ? 23 + Math.sin((t / 0.3) * Math.PI * 0.5) * 9 : 32 + (t - 0.3) * 13;
      const cap = y < 52 ? Math.sqrt(1 - ((52 - y) / 13) ** 2) : 1;
      for (let x = Math.round(cx - r * cap); x < Math.round(cx + r * cap); x++) {
        const u = (x + 0.5 - cx) / r;
        if (y > 106 && Math.abs(u) < 0.42) continue;
        const slant = Math.abs(u) > 0.45 ? Math.round((Math.abs(u) - 0.45) * 14) : 0;
        const gold = Math.floor((y - slant + 100) / 5) & 1;
        q.px(x, y, gold ? pick("mnopq", 3.6 - Math.max(0, u + 0.2) * 1.9) : pick("CDEF", 2.8 - Math.max(0, u + 0.2) * 1.8));
      }
    }
  });
  // Ears like those of a desert fox
  for (const side of [-1, 1]) part(p, (q) => {
    q.poly([[cx + side * 12, 48], [cx + side * 34, 18], [cx + side * 32, 52]], side < 0 ? "9" : "8");
    q.poly([[cx + side * 18, 47], [cx + side * 31, 26], [cx + side * 29, 50]], side < 0 ? "S" : "R");
    if (side < 0) q.line(cx - 13, 47, cx - 33, 20, "g");
  });
  // The face
  part(p, (q) => {
    for (let y = 52; y < 98; y++) {
      const t = (y - 52) / 45, r = t < 0.55 ? 20 : 20 - ((t - 0.55) / 0.45) ** 2 * 10;
      for (let x = Math.round(cx - r); x < Math.round(cx + r); x++) {
        const u = (x + 0.5 - cx) / r;
        q.px(x, y, pick(SAND, 5 - Math.max(0, u + 0.1) * 2.6 - (t > 0.9 ? 1 : 0)));
      }
    }
  });
  part(p, (q) => {
    q.rect(cx - 21, 50, 42, 6, "o").rect(cx - 21, 50, 42, 1, "q").rect(cx - 21, 55, 42, 1, "m");
    for (let x = cx - 18; x < cx + 20; x += 7) q.rect(x, 52, 3, 2, "j");
  });
  part(p, (q) => q.poly([[cx, 38], [cx + 6, 46], [cx, 56], [cx - 6, 46]], "z").poly([[cx, 38], [cx, 56], [cx - 6, 46]], "A").px(cx - 2, 44, "7"));
  const eye = p.night ? "A" : "z";
  for (const side of [-1, 1]) {
    const ex = side < 0 ? cx - 15 : cx + 5;
    p.rect(ex, 67, 10, 5, "1").rect(ex + 1, 68, 8, 3, "g").rect(ex + 3, 68, 4, 3, eye).rect(ex + 4, 68, 2, 3, "0").rect(ex, 66, 10, 1, "b").rect(side < 0 ? ex - 3 : ex + 10, 69, 3, 1, "1").rect(ex, 63, 10, 1, "d");
    p.rect(ex + 1, 68, 8, 1, "8");
  }
  p.rect(cx - 1, 70, 3, 8, "9").rect(cx + 2, 70, 1, 8, "e").poly([[cx - 4, 79], [cx + 5, 79], [cx + 1, 83], [cx, 83]], "d").rect(cx - 3, 79, 7, 1, "b");
  p.rect(cx, 83, 1, 3, "c").line(cx - 8, 85, cx - 3, 87, "c").line(cx - 3, 87, cx, 86, "c").line(cx, 86, cx + 4, 87, "c").line(cx + 4, 87, cx + 9, 85, "c");
  for (const [x, y] of [[cx - 14, 81], [cx - 11, 83], [cx + 12, 81], [cx + 15, 83]]) p.px(x, y, "d");
  part(p, (q) => q.rect(cx - 4, 96, 8, 14, "E").poly([[cx - 4, 110], [cx + 4, 110], [cx, 115]], "D").rect(cx - 4, 99, 8, 1, "p").rect(cx - 4, 103, 8, 1, "p").rect(cx - 4, 107, 8, 1, "o").rect(cx - 4, 96, 1, 14, "F"));
  // The door between its paws
  part(p, (q) => {
    q.rect(cx - 19, 122, 38, 45, "8").rect(cx - 19, 122, 38, 1, "g").rect(cx - 19, 122, 2, 45, "g").rect(cx + 14, 123, 5, 44, "e");
    q.rect(cx - 22, 117, 44, 6, "9").rect(cx - 22, 117, 44, 1, "g").rect(cx - 22, 122, 44, 1, "d");
    glyphs(q, cx - 16, 125, 5, "c", { step: 7, seed: 12 });
  });
  part(p, (q) => {
    q.rect(cx - 12, 133, 24, 34, "0").rect(cx - 11, 134, 22, 33, "a");
    for (let i = 0; i < 4; i++) q.rect(cx - 11 + i * 2, 159 + i * 2, 22 - i * 4, 2, pick("abcd", i * 0.5 + 0.4));
    q.rect(cx - 11, 134, 22, 8, "0");
  }, "c");
  p.rect(cx - 12, 165, 24, 3, "9").rect(cx - 12, 165, 24, 1, "g").rect(cx - 12, 167, 24, 1, "d");
  for (const x of [cx - 17, cx + 15]) {
    part(p, (q) => q.rect(x, 146, 3, 9, "d").px(x, 146, "f").poly([[x - 1, 146], [x + 4, 146], [x + 2, 139]], "o").rect(x + 1, 142, 1, 4, "q"));
  }
  drift(p, 0, 44, 168, 11, { seed: 3, peak: 0.45 });
  drift(p, 146, 190, 168, 12, { seed: 6, peak: 0.55 });
});

defineSprite("bones", {
  size: [60, 42],
  frames: {
    idle: (p) => {
      const bone = "8g77";
      // The back and the ribs
      for (const [x, h] of [[24, 23], [32, 26], [40, 24], [48, 18]]) {
        part(p, (q) => limb(q, [[x + 3, 34 - h, 1.6], [x - 3, 32 - h * 0.6, 1.6], [x - 3, 38 - h * 0.25, 1.4], [x, 40, 1]], "6777"));
      }
      part(p, (q) => {
        limb(q, [[16, 18, 2.4], [28, 10, 2.6], [40, 9, 2.6], [51, 15, 2], [57, 25, 1.4]], "8g77");
      });
      for (let i = 0; i < 9; i++) {
        const x = 21 + i * 4, y = Math.round(14 - Math.sin((i / 8) * Math.PI) * 6 + (i > 6 ? (i - 6) * 2 : 0));
        part(p, (q) => q.rect(x, y - 3, 2, 3, "7").px(x + 1, y - 1, "8"));
      }
      for (const [x, h] of [[28, 23], [36, 25], [44, 22]]) {
        part(p, (q) => limb(q, [[x + 2, 35 - h, 1.7], [x + 8, 32 - h * 0.6, 1.7], [x + 8, 38 - h * 0.2, 1.5], [x + 4, 40, 1]], bone));
      }
      // The skull
      part(p, (q) => {
        q.ball(12, 24, 9.5, 8.5, "89g77").rect(2, 26, 13, 8, "g").rect(2, 26, 13, 1, "7").rect(2, 33, 13, 1, "8").rect(1, 28, 2, 5, "g");
        limb(q, [[17, 18, 2.4], [22, 11, 1.8], [21, 5, 1]], "89g7");
        limb(q, [[10, 16, 2.2], [9, 9, 1.6], [5, 5, 0.8]], "9g77");
      });
      p.ellipse(11, 23, 3, 3, "0").rect(10, 22, 1, 1, "2").px(3, 28, "0").px(4, 28, "0");
      for (let x = 3; x < 15; x += 2) p.rect(x, 33, 1, 3, "7").px(x + 1, 33, "0");
      drift(p, 0, 34, 42, 4, { seed: 2, peak: 0.4 });
      drift(p, 26, 60, 42, 5, { seed: 6, peak: 0.6 });
    },
  },
});

// Cinder

const fire = (p, x, y, w, h, seed = 1) => {
  for (let i = 0; i < w; i++) {
    const tall = Math.round(h * (0.45 + hash2(i >> 1, 1, seed) * 0.55) * Math.sin(((i + 0.8) / (w + 0.6)) * Math.PI) ** 0.6);
    for (let j = 0; j < tall; j++) p.px(x + i, y - j, pick("7qpon", (j / tall) * 3.4 + Math.abs(i + 0.5 - w / 2) / w * 2.4));
  }
  return p;
};

building("forge_house", [90, 98], (p) => {
  const wall = rubble("1234", { size: 9, seed: 12 });
  // The great chimney, hot inside
  part(p, (q) => {
    for (let y = 6; y < 97; y++) for (let x = 64; x < 86; x++) {
      const stone = bricks("ahbc", { w: 8, h: 5, seed: 4 })(x, y);
      q.px(x, y, pick("0ahbcd", "0ahbcd".indexOf(stone) - (x > 79 ? 1 : x < 67 ? -1 : 0)));
    }
    for (const y of [22, 44]) q.rect(64, y, 22, 3, "3").rect(64, y, 22, 1, "5");
  });
  part(p, (q) => q.rect(62, 3, 26, 6, "3").rect(62, 3, 26, 1, "5").rect(62, 8, 26, 1, "2").rect(65, 3, 20, 2, "n").rect(67, 3, 16, 1, "p"));
  part(p, (q) => {
    box(q, 5, 50, 66, 47, wall);
    dim(q, 5, 50, 66, 6);
    footing(q, 5, 90, 66, 7, { ramp: "0234", seed: 6 });
    beam(q, 5, 50, 5, 41, "abcd");
  });
  slope(p, { cx: 37, y: 22, top: 46, bottom: 74, h: 32, ramp: "0abmn", curve: 1.5, sag: 1, seed: 9, w: 7 });
  // Plates of iron mend the roof
  for (const [x, y] of [[20, 32], [44, 42]]) part(p, (q) => q.rect(x, y, 11, 8, "3").rect(x, y, 11, 1, "5").px(x + 1, y + 2, "6").px(x + 9, y + 2, "6").px(x + 1, y + 6, "6").px(x + 9, y + 6, "6").rect(x + 4, y + 3, 4, 1, "2"));
  // Windows that always glow from the fire
  const was = p.night;
  p.night = true;
  pane(p, 15, 64, 14, 14, { frame: "0", rim: "3" });
  p.night = was;
  door(p, 37, 73, 24, { ramp: "aabcd", frame: "0345", kind: "arch", step: "1345" });
  // The furnace
  part(p, (q) => {
    q.rect(58, 62, 29, 35, "2");
    box(q, 59, 63, 27, 34, bricks("1345", { w: 8, h: 5, seed: 9 }));
    dim(q, 80, 63, 6, 34);
  });
  part(p, (q) => {
    for (let y = 70; y < 92; y++) for (let x = 63; x < 82; x++) if (Math.hypot((x + 0.5 - 72.5) / 9.5, Math.min(0, y - 80) / 10) < 1) q.px(x, y, "h");
    q.rect(63, 90, 19, 3, "3").rect(63, 90, 19, 1, "5");
  }, "1");
  fire(p, 64, 89, 17, 15, 5);
  // The sign with a hammer
  part(p, (q) => q.rect(35, 54, 20, 15, "d").rect(35, 54, 20, 1, "f").rect(35, 68, 20, 1, "b"));
  p.rect(39, 57, 9, 4, "4").rect(39, 57, 9, 1, "6").rect(43, 61, 2, 6, "b").px(49, 58, "p").px(51, 60, "p").px(50, 62, "o");
});

building("forge_gate", [176, 160], (p) => {
  const cx = 88, iron = "123456";
  crag(p, [[3, 158], [1, 118], [8, 88], [20, 66], [34, 46], [52, 32], [88, 24], [124, 32], [142, 46], [156, 66], [168, 88], [175, 118], [173, 158]], "0abb2c", { seed: 15, size: 15 });
  // Lava runs down on both sides
  for (const [x, top] of [[14, 84], [152, 84]]) part(p, (q) => {
    for (let y = top; y < 158; y++) {
      const mid = x + 5 + Math.sin(y / 9 + x) * 2, r = 3.2 + ((y - top) / 74) * 3;
      for (let i = Math.round(mid - r); i < Math.round(mid + r); i++) {
        const u = (i + 0.5 - mid) / r, flow = hash2(i >> 1, (y + ((i >> 1) % 3) * 3) >> 2, 5);
        q.px(i, y, pick("mnopq", 3.7 - Math.abs(u) * 2.4 + (flow - 0.5) * 1.6));
      }
    }
  }, "m");
  const both = (draw, line = "0") => part(p, (q) => twice(q, cx, draw), line);
  // Horns, and the fins behind the cheeks
  both((q) => limb(q, [[64, 48, 9], [46, 40, 7.5], [34, 26, 5.5], [32, 12, 3.2], [37, 3, 1.2]], iron, { bark: 0.15 }));
  both((q) => {
    for (const [y, x1, y1] of [[70, 12, 52], [86, 6, 78], [102, 12, 106]]) q.poly([[50, y - 8], [x1, y1], [50, y + 9]], "3").poly([[50, y - 8], [x1, y1], [50, y - 1]], "4").line(x1, y1, 50, y - 8, "6");
  });
  // The head: plates of iron with rivets
  both((q) => {
    patch(q, [[cx, 34], [68, 38], [54, 50], [47, 68], [50, 84], [38, 98], [33, 118], [36, 140], [32, 159], [cx, 159]], (x, y) => pick(iron, 4.2 - (y - 34) / 42 - Math.max(0, 60 - x) * 0.03 + ((x * 3 + y * 7) % 23 === 0 ? -0.8 : 0)));
  });
  both((q) => {
    // The ridge on its nose, the brow and the cheek
    q.poly([[cx, 36], [80, 40], [78, 62], [82, 80], [cx, 82]], "4").poly([[cx, 36], [81, 41], [80, 62], [83, 78], [cx, 78]], "5");
  });
  for (let y = 44; y < 78; y += 8) p.rect(82, y, 12, 1, "3").rect(82, y + 1, 12, 1, "6");
  // Eyes that burn
  both((q) => q.poly([[78, 77], [58, 66], [53, 71], [62, 82], [76, 83]], "0"));
  both((q) => q.poly([[76, 79], [60, 70], [57, 72], [64, 80], [74, 82]], "n").poly([[74, 79], [62, 72], [60, 73], [65, 79], [73, 81]], "p").rect(66, 73, 2, 7, "h").px(64, 74, "q").px(69, 77, "7"), null);
  both((q) => q.poly([[82, 76], [80, 66], [58, 54], [44, 60], [54, 66], [66, 70]], "4").line(58, 55, 80, 66, "6").line(45, 60, 57, 55, "6").line(54, 66, 81, 75, "2"));
  // The snout
  part(p, (q) => {
    for (let y = 80; y < 114; y++) {
      for (let x = 54; x < 122; x++) {
        const nx = (x + 0.5 - cx) / 33, ny = (y - 100) / 20;
        if (nx * nx + ny * ny > 1) continue;
        q.px(x, y, pick(iron, shine(nx * 0.9, ny) * 6 - 0.3));
      }
    }
  });
  both((q) => q.ellipse(75, 95, 6, 4.4, "3").ellipse(75, 95.6, 4.4, 3, "0").ellipse(75, 96.4, 3, 1.6, "n").px(74, 96, "p").px(75, 96, "p"), null);
  // The open mouth, hot in its depth
  part(p, (q) => patch(q, [[58, 112], [118, 112], [128, 126], [126, 159], [50, 159], [48, 126]], (x, y) => pick("ahimn", 3.4 - Math.hypot((x - cx) / 13, (y - 150) / 17) * 1.1)));
  both((q) => q.poly([[cx, 104], [60, 104], [46, 112], [44, 126], [50, 128], [54, 117], [cx, 114]], "4").line(60, 105, 47, 112, "6").line(60, 105, cx, 105, "6").line(54, 116, cx, 113, "2"));
  // The right side of the iron is in the shade
  const plates = new Set([..."3456"].map((char) => C[char]));
  dim(p, cx + 26, 4, 62, 156, 1, (x, y) => plates.has(p.image.get(x, y)) && x > cx + 26 + Math.max(0, y - 104) * 0.25);
  // Teeth above and below
  both((q) => {
    for (const [x, y, w, h] of [[52, 118, 8, 17], [62, 115, 7, 10], [71, 114, 6, 7], [79, 114, 6, 6]]) q.poly([[x, y], [x + w, y], [x + w / 2, y + h]], "6").poly([[x, y], [x + w * 0.45, y], [x + w / 2, y + h]], "7");
  });
  both((q) => {
    q.poly([[32, 159], [36, 138], [48, 132], [54, 142], [66, 148], [72, 159]], "3").poly([[34, 157], [38, 140], [48, 134], [50, 140], [42, 146]], "5");
  });
  both((q) => {
    for (const [x, y, w, h] of [[47, 143, 7, 14], [56, 148, 7, 11], [65, 152, 6, 8]]) q.poly([[x, y], [x + w, y], [x + w / 2, y - h]], "6").poly([[x, y], [x + w * 0.5, y], [x + w / 2, y - h]], "7");
  });
  // Rivets
  for (const [x, y] of [[62, 48], [54, 60], [52, 90], [42, 104], [39, 120], [40, 148], [48, 152], [70, 44]]) for (const at of [x, cx * 2 - x - 2]) p.rect(at, y, 2, 2, "6").px(at + 1, y + 1, "2");
  // The door on its tongue
  door(p, 76, 128, 32, { w: 24, ramp: "aabcd", frame: "0456", kind: "arch", knob: null, step: "h1mn" });
  for (let y = 134; y < 156; y += 7) p.rect(79, y, 18, 2, "3").rect(79, y, 18, 1, "5");
  part(p, (q) => q.ellipse(87.5, 146, 3, 3, "o").ellipse(87.5, 146, 1.4, 1.4, "0"), "m");
});

defineSprite("anvil_stand", {
  size: [30, 34],
  frames: {
    idle: (p) => {
      part(p, (q) => {
        box(q, 7, 20, 16, 13, (x, y) => pick("abcde", 3.6 - x / 6 - (x % 4 === 3 ? 1 : 0)));
        q.ellipse(14.5, 20, 7.6, 2, "e").rect(6, 26, 18, 2, "3").rect(6, 26, 18, 1, "5");
      });
      part(p, (q) => {
        q.poly([[1, 8], [8, 8], [8, 13], [5, 12]], "4").rect(8, 7, 17, 6, "4").rect(25, 8, 3, 4, "3").rect(2, 7, 24, 1, "6").rect(8, 8, 17, 1, "5").rect(8, 12, 17, 1, "2");
        q.rect(11, 13, 10, 4, "3").rect(11, 13, 2, 4, "4").rect(8, 17, 16, 3, "3").rect(8, 17, 16, 1, "5");
      });
      // Hot iron, and the hammer
      part(p, (q) => q.rect(10, 5, 14, 2, "o").rect(10, 5, 9, 1, "q").rect(20, 5, 4, 2, "n"), "m");
      part(p, (q) => q.line(17, 4, 26, 0, "e").line(17, 5, 26, 1, "c").rect(13, 1, 5, 5, "4").rect(13, 1, 5, 1, "7").rect(13, 5, 5, 1, "3"));
      for (const [x, y, c] of [[8, 2, "q"], [5, 4, "p"], [10, 0, "o"], [27, 5, "p"], [3, 1, "o"]]) p.px(x, y, c);
    },
  },
});

defineSprite("slag_heap", {
  size: [42, 34],
  frames: {
    idle: (p) => {
      crag(p, [[1, 33], [4, 24], [11, 16], [17, 7], [23, 4], [29, 11], [35, 19], [40, 27], [41, 33]], "0a1223", { seed: 5, size: 8 });
      for (const points of [[[21, 9], [19, 15], [23, 20], [20, 26], [23, 32]], [[23, 20], [30, 24], [31, 31]], [[19, 15], [12, 20], [10, 27], [5, 31]]]) {
        points.slice(1).forEach(([x, y], i) => p.line(points[i][0], points[i][1], x, y, "n", 2));
        points.slice(1).forEach(([x, y], i) => p.line(points[i][0], points[i][1], x, y, "p"));
      }
      for (const [x, y] of [[21, 9], [23, 20], [20, 26]]) p.rect(x, y, 1, 1, "q");
      for (const [x, y] of [[8, 14], [32, 10], [26, 1], [14, 5]]) p.px(x, y, "o").px(x, y - 1, "p");
      part(p, (q) => q.ball(6, 30, 4, 3, "0123").ball(35, 31, 4, 2.6, "0123"));
    },
  },
});

building("chimney_stack", [46, 116], (p) => {
  const half = (y) => 11 + ((y - 8) / 90) ** 1.4 * 7;
  part(p, (q) => {
    const stone = bricks("0123", { w: 7, h: 4, seed: 5 });
    for (let y = 8; y < 104; y++) {
      const r = half(y);
      for (let x = Math.round(23 - r); x < Math.round(23 + r); x++) {
        const u = (x + 0.5 - 23) / r, bow = Math.round(Math.sqrt(1 - Math.min(1, u * u)) * 3);
        const cut = stone(Math.round(Math.asin(u) * r) + 80, y - bow);
        q.px(x, y, pick("ahbcde", 3.6 - Math.max(0, u + 0.35) * 2.6 + ({ 0: -1.3, 1: -0.5, 2: 0, 3: 0.6 })[cut] - (y < 14 ? 1 : 0)));
      }
    }
  });
  for (const y of [28, 56, 82]) part(p, (q) => {
    const r = half(y) + 0.6;
    for (let x = Math.round(23 - r); x < Math.round(23 + r); x++) {
      const u = (x + 0.5 - 23) / r, bow = Math.round(Math.sqrt(1 - u * u) * 3), shade = pick("23456", 3.6 - Math.max(0, u + 0.35) * 2.4);
      q.rect(x, y + bow, 1, 4, shade).px(x, y + bow, u < 0.3 ? "6" : "4").px(x, y + bow + 3, "2");
    }
  });
  part(p, (q) => {
    q.ellipse(22.5, 9, 14, 4.6, "4").rect(9, 5, 28, 4, "4");
    for (let x = 9; x < 37; x++) q.px(x, 9 + Math.round(Math.sqrt(1 - ((x + 0.5 - 23) / 14) ** 2) * 4), "2");
    q.ellipse(22.5, 5, 14, 3.6, "6").ellipse(22.5, 5, 11.6, 2.6, "m").ellipse(22.5, 5.6, 9, 1.8, "o").ellipse(22.5, 6, 6, 1, "q");
  });
  part(p, (q) => {
    q.rect(3, 100, 40, 15, "3");
    box(q, 4, 101, 38, 14, bricks("1234", { w: 9, h: 5, seed: 3 }));
    q.rect(3, 100, 40, 2, "5").rect(3, 100, 40, 1, "6");
  });
  part(p, (q) => q.rect(16, 103, 14, 10, "2").rect(17, 104, 12, 9, "n").rect(18, 106, 10, 7, "p").rect(20, 109, 6, 4, "q"), "1");
  for (const x of [19, 23, 27]) p.rect(x, 104, 1, 9, "2");
});
