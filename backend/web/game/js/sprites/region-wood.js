// Pictures that only Whisperwood has: its people with their mushroom hats, the mushrooms that
// lean and sing, giant trees, the waterfall and the lumberjack's log.

import { building, defineSprite, part, leaves, limb, ivy, tufts, shine, hash2, pick, Painter } from "./props-kit.js";
import { mushroom } from "./props-wood.js";
import "./people.js";
import "./people-more.js";
import { getFrame, getSprite } from "../gfx/sprite.js";
import { remap } from "../gfx/palette.js";
import { PROPS } from "../world/props.js";
import { PEOPLE } from "../data/people.js";

// People. They are those of the villages in other colours, and everybody in Hush Hollow wears a hat.

/** The first row that has something near the middle of a picture: the top of a head without its ears. */
function headTop({ w, h, data }) {
  for (let y = 0; y < h; y++) for (let x = (w >> 1) - 2; x < (w >> 1) + 2; x++) if (data[y * w + x]) return y;
  return 0;
}

/** The cap of a mushroom, as a hat. Its lower edge is on the row bottom. */
function cap(p, cx, bottom, w, h, ramp, spots = "7") {
  part(p, (q) => {
    for (let j = 0; j < h; j++) {
      const reach = (w / 2) * Math.sqrt(1 - (1 - (j + 0.6) / h) ** 2.2);
      for (let x = Math.round(cx - reach); x < Math.round(cx + reach); x++) {
        const u = (x + 0.5 - cx) / (w / 2);
        q.px(x, bottom - h + 1 + j, pick(ramp, shine(u, (j - h) / h) * ramp.length * 1.02 - 0.5));
      }
    }
    if (!spots) return;
    const s = Math.max(1, Math.round(w / 12));
    for (const [u, v] of [[-0.5, 0.55], [0.05, 0.3], [0.5, 0.65]]) q.rect(Math.round(cx + (u * w) / 2) - (s >> 1), Math.round(bottom - h + 1 + v * h), s + 1, s, spots);
  });
}

/** The cap of a morel, with its holes. */
function morel(p, cx, bottom, w, h) {
  part(p, (q) => {
    for (let j = 0; j < h; j++) {
      const reach = (w / 2) * Math.sqrt(1 - (1 - (j + 0.8) / h) ** 2);
      for (let x = Math.round(cx - reach); x < Math.round(cx + reach); x++) q.px(x, bottom - h + 1 + j, (x + (j >> 1) * 2) % 4 === 0 && j % 2 ? "b" : pick("cdef", shine((x - cx) / (w / 2), (j - h) / h) * 4));
    }
  });
}

const HATS = {
  cap: (ramp) => (p, cx, top, size) => cap(p, cx, top + (size > 16 ? 6 : 2), size * 0.88, size * 0.42, ramp),
  funnel: (ramp) => (p, cx, top, size) => part(p, (q) => {
    const h = Math.round(size * 0.4), y0 = top - Math.round(size * 0.2);
    for (let j = 0; j < h; j++) {
      const reach = (size / 2) * (0.95 - (j / h) * 0.45) - (j === 0 ? 1 : 0);
      for (let x = Math.round(cx - reach); x < Math.round(cx + reach); x++) q.px(x, y0 + j, j < 2 ? pick(ramp, ramp.length - 1) : x % 3 === 0 ? ramp[0] : pick(ramp, 2.6 - ((x - cx) / size) * 2.4));
    }
  }),
  morel: () => (p, cx, top, size) => morel(p, cx, top + Math.round(size * 0.16), size * 0.7, size * 0.46),
  felt: (ramp) => (p, cx, top, size) => part(p, (q) => {
    const h = Math.round(size * 0.24);
    q.rect(cx - size * 0.28, top - h + 2, size * 0.56, h, ramp[2]).rect(cx - size * 0.28, top - h + 2, size * 0.2, h, ramp[3]).rect(cx - size * 0.28, top, size * 0.56, Math.max(1, size / 16), ramp[0]);
    q.rect(cx - size * 0.45, top + 2, size * 0.9, Math.max(1, size / 14), ramp[1]);
    q.line(cx + size * 0.24, top, cx + size * 0.4, top - h, "k", Math.max(1, size / 16));
  }),
  flower: () => (p, cx, top, size) => part(p, (q) => {
    const s = size / 16;
    q.ball(cx + 2 * s, top, 2.6 * s, 2 * s, "tuv");
    for (let i = -2; i <= 2; i++) q.line(cx + 2 * s, top - s, cx + (2 + i * 1.4) * s, top - (4 - Math.abs(i) * 0.6) * s, i % 2 ? "P" : "M", s);
  }),
};

/**
 * Somebody new, made from a person that exists. dye swaps colours, hat goes on the head, and
 * short takes away rows of the body, for children. face changes the big picture too.
 */
function person(id, base, { name, voice, dye = [["", ""]], hat = null, short = 0, paint = null }) {
  const tables = dye.map(([from, to, y0 = 0, y1 = 1]) => [remap(from, to), y0, y1]);
  const dressed = (sprite, frame, size) => {
    const from = getFrame(sprite, frame);
    const image = from.clone();
    for (const [table, y0, y1] of tables) for (let i = 0; i < image.data.length; i++) {
      const y = Math.floor(i / image.w) / image.h;
      if (y >= y0 && y < y1) image.data[i] = table[image.data[i]];
    }
    const p = new Painter(from.w, from.h);
    if (short && size === 16) {
      const cut = from.h - 7;
      p.paste(image.crop(0, 0, from.w, cut), 0, short).paste(image.crop(0, cut + short, from.w, from.h - cut - short), 0, cut + short);
    } else p.paste(image, 0, 0);
    const top = size === 16 ? headTop(p.image) : 7;
    hat?.(p, size === 16 ? from.w / 2 : 16, top, size === 16 ? 16 : 32);
    paint?.(p, size, frame);
    return p.image;
  };
  const make = (sprite, size) => {
    const { frames, anims } = getSprite(sprite);
    const { w, h } = getFrame(sprite);
    return { size: [w, h], frames: Object.fromEntries(Object.keys(frames).map((frame) => [frame, (p) => p.paste(dressed(sprite, frame, size), 0, 0)])), anims };
  };
  defineSprite(id, make(base, 16));
  defineSprite(`face_${id}`, make(`face_${base}`, 32));
  PEOPLE[id] = { name, voice };
}

person("wood_button", "villager_a", { name: "Button", voice: 1.75, short: 2, dye: [["hijkl", "rstuv", 0.5]], hat: HATS.cap("hijkl") });
person("wood_truffle", "villager_a", { name: "Truffle", voice: 1.9, short: 2, dye: [["23456", "bcdef", 0, 0.94], ["hijkl", "mmnop", 0.5]], hat: HATS.cap("IJKLM") });
person("wood_chanterelle", "villager_a", { name: "Madame Chanterelle", voice: 1.3, dye: [["hijkl", "IJKLM", 0.5]], hat: HATS.funnel("mnopq") });
person("wood_purl", "villager_a", { name: "Purl", voice: 1.55, dye: [["456", "efg"], ["hijkl", "CDEFG", 0.5]], hat: HATS.cap("NOPQ") });
person("wood_quill", "villager_a", { name: "Quill", voice: 1.45, dye: [["hijkl", "abcde", 0.5]], hat: HATS.cap("CDEFG") });
person("wood_thistle", "villager_f", { name: "Thistle", voice: 1.2, dye: [["IJKL", "rstu", 0.5]], hat: HATS.flower() });
person("wood_lichen", "villager_f", { name: "Lichen", voice: 1.4, dye: [["IJKL", "xyzA", 0.5]], hat: HATS.cap("xyzAB") });
person("wood_latch", "villager_f", { name: "Latch", voice: 1.1, dye: [["IJKL", "abcd", 0.5]], hat: HATS.cap("bcdef") });
person("wood_shy", "villager_f", { name: "Nobody", voice: 1.6, short: 2, dye: [["IJKL", "NOPQ", 0.5]], hat: HATS.cap("IJKLM") });
person("wood_morel", "villager_h", { name: "Grandpa Morel", voice: 0.55, hat: HATS.morel() });
person("wood_nana", "villager_h", { name: "Nana Morel", voice: 0.75, dye: [["hijk", "NOPQ", 0.5]], hat: HATS.cap("hijkl") });
person("wood_hark", "villager_d", { name: "Hark", voice: 0.85, dye: [["hijk", "mnop", 0.5]], hat: HATS.felt("rstu") });
person("wood_chopin", "brine", {
  name: "Chopin", voice: 0.7, dye: [["CDEFG567", "rssttttu", 0, 0.34], ["CDEF", "hijk", 0.34]],
  paint: (p, size, frame) => { if (size === 32) p.rect(14, 23, 4, 3, "7").rect(15.5, 23, 1, 3, "5").frame(13, 22, 6, 5, "0"); },
});
Object.assign(PEOPLE, {
  wood_nap: { name: "Nap", voice: 1, face: "villager_g" },
  wood_umber: { name: "Uncle Umber", voice: 0.8, face: "villager_e" },
  wood_dew: { name: "Dew", voice: 1.9, face: "kid_a" },
  wood_owl: { name: "Stone owl", voice: 0.45 },
});

defineSprite("face_wood_owl", {
  size: [32, 32],
  frames: {
    calm: (p) => owlFace(p, "3", "4"),
    happy: (p) => owlFace(p, "p", "q"),
  },
});
function owlFace(p, dark, light) {
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) p.px(x, y, pick("rrst", 3.6 - Math.hypot(x - 12, y - 10) / 7 + ((x + y) & 1) * 0.4));
  part(p, (q) => {
    q.ball(15.5, 34, 14, 14, "2345").poly([[4, 1], [12, 7], [5, 13]], "4").poly([[28, 1], [20, 7], [27, 13]], "3").ball(15.5, 15, 12, 11, "23455");
  });
  for (const x of [10, 21]) p.ellipse(x, 14, 5.4, 5.4, "2").ellipse(x, 14, 4.4, 4.4, dark).ellipse(x - 0.4, 13.4, 3, 3, light).rect(x - 1, 13, 2, 3, "0");
  part(p, (q) => q.poly([[13, 17], [18, 17], [15.5, 23]], "o"), "0");
  for (let y = 25; y < 32; y += 3) for (let x = 5 + (y % 2) * 2; x < 27; x += 4) p.rect(x, y, 2, 1, "2");
}

// Mushrooms

/** A cap that is turned: angle in radians, 0 for upright. */
function turnedCap(p, cx, cy, r, angle, ramp, gill) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  part(p, (q) => {
    for (let y = Math.floor(cy - r - 2); y < cy + r + 3; y++) {
      for (let x = Math.floor(cx - r - 2); x < cx + r + 3; x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
        const u = (dx * cos + dy * sin) / r, v = (-dx * sin + dy * cos) / r;
        if (v > 0 && u * u + (v / 0.3) ** 2 <= 1) q.px(x, y, Math.floor((u + 1) * r) % 3 === 0 ? gill[0] : gill[1]);
        else if (v <= 0 && u * u + (v / 0.88) ** 2 <= 1) {
          const spot = [[-0.45, -0.4], [0.2, -0.62], [0.55, -0.2], [0, -0.18]].some(([a, b]) => (u - a) ** 2 + (v - b) ** 2 < 0.021);
          q.px(x, y, spot ? "7" : pick(ramp, shine(dx / r, dy / r) * 4.6 + 0.1));
        }
      }
    }
  });
}

const STALK = "8fgg7";
defineSprite("wood_leaner", {
  size: [44, 48],
  anchor: [22, 47],
  frames: {
    still: (p) => { limb(p, [[22, 45, 5], [22, 28, 4]], STALK, { line: "0" }); turnedCap(p, 22, 22, 15, 0, "NOPQQ", "NO"); foot(p); },
    left: (p) => { limb(p, [[24, 45, 5], [23, 34, 4], [18, 25, 3.6]], STALK, { line: "0" }); turnedCap(p, 14, 20, 13, -0.95, "NOPQQ", "NO"); foot(p); },
    right: (p) => { limb(p, [[20, 45, 5], [21, 34, 4], [26, 25, 3.6]], STALK, { line: "0" }); turnedCap(p, 30, 20, 13, 0.95, "NOPQQ", "NO"); foot(p); },
    // Away from us: we look at the folds below the cap
    up: (p) => {
      part(p, (q) => q.ball(22, 13, 14.5, 11, "NOPQQ"));
      part(p, (q) => { for (let y = 8; y < 24; y++) for (let x = 8; x < 36; x++) if (((x - 21.5) / 12.5) ** 2 + ((y - 16) / 7) ** 2 <= 1) q.px(x, y, Math.floor(Math.atan2(y - 17, x - 21.5) * 7) % 2 ? "O" : "N"); }, "N");
      limb(p, [[22, 45, 5], [22, 18, 3.6]], STALK, { line: "0" });
      foot(p);
    },
    // Towards us: the whole cap looks at us
    down: (p) => {
      limb(p, [[22, 45, 5], [22, 32, 4]], STALK, { line: "0" });
      foot(p);
      part(p, (q) => {
        q.ball(22, 28, 14.5, 12.5, "NOPQQ");
        for (const [x, y, r] of [[15, 23, 3], [25, 20, 2.4], [30, 28, 2.6], [20, 32, 3.2], [12, 31, 1.8], [28, 35, 2]]) q.ellipse(x, y, r, r * 0.8, "7");
      });
    },
  },
});
function foot(p) {
  mushroom(p, 13, 47, 8, { cap: "IKLM" });
  mushroom(p, 31, 47, 7);
  tufts(p, 8, 47, 28, { ramp: "rstu", seed: 3, chance: 0.4 });
}

/** The singers of the choir: five sizes and colours, that sleep or sing. */
const SINGERS = [
  [15, 24, "CDEFG", "E"], [13, 20, "rstuv", "u"], [12, 17, "mnopq", "o"], [11, 14, "hijkl", "k"], [9, 11, "IJKLM", "L"],
];
SINGERS.forEach(([r, tall, ramp], i) => {
  const draw = (mood) => (p) => {
    const lift = mood === "sing" ? 2 : 0, y = 44 - tall - lift;
    part(p, (q) => {
      for (let j = y; j < 47; j++) {
        const wide = r * 0.62 + Math.max(0, (j - 40) / 6) ** 2 * 1.5;
        for (let x = Math.round(20 - wide); x < Math.round(20 + wide); x++) q.px(x, j, pick("8fgg7", 3.6 - ((x - 20) / wide) * 1.8));
      }
    });
    turnedCap(p, 20, y + 1, r, 0, ramp, ramp);
    const eye = y + Math.round(r * 0.3) + 4;
    for (const x of [17 - (i < 2 ? 1 : 0), 22 + (i < 2 ? 1 : 0)]) {
      if (mood === "sleep") p.rect(x - 1, eye, 3, 1, "0").px(x, eye + 1, "0");
      else p.rect(x, eye - 1, 2, 3, "0").px(x, eye - 1, "7");
    }
    if (mood === "sing") p.ellipse(20, eye + 4, 2, 2, "0").rect(19, eye + 4, 2, 1, "j");
    else p.rect(19, eye + 3, 2, 1, mood === "sleep" ? "d" : "0");
    p.px(15, eye + 2, "Q").px(24, eye + 2, "Q");
    tufts(p, 10, 47, 22, { ramp: "rstu", seed: i, chance: 0.4 });
  };
  defineSprite(`wood_singer_${i}`, { size: [40, 48], anchor: [20, 47], frames: { sleep: draw("sleep"), awake: draw("awake"), sing: draw("sing") } });
});

defineSprite("wood_ring", { // a fairy ring on the floor
  size: [80, 52],
  frames: {
    idle: (p) => {
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        mushroom(p, 40 + Math.cos(a) * 34, 28 + Math.sin(a) * 19, 5 + (i * 7) % 4, { cap: i % 3 ? "NOPQ" : "IKLM" });
      }
    },
  },
});

building("wood_lamp", [18, 30], (p) => { // a mushroom that shines, in the streets of the village
  limb(p, [[8, 28, 3], [9, 18, 2], [9, 10, 2]], STALK, { line: "0" });
  turnedCap(p, 9, 10, 8, 0, p.night ? "nopq7" : "zAAB7", p.night ? "op" : "yz");
  tufts(p, 3, 29, 12, { ramp: "rstu", seed: 2, chance: 0.5 });
}, { anchor: [9, 29] });
PROPS.wood_lamp = { w: 1, h: 1, lights: [[9, 11, 44]] };

// Trees

function giant(name, crown, seed) {
  building(name, [116, 138], (p) => {
    const roots = [[[48, 112, 8], [30, 128, 6], [10, 134, 3]], [[68, 112, 8], [86, 127, 6], [106, 134, 3]], [[54, 112, 8], [48, 134, 5]], [[63, 112, 8], [70, 134, 5]]];
    for (const points of [[[52, 74, 8], [32, 56, 5], [18, 48, 3]], [[64, 74, 8], [86, 56, 5], [98, 46, 3]]]) limb(p, points, "abcd", { line: "0", bark: 0.3 });
    leaves(p, [[30, 52, 22, 17], [86, 52, 22, 17], [58, 52, 34, 20]], `0${crown[0]}${crown[0]}${crown[1]}`, { tuft: 6, seed });
    limb(p, [[58, 132, 14], [58, 100, 12], [57, 60, 12]], "abcde", { line: "0", bark: 0.45, seed });
    for (const points of roots) limb(p, points, "abcde", { line: "0", bark: 0.35, seed: seed + points[1][0] });
    // An owl hole
    part(p, (q) => q.ellipse(58, 92, 5, 7, "0"), "b");
    if (p.night) p.rect(55, 90, 2, 2, "p").rect(60, 90, 2, 2, "p");
    leaves(p, [[27, 42, 21, 16], [87, 42, 21, 16], [42, 25, 24, 18], [74, 25, 24, 18], [58, 40, 30, 19], [58, 17, 22, 13]], crown, { tuft: 5, seed: seed + 5 });
    ivy(p, [[20, 130, 7], [46, 126, 7], [96, 130, 7], [62, 108, 5]], { ramp: "rstuv", seed });
    for (const [x, y, n] of [[16, 56, 14], [34, 60, 9], [84, 60, 12], [99, 55, 17]]) for (let j = 0; j < n; j++) p.px(x + Math.round(Math.sin(j / 3)), y + j, j % 4 === 1 ? crown.at(-3) : crown[2]);
    mushroom(p, 32, 137, 9);
    mushroom(p, 84, 137, 11, { cap: "IKLM" });
  });
  PROPS[name] = { w: 5, h: 2, solid: [".###.", "#####"] };
}
giant("wood_giant_a", "rrsstuuv", 4);
giant("wood_giant_b", "xxxyyyzzA", 9);

building("wood_arch", [100, 82], (p) => { // roots that make a gate
  for (const [dy, r, ramp] of [[0, 7, "abcd"], [9, 5, "abcde"]]) {
    limb(p, [[8, 80, r + 3], [12, 50 + dy, r + 1], [28, 24 + dy, r], [50, 15 + dy, r - 1], [72, 24 + dy, r], [88, 50 + dy, r + 1], [92, 80, r + 3]], ramp, { line: "0", bark: 0.4, seed: dy + 2 });
  }
  leaves(p, [[22, 22, 17, 11], [50, 10, 22, 9], [79, 22, 17, 11]], "rrsstuv", { tuft: 5, seed: 6 });
  ivy(p, [[10, 62, 7], [90, 60, 7], [30, 30, 6], [68, 28, 6]], { ramp: "rstuv", seed: 3 });
  for (const [x, n] of [[34, 10], [44, 15], [57, 12], [66, 17]]) {
    for (let j = 0; j < n; j++) p.px(x + Math.round(Math.sin(j / 3)), 30 + j, "t");
    p.rect(x - 1, 30 + n, 3, 2, p.night ? "p" : "P");
  }
  mushroom(p, 20, 81, 11);
  mushroom(p, 80, 81, 9, { cap: "IKLM" });
});
PROPS.wood_arch = { w: 5, h: 1, solid: ["#...#"] };

// The tree that the lumberjack fells. It lies over the water afterwards.
defineSprite("wood_timber", {
  size: [48, 104],
  anchor: [24, 103],
  frames: {
    idle: (p) => {
      limb(p, [[24, 102, 8], [24, 60, 7], [24, 24, 5]], "abcde", { line: "0", bark: 0.4, seed: 5 });
      leaves(p, [[13, 26, 12, 9], [35, 26, 12, 9], [24, 14, 17, 12]], "rrsstuv", { tuft: 5, seed: 8 });
      p.poly([[15, 92], [23, 95], [15, 98]], "f").line(15, 95, 22, 95, "0");
    },
  },
});
PROPS.wood_timber = { w: 1, h: 1 };
defineSprite("wood_timber_down", {
  size: [104, 48],
  anchor: [103, 32],
  frames: {
    idle: (p) => {
      const from = getFrame("wood_timber");
      for (let y = 0; y < from.h; y++) for (let x = 0; x < from.w; x++) p.px(y, from.w - 1 - x, from.data[y * from.w + x]);
      p.ellipse(99, 23, 3, 7, "f").ellipse(99, 23, 2, 5, "e").ellipse(99, 23, 1, 2, "d");
    },
  },
});

// Water, and small things

defineSprite("wood_falls", {
  size: [56, 84],
  anchor: [28, 80],
  frames: Object.fromEntries([0, 1, 2, 3].map((frame) => [`f${frame}`, (p) => {
    for (let y = 0; y < 80; y++) {
      const half = 22 + Math.sin(y / 9) * 1.4 + (y / 80) * 3;
      for (let x = Math.round(28 - half); x < Math.round(28 + half); x++) {
        const strand = hash2(x, 5), streak = (y * 0.6 - frame * 6 + strand * 24 + 96) % 24;
        const cave = y > 44 && ((x - 28) / 13) ** 2 + ((y - 80) / 34) ** 2 < 1;
        if (cave && (x + y + frame) % 2) p.px(x, y, (x >> 1) % 3 ? "y" : "x");
        else p.px(x, y, streak < 4 ? "7" : streak < 9 ? "H" : strand < 0.35 ? "z" : strand < 0.75 ? "A" : "B");
      }
    }
    for (let i = 0; i < 13; i++) p.ball(4 + i * 4, 79 - ((i + frame) % 3), 4, 3.4 - ((i + frame) % 2), "BH77");
  }])),
  anims: { idle: { frames: ["f0", "f1", "f2", "f3"], rate: 6 } },
});

defineSprite("wood_jar", {
  size: [16, 18],
  frames: Object.fromEntries([0, 1].map((n) => [`f${n}`, (p) => {
    part(p, (q) => { q.ball(8, 11, 5.6, 5.8, "zABB").rect(5, 4, 6, 3, "B").rect(4, 2, 8, 3, "d").rect(4, 2, 8, 1, "f"); });
    p.px(5, 8, "7").px(5, 9, "7");
    p.text(`
      .pp
      .p.
      .p.
      pp.
      pp.`, 7, 7 + n);
  }])),
  anims: { idle: { frames: ["f0", "f1"], rate: 24 } },
});

defineSprite("wood_chop", { // a stump with the next log to split
  size: [24, 28],
  anchor: [12, 27],
  frames: {
    empty: (p) => stump(p),
    log: (p) => {
      stump(p);
      part(p, (q) => q.rect(8, 5, 8, 11, "d").rect(8, 5, 2, 11, "e").rect(14, 5, 2, 11, "c").ellipse(11.5, 5, 4, 2, "f").ellipse(11.5, 5, 2, 1, "e"));
    },
    split: (p) => {
      stump(p);
      part(p, (q) => q.poly([[3, 6], [7, 5], [9, 15], [5, 16]], "d").line(7, 5, 9, 15, "f"));
      part(p, (q) => q.poly([[16, 5], [20, 6], [18, 16], [14, 15]], "c").line(16, 5, 14, 15, "f"));
    },
  },
});
function stump(p) {
  part(p, (q) => {
    q.poly([[4, 16], [20, 16], [22, 27], [2, 27]], "c").rect(5, 17, 3, 9, "d").rect(12, 18, 1, 8, "b").rect(17, 17, 2, 9, "b");
    q.ellipse(11.5, 16, 8, 3, "e").ellipse(11.5, 16, 5, 1.8, "f").ellipse(11.5, 16, 2, 0.8, "d");
  });
}

defineSprite("wood_bed", { // a bed of earth, indoors
  size: [16, 16],
  frames: { idle: (p) => { p.rect(0, 0, 16, 16, "b"); for (let y = 2; y < 16; y += 5) p.rect(0, y, 16, 2, "c").rect(0, y + 2, 16, 1, "a"); for (let i = 0; i < 7; i++) p.px((i * 7) % 16, (i * 11) % 16, "d"); } },
});

defineSprite("wood_wool_sun", {
  size: [32, 32],
  frames: {
    idle: (p) => {
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2;
        p.line(16 + Math.cos(a) * 8, 16 + Math.sin(a) * 8, 16 + Math.cos(a) * 14, 16 + Math.sin(a) * 14, i === 3 ? "k" : "o", i === 3 ? 4 : 2);
      }
      p.ball(16, 16, 9, 9, "nopq");
      for (const r of [3, 6]) p.ellipse(16, 16, r, r * 0.8, "o").ellipse(16, 16, r - 1, r * 0.8 - 1, "p");
      p.outline("m");
    },
  },
});

/** Mist: a soft cloud of single pixels. */
defineSprite("wood_mist", {
  size: [120, 40],
  anchor: [60, 20],
  frames: {
    idle: (p) => {
      for (let y = 0; y < 40; y++) {
        for (let x = 0; x < 120; x++) {
          const u = (x - 60) / 60, v = (y - 20) / 20;
          const thick = (1 - u * u - v * v) * 0.62 + Math.sin(x / 9 + y / 5) * 0.12 + Math.sin(x / 17 - y / 4) * 0.1;
          const quarter = !(x & 1) && !(y & 1), eighth = quarter && ((x >> 1) + (y >> 1)) & 1;
          if (thick > 0.45 ? (x & 1) === (y & 1) : thick > 0.24 ? quarter : thick > 0.1 && eighth) p.px(x, y, thick > 0.6 ? "B" : "A");
        }
      }
    },
  },
});
