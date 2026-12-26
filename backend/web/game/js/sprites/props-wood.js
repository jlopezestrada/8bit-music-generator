// Whisperwood with its giant oak, and the swamp of Murkmire.

import {
  building, defineSprite, moved, part, box, slope, gable, gableWall, pane, door, chimney, footing, beam, ivy, round,
  cone, planks, bricks, tiles, leaves, limb, tufts, stamp, shine, hash2, pick,
} from "./props-kit.js";

/** A small mushroom that stands on the row y. */
export function mushroom(p, x, y, size, { cap = "NOPQ", stalk = "8g7", spots = "7" } = {}) {
  return part(p, (q) => {
    const r = size / 2, h = Math.round(size * 0.55);
    q.rect(x - r * 0.3, y - size * 0.55, Math.max(2, r * 0.7), size * 0.55, stalk[1]).rect(x + r * 0.2, y - size * 0.55, 1, size * 0.55, stalk[0]);
    for (let j = 0; j < h; j++) {
      const reach = r * Math.sqrt(1 - (1 - (j + 0.5) / h) ** 2);
      for (let i = Math.round(x - reach); i < Math.round(x + reach); i++) {
        const nx = (i + 0.5 - x) / r;
        q.px(i, y - size * 0.55 - h + j + 1, pick(cap, 3.4 - (j / h) * 1.8 - Math.max(0, nx) * 1.4));
      }
    }
    if (size > 6) q.rect(x - r * 0.5, y - size * 0.55 - h * 0.6, 2, 2, spots).px(x + r * 0.35, y - size * 0.55 - h * 0.2, spots).px(x, y - size * 0.55 - h * 0.95 + 2, spots);
  });
}

const eyes = (p, x, y, lit) => {
  part(p, (q) => q.ellipse(x, y, 5.5, 4.5, "a"), "b");
  p.ellipse(x, y + 1, 4, 2.6, "0");
  p.rect(x - 1, y + 1, 3, 2, lit ? "q" : "w").px(x, y + 1, "7");
};

building("hollow_oak", [212, 226], (p) => {
  const cx = 106;
  const half = (y) => 27 + Math.max(0, (y - 130) / 95) ** 2.6 * 62 + Math.max(0, (110 - y) / 40) ** 2 * 10;
  const groove = (x, y) => {
    const u = (x + 0.5 - cx) / half(y);
    const wave = u * 9 + Math.sin(y / 15 + u * 3) * 0.55 + Math.sin(y / 6.3) * 0.16;
    const f = wave - Math.floor(wave), strip = Math.floor(wave);
    let level = 2.9 - Math.abs(u + 0.35) * 1.7 - (u > 0.5 ? 0.6 : 0) + (hash2(strip, y >> 4, 3) - 0.5) * 0.7;
    if (f < 0.16) level -= 1.7;
    else if (f < 0.36) level += 0.8;
    else if (f > 0.84) level -= 0.7;
    if ((y + strip * 7) % 13 === 0 && f > 0.3 && f < 0.7) level -= 1;
    return pick("abcde", level);
  };
  // Branches that carry the leaves
  for (const points of [
    [[96, 120, 11], [70, 92, 8], [44, 78, 5], [22, 72, 3]],
    [[116, 120, 11], [142, 94, 8], [168, 80, 5], [190, 74, 3]],
    [[106, 110, 13], [106, 60, 9]],
  ]) limb(p, points, "abcd", { line: "0", bark: 0.3 });
  leaves(p, [[42, 74, 34, 26], [170, 76, 34, 26], [106, 70, 60, 34]], "0rrs", { tuft: 6, seed: 3 });
  // The trunk, with its roots
  part(p, (q) => {
    for (let y = 84; y < 225; y++) {
      const reach = half(y);
      for (let x = Math.round(cx - reach); x < Math.round(cx + reach); x++) {
        if (y > 214 && Math.sin(x * 0.42) * 3.2 > 224 - y - 2 + Math.abs(x - cx) * 0.02 && Math.abs(x - cx) > 26) continue;
        q.px(x, y, groove(x, y));
      }
    }
  });
  // Roots in front, thick as snakes
  for (const points of [
    [[78, 180, 10], [62, 200, 9], [40, 214, 7], [16, 219, 4], [6, 218, 2]],
    [[134, 180, 10], [150, 200, 9], [172, 214, 7], [196, 219, 4], [206, 217, 2]],
    [[84, 172, 7], [76, 196, 7], [66, 214, 6], [52, 221, 3]],
    [[128, 172, 7], [136, 196, 7], [146, 214, 6], [160, 221, 3]],
  ]) limb(p, points, "abcde", { line: "0", bark: 0.35, seed: points[0][0] });
  // The hollow: the mouth of the tree
  part(p, (q) => {
    for (let y = 172; y < 225; y++) {
      for (let x = 82; x < 130; x++) {
        const d = Math.hypot((x + 0.5 - cx) / 22, y < 196 ? (y - 196) / 23 : 0);
        if (d > 1) continue;
        // Rings of bark that go into the dark
        const ring = d * 6.5 + Math.sin(y / 9 + (x > cx ? 1 : 0)) * 0.25, f = ring - Math.floor(ring);
        q.px(x, y, pick("abcde", 1.2 + d * 3.1 - (f < 0.3 ? 1.6 : f > 0.75 ? -0.6 : 0) - Math.max(0, (x - cx) / 16)));
      }
    }
  });
  door(p, 95, 192, 32, { w: 22, ramp: "abcde", frame: "bdef", kind: "arch", knob: "p", step: "2456" });
  // A note of light is cut into the door
  p.text(`
    qqqq
    q..p
    q..p
    pp.pp
    pp.pp`, 103, 201);
  // A face that sleeps, so that nobody is quite sure
  part(p, (q) => q.ellipse(105.5, 152, 5, 8, "c").ellipse(104.5, 150, 3, 6, "d").px(103, 146, "e").rect(103, 147, 1, 4, "e"), "a");
  eyes(p, 89, 142, p.night);
  eyes(p, 122, 142, p.night);
  for (const [x, d] of [[82, 1], [115, -1]]) part(p, (q) => limb(q, [[x, d > 0 ? 132 : 135, 1.5], [x + 7, 133, 2.4], [x + 14, d > 0 ? 135 : 132, 1.5]], "bcde"), "a");
  // Moss on the roots
  ivy(p, [[30, 215, 9], [58, 200, 9], [70, 182, 7], [182, 215, 9], [156, 203, 8], [140, 182, 6], [92, 168, 5]], { ramp: "rstuv", seed: 8 });
  // The crown
  leaves(p, [
    [40, 64, 32, 24], [172, 66, 32, 24], [62, 41, 36, 26], [150, 42, 36, 26], [106, 33, 42, 24],
    [72, 78, 30, 20], [140, 79, 30, 20], [106, 66, 40, 28], [28, 86, 18, 13], [184, 88, 18, 13],
  ], "rsstuuvvw", { tuft: 5, seed: 11 });
  // Light falls through it, and vines hang down
  for (const [x, y, n] of [[30, 98, 22], [44, 94, 13], [170, 96, 18], [184, 100, 24], [70, 96, 10], [146, 97, 9]]) {
    for (let j = 0; j < n; j++) {
      p.px(x + Math.round(Math.sin(j / 3)), y + j, "s");
      if (j % 4 === 1) p.rect(x + Math.round(Math.sin(j / 3)) + 1, y + j, 2, 1, "u").px(x + Math.round(Math.sin(j / 3)) + 1, y + j + 1, "t");
      if (j % 4 === 3) p.rect(x + Math.round(Math.sin(j / 3)) - 2, y + j, 2, 1, "t");
    }
    p.rect(x - 1, y + n, 3, 2, p.night ? "q" : "P").px(x, y + n + 2, p.night ? "p" : "O");
  }
  mushroom(p, 40, 224, 13);
  mushroom(p, 50, 225, 8);
  mushroom(p, 166, 225, 14);
  mushroom(p, 178, 225, 9);
  mushroom(p, 86, 225, 8);
  tufts(p, 8, 225, 190, { seed: 5, chance: 0.25 });
});

building("hut_mushroom", [84, 84], (p) => {
  // A pipe through the cap
  part(p, (q) => q.rect(59, 4, 7, 18, "4").rect(59, 4, 2, 18, "6").rect(65, 4, 1, 18, "3").rect(57, 2, 11, 3, "5").rect(57, 2, 11, 1, "7").rect(57, 4, 11, 1, "3"));
  part(p, (q) => {
    const shade = round("8fggg", 54, { at: 0.36 });
    for (let y = 40; y < 83; y++) {
      const r = 24 + ((y - 40) / 43) ** 2 * 5 - Math.sin(((y - 40) / 43) * Math.PI) * 1.5;
      for (let x = Math.round(41 - r); x < Math.round(41 + r); x++) {
        const strand = hash2(x, y >> 3, 4) < 0.1;
        q.px(x, y, strand ? "f" : y < 50 ? pick("88f", (x + y) & 1 ? 1 : 2) : shade(((x - 41 + r) / (r * 2)) * 54));
      }
    }
  });
  // The cap, from below: a dark ring with folds
  part(p, (q) => {
    for (let x = 4; x < 78; x++) {
      const u = (x + 0.5 - 41) / 37, drop = Math.round(Math.sqrt(1 - u * u) * 8);
      for (let y = 36; y < 38 + drop; y++) q.px(x, y, x % 3 === 0 ? "d" : y > 34 + drop ? "e" : "f");
    }
  });
  part(p, (q) => {
    for (let y = 8; y < 44; y++) {
      const t = Math.min(1, (y - 8) / 30), reach = 40 * Math.sqrt(1 - (1 - t) ** 2.3);
      for (let x = Math.round(41 - reach); x < Math.round(41 + reach); x++) {
        const u = (x + 0.5 - 41) / 40;
        if (y > 37 + Math.sqrt(1 - u * u) * 5) continue;
        q.px(x, y, pick("hijkl", shine(u, (y - 32) / 30) * 5.2 + ((x + y) & 1) * 0.12 - 0.75));
      }
    }
    for (const [x, y, rx, ry] of [[24, 20, 6, 5], [44, 14, 5, 3], [62, 27, 5, 5], [41, 31, 6, 5], [14, 33, 4, 4], [71, 38, 3, 3], [27, 38, 3, 2]]) {
      q.ellipse(x, y + 1, rx, ry, "i").ellipse(x, y, rx, ry, "9").ellipse(x - 0.6, y - 0.8, rx - 1.2, ry - 1, "7");
    }
  });
  pane(p, 18, 56, 11, 12, { arch: "f", box: "MLQ" });
  pane(p, 54, 56, 11, 12, { arch: "f", box: "QML", seed: 6 });
  door(p, 34, 59, 24, { ramp: "rstuv", frame: "bcde", window: false });
  p.rect(39, 65, 5, 1, "w").rect(41, 63, 1, 5, "w");
  mushroom(p, 8, 83, 10, { cap: "IKLM" });
  mushroom(p, 75, 83, 12, { cap: "IKLM" });
  tufts(p, 12, 83, 60, { seed: 9, chance: 0.3 });
});

building("giant_mushroom", [52, 66], (p) => {
  part(p, (q) => {
    const shade = round("JKLMM", 16);
    for (let y = 26; y < 65; y++) {
      const r = 6 + ((y - 26) / 39) ** 3 * 5, bend = Math.sin((y - 26) / 14) * 1.5;
      for (let x = Math.round(26 + bend - r); x < Math.round(26 + bend + r); x++) q.px(x, y, y < 33 ? pick("JK", x & 1) : shade(((x - 26 - bend + r) / (r * 2)) * 16));
    }
  });
  part(p, (q) => {
    for (let x = 18; x < 35; x++) q.rect(x, 34 + Math.round(Math.abs(Math.sin(x * 0.9)) * 3), 1, 3, x < 24 ? "7" : "M").px(x, 34, "Q");
    q.rect(18, 33, 17, 2, "M");
  }, "J");
  part(p, (q) => {
    for (let x = 4; x < 48; x++) {
      const drop = Math.round(Math.sqrt(1 - ((x + 0.5 - 26) / 22) ** 2) * 7);
      for (let y = 22; y < 24 + drop; y++) q.px(x, y, x % 3 === 0 ? "N" : "O");
    }
  });
  part(p, (q) => {
    for (let y = 2; y < 30; y++) {
      const t = Math.min(1, (y - 2) / 21), reach = 24.5 * Math.sqrt(1 - (1 - t) ** 2);
      for (let x = Math.round(26 - reach); x < Math.round(26 + reach); x++) {
        const u = (x + 0.5 - 26) / 24.5;
        if (y > 23 + Math.sqrt(1 - u * u) * 5) continue;
        q.px(x, y, pick("NOPQ", shine(u, (y - 20) / 22) * 4.4 + ((x + y) & 1) * 0.1 - 0.65));
      }
    }
    const glow = p.night ? "zAB7" : "PQV7";
    for (const [x, y, rx, ry] of [[16, 11, 4, 3], [29, 7, 3, 2], [38, 16, 4, 4], [25, 19, 4, 3], [9, 21, 2, 2], [44, 24, 2, 2]]) {
      q.ellipse(x, y + 1, rx, ry, glow[0]).ellipse(x, y, rx, ry, glow[2]).ellipse(x - 0.6, y - 0.6, rx - 1.3, ry - 1, glow[3]);
    }
  });
  mushroom(p, 11, 65, 11);
  mushroom(p, 41, 65, 8, { cap: "JKLM" });
  tufts(p, 6, 65, 40, { ramp: "rstu", seed: 4, chance: 0.4 });
}, { anchor: [26, 66] });

defineSprite("fallen_log", {
  size: [66, 34],
  frames: {
    idle: (p) => {
      part(p, (q) => {
        for (let x = 10; x < 63; x++) {
          const end = x > 58 ? (x - 58) * 1.6 : 0;
          for (let y = 9; y < 32; y++) {
            if (x > 57 && hash2(3, y >> 1, 5) * 6 < x - 57) continue;
            const t = (y - 9) / 23;
            const crease = Math.sin(y * 1.1 + Math.sin(x / 11) * 1.4) > 0.72;
            q.px(x, y, pick("abcde", 4.3 - t * 3.8 - (crease ? 1 : 0) + (hash2(x >> 3, y >> 1, 3) < 0.15 ? -0.7 : 0) - end * 0.1));
          }
        }
      });
      part(p, (q) => {
        q.ellipse(11, 20, 8, 11, "d").ellipse(11, 20, 6.4, 9.2, "f").ellipse(11.4, 20.4, 5, 7.4, "e").ellipse(11.4, 20.6, 4.2, 6.2, "b").ellipse(11.8, 21, 3.4, 5.2, "0");
      });
      // Someone lives in it
      p.rect(9, 20, 2, 2, "q").rect(13, 20, 2, 2, "q").px(10, 20, "0").px(14, 20, "0");
      part(p, (q) => limb(q, [[45, 10, 4], [49, 4, 3], [55, 2, 2]], "abcde"));
      ivy(p, [[25, 11, 7], [35, 12, 8], [31, 17, 5], [54, 13, 5]], { seed: 5 });
      mushroom(p, 40, 25, 9);
      mushroom(p, 48, 28, 7);
      tufts(p, 14, 32, 46, { seed: 3, chance: 0.45 });
    },
  },
});

// Murkmire

building("witch_hut", [118, 128], moved(8, 0, (p) => {
  // Roots that stand like the legs of a bird
  for (const points of [
    [[36, 80, 5], [24, 90, 5], [20, 104, 4], [14, 122, 3]], [[66, 80, 5], [78, 90, 5], [80, 106, 4], [88, 124, 3]],
    [[42, 82, 5], [36, 96, 4], [34, 110, 4], [28, 125, 3]], [[60, 82, 5], [68, 98, 4], [68, 112, 4], [73, 125, 3]],
  ]) limb(p, points, "abcd", { line: "0", bark: 0.3, seed: points[0][0] });
  for (const [x, y, d] of [[14, 122, -1], [28, 124, -1], [73, 124, 1], [88, 123, 1]]) part(p, (q) => limb(q, [[x, y, 3], [x + d * 5, y + 2, 2]], "abcd").px(x + d * 7, y + 2, "8"));
  // The house leans a little
  const lean = (y) => Math.round((84 - y) * 0.07);
  part(p, (q) => {
    const wall = planks("Ibcd", { w: 6, seed: 15 });
    for (let y = 46; y < 86; y++) for (let x = 24; x < 78; x++) q.px(x + lean(y), y, pick("0abcd", "0Ibcd".indexOf(wall(x - 24, y - 46)) - (y < 56 ? 1 : 0)));
    for (const x of [24, 74]) for (let y = 46; y < 86; y++) q.rect(x + lean(y), y, 4, 1, "b").px(x + lean(y), y, "d").px(x + lean(y) + 3, y, "a");
    q.rect(22, 82, 58, 4, "c").rect(22, 82, 58, 1, "e").rect(22, 85, 58, 1, "a");
  });
  // A pipe with a crooked knee
  part(p, (q) => q.rect(76, 24, 6, 26, "3").rect(76, 24, 2, 26, "5").rect(76, 22, 14, 6, "3").rect(76, 22, 14, 2, "5").rect(85, 12, 6, 14, "3").rect(85, 12, 2, 14, "5").rect(83, 10, 10, 3, "4").rect(83, 10, 10, 1, "6"));
  // The roof is a hat
  part(p, (q) => {
    const fill = tiles("0IJKL", { w: 7, h: 6, seed: 5 });
    for (let j = 0; j < 58; j++) {
      const t = j / 57, r = 1.5 + 43 * t ** 1.7, mid = 53 + (1 - t) ** 2.2 * 24 - Math.max(0, 0.16 - t) * 60;
      for (let x = Math.round(mid - r); x < Math.round(mid + r); x++) {
        const u = (x + 0.5 - mid) / r, bow = Math.sqrt(1 - Math.min(1, u * u)) * 5 * t;
        const colour = fill(Math.round(Math.asin(Math.max(-1, Math.min(1, u))) * r), Math.round(j - bow + 60));
        if (j === 57 && hash2(x >> 1, 3, 2) < 0.3) continue;
        q.px(x, 2 + j, pick("0IJKL", "0IJKL".indexOf(colour) + (u < -0.3 ? 0.7 : u > 0.5 ? -0.8 : 0) - (j > 54 ? 1 : 0)));
      }
    }
    // Its band, with a buckle
    for (let j = 33; j < 40; j++) {
      const t = j / 57, r = 1.5 + 43 * t ** 1.7, mid = 53 + (1 - t) ** 2.2 * 24;
      for (let x = Math.round(mid - r); x < Math.round(mid + r); x++) {
        const u = (x + 0.5 - mid) / r, bow = Math.round(Math.sqrt(1 - Math.min(1, u * u)) * 4);
        q.px(x, 2 + j + bow - 2, j === 33 ? "v" : j === 39 ? "s" : u > 0.4 ? "t" : "u");
      }
    }
    q.rect(51, 36, 11, 10, "o").rect(51, 36, 11, 1, "q").rect(51, 45, 11, 1, "m").rect(54, 39, 5, 4, "t").rect(61, 37, 1, 8, "n");
  });
  // Windows with green light, always lit
  const green = (x, y, r) => part(p, (q) => {
    q.ellipse(x, y, r, r, "d").ellipse(x, y, r - 1.4, r - 1.4, "v").ellipse(x - 1, y - 1, r - 3, r - 3, "w").rect(x, y - r + 1, 1, r * 2 - 2, "c").rect(x - r + 1, y, r * 2 - 2, 1, "c");
  }, "a");
  green(34, 67, 5);
  green(70, 67, 5);
  door(p, 43, 60, 24, { ramp: "IIJKL", frame: "bcde", step: null, knob: "w" });
  // Steps of planks, tied with rope, down to the mud
  part(p, (q) => {
    for (let i = 0; i < 8; i++) q.rect(43 + (i % 3 === 1 ? 1 : 0), 86 + i * 5, 16, 3, i % 3 ? "d" : "e").rect(43 + (i % 3 === 1 ? 1 : 0), 86 + i * 5, 16, 1, "f").rect(43, 89 + i * 5, 16, 2, "a");
    q.rect(43, 84, 1, 42, "8").rect(58, 84, 1, 42, "8");
  });
  // Bones and herbs hang from the roof
  for (const [x, y, c, n] of [[24, 60, "v", 6], [30, 58, "L", 4], [80, 58, "7", 5]]) {
    p.rect(x, y, 1, 3, "8");
    part(p, (q) => q.rect(x - 1, y + 3, 3, n, c).px(x, y + 3 + n, c));
  }
  // The cauldron
  part(p, (q) => {
    q.line(94, 124, 91, 126, "2", 2).line(104, 124, 107, 126, "2", 2);
    q.ball(98.5, 114, 10, 10, "12234").rect(88, 104, 22, 2, "1");
    q.ellipse(98.5, 106, 10, 3, "4").ellipse(98.5, 106, 8.4, 2, "v").rect(93, 105, 5, 1, "w").px(101, 107, "u");
    q.px(92, 111, "5").rect(91, 112, 1, 4, "5");
  });
  for (const [x, y, r] of [[95, 101, 2], [101, 98, 1.5], [98, 93, 1]]) part(p, (q) => q.ellipse(x, y, r, r, "w").px(x - 1, y - 1, "7"), "t");
  part(p, (q) => q.line(90, 125, 95, 127, "d").line(107, 125, 101, 127, "d").rect(95, 125, 7, 2, "o").rect(97, 124, 3, 2, "p"));
  tufts(p, 6, 127, 80, { ramp: "WXYZ", seed: 3, chance: 0.3 });
}));

building("manor", [180, 176], (p) => {
  const slate = "0CIJ3", wall = "2345";
  const lit = (x, y, w, h, more) => {
    const was = p.night;
    p.night = more?.on ?? was;
    pane(p, x, y, w, h, { frame: "1", rim: "3", arch: "3", ...more });
    p.night = was;
  };
  const broken = (x, y) => part(p, (q) => q.line(x - 2, y + 3, x + 13, y + 9, "d", 3).line(x - 2, y + 2, x + 13, y + 8, "e").line(x + 12, y + 1, x - 1, y + 13, "c", 3).line(x + 12, y, x - 1, y + 12, "d"));
  chimney(p, 26, 34, 11, 40, { ramp: "1234", seed: 4 });
  chimney(p, 128, 24, 10, 44, { ramp: "1234", seed: 7 });
  // The wings
  part(p, (q) => {
    const stones = bricks(wall, { w: 9, h: 5, seed: 7, plain: 0.45 });
    box(q, 10, 92, 160, 83, (x, y) => (y < 9 ? pick(wall, wall.indexOf(stones(x, y)) - 1) : x > 128 ? pick(wall, wall.indexOf(stones(x, y)) - 0.6) : stones(x, y)));
    footing(q, 10, 167, 160, 8, { ramp: "1234", size: 9 });
    beam(q, 10, 128, 160, 3, "1234");
  });
  for (const [x, y, more] of [[20, 105, {}], [38, 105, { on: true }], [20, 138, {}], [38, 138, {}], [114, 105, {}], [114, 138, { on: true }]]) lit(x, y, 11, 17, more);
  broken(20, 107);
  broken(38, 141);
  slope(p, { cx: 90, y: 58, top: 120, bottom: 176, h: 38, ramp: "0IJ34", curve: 2.3, sag: 4, seed: 31, w: 7 });
  // Holes in the roof
  for (const [x, y] of [[30, 78], [52, 70]]) part(p, (q) => q.poly([[x, y], [x + 7, y - 2], [x + 11, y + 4], [x + 5, y + 8], [x - 1, y + 5]], "0").line(x + 1, y + 2, x + 9, y + 3, "b"), "3");
  // The middle, with a tall gable
  const roof = { cx: 82, y: 26, half: 31, rise: 40, depth: 14, ramp: "0IJ34", curve: 1.5, seed: 12, trim: "1234", edge: 5 };
  const under = gable(p, roof);
  part(p, (q) => {
    const stones = bricks(wall, { w: 8, h: 5, seed: 17, plain: 0.4 });
    gableWall(q, under, 58, 106, 175, (x, d, y) => (d < 8 ? pick(wall, wall.indexOf(stones(x, y)) - 1) : stones(x, y)));
    footing(q, 58, 167, 48, 8, { ramp: "1234", size: 9 });
  });
  gable(p, roof);
  // A round window like an eye that watches
  part(p, (q) => {
    q.ellipse(81.5, 72, 9, 9, "3").ellipse(81.5, 72, 7.4, 7.4, "o").ellipse(81.5, 72, 5.6, 6.4, "p").ellipse(80.5, 71, 3, 4, "q").ellipse(81.5, 72, 1.4, 6, "0");
    q.line(75, 66, 88, 78, "3").line(88, 66, 75, 78, "3");
  });
  lit(65, 98, 12, 22, { on: true });
  lit(87, 98, 12, 22, {});
  // The tower on the right
  part(p, (q) => {
    const shade = round("12345", 40), stones = bricks("0234", { w: 8, h: 6, seed: 9, plain: 0.3 });
    for (let y = 58; y < 175; y++) {
      for (let x = 0; x < 40; x++) {
        const colour = shade(x), bow = Math.round(Math.sqrt(1 - ((x + 0.5 - 20) / 20) ** 2) * 3);
        const line = stones(Math.round(Math.asin((x + 0.5 - 20) / 20) * 16) + 60, y - bow);
        q.px(135 + x, y, line === "0" ? pick("12345", "12345".indexOf(colour) - 1) : line === "4" ? pick("12345", "12345".indexOf(colour) + 0.6) : colour);
      }
    }
    q.rect(135, 58, 40, 8, "2");
    footing(q, 135, 167, 40, 8, { ramp: "1234", size: 9, seed: 7 });
    beam(q, 135, 104, 40, 4, "1234");
  });
  cone(p, { cx: 155, y: 4, r: 24, h: 56, ramp: "0IJ34", curve: 1.6, seed: 6, course: 6, w: 7, bulge: 4 });
  part(p, (q) => q.rect(154, 0, 1, 8, "4").rect(155, 0, 3, 1, "5").rect(157, 1, 1, 3, "5").ellipse(153.5, 6, 1, 1, "5"));
  lit(149, 74, 12, 22, { on: true });
  lit(149, 114, 12, 20, {});
  lit(149, 141, 12, 18, {});
  broken(148, 144);
  // The porch and its doors
  part(p, (q) => {
    q.poly([[56, 132], [82, 119], [108, 132]], "2").poly([[58, 132], [82, 121], [106, 132]], "3").rect(56, 132, 52, 4, "4").rect(56, 132, 52, 1, "5").rect(56, 135, 52, 1, "2");
    q.ellipse(81.5, 128, 2.6, 2.6, "5").px(81, 127, "0").px(83, 127, "0").px(82, 129, "0");
  });
  for (const x of [58, 101]) part(p, (q) => box(q, x, 136, 5, 34, (i, j) => (j < 2 || j > 31 ? "4" : pick("1345", 3 - i * 0.8))));
  door(p, 70, 139, 32, { w: 24, ramp: "0abcd", frame: "1234", kind: "arch", knob: "p", step: null });
  part(p, (q) => q.rect(64, 169, 36, 3, "5").rect(64, 169, 36, 1, "6").rect(61, 172, 42, 3, "4").rect(61, 172, 42, 1, "5"));
  for (const [x, y] of [[72, 152], [90, 152]]) p.rect(x, y, 2, 3, "o").px(x, y, "q");
  // Dead ivy, webs and bats
  for (const points of [[[12, 172], [18, 150], [14, 132], [22, 118], [30, 100]], [[18, 150], [30, 142], [34, 128]], [[14, 132], [10, 116]]]) {
    points.slice(1).forEach(([x, y], i) => p.line(points[i][0], points[i][1], x, y, "a"));
  }
  ivy(p, [[13, 168, 6], [18, 148, 5], [15, 130, 5], [32, 128, 4], [24, 115, 4], [168, 170, 6]], { ramp: "WWXY", seed: 5 });
  for (const [x, y] of [[116, 34], [44, 40], [108, 20]]) p.text(`
    0.......0
    00.0.0.00
    000000000
    0.00000.0
    ....0....`, x, y);
});

defineSprite("crooked_grave", {
  size: [24, 28],
  frames: {
    idle: (p) => {
      p.ellipse(12, 25, 10, 2.4, "a").ellipse(12, 24.6, 9, 1.8, "b");
      part(p, (q) => {
        for (let y = 2; y < 25; y++) {
          const lean = Math.round((25 - y) * 0.16), t = y - 2, r = t < 7 ? Math.sqrt(1 - ((7 - t) / 7.5) ** 2) * 8 : 8;
          for (let x = Math.round(10 - r); x < Math.round(10 + r); x++) {
            const u = (x - 10) / 8;
            q.px(x + lean, y, u > 0.7 ? "3" : u < -0.72 || (t < 7 && Math.abs(x - 10) > r - 2 && u < 0.2) ? "6" : hash2(x, y >> 1, 3) < 0.07 ? "3" : "4");
          }
        }
      });
      stamp(p, 7, 7, `
        ..11111.
        ..11111.
        ..1...16
        ..16..16
        ..16..16
        111.1116
        1116111.
        .66..66.`);
      p.line(16, 3, 17, 6, "2").line(17, 6, 16, 8, "2").rect(8, 17, 7, 1, "2").rect(8, 18, 7, 1, "6");
      ivy(p, [[5, 23, 5], [16, 24, 4], [12, 3, 3]], { ramp: "WXYZ", seed: 3 });
      tufts(p, 3, 26, 18, { ramp: "WXYZ", seed: 5, chance: 0.6 });
    },
  },
});

defineSprite("dead_boat", {
  size: [66, 46],
  frames: {
    idle: (p) => {
      p.ellipse(33, 39, 31, 6, "W").ellipse(33, 39, 28, 4, "X");
      // What is left of the mast, and of its sail
      part(p, (q) => limb(q, [[34, 34, 2.6], [39, 16, 2.2], [42, 2, 1.4]], "abcd"));
      part(p, (q) => {
        for (let x = 0; x < 19; x++) {
          const n = 11 + Math.round(Math.sin(x * 1.4) * 3 - Math.abs(x - 8) * 0.3);
          for (let j = 0; j < n; j++) if (hash2(x >> 1, j >> 1, 8) > 0.09) q.px(31 + x, 9 - Math.round(x * 0.2) + j, pick("XYZ9", 3 - j * 0.17 - (x % 5 === 0 ? 1 : 0) - x * 0.05));
        }
      });
      part(p, (q) => q.line(29, 9, 51, 5, "c", 2).line(29, 8, 51, 4, "e"));
      part(p, (q) => {
        for (let x = 4; x < 62; x++) {
          const t = (x - 4) / 58, rim = 22 + Math.round(Math.sin(t * Math.PI) * 6 - t * 4), far = rim - Math.round(Math.sin(t * Math.PI) * 6);
          for (let y = far; y <= rim + 1; y++) q.px(x, y, y === far ? "d" : "0");
          const deep = Math.round(Math.sin(Math.min(1, t * 1.05) * Math.PI) ** 0.45 * 14);
          for (let j = 0; j < deep; j++) {
            const course = j % 4;
            if (hash2(x >> 3, j >> 2, 9) < 0.14 && course !== 0 && j > 3) { q.px(x, rim + 1 + j, "0"); continue; }
            q.px(x, rim + 1 + j, course === 3 ? "a" : pick("abcde", 3.4 - j * 0.16 - (course === 2 ? 0.8 : 0) - t * 0.8 + (j === 0 ? 0.8 : 0) - (hash2(x >> 2, j, 2) < 0.15 ? 1 : 0)));
          }
        }
      });
      // Ribs that show through a hole
      part(p, (q) => q.poly([[20, 30], [30, 28], [34, 36], [26, 40], [19, 37]], "0"), "a");
      for (const x of [23, 28]) p.line(x, 29, x + 1, 38, "d").line(x + 1, 29, x + 2, 38, "b");
      ivy(p, [[10, 32, 6], [48, 34, 7], [56, 26, 5]], { ramp: "WXYZ", seed: 4 });
      for (let x = 6; x < 60; x++) if (hash2(x, 1, 6) < 0.8) p.px(x, 42 - Math.round(((x - 33) / 29) ** 2 * 3), hash2(x, 2, 6) < 0.4 ? "Y" : "Z");
      mushroom(p, 60, 43, 7, { cap: "XYZ9", stalk: "8g7" });
      tufts(p, 3, 44, 14, { ramp: "WXYZ", seed: 5, chance: 0.7 });
    },
  },
});
