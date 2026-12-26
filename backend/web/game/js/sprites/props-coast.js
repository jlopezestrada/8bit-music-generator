// The harbour of Tidewater, its ships and the gate of the Tide Organ.

import {
  building, defineSprite, moved, part, box, dim, slope, gable, gableWall, pane, door, footing, beam, ivy, round,
  dome, planks, straw, logs, crag, hash2, pick,
} from "./props-kit.js";

/** A rope, light on its upper side. */
const rope = (p, x0, y0, x1, y1, dip = 0) => {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    p.px(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * dip, i % 3 ? "c" : "9");
  }
  return p;
};

building("hut_beach", [70, 84], (p) => {
  // Below the floor, between the stilts
  part(p, (q) => {
    q.rect(9, 62, 52, 14, "1");
    for (const x of [8, 22, 46, 58]) beam(q, x, 60, 4, 23);
    q.line(12, 64, 22, 80, "c").line(58, 64, 49, 80, "c");
  });
  part(p, (q) => {
    box(q, 7, 34, 56, 26, planks("bdef", { w: 5, seed: 4 }));
    dim(q, 7, 34, 56, 9);
    beam(q, 7, 34, 3, 26);
    beam(q, 60, 34, 3, 26);
  });
  part(p, (q) => {
    q.rect(3, 59, 64, 5, "e").rect(3, 59, 64, 1, "9").rect(3, 63, 64, 1, "b");
    for (let x = 9; x < 66; x += 7) q.rect(x, 60, 1, 3, "c");
  });
  slope(p, { cx: 35, y: 4, top: 38, bottom: 68, h: 38, curve: 1.6, sag: 2, ramp: "cd8f9", ridge: false, lip: false, texture: straw("sXYZ9", { h: 10, seed: 6 }) });
  // Long leaves of palm hang from the ridge
  part(p, (q) => {
    for (let x = 14; x < 56; x++) {
      const y = 3 + Math.round(2 * Math.max(0, 1 - ((x - 34.5) / 20) ** 2)), n = 5 + Math.round(hash2(x >> 1, 2, 4) * 5);
      for (let j = 0; j < n; j++) q.px(x, y + j, j === 0 ? "9" : j === n - 1 ? "X" : x & 1 ? "Y" : "Z");
    }
  });
  pane(p, 12, 43, 11, 11, { shutters: "yzA" });
  pane(p, 48, 43, 10, 11, { shutters: null });
  door(p, 27, 40, 22, { ramp: "yyzAB", step: null });
  // Steps down to the sand
  part(p, (q) => {
    q.rect(27, 61, 16, 22, "b");
    for (let i = 0; i < 5; i++) q.rect(27, 61 + i * 4, 16, 3, i % 2 ? "e" : "f").rect(27, 61 + i * 4, 16, 1, "9").rect(27, 64 + i * 4, 16, 1, "b");
    q.rect(27, 80, 16, 3, "e").rect(27, 80, 16, 1, "9");
  });
  // A shell over the door and floats on a rope
  part(p, (q) => q.ellipse(34.5, 37, 4, 3, "Q").rect(32, 39, 6, 1, "P").px(34, 35, "7").px(32, 36, "7").px(36, 36, "7").rect(34, 36, 1, 3, "P").px(32, 38, "P").px(37, 38, "P"));
  rope(p, 46, 46, 62, 44, 4);
});

building("harbour_house", [84, 86], (p) => {
  part(p, (q) => {
    box(q, 6, 44, 72, 41, logs("DEFFG", { h: 6, seed: 9 }));
    dim(q, 6, 44, 72, 7);
    footing(q, 6, 79, 72, 6, { seed: 4 });
    for (const x of [6, 74]) q.rect(x, 44, 4, 35, "6").rect(x, 44, 1, 35, "7").rect(x + 3, 44, 1, 35, "4");
  });
  slope(p, { cx: 42, y: 10, top: 62, bottom: 82, h: 37, ramp: "abcde", curve: 1.6, sag: 3, seed: 14, w: 7 });
  // Patches in the old roof
  part(p, (q) => box(q, 17, 27, 12, 8, logs("bcef", { h: 4, seed: 2 })), "a");
  // The gable with a round window
  const roof = { cx: 60, y: 15, half: 15, rise: 13, depth: 6, ramp: "abcde", edge: 3, trim: "4567" };
  const under = gable(p, roof);
  part(p, (q) => gableWall(q, under, 49, 71, 47, (x, d, y) => (y % 4 === 3 ? "E" : "F")));
  gable(p, roof);
  part(p, (q) => q.ellipse(59.5, 39.5, 5, 5, "6").ellipse(59.5, 39.5, 3.6, 3.6, p.night ? "p" : "E").rect(57, 37, 2, 2, p.night ? "7" : "H").rect(59, 36, 1, 7, "6").rect(56, 39, 7, 1, "6"));
  pane(p, 52, 57, 14, 14, { shutters: "567", frame: "D", rim: "7" });
  door(p, 18, 61, 24, { ramp: "hijkl", frame: "D567", window: true });
  // A ring and a fish over the door
  part(p, (q) => {
    q.ellipse(42, 56.5, 5.4, 5.4, "k").ellipse(42, 56.5, 2.6, 2.6, 0);
    for (const [x, y, w, h] of [[41, 51, 3, 3], [41, 60, 3, 3], [37, 55, 3, 3], [45, 55, 3, 3]]) q.rect(x, y, w, h, "7");
  });
  part(p, (q) => {
    q.rect(17, 50, 18, 8, "e").rect(17, 50, 18, 1, "f").rect(17, 57, 18, 1, "c");
    q.ellipse(25, 53.5, 5, 2.2, "7").rect(30, 52, 2, 1, "7").rect(30, 55, 2, 1, "7").px(30, 53, "7").px(30, 54, "7").px(22, 53, "0").px(27, 54, "5").px(25, 54, "5");
  });
});

building("lighthouse", [74, 190], moved(4, 0, (p) => {
  const cx = 33, top = 48, bottom = 176;
  const reach = (y) => 12.5 + ((y - top) / (bottom - top)) ** 1.25 * 11.5;
  // Rocks at its foot
  crag(p, [[1, 188], [3, 176], [10, 168], [22, 170], [48, 168], [60, 170], [67, 178], [69, 188]], "23456", { seed: 3, size: 9 });
  part(p, (q) => {
    for (let y = top; y < 189; y++) {
      const r = reach(Math.min(y, bottom + 2));
      const shadeWhite = round("4567", r * 2, { at: 0.3 }), shadeRed = round("hijkl", r * 2, { at: 0.26 });
      for (let x = Math.round(cx - r); x < Math.round(cx + r); x++) {
        const i = x - (cx - r), bow = Math.sqrt(1 - ((x + 0.5 - cx) / r) ** 2) * 5;
        const band = Math.floor((y - top - bow + 300) / 24);
        const seam = (y - top - Math.round(bow) + 300) % 24 === 0;
        const colour = band & 1 ? shadeRed(i) : shadeWhite(i);
        const ramp = band & 1 ? "hijkl" : "4567";
        const brick = (y - Math.round(bow)) % 6 === 0 && hash2(x >> 2, y, 3) < 0.35;
        q.px(x, y, pick(ramp, ramp.indexOf(colour) - (seam || brick ? 1 : 0)));
      }
    }
  });
  dim(p, cx - 13, top, 27, 5);
  pane(p, 28, 70, 9, 12, { arch: "j", frame: "2", rim: "6" });
  pane(p, 28, 118, 9, 12, { arch: "k", frame: "2", rim: "6" });
  // The room of the lamp
  part(p, (q) => {
    const night = p.night;
    q.rect(23, 24, 20, 20, night ? "o" : "F");
    q.rect(24, 25, 18, 18, night ? "p" : "G").rect(28, 26, 10, 16, "q").rect(30, 27, 6, 14, "7").rect(27, 33, 12, 2, night ? "7" : "q");
    for (const x of [23, 29, 36, 42]) q.rect(x, 24, 1, 20, "3");
    q.rect(24, 25, 2, 10, night ? "q" : "H");
  });
  dome(p, { cx, y: 8, r: 14, h: 16, ramp: "hijkl", ribs: 5 });
  part(p, (q) => q.rect(18, 22, 30, 3, "5").rect(18, 22, 30, 1, "7").rect(18, 24, 30, 1, "3"));
  part(p, (q) => q.ellipse(32.5, 6, 2.5, 2.5, "p").px(32, 5, "q").rect(32, 0, 1, 4, "5"));
  // The gallery
  part(p, (q) => {
    q.rect(14, 44, 38, 5, "4").rect(14, 44, 38, 1, "7").rect(14, 48, 38, 1, "2");
    for (let x = 16; x < 50; x += 6) q.rect(x, 49, 2, 2, "3");
  });
  part(p, (q) => {
    q.rect(14, 36, 38, 1, "3");
    for (let x = 14; x < 52; x += 5) q.rect(x, 36, 1, 8, "3");
    q.rect(51, 36, 1, 8, "3");
  }, null);
  door(p, 25, 164, 24, { ramp: "xyzAB", frame: "3567", kind: "arch" });
  crag(p, [[0, 189], [2, 180], [9, 177], [16, 181], [19, 189]], "23456", { seed: 8, size: 8 });
  crag(p, [[47, 189], [51, 179], [58, 176], [66, 181], [69, 189]], "23456", { seed: 12, size: 8 });
}), { anchor: [37, 190] });

defineSprite("boat", {
  size: [58, 34],
  frames: {
    idle: (p) => {
      // Water around it
      p.ellipse(28.5, 27, 26, 5, "A").ellipse(28.5, 27, 25, 4, "z");
      part(p, (q) => {
        for (let x = 3; x < 55; x++) {
          const u = (x + 0.5 - 29) / 26, t = Math.abs(u), wide = Math.sqrt(1 - t * t);
          const middle = 15 - t ** 2.2 * 8 - Math.max(0, u - 0.6) * 5; // both ends rise, the bow more
          const far = Math.round(middle - wide * 6), near = Math.round(middle + wide * 4), low = Math.round(29 - t ** 3 * 17 - Math.max(0, u - 0.6) * 4);
          for (let y = far; y < near; y++) q.px(x, y, y === far ? "g" : y === far + 1 ? "d" : y < far + 5 ? (y - far) % 2 ? "b" : "c" : (y - far) % 3 === 0 ? "a" : "b");
          for (let y = near; y < Math.max(low, near + 2); y++) {
            const j = y - near;
            q.px(x, y, j === 0 ? "7" : j === 1 ? "5" : pick("hijk", 2.8 - u * 0.9 - j * 0.12 - (j % 4 === 1 ? 1 : 0) + (j < 4 ? 0.5 : 0)));
          }
        }
      });
      // Two seats
      for (const x of [16, 34]) part(p, (q) => q.poly([[x, 9], [x + 5, 9], [x + 6, 19], [x + 1, 19]], "e").line(x, 9, x + 1, 18, "f").line(x + 5, 10, x + 6, 18, "c"), "a");
      // An oar lies across them
      part(p, (q) => q.line(9, 4, 41, 15, "g").line(9, 5, 41, 16, "d").poly([[1, 0], [8, 1], [11, 6], [4, 4]], "f").line(2, 1, 8, 2, "g"), "a");
      for (let x = 4; x < 54; x++) {
        const y = 30 - Math.round(((x - 28.5) / 26) ** 2 * 5);
        if (hash2(x >> 1, 1, 2) < 0.7) p.px(x, y, "7").px(x, y + 1, "B");
      }
    },
  },
});

building("ship", [196, 184], (p) => {
  const deck = (x) => 128 - Math.round(((x - 96) / 84) ** 2 * 13) - (x < 52 ? 15 : x < 56 ? (56 - x) * 4 : 0);
  // The masts, and the sails full of wind
  const mast = (x, top) => part(p, (q) => {
    for (let y = top; y < 132; y++) q.rect(x, y, 5, 1, "c").px(x, y, "e").px(x + 1, y, "d").px(x + 4, y, "b");
    for (let y = top + 12; y < 126; y += 18) q.rect(x, y, 5, 2, "8");
  });
  const lines = (points) => { for (const [x0, y0, x1, y1] of points) p.line(x0, y0, x1, y1, "b"); };
  lines([[74, 12, 28, 112], [74, 12, 52, 112], [75, 12, 100, 122], [126, 24, 100, 122], [127, 24, 186, 104], [127, 40, 176, 104], [76, 14, 126, 30], [126, 24, 154, 118]]);
  mast(73, 8);
  mast(124, 20);
  const sail = (cx, y, w0, w1, h, emblem) => {
    part(p, (q) => {
      for (let j = 0; j < h; j++) {
        const t = j / (h - 1), belly = Math.sin(t * Math.PI) * 3, half = (w0 + (w1 - w0) * t) / 2;
        for (let x = Math.round(cx - half - belly * 0.4); x < Math.round(cx + half + belly); x++) {
          const u = (x + 0.5 - cx) / half;
          const hem = Math.round(Math.cos(u * Math.PI) * 3);
          if (j > h - 4 + hem * 0.5 - 1 && j > h - 3 - (3 - Math.abs(hem))) continue;
          const fold = Math.sin(u * 5 + t * 1.5);
          const stripe = Math.floor((x - cx + 206) / 12) % 17 === 0;
          const level = 2.6 - Math.max(0, u - 0.35) * 2.2 - t * 0.6 + (fold > 0.7 ? 0.4 : fold < -0.86 ? -0.9 : 0) - (j < 2 ? 1 : 0);
          q.px(x, y + j, pick(stripe ? "yzAB" : "89g7", level));
        }
      }
    });
    if (emblem) emblem();
    part(p, (q) => {
      q.rect(cx - w0 / 2 - 5, y - 2, w0 + 10, 3, "d").rect(cx - w0 / 2 - 5, y - 2, w0 + 10, 1, "e");
      for (let x = cx - w0 / 2; x < cx + w0 / 2; x += 9) q.rect(x, y - 2, 2, 4, "8");
    });
  };
  sail(126, 34, 34, 42, 30);
  sail(126, 70, 42, 50, 36);
  sail(75, 20, 40, 50, 34);
  sail(75, 60, 52, 62, 46, () => {
    // The sign of the captain: a paw that holds a note
    p.ellipse(74, 88, 7.5, 6, "j").rect(68, 91, 13, 2, "i");
    for (const [x, y] of [[66, 80], [71, 77], [77, 77], [82, 80]]) p.ellipse(x, y, 2.4, 2.8, "j");
  });
  // The crow's nest and the flags
  part(p, (q) => q.rect(68, 12, 15, 7, "d").rect(68, 12, 15, 1, "f").rect(68, 18, 15, 1, "b").rect(72, 13, 1, 5, "c").rect(77, 13, 1, 5, "c"));
  part(p, (q) => {
    q.rect(75, 0, 1, 12, "d");
    for (let x = 0; x < 18; x++) q.rect(76 + x, 1 + Math.round(Math.sin(x / 2.8)), 1, Math.max(1, 8 - Math.floor(x / 3)), x > 12 ? "D" : "E");
    q.rect(80, 3, 1, 4, "7").rect(79, 6, 2, 1, "7").rect(81, 3, 2, 1, "7");
  });
  part(p, (q) => {
    q.rect(126, 13, 1, 9, "d");
    for (let x = 0; x < 12; x++) q.rect(127 + x, 14 + Math.round(Math.sin(x / 2.4)), 1, Math.max(1, 5 - Math.floor(x / 3)), "k");
  });
  // The bowsprit
  part(p, (q) => q.line(166, 122, 193, 104, "d", 4).line(166, 120, 193, 102, "e"));
  // The hull
  part(p, (q) => {
    for (let x = 10; x < 180; x++) {
      const y0 = deck(x);
      const end = x < 22 ? 172 - (22 - x) * 1.5 : x > 146 ? 175 - ((x - 146) / 34) ** 1.7 * 50 : 175;
      for (let y = y0; y < end; y++) {
        const d = y - y0, side = x < 40 ? 0.4 : x > 140 ? -((x - 140) / 40) * 1.3 : 0;
        const course = (d + 200) % 6;
        const grain = hash2(Math.floor((x + Math.floor(d / 6) * 17) / 14), Math.floor(d / 6), 6);
        let ramp = "abcdef", level = 3.2 - d / 26 + side + (grain < 0.2 ? -0.6 : 0);
        if (d < 3) { ramp = "mnopq"; level = d === 0 ? 3.6 : d === 1 ? 2.6 : 1; }
        else if (d >= 14 && d < 21) { ramp = "CDEF"; level = d === 14 ? 3 : d === 20 ? 0.5 : 2 + side; }
        else if (course === 5) level -= 1.6;
        else if (course === 0) level += 0.7;
        if (y > 168) { ramp = "xyzA"; level = 2 - (y - 168) / 4; }
        q.px(x, y, pick(ramp, level));
      }
    }
  });
  // The cabin at the back
  part(p, (q) => {
    q.rect(8, 88, 44, 3, "e").rect(8, 88, 44, 1, "f");
    for (let x = 10; x < 50; x += 6) q.rect(x, 91, 2, 9, "d").px(x, 91, "f");
  });
  for (const x of [15, 27, 39]) {
    part(p, (q) => q.rect(x, 124, 9, 12, "o").rect(x, 124, 9, 1, "q").rect(x + 1, 125, 7, 10, "a").rect(x + 2, 126, 5, 8, p.night ? "p" : "E").rect(x + 2, 126, 2, 4, p.night ? "7" : "H").rect(x + 4, 126, 1, 8, "o").rect(x + 2, 130, 5, 1, "o"), null);
  }
  // Holes for the oars, a rail, and a ladder where the captain goes aboard
  for (const x of [66, 84, 120, 138]) part(p, (q) => q.rect(x, 146 - Math.round(((x - 96) / 84) ** 2 * 8), 9, 7, "b").rect(x + 1, 147 - Math.round(((x - 96) / 84) ** 2 * 8), 7, 5, "1").rect(x, 146 - Math.round(((x - 96) / 84) ** 2 * 8), 9, 1, "f"), null);
  part(p, (q) => {
    for (let x = 58; x < 172; x++) {
      const y = deck(x) - 8;
      q.rect(x, y, 1, 2, "e").px(x, y, "f");
      if (x % 7 === 0) q.rect(x, y + 2, 1, 6, "d");
    }
  });
  part(p, (q) => {
    for (let i = 0; i < 7; i++) q.rect(98, 124 + i * 7, 12, 2, "f").rect(98, 126 + i * 7, 12, 1, "c");
    q.rect(97, 122, 1, 50, "8").rect(110, 122, 1, 50, "8");
  }, "a");
  // A shell of gold at the bow
  part(p, (q) => q.ellipse(170, 124, 5, 5, "o").ellipse(169, 123, 3, 3, "p").px(168, 122, "q").px(171, 125, "m").px(170, 124, "n"));
  // An anchor hangs there
  part(p, (q) => q.rect(156, 128, 1, 12, "4").rect(153, 131, 7, 1, "5").rect(151, 137, 2, 3, "4").rect(160, 137, 2, 3, "3").rect(152, 140, 9, 2, "4"));
  // The sea washes against the hull
  for (let x = 10; x < 164; x++) {
    const y = 174 + Math.round(Math.sin(x / 5) * 1.2) - (x < 20 ? 20 - x >> 1 : 0);
    p.rect(x, y, 1, 9, 0).px(x, y, "7").px(x, y + 1, "B").px(x, y + 2, hash2(x >> 1, 4, 1) < 0.5 ? "B" : "A");
    if (hash2(x >> 2, 7, 1) < 0.35) p.px(x, y + 4, "B");
  }
});

defineSprite("crane", {
  size: [112, 104], // the tower is in its middle, and the arm reaches out to the right
  frames: {
    idle: moved(26, 0, (p) => {
      // The arm
      part(p, (q) => {
        for (let i = 0; i < 58; i++) q.rect(24 + i, 44 - Math.round(i * 0.62), 1, 4, "d").px(24 + i, 44 - Math.round(i * 0.62), "f").px(24 + i, 47 - Math.round(i * 0.62), "b");
      });
      part(p, (q) => {
        for (let i = 0; i < 25; i++) q.rect(6 + i, 58 - Math.round(i * 0.62), 1, 5, "d").px(6 + i, 58 - Math.round(i * 0.62), "f");
      });
      rope(p, 27, 18, 78, 9);
      rope(p, 26, 19, 8, 56);
      // The tower
      part(p, (q) => {
        for (const x of [16, 38]) beam(q, x, 40, 5, 60);
        beam(q, 24, 16, 6, 84);
        for (let y = 44; y < 92; y += 16) {
          q.line(20, y, 38, y + 15, "c", 2).line(38, y, 20, y + 15, "d", 2);
          beam(q, 16, y, 27, 3);
        }
        beam(q, 12, 96, 36, 6);
      });
      part(p, (q) => q.ellipse(30, 40, 6, 6, "4").ellipse(29, 39, 4, 4, "6").ellipse(30, 40, 1.6, 1.6, "1"));
      // The wheel that pulls the rope
      part(p, (q) => {
        q.ellipse(29, 76, 9, 9, "d").ellipse(29, 76, 6.6, 6.6, 0);
        for (let a = 0; a < 3; a++) q.line(29 - Math.cos(a * 1.05) * 8, 76 - Math.sin(a * 1.05) * 8, 29 + Math.cos(a * 1.05) * 8, 76 + Math.sin(a * 1.05) * 8, "e");
        q.ellipse(29, 76, 2, 2, "5");
      });
      // The hook and its load
      part(p, (q) => q.ellipse(79, 11, 3, 3, "5").px(78, 10, "7"));
      rope(p, 79, 14, 79, 46);
      part(p, (q) => q.rect(78, 44, 3, 4, "5").px(78, 44, "7"));
      rope(p, 79, 48, 70, 56);
      rope(p, 79, 48, 84, 56);
      part(p, (q) => {
        q.rect(66, 56, 19, 16, "c");
        box(q, 67, 57, 17, 14, logs("bdef", { h: 5, seed: 3 }));
        q.rect(66, 56, 3, 16, "e").rect(82, 56, 3, 16, "d").rect(66, 56, 19, 2, "f").rect(66, 70, 19, 2, "c");
        for (let i = 0; i < 12; i++) q.rect(69 + i, 58 + i, 2, 1, "e");
      });
    }),
  },
});

/** A barrel that stands: about 15 wide and 20 tall. */
export function barrel(p, x, y, { w = 15, h = 20, ramp = "bcdef", hoop = "3456", open = null } = {}) {
  return part(p, (q) => {
    for (let j = 0; j < h; j++) {
      const t = j / (h - 1), r = w / 2 - Math.abs(t - 0.5) ** 2 * 7, shade = round(ramp, r * 2), metal = round(hoop, r * 2);
      for (let i = 0; i < Math.round(r * 2); i++) {
        const band = [3, 4, h - 6, h - 5].includes(j);
        const px = Math.round(x + w / 2 - r) + i;
        q.px(px, y + j, band ? metal(i) : (px - x) % 4 === 3 ? pick(ramp, ramp.indexOf(shade(i)) - 1) : shade(i));
      }
    }
    q.ellipse(x + w / 2 - 0.5, y + 1, w / 2 - 2, 2.2, "f").ellipse(x + w / 2 - 0.5, y + 1.4, w / 2 - 3.2, 1.4, open ?? "d");
  });
}

defineSprite("barrels", {
  size: [36, 36],
  frames: {
    idle: (p) => {
      barrel(p, 11, 1);
      barrel(p, 2, 14);
      barrel(p, 18, 15, { open: "F" });
      // Fish in the open one
      part(p, (q) => q.poly([[23, 9], [27, 12], [26, 17], [22, 17]], "6").px(24, 12, "0").rect(23, 14, 2, 3, "7").poly([[28, 11], [31, 15], [28, 17]], "F"));
    },
  },
});

defineSprite("nets", {
  size: [38, 34],
  frames: {
    idle: (p) => {
      for (const x of [2, 32]) part(p, (q) => beam(q, x, 3, 4, 30));
      part(p, (q) => q.rect(1, 6, 36, 2, "e").rect(1, 7, 36, 1, "c"));
      const low = (x) => 24 + Math.round(Math.sin(((x - 4) / 29) * Math.PI) * 5 + Math.sin(x * 0.9));
      for (let x = 4; x < 34; x++) {
        for (let y = 8; y < low(x); y++) {
          const u = (x + y) % 6, v = (x - y + 60) % 6;
          if (u === 0 || v === 0) p.px(x, y, u === 0 && v === 0 ? "B" : y < 15 ? "z" : "y");
        }
        p.px(x, low(x), "8").px(x, low(x) + 1, "c");
      }
      for (const [x, c] of [[7, "k"], [14, "7"], [21, "k"], [28, "7"]]) part(p, (q) => q.rect(x, low(x) - 1, 4, 4, c).px(x, low(x) - 1, "q").rect(x, low(x) + 2, 4, 1, c === "7" ? "5" : "i"));
      // A star of the sea that stayed in it
      part(p, (q) => q.text(`
        ..k..
        .klk.
        kkkkk
        .kjk.
        .k.k.`, 17, 13));
    },
  },
});

defineSprite("anchor", {
  size: [30, 34],
  frames: {
    idle: (p) => {
      part(p, (q) => {
        q.ellipse(15, 4, 3.6, 3.6, "4").ellipse(15, 4, 1.7, 1.7, 0);
        q.rect(13, 7, 4, 22, "4").rect(13, 7, 1, 22, "6").rect(16, 7, 1, 22, "3");
        q.rect(7, 10, 16, 3, "4").rect(7, 10, 16, 1, "6").rect(7, 12, 16, 1, "3");
        for (let a = 0; a <= 30; a++) {
          const t = (a / 30) * Math.PI, x = 15 - Math.cos(t) * 11, y = 20 + Math.sin(t) * 9;
          q.rect(x - 1, y - 1, 3, 3, a < 12 ? "5" : a < 22 ? "4" : "3");
        }
        q.poly([[1, 21], [4, 14], [9, 21]], "5").poly([[21, 21], [26, 14], [29, 21]], "4");
      });
      // Its rope hangs down and lies in rings
      for (let i = 0; i <= 24; i++) {
        const x = Math.round(17 + Math.sin(i / 9) * 6), y = 3 + i;
        p.rect(x - 1, y, 4, 1, "a").rect(x, y, 2, 1, i % 3 ? "9" : "d");
      }
      for (const [y, r] of [[30, 6.4], [28, 5.4], [26.4, 4]]) part(p, (q) => {
        q.ellipse(21.5, y, r, 2, "8").ellipse(21.5, y - 0.6, r - 0.6, 1.2, "9");
        for (let x = Math.ceil(21.5 - r); x < 21 + r; x += 3) q.px(x, y + 1, "d");
      }, "a");
      for (let x = 3; x < 28; x++) if (hash2(x, 3, 5) < 0.55) p.rect(x, 33 - (x & 1), 1, 1 + (x & 1), x & 1 ? "9" : "8");
    },
  },
});

building("tide_organ_gate", [164, 150], (p) => {
  // The rock behind
  crag(p, [[6, 148], [2, 118], [10, 92], [26, 80], [40, 60], [60, 54], [82, 50], [106, 54], [126, 62], [140, 82], [154, 94], [162, 120], [158, 148]], "12345", { seed: 5, size: 14 });
  // The pipes: tall in the middle, and smaller to both sides
  const pipe = (cx, top, w, bottom) => part(p, (q) => {
    const gold = "mnopq", shade = round(gold, w, { at: 0.34 });
    for (let y = top; y < bottom; y++) {
      for (let i = 0; i < w; i++) {
        const level = gold.indexOf(shade(i)), green = hash2(cx + i >> 1, y >> 2, 6) < 0.05 + Math.max(0, (y - top) / (bottom - top) - 0.45) * 0.9;
        q.px(cx - (w >> 1) + i, y, green ? pick("yzAB", level - 0.6) : gold[level]);
      }
    }
    q.rect(cx - (w >> 1) - 1, top, w + 2, 3, "n").rect(cx - (w >> 1) - 1, top, w + 2, 1, "q").rect(cx - (w >> 1), top + 1, w - 1, 1, "p").rect(cx - (w >> 1) + 1, top, w - 2, 1, "0");
    // The mouth, where the air comes out
    const my = bottom - 24;
    q.poly([[cx - w * 0.34, my], [cx, my - 7], [cx + w * 0.34 + 1, my]], "m").rect(cx - Math.floor(w * 0.34), my, Math.round(w * 0.68) + 1, 3, "0").rect(cx - Math.floor(w * 0.34), my + 3, Math.round(w * 0.68) + 1, 1, "q");
  });
  const sizes = [[72, 34, 11], [58, 24, 11], [44, 40, 10], [31, 58, 9], [19, 76, 8]];
  for (const [d, top, w] of [...sizes].reverse()) {
    pipe(82 - d + (w >> 1) - 5, top + (d === 72 ? 36 : 0), w, 120);
    pipe(82 + d - (w >> 1) + 5, top + (d === 72 ? 36 : 0), w, 120);
  }
  pipe(66, 14, 12, 104);
  pipe(98, 14, 12, 104);
  pipe(82, 2, 15, 102);
  // The rock in front, with the door in it
  crag(p, [[2, 149], [4, 122], [14, 114], [26, 118], [38, 108], [52, 104], [58, 92], [70, 86], [94, 86], [106, 92], [112, 104], [126, 108], [138, 118], [150, 114], [160, 122], [162, 149]], "23456", { seed: 9, size: 13 });
  // The frame of the door: two large shells
  part(p, (q) => {
    for (let y = 94; y < 149; y++) {
      for (let x = 58; x < 106; x++) {
        const d = Math.hypot((x + 0.5 - 82) / 23, y < 118 ? (y - 118) / 23 : 0);
        if (d > 1) continue;
        const angle = Math.atan2(y - 122, x + 0.5 - 82), rib = Math.floor(((angle + Math.PI) / Math.PI) * 11);
        const base = y < 118 ? (rib & 1 ? 3 : 2) : (y >> 2) & 1 ? 3 : 2;
        q.px(x, y, pick("yzAB7", base + (x < 74 ? 0.8 : x > 92 ? -1 : 0) - (d > 0.93 ? 1 : 0)));
      }
    }
  });
  door(p, 70, 119, 30, { w: 24, ramp: "xxyzA", frame: "xzAB", kind: "arch", knob: null, step: "2567" });
  // A pearl over the door, that shines
  part(p, (q) => q.ball(81.5, 109, 6, 6, "zAB77").px(79, 106, "7"));
  p.px(80, 107, "7").px(79, 108, "7");
  // Weeds, shells and foam
  ivy(p, [[24, 124, 9], [40, 116, 8], [134, 122, 9], [146, 130, 9], [16, 140, 8]], { seed: 9, ramp: "xsyzA" });
  for (const [x, y, c] of [[34, 138, "Q"], [122, 136, "9"], [48, 126, "7"], [148, 142, "Q"]]) part(p, (q) => q.ellipse(x, y, 3, 2.4, c).rect(x - 1, y - 1, 1, 3, "5").rect(x + 1, y - 1, 1, 3, "5"));
  for (let x = 4; x < 160; x++) {
    if (x > 66 && x < 98) continue;
    const y = 146 + Math.round(Math.sin(x / 4) * 1.1);
    p.px(x, y, "7").px(x, y + 1, "B").px(x, y + 2, "A");
    if (hash2(x >> 1, 1, 1) < 0.3) p.px(x, y - 1, "B");
  }
});
