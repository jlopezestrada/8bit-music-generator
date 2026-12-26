// The village of Prelude and its farms.

import {
  building, defineSprite, part, box, dim, slope, gable, gableWall, pane, door, chimney, footing, beam, ivy, plaster,
  planks, bricks, rubble, straw, awning, bell, tufts, stamp, flowerBox, column, logs, hash2, pick,
} from "./props-kit.js";

// Houses

building("house_a", [80, 82], (p) => {
  chimney(p, 58, 0, 10, 26);
  part(p, (q) => {
    box(q, 6, 48, 68, 33, plaster("89g", 68, 33, { eave: 6 }));
    footing(q, 6, 75, 68, 6);
    for (const x of [6, 26, 50, 70]) beam(q, x, 48, 4, 27);
    beam(q, 10, 57, 16, 3);
    beam(q, 54, 57, 16, 3);
    dim(q, 6, 48, 68, 5);
  });
  pane(p, 12, 60, 12, 12, { box: "kpP" });
  pane(p, 56, 60, 12, 12, { box: "pkP", seed: 4 });
  slope(p, { cx: 40, y: 13, top: 58, bottom: 78, h: 37, ramp: "hijkl", curve: 1.8, sag: 2 });
  // A small window in the roof
  const under = gable(p, { cx: 40, y: 18, half: 13, rise: 11, depth: 5, ramp: "hijkl", edge: 3 });
  part(p, (q) => gableWall(q, under, 31, 49, 47, "g"));
  gable(p, { cx: 40, y: 18, half: 13, rise: 11, depth: 5, ramp: "hijkl", edge: 3 });
  pane(p, 35, 33, 10, 11, { arch: "g" });
  door(p, 32, 57, 24);
});

building("house_b", [66, 84], (p) => {
  chimney(p, 8, 8, 9, 30, { ramp: "3456" });
  const roof = { cx: 33, y: 2, half: 32, rise: 32, depth: 13, ramp: "mmnol", curve: 1.3 };
  const under = gable(p, roof);
  part(p, (q) => {
    gableWall(q, under, 7, 59, 83, (x, down) => (down < 5 ? "8" : down === 5 && x & 1 ? "8" : "g"));
    footing(q, 7, 77, 52, 6);
    beam(q, 7, 50, 52, 4);
    for (const x of [7, 55]) beam(q, x, 54, 4, 23);
    for (let i = 0; i < 9; i++) {
      beam(q, 14 + i, 49 - i, 3, 1);
      beam(q, 49 - i, 49 - i, 3, 1);
    }
  });
  gable(p, roof);
  pane(p, 28, 34, 10, 13, { arch: "g" });
  pane(p, 42, 59, 11, 12, { box: "7Q7" });
  door(p, 17, 59, 24, { ramp: "rstuv", window: true });
  ivy(p, [[8, 60, 7], [9, 70, 8], [12, 77, 7]], { seed: 4, flowers: "QP" });
});

building("house_c", [82, 78], (p) => {
  chimney(p, 60, 4, 10, 24, { ramp: "3456" });
  part(p, (q) => {
    box(q, 6, 46, 70, 31, plaster("8fg", 70, 31, { eave: 6 }));
    footing(q, 6, 71, 70, 6, { seed: 6 });
    beam(q, 6, 46, 4, 25);
    beam(q, 72, 46, 4, 25);
  });
  slope(p, { cx: 41, y: 9, top: 56, bottom: 80, h: 40, ramp: "cd8f9", curve: 1.5, sag: 2, texture: straw("cd8f9", { seed: 3 }), lip: false, ridge: false });
  // The ridge of the straw is tied with hazel rods.
  part(p, (q) => {
    for (let x = 12; x < 70; x++) {
      const y = 7 + Math.round(2 * Math.max(0, 1 - ((x - 40.5) / 28) ** 2));
      const wave = Math.abs(((x + 40) % 8) - 4);
      q.rect(x, y, 1, 7 + (wave >> 1), "8").px(x, y, "9").px(x, y + 1, "f").px(x, y + 3 + (wave >> 1), "c").px(x, y + 6 + (wave >> 1), "d");
    }
  });
  pane(p, 12, 55, 12, 13, { shutters: "stu", box: "7pQ" });
  pane(p, 59, 55, 12, 13, { shutters: "stu", box: "pQ7", seed: 5 });
  // The straw bends up over the door.
  part(p, (q) => {
    for (let x = -13; x < 13; x++) {
      const up = Math.round(Math.sqrt(1 - ((x + 0.5) / 13.5) ** 2) * 9);
      for (let j = 0; j < 7; j++) q.px(41 + x, 52 - up + j, j === 0 ? "9" : j > 4 ? "c" : hash2(x, j >> 1, 5) < 0.3 ? "8" : "f");
    }
  });
  door(p, 33, 53, 24, { ramp: "xyzAB", frame: "bcde" });
});

building("viola_house", [82, 104], (p) => {
  chimney(p, 10, 28, 10, 26, { ramp: "2345" });
  part(p, (q) => {
    box(q, 6, 68, 70, 35, rubble("3456", { size: 8, seed: 3 }));
    dim(q, 6, 68, 70, 5);
    footing(q, 6, 97, 70, 6, { seed: 6 });
  });
  slope(p, { cx: 41, y: 32, top: 54, bottom: 80, h: 39, ramp: "IJKLM", curve: 1.9, sag: 2, seed: 8 });
  // The little tower with her bell
  part(p, (q) => {
    box(q, 30, 18, 22, 25, bricks("3456", { w: 7, h: 4, seed: 2 }));
    q.rect(35, 20, 12, 18, "1").rect(35, 18, 12, 2, "1").rect(36, 17, 10, 1, "1");
    q.rect(34, 38, 14, 2, "6").rect(34, 40, 14, 1, "4");
  });
  bell(p, 41, 22, 10);
  part(p, (q) => q.rect(35, 19, 12, 2, "c").rect(35, 19, 12, 1, "d"));
  slope(p, { cx: 41, y: 3, top: 4, bottom: 28, h: 15, ramp: "IJKLM", curve: 1.5, sag: 0, ridge: false, seed: 2 });
  part(p, (q) => q.ellipse(41, 2, 1.5, 1.5, "p").px(40, 1, "q"));
  pane(p, 12, 79, 13, 14, { arch: "4", box: "LMQ" });
  pane(p, 57, 79, 13, 14, { arch: "4", box: "MQL", seed: 5 });
  door(p, 33, 79, 24, { ramp: "IIJKL", window: true });
  ivy(p, [[73, 74, 9], [74, 84, 7], [70, 70, 7], [75, 94, 7]], { seed: 2, flowers: "ML" });
  ivy(p, [[8, 98, 7]], { seed: 6 });
});

building("mayor_house", [116, 108], (p) => {
  chimney(p, 12, 6, 10, 28, { ramp: "3456" });
  chimney(p, 94, 6, 10, 28, { ramp: "3456" });
  part(p, (q) => {
    box(q, 6, 50, 104, 57, plaster("8fg", 104, 57, { eave: 7, seed: 5 }));
    footing(q, 6, 99, 104, 8, { size: 9 });
    // Large corner stones
    for (let y = 50, n = 0; y < 98; y += 6, n++) {
      const w = n & 1 ? 5 : 8;
      for (const x of [6, 110 - w]) q.rect(x, y, w, 5, "5").rect(x, y, w, 1, "6").rect(x, y + 5, w, 1, "3");
    }
    beam(q, 6, 75, 104, 3, "3456");
  });
  for (const x of [17, 87]) {
    pane(p, x, 57, 12, 14, { shutters: "xyz" });
    pane(p, x, 81, 12, 14, { shutters: "xyz", box: "kpQ", seed: x });
  }
  slope(p, { cx: 58, y: 14, top: 86, bottom: 114, h: 38, ramp: "xyzAB", curve: 1.7, sag: 0, seed: 4 });
  // The front in the middle, with its own gable and four columns
  const roof = { cx: 58, y: 18, half: 27, rise: 21, depth: 9, ramp: "xyzAB", curve: 1.1, seed: 9, trim: "4567" };
  const under = gable(p, roof);
  part(p, (q) => gableWall(q, under, 35, 81, 107, (x, down, y) => (down < 5 ? "8" : y > 78 && y < 82 ? "8" : "g")));
  gable(p, roof);
  // A golden note on the gable
  part(p, (q) => q.ellipse(57.5, 49.5, 7, 7, "z").ellipse(57.5, 49.5, 5.5, 5.5, "y"));
  stamp(p, 54, 45, `
    ..qqqp
    ..p..o
    ..p..o
    ..p..o
    .pp.oo
    pppooo
    pp..oo`);
  pane(p, 41, 60, 9, 13);
  pane(p, 66, 60, 9, 13);
  pane(p, 53, 60, 10, 13, { arch: "g" });
  part(p, (q) => {
    q.rect(34, 76, 48, 5, "6").rect(34, 76, 48, 1, "7").rect(34, 80, 48, 1, "4");
  });
  door(p, 50, 81, 24, { ramp: "hijkl", frame: "bcde", kind: "round" });
  for (const x of [38, 72]) part(p, (q) => column(q, x, 81, 6, 24, { ramp: "34567", head: 3, base: 3, flutes: false }));
  part(p, (q) => q.rect(34, 104, 48, 3, "5").rect(34, 104, 48, 1, "7").rect(34, 106, 48, 1, "3"), null);
  // The flag of Prelude
  part(p, (q) => {
    q.rect(57, 0, 2, 20, "e").rect(58, 0, 1, 20, "c").px(57, 0, "p").px(58, 0, "p");
    for (let x = 0; x < 15; x++) {
      const y = 2 + Math.round(Math.sin(x / 2.6) * 1.2);
      q.rect(59 + x, y, 1, 8 - (x > 11 ? x - 11 : 0), x % 6 < 3 ? "k" : "j").px(59 + x, y + 3, "p");
    }
  });
});

building("shop_fiddle", [82, 86], (p) => {
  part(p, (q) => {
    box(q, 5, 40, 72, 45, planks("bcde", { w: 6, seed: 8 }));
    footing(q, 5, 79, 72, 6, { seed: 9 });
    beam(q, 5, 40, 4, 39);
    beam(q, 73, 40, 4, 39);
    dim(q, 5, 40, 72, 4);
  });
  slope(p, { cx: 41, y: 8, top: 60, bottom: 80, h: 30, ramp: "rstuv", curve: 1.7, sag: 2, seed: 12 });
  // The shop window, full of things
  part(p, (q) => {
    const night = p.night;
    q.rect(10, 56, 34, 20, "b").rect(11, 57, 32, 18, "e").rect(12, 58, 30, 16, night ? "n" : "x");
    q.rect(12, 58, 30, 2, night ? "m" : "C").rect(12, 66, 30, 1, "e").rect(12, 67, 30, 1, "b");
    q.ellipse(16, 63, 2, 2.4, "k").px(15, 62, "l").rect(16, 60, 1, 1, "7"); // a pot of jam
    q.ellipse(22, 63.4, 1.6, 2, "A").rect(21, 60, 2, 2, "B");
    q.rect(27, 61, 5, 5, "p").rect(27, 61, 5, 1, "q").rect(29, 61, 1, 5, "j"); // a box with a bow
    q.ellipse(37, 63, 2.4, 2.4, "L").px(36, 62, "M");
    q.ellipse(17, 71, 3, 2.6, "o").ellipse(17, 71, 1.4, 1.2, "m").px(16, 70, "q"); // a horn
    q.rect(24, 69, 7, 4, "j").rect(24, 69, 7, 1, "7").rect(24, 72, 7, 1, "7"); // a drum
    q.rect(35, 69, 5, 4, "F").rect(35, 69, 5, 1, "H").rect(37, 68, 1, 5, "7");
    for (let i = 0; i < 5; i++) q.px(38 - i, 59 + i, night ? "q" : "F").px(37 - i, 59 + i, night ? "q" : "F").px(24 - i, 68 + i, night ? "q" : "F");
  });
  awning(p, 9, 42, 36, 13, { ramps: ["stu", "567"], stripe: 6, slant: 3 });
  door(p, 49, 61, 24, { ramp: "hijkl", window: true });
  flowerBox(p, 9, 77, 36, "pkQ7", 3);
  // The sign, with a violin
  part(p, (q) => {
    q.rect(26, 16, 30, 20, "c").rect(27, 17, 28, 18, "g").rect(27, 33, 28, 2, "f");
    q.rect(26, 16, 30, 1, "e").rect(26, 35, 30, 1, "b");
  });
  stamp(p, 31, 19, `
    .......................
    ....mnm..mnnm..........
    ...mnonmmnoonm.......ab
    ...nooonnooaonbbbbbbbbb
    ...nooaaaaaaaacccccccca
    ...nooonnooaonbbbbbbbbb
    ...mnonmmnoonm.......ab
    ....mnm..mnnm..........
    .......................
    .dfffffffffffffffffd...`);
  for (const [x, y] of [[29, 19], [52, 19], [29, 32], [52, 32]]) p.px(x, y, "d");
});

building("belltower", [58, 126], (p) => {
  // The foot, of stone
  part(p, (q) => {
    for (let y = 62; y < 125; y++) {
      const out = Math.round(((y - 62) / 63) ** 2.2 * 4);
      for (let x = 11 - out; x < 47 + out; x++) q.px(x, y, rubble("2456", { size: 9, seed: 4, light: (i) => (i < 20 ? 0.6 : i > 40 ? -0.7 : 0) })(x, y));
    }
  });
  dim(p, 8, 63, 42, 4);
  pane(p, 24, 74, 10, 14, { arch: "4", rim: "5", frame: "2" });
  door(p, 21, 101, 24, { ramp: "bcdef", frame: "2456", kind: "arch" });
  ivy(p, [[12, 118, 9], [10, 106, 7], [13, 96, 6], [47, 119, 7]], { seed: 3 });
  // The open floor of the bell
  part(p, (q) => {
    q.rect(12, 28, 34, 30, "1");
    q.rect(14, 34, 30, 20, "C"); // the sky behind it
    for (let y = 34; y < 54; y++) for (let x = 14; x < 44; x++) q.px(x, y, y > 46 ? "E" : (y > 43 && (x + y) & 1) ? "E" : "D");
  });
  part(p, (q) => {
    beam(q, 14, 34, 30, 3);
    beam(q, 27, 30, 4, 6);
  });
  bell(p, 29, 37, 19, "mnopq");
  p.px(22, 48, "m").px(23, 49, "m").px(23, 50, "m").px(24, 50, "m"); // the old crack
  for (const x of [9, 43]) part(p, (q) => beam(q, x, 30, 6, 28));
  part(p, (q) => {
    q.rect(6, 56, 46, 7, "c").rect(6, 56, 46, 2, "e").rect(6, 61, 46, 2, "b");
    for (let x = 9; x < 50; x += 6) q.rect(x, 58, 1, 3, "b");
  });
  slope(p, { cx: 29, y: 7, top: 5, bottom: 56, h: 27, ramp: "xyzAB", curve: 1.55, sag: 0, ridge: false, seed: 5 });
  // A weather vane with a note
  part(p, (q) => q.rect(28, 0, 1, 9, "5").rect(29, 0, 4, 1, "p").rect(32, 1, 1, 3, "o").rect(31, 3, 1, 2, "o").rect(25, 6, 7, 1, "5").ellipse(28, 7, 1, 1, "p"));
});

building("barn", [100, 98], (p) => {
  const roof = {
    cx: 50, y: 2, half: 49, rise: 38, depth: 15, ramp: "23456", edge: 5, trim: "3567", seed: 7,
    profile: (t) => (t < 0.62 ? t * 0.5 : 0.31 + (t - 0.62) * 1.82),
  };
  const under = gable(p, roof);
  part(p, (q) => {
    gableWall(q, under, 8, 92, 97, planks("hiij", { w: 6, seed: 5, nails: false }));
    for (let x = 8; x < 92; x++) dim(q, x, under(x) - 2, 1, 7);
    footing(q, 8, 92, 84, 5, { seed: 3 });
    for (const x of [8, 88]) q.rect(x, 60, 4, 32, "6").rect(x, 60, 1, 32, "7").rect(x + 3, 60, 1, 32, "4");
    q.rect(8, 58, 84, 3, "6").rect(8, 58, 84, 1, "7").rect(8, 61, 84, 1, "h");
  });
  gable(p, roof);
  // The hayloft
  part(p, (q) => {
    q.rect(39, 33, 22, 20, "6").rect(39, 33, 22, 1, "7").rect(41, 35, 18, 16, "a");
    for (let x = 41; x < 59; x++) {
      const y = 42 + Math.round(hash2(x >> 1, 1, 4) * 3 + Math.abs(x - 50) * 0.25);
      for (let j = y; j < 51; j++) q.px(x, j, pick("8fpq", 3.4 - (j - y) * 0.5 - hash2(x, j, 2) * 1.6));
    }
    for (const x of [43, 47, 54]) q.rect(x, 51, 1, 3, "f").px(x + 1, 51, "8");
  });
  part(p, (q) => beam(q, 47, 26, 6, 4));
  // The great doors
  part(p, (q) => {
    q.rect(29, 64, 42, 33, "6");
    for (const x of [30, 51]) {
      box(q, x, 65, 19, 32, planks("hiij", { w: 5, seed: x, nails: false }));
      const bar = (i, j) => q.px(x + i, 65 + j, "6").px(x + i + 1, 65 + j, "7");
      for (let j = 0; j < 14; j++) {
        bar(1 + Math.round(j * 1.2), 17 + j);
        bar(17 - Math.round(j * 1.2), 17 + j);
        bar(1 + Math.round(j * 1.2), 1 + j);
        bar(17 - Math.round(j * 1.2), 1 + j);
      }
      q.rect(x, 65, 19, 2, "6").rect(x, 80, 19, 2, "6").rect(x, 95, 19, 2, "5").rect(x, 65, 2, 32, "6").rect(x + 17, 65, 2, 32, "5").rect(x, 65, 19, 1, "7").rect(x, 80, 19, 1, "7");
    }
    q.rect(49, 65, 2, 32, "a").rect(47, 78, 1, 4, "p").rect(52, 78, 1, 4, "p");
  });
  tufts(p, 9, 95, 18, { seed: 2 });
  tufts(p, 74, 95, 17, { seed: 3 });
});

// Smaller things of the village

defineSprite("well", {
  size: [38, 48],
  frames: {
    idle: (p) => {
      const stones = rubble("2456", { size: 7, seed: 5, light: (x) => (x < 14 ? 0.6 : x > 27 ? -0.8 : 0) });
      part(p, (q) => {
        q.ellipse(18.5, 28, 15, 6, "6").ellipse(18.5, 28, 11.5, 4, "1").ellipse(18.5, 29, 10.5, 3, "x");
        q.rect(12, 30, 6, 1, "z").rect(20, 29, 4, 1, "y");
        for (let y = 28; y < 47; y++) {
          for (let x = 4; x < 34; x++) {
            const d = ((x - 18.5) / 15) ** 2;
            const rim = 28 + Math.sqrt(1 - d) * 6;
            if (d < 1 && y > rim && y < rim + 12) q.px(x, y, y < rim + 1.4 ? "5" : stones(x, y));
          }
        }
      });
      part(p, (q) => {
        beam(q, 5, 12, 4, 19);
        beam(q, 28, 12, 4, 19);
      });
      part(p, (q) => {
        beam(q, 9, 16, 19, 3);
        q.rect(18, 19, 1, 5, "f").rect(17, 15, 3, 5, "8");
      });
      part(p, (q) => q.rect(15, 24, 8, 6, "d").rect(15, 24, 8, 1, "0").rect(15, 25, 8, 1, "5").rect(15, 28, 8, 1, "5").rect(15, 26, 2, 2, "e").rect(21, 26, 2, 2, "c"));
      slope(p, { cx: 19, y: 3, top: 20, bottom: 36, h: 14, ramp: "hijkl", curve: 1.3, sag: 1, course: 4, seed: 3 });
    },
  },
});

defineSprite("haystack", {
  size: [34, 32],
  frames: {
    idle: (p) => {
      part(p, (q) => {
        for (let y = 2; y < 31; y++) {
          const t = (y - 2) / 28, reach = 15 * Math.min(1, Math.sqrt(t) * 1.05 + 0.12);
          for (let x = Math.round(17 - reach); x < Math.round(17 + reach); x++) {
            const nx = (x - 17) / 16, strand = hash2(x, (y + ((x * 3) % 5)) >> 2, 5);
            q.px(x, y, pick("de8fpq", 5.2 - t * 1.6 - Math.max(0, nx) * 2.4 - (strand < 0.25 ? 1.4 : strand > 0.8 ? -0.8 : 0) - ((y + (x >> 2)) % 9 === 0 ? 1 : 0)));
          }
        }
        for (const [x, y, dx] of [[2, 24, -2], [31, 21, 2], [4, 14, -2], [27, 9, 2], [17, 2, 1], [13, 3, -2]]) q.line(x, y, x + dx, y - 2, "f");
      });
      // A fork stands in it
      part(p, (q) => q.line(22, 14, 28, 1, "e").line(23, 14, 29, 1, "c"));
      p.px(21, 14, "8").px(22, 15, "f").px(23, 14, "8").px(24, 15, "e");
    },
  },
});

defineSprite("scarecrow", {
  size: [32, 36],
  frames: {
    idle: (p) => {
      part(p, (q) => beam(q, 15, 24, 3, 11));
      part(p, (q) => beam(q, 3, 17, 26, 2));
      part(p, (q) => {
        // The coat and its patches
        q.poly([[10, 16], [23, 16], [25, 29], [8, 29]], "E").rect(5, 15, 6, 6, "E").rect(22, 15, 6, 6, "E");
        q.rect(5, 15, 23, 1, "F").rect(10, 16, 2, 13, "F").rect(21, 16, 3, 13, "D").rect(5, 20, 6, 1, "D").rect(22, 20, 6, 1, "D");
        for (let x = 8; x < 25; x++) if (hash2(x, 1, 3) < 0.4) q.px(x, 28, 0);
        q.rect(16, 16, 1, 12, "D").rect(12, 22, 4, 4, "o").rect(12, 22, 4, 1, "p").rect(19, 19, 3, 3, "k");
      });
      part(p, (q) => {
        for (const [x, d] of [[2, -1], [29, 1]]) for (let i = 0; i < 4; i++) q.line(x, 16 + i, x + d * 1, 15 + i * 1.6, i & 1 ? "8" : "p");
      });
      part(p, (q) => q.ball(16, 11, 5.4, 5, "8f9g"));
      p.rect(13, 10, 2, 2, "0").rect(18, 10, 2, 2, "0").px(13, 10, "7").px(18, 10, "7");
      p.rect(13, 14, 6, 1, "c").px(12, 13, "c").px(19, 13, "c").px(14, 15, "c").px(17, 15, "c").px(16, 12, "k");
      part(p, (q) => q.rect(12, 16, 9, 2, "j").rect(13, 16, 3, 1, "k").rect(19, 18, 2, 3, "j"));
      part(p, (q) => {
        q.ellipse(16, 7, 10, 2.2, "8").ellipse(16, 6.4, 9, 1.6, "f").poly([[11, 7], [13, 1], [17, 0], [20, 2], [21, 7]], "f");
        q.rect(11, 5, 10, 2, "j").rect(12, 2, 2, 3, "9").rect(18, 2, 2, 3, "8");
      });
    },
  },
});

defineSprite("signpost", {
  size: [22, 26],
  frames: {
    idle: (p) => {
      part(p, (q) => beam(q, 9, 4, 4, 21));
      const board = (y, dir) => part(p, (q) => {
        for (let j = 0; j < 7; j++) {
          const tip = 3 - Math.abs(3 - j);
          const x0 = dir > 0 ? 3 : 4 - tip, x1 = dir > 0 ? 17 + tip : 19;
          q.rect(x0, y + j, x1 - x0, 1, j === 0 ? "f" : j === 6 ? "c" : j === 3 ? "d" : "e");
        }
        q.rect(5, y + 2, 5, 1, "b").rect(11, y + 2, 4, 1, "b").rect(6, y + 4, 7, 1, "b");
      });
      board(3, 1);
      board(11, -1);
      tufts(p, 5, 25, 12, { seed: 6 });
    },
  },
});

defineSprite("mailbox", {
  size: [18, 24],
  frames: {
    idle: (p) => {
      part(p, (q) => beam(q, 7, 12, 3, 11));
      part(p, (q) => {
        q.rect(2, 5, 13, 9, "j").ellipse(8, 5, 6, 3, "j").rect(3, 4, 11, 1, "k").rect(5, 2, 7, 1, "l").rect(3, 3, 10, 1, "k").rect(2, 12, 13, 2, "i").rect(13, 5, 2, 8, "i");
        q.rect(4, 7, 8, 1, "0").rect(4, 8, 8, 1, "h").rect(5, 6, 5, 2, "7").px(7, 7, "j");
      });
      part(p, (q) => q.rect(15, 3, 1, 6, "o").rect(13, 2, 3, 3, "p"));
      p.rect(5, 10, 1, 2, "q").rect(7, 9, 1, 3, "q").rect(5, 9, 3, 1, "q").px(4, 11, "q").px(6, 11, "q");
    },
  },
});

defineSprite("bench", {
  size: [34, 20],
  frames: {
    idle: (p) => {
      part(p, (q) => {
        for (const x of [4, 27]) q.rect(x, 2, 3, 17, "3").rect(x, 2, 1, 17, "4");
      });
      part(p, (q) => {
        for (const y of [2, 6]) q.rect(2, y, 30, 3, "d").rect(2, y, 30, 1, "e").rect(2, y + 2, 30, 1, "c");
      });
      part(p, (q) => q.rect(1, 11, 32, 4, "e").rect(1, 11, 32, 1, "f").rect(1, 13, 32, 1, "c").rect(1, 14, 32, 1, "d").rect(1, 15, 32, 1, "b"));
    },
  },
});

building("lamp_post", [18, 46], (p) => {
  part(p, (q) => {
    q.rect(7, 16, 3, 27, "3").rect(7, 16, 1, 27, "5").rect(9, 16, 1, 27, "2");
    q.rect(5, 41, 7, 4, "3").rect(5, 41, 7, 1, "5").rect(6, 38, 5, 3, "4").rect(6, 22, 5, 2, "4").rect(3, 18, 11, 1, "4").px(3, 17, "4").px(13, 17, "4");
  });
  part(p, (q) => {
    q.poly([[3, 6], [14, 6], [12, 17], [5, 17]], p.night ? "p" : "G");
    q.rect(5, 7, 2, 9, p.night ? "q" : "H").rect(8, 9, 2, 6, p.night ? "7" : "q").rect(11, 7, 1, 8, p.night ? "o" : "F");
    q.rect(3, 5, 11, 1, "3").rect(5, 16, 7, 1, "3").rect(8, 6, 1, 2, "3");
  });
  part(p, (q) => q.rect(2, 4, 13, 2, "3").rect(4, 3, 9, 1, "4").rect(6, 2, 5, 1, "5").rect(8, 0, 1, 2, "p"));
}, { anchor: [9, 45] });

defineSprite("cart", {
  size: [54, 36],
  frames: {
    idle: (p) => {
      part(p, (q) => q.line(38, 22, 52, 27, "d").line(38, 23, 52, 28, "b"));
      // Hay and pumpkins
      part(p, (q) => {
        for (let x = 5; x < 38; x++) {
          const y = 8 - Math.round(Math.sin(((x - 4) / 34) * Math.PI) * 5) + Math.round(hash2(x, 1, 3) * 2);
          for (let j = y; j < 16; j++) q.px(x, j, pick("e8fpq", 4.6 - (j - y) * 0.3 - (hash2(x, j >> 1, 3) < 0.35 ? 1.4 : 0)));
        }
      });
      for (const [x, y] of [[13, 9], [30, 10], [22, 7]]) {
        part(p, (q) => {
          q.ball(x, y, 5, 4, "mnop");
          for (const d of [-2, 1]) for (let j = -3; j < 4; j++) if (j > -3 || d) q.px(x + d, y + j, "n");
          q.rect(x, y - 5, 1, 2, "u").px(x + 1, y - 5, "t");
        });
      }
      part(p, (q) => {
        box(q, 3, 14, 36, 11, logs("abde", { h: 5, seed: 4 }));
        for (const x of [3, 20, 36]) q.rect(x, 12, 3, 13, "c").rect(x, 12, 1, 13, "e");
      });
      const wheel = (cx, cy) => part(p, (q) => {
        q.ellipse(cx, cy, 8, 8, "d").ellipse(cx, cy, 6, 6, 0);
        for (let a = 0; a < 4; a++) q.line(cx - Math.cos(a * 0.785) * 7, cy - Math.sin(a * 0.785) * 7, cx + Math.cos(a * 0.785) * 7, cy + Math.sin(a * 0.785) * 7, "c");
        for (let a = 0; a < 40; a++) if (Math.cos(a / 6.4 + 2.3) > 0.3) q.px(cx + Math.cos(a / 6.4) * 7.4, cy + Math.sin(a / 6.4) * 7.4, "f");
        q.ellipse(cx, cy, 2, 2, "5").px(cx - 1, cy - 1, "7");
      });
      wheel(12, 26);
      wheel(31, 26);
    },
  },
});

/** A stall of the market. goods(q) paints what lies on its table. */
function stall(name, ramps, goods) {
  building(name, [52, 52], (p) => {
    part(p, (q) => {
      q.rect(4, 14, 44, 24, "1").rect(5, 20, 42, 16, "a");
      box(q, 5, 20, 42, 14, planks("abbc", { w: 6, nails: false }));
    });
    for (const x of [3, 46]) part(p, (q) => beam(q, x, 10, 3, 41));
    part(p, (q) => {
      q.rect(4, 32, 44, 4, "e").rect(4, 32, 44, 1, "f");
      box(q, 5, 36, 42, 14, logs("bcde", { h: 7, seed: 6 }));
      q.rect(5, 36, 42, 2, "b");
      for (const x of [5, 25, 44]) q.rect(x, 36, 3, 14, "d").rect(x, 36, 1, 14, "e");
    });
    goods(p);
    awning(p, 5, 3, 42, 17, { ramps, stripe: 7, slant: 4 });
    part(p, (q) => q.rect(4, 2, 44, 2, "e").rect(4, 2, 44, 1, "f"));
  });
}

stall("stall_a", ["ijk", "567"], (p) => {
  const crate = (x, colour, light, dark) => part(p, (q) => {
    for (const [row, n] of [[0, 3], [1, 4]]) {
      for (let i = 0; i < n; i++) {
        const ax = x + (row ? 0 : 1) + i * 3, ay = 25 + row * 3;
        q.rect(ax, ay, 3, 4, colour).rect(ax, ay + 3, 3, 1, dark).px(ax, ay, light).px(ax + 2, ay, dark);
      }
    }
    q.rect(x, 30, 12, 4, "d").rect(x, 30, 12, 1, "f").rect(x, 33, 12, 1, "b").rect(x, 32, 12, 1, "c");
  });
  crate(7, "j", "l", "i");
  crate(20, "p", "q", "n");
  crate(33, "u", "w", "t");
  part(p, (q) => q.rect(8, 40, 10, 7, "g").rect(8, 40, 10, 1, "7").rect(10, 42, 6, 1, "c").rect(10, 44, 4, 1, "c"));
});

stall("stall_b", ["DEF", "opq"], (p) => {
  const jar = (x, ramp) => part(p, (q) => q.rect(x, 25, 6, 8, ramp[1]).rect(x, 25, 2, 8, ramp[2]).rect(x + 5, 25, 1, 8, ramp[0]).rect(x + 1, 23, 4, 2, "8").px(x + 1, 23, "9").px(x + 1, 27, "7"));
  jar(7, "ijk");
  jar(15, "yzA");
  jar(23, "KLM");
  part(p, (q) => { // a loaf, and cheese
    q.ellipse(36, 30, 6, 3, "e").ellipse(35, 29, 4, 1.6, "f").px(33, 29, "d").px(36, 28, "d").px(39, 29, "d");
  });
  part(p, (q) => q.poly([[41, 33], [47, 33], [47, 28]], "p").rect(41, 32, 6, 1, "o"));
  part(p, (q) => {
    for (const [x, c] of [[10, "k"], [17, "p"], [24, "v"], [31, "F"], [38, "P"]]) q.poly([[x, 39], [x + 6, 39], [x + 3, 45]], c);
    q.rect(7, 38, 38, 1, "7");
  }, null);
});

defineSprite("flowerbed", {
  size: [34, 20],
  frames: {
    idle: (p) => {
      part(p, (q) => {
        q.rect(1, 6, 32, 13, "a").rect(2, 7, 30, 11, "b");
        for (let x = 2; x < 32; x++) for (let y = 7; y < 16; y++) if (hash2(x, y, 3) < 0.2) q.px(x, y, "c");
      });
      const flower = (x, y, ramp) => {
        p.rect(x, y + 1, 1, 5, "t").px(x - 1, y + 4, "u").px(x + 1, y + 3, "v").px(x + 1, y + 5, "u").px(x - 1, y + 5, "t");
        p.rect(x - 1, y - 1, 3, 3, ramp[1]).px(x, y - 2, ramp[2]).px(x - 2, y, ramp[1]).px(x + 2, y, ramp[0]).px(x, y + 2, ramp[0]).px(x - 1, y - 1, ramp[2]).px(x, y, ramp[3]);
      };
      const ramps = ["ijlp", "oqqn", "OPQp", "KLMq", "677p"];
      for (let row = 0; row < 2; row++) for (let i = 0; i < 6 - row; i++) flower(4 + i * 5 + row * 3 + (hash2(i, row, 2) < 0.4 ? 1 : 0), 4 + row * 6 + (i & 1), ramps[(i * 2 + row * 3) % 5]);
      part(p, (q) => {
        for (let x = 1; x < 33; x += 5) q.ellipse(x + 2, 17, 1.9, 1.6, "5").px(x + 1, 16, "6").px(x + 3, 18, "3");
      }, null);
      p.rect(1, 19, 32, 1, "0");
    },
  },
});

defineSprite("statue_note", {
  size: [34, 52],
  frames: {
    idle: (p) => {
      part(p, (q) => {
        q.rect(3, 44, 28, 7, "4").rect(3, 44, 28, 1, "6").rect(3, 50, 28, 1, "3");
        q.rect(6, 34, 22, 10, "5").rect(6, 34, 22, 2, "6").rect(6, 34, 3, 10, "6").rect(25, 36, 3, 8, "4").rect(6, 43, 22, 1, "3");
        q.rect(10, 38, 14, 4, "o").rect(10, 38, 14, 1, "p").rect(12, 40, 9, 1, "m");
      });
      // Two notes tied together, of old bronze with green in its folds
      part(p, (q) => {
        q.poly([[10, 4], [27, 1], [27, 8], [10, 11]], "A").poly([[10, 4], [27, 1], [27, 3], [10, 6]], "B");
        q.poly([[10, 9], [27, 6], [27, 8], [10, 11]], "z");
        for (const [x, y] of [[10, 5], [24, 2]]) q.rect(x, y + 5, 3, 20, "A").rect(x, y + 5, 1, 20, "B").rect(x + 2, y + 8, 1, 17, "y");
        q.ball(7.5, 30, 5.4, 4, "yzAB").ball(21.5, 27, 5.4, 4, "yzAB");
        q.px(12, 14, "y").px(12, 20, "y").px(26, 13, "y");
      });
      ivy(p, [[7, 48, 5], [27, 46, 4]], { seed: 7 });
    },
  },
});
