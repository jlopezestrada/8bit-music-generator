// Effects: hits, blasts, dust, signs over heads, shots, things to pick up and freed critters.

import { defineSprite } from "../gfx/sprite.js";
import { Image, Painter } from "../gfx/image.js";
import { hash2 } from "../core/rng.js";

const TURN = Math.PI * 2;

/** A sprite with one animation that has the frames of a list, called f0, f1 and so on. */
function effect(name, size, rate, frames, { loop = false, anim = "idle", ...rest } = {}) {
  const names = frames.map((_, i) => `f${i}`);
  defineSprite(name, {
    size,
    frames: Object.fromEntries(frames.map((frame, i) => [names[i], frame])),
    anims: { [anim]: { frames: names, rate, loop } },
    ...rest,
  });
}

/** Paint something in its own layer with an outline, and put it on the picture. */
function layer(p, ink, paint) {
  const top = new Painter(p.w, p.h);
  paint(top);
  if (ink) top.outline(ink);
  return p.paste(top.image, 0, 0);
}

/** A frame from a text with an outline around it. */
const outlined = (ink, art, x = 1, y = 1) => (p) => layer(p, ink, (t) => t.text(art, x, y));

/** A ring with a wall of some pixels. gap leaves holes, so it looks as if it breaks up. */
function ring(p, cx, cy, r, wall, colour, gap = 0, turn = 0) {
  for (let y = Math.floor(cy - r); y <= cy + r; y++) {
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d > r || d <= r - wall) continue;
      if (gap && Math.cos(Math.atan2(y - cy, x - cx) * 8 + turn) < gap * 2 - 1) continue;
      p.px(x, y, colour);
    }
  }
  return p;
}

const NOTE = `
  ..xx.
  ..x.x
  ..x..
  xxx..
  xx...`;
/** A tiny note in one colour. */
function tinyNote(p, x, y, colour) {
  return p.text(NOTE.replaceAll("x", colour), Math.round(x), Math.round(y));
}

/** Puffs of smoke in a ring, large and small ones, not too even. */
function smoke(p, cx, cy, count, rx, ry, r, ramp) {
  for (const inner of [1, 0]) {
    for (let i = 0; i < count; i++) {
      const angle = ((i + inner * 0.5) / count + hash2(i, count, 3) * 0.05) * TURN;
      const far = (inner ? 0.78 : 1) * (0.92 + hash2(i, count, 5) * 0.16);
      puff(p, cx + Math.cos(angle) * rx * far, cy + Math.sin(angle) * ry * far, r * (inner ? 0.62 : 0.72 + hash2(i, count, 7) * 0.45), ramp);
    }
  }
}

/** A round puff of smoke. */
function puff(p, x, y, r, ramp = "567") {
  if (r < 0.8) p.px(x, y, ramp[ramp.length - 1]);
  else p.ball(x, y, r, r, ramp);
}

// ---------------------------------------------------------------- hits and blasts

// The Quiet leaves an enemy: a pop, then puffs and notes that fly away.
effect("poof", [24, 24], 4, [
  (p) => p.ellipse(11.5, 12, 6, 6, "7").ellipse(11.5, 12, 4, 4, "q").text(`
    ...7....7...
    ............
    7..........7
    ............
    ............
    ............
    ............
    7..........7
    ............
    ...7....7...`, 6, 7),
  (p) => layer(p, "3", (t) => {
    for (let i = 0; i < 7; i++) puff(t, 11.5 + Math.cos((i / 7) * TURN) * 5, 12 + Math.sin((i / 7) * TURN) * 5, 3.6);
    puff(t, 11, 11.5, 5, "677");
  }),
  (p) => {
    layer(p, "3", (t) => { for (let i = 0; i < 7; i++) puff(t, 11.5 + Math.cos((i / 7 + 0.05) * TURN) * 7.4, 12 + Math.sin((i / 7 + 0.05) * TURN) * 7.2, 3); });
    layer(p, "0", (t) => tinyNote(tinyNote(t, 7, 8, "p"), 13, 11, "A"));
  },
  (p) => {
    layer(p, "3", (t) => { for (let i = 0; i < 7; i++) puff(t, 11.5 + Math.cos((i / 7 + 0.1) * TURN) * 8.6, 12.5 + Math.sin((i / 7 + 0.1) * TURN) * 8, 2.1); });
    layer(p, "0", (t) => tinyNote(tinyNote(t, 5, 5, "p"), 14, 8, "A"));
  },
  (p) => {
    layer(p, "3", (t) => { for (let i = 0; i < 7; i++) puff(t, 11.5 + Math.cos((i / 7 + 0.14) * TURN) * 9.6, 12.5 + Math.sin((i / 7 + 0.14) * TURN) * 9, 1.1, "67"); });
    layer(p, "0", (t) => tinyNote(tinyNote(t, 4, 3, "p"), 15, 5, "A"));
  },
  (p) => {
    for (let i = 0; i < 7; i++) p.px(11.5 + Math.cos((i / 7 + 0.17) * TURN) * 10.4, 12.5 + Math.sin((i / 7 + 0.17) * TURN) * 9.6, "6");
    tinyNote(tinyNote(p, 4, 1, "p"), 15, 3, "A");
  },
]);

effect("hit_spark", [16, 16], 3, [
  `
  ................
  ................
  ................
  .......77.......
  .......77.......
  .....7.77.7.....
  ......7777......
  ...7777777777...
  ...7777777777...
  ......7777......
  .....7.77.7.....
  .......77.......
  .......77.......
  ................
  ................
  ................`,
  `
  .......q........
  .......7........
  ..q....7.....q..
  ...7...77...7...
  ....7.q77q.7....
  .....7q77q7.....
  ....qqq77qqq....
  .777777777777777
  777777777777777.
  ....qqq77qqq....
  .....7q77q7.....
  ....7.q77q.7....
  ...7...77...7...
  ..q.....7....q..
  ........7.......
  ........q.......`,
  `
  .......p........
  .p.....p......p.
  ..q....q.....q..
  ...q........q...
  ................
  ......o..o......
  .....o....o.....
  ppq............q
  q............qpp
  .....o....o.....
  ......o..o......
  ................
  ...q........q...
  ..q.....q....q..
  .p......p.....p.
  ........p.......`,
  `
  .......o........
  o..............o
  .n............n.
  ................
  ................
  ................
  ................
  o...............
  ...............o
  ................
  ................
  ................
  ................
  .n............n.
  o..............o
  ........o.......`,
]);

/** A star with points of two lengths. */
function star(p, cx, cy, long, short, core, colours, points = 4) {
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      const sharp = Math.abs(Math.cos((angle * points) / 2)) ** 5, sharp2 = Math.abs(Math.sin((angle * points) / 2)) ** 5;
      const reach = Math.max(core + (long - core) * sharp, core + (short - core) * sharp2);
      if (d <= reach) p.px(x, y, colours[Math.min(colours.length - 1, Math.floor((d / reach) * colours.length))]);
    }
  }
  return p;
}

effect("beat_spark", [24, 24], 4, [
  (p) => star(p, 11.5, 11.5, 7, 4, 2.5, "77q").outline("o"),
  (p) => star(p, 11.5, 11.5, 11.5, 7.5, 3.4, "77qqp").outline("n"),
  (p) => {
    star(p, 11.5, 11.5, 11.5, 9, 2, "7qpo");
    p.ellipse(11.5, 11.5, 2, 2, ".");
    ring(p, 11.5, 11.5, 7.4, 1.2, "p");
    tinyNote(tinyNote(p, 2, 1, "7"), 18, 2, "7");
  },
  (p) => {
    ring(p, 11.5, 11.5, 10, 1.2, "p", 0.4);
    for (let i = 0; i < 8; i++) p.px(11.5 + Math.cos((i / 8) * TURN) * 6, 11.5 + Math.sin((i / 8) * TURN) * 6, "o");
    tinyNote(tinyNote(p, 1, 0, "q"), 19, 1, "q");
  },
  (p) => ring(p, 11.5, 11.5, 11.4, 1, "o", 0.8),
]);

// A drum explodes: a flash, fire, and rings of sound that go on when the fire is gone.
effect("blast", [48, 48], 4, [
  (p) => star(p, 23.5, 23.5, 15, 11, 8, "777q", 8).outline("p"),
  (p) => {
    for (let i = 0; i < 9; i++) p.ellipse(23.5 + Math.cos((i / 9) * TURN) * 9, 23.5 + Math.sin((i / 9) * TURN) * 9, 5.6, 5.6, "n");
    for (let i = 0; i < 9; i++) p.ellipse(23 + Math.cos((i / 9) * TURN) * 8, 23 + Math.sin((i / 9) * TURN) * 8, 5, 5, "o");
    for (let i = 0; i < 9; i++) p.ellipse(23 + Math.cos((i / 9) * TURN) * 6, 22.5 + Math.sin((i / 9) * TURN) * 6, 4.6, 4.6, "p");
    p.ellipse(23, 22.5, 8, 8, "q").ellipse(22.5, 22, 5.5, 5.5, "7").outline("j");
    ring(p, 23.5, 23.5, 18.6, 1.4, "7");
  },
  (p) => {
    ring(p, 23.5, 23.5, 22, 1.4, "7");
    for (let i = 0; i < 11; i++) {
      const x = 23.5 + Math.cos((i / 11 + 0.02) * TURN) * 12, y = 23.5 + Math.sin((i / 11 + 0.02) * TURN) * 12;
      p.ellipse(x, y, 5, 5, "i").ellipse(x - 0.6, y - 0.8, 4.2, 4, "j");
    }
    for (let i = 0; i < 9; i++) p.ellipse(23.5 + Math.cos((i / 9) * TURN) * 8.6, 23 + Math.sin((i / 9) * TURN) * 8.6, 4.6, 4.6, "n");
    for (let i = 0; i < 9; i++) p.ellipse(23 + Math.cos((i / 9) * TURN) * 7, 22.5 + Math.sin((i / 9) * TURN) * 7, 4, 4, "o");
    p.ellipse(23.5, 23, 7, 7, "p").ellipse(23, 22.5, 4, 4, "q");
    ring(p, 23.5, 23.5, 15, 1.4, "q", 0.35);
  },
  (p) => {
    ring(p, 23.5, 23.5, 23.6, 1.2, "7", 0.3);
    layer(p, "2", (t) => smoke(t, 23.5, 23.5, 9, 14.5, 14, 5, "2345"));
    for (let i = 0; i < 8; i++) p.ellipse(23.5 + Math.cos((i / 8 + 0.05) * TURN) * 8.6, 23.5 + Math.sin((i / 8 + 0.05) * TURN) * 8, 3, 3, "j").ellipse(23.2 + Math.cos((i / 8 + 0.05) * TURN) * 8, 23 + Math.sin((i / 8 + 0.05) * TURN) * 7.4, 2, 2, "o");
    ring(p, 23.5, 23.5, 19, 1.3, "p", 0.45, 1);
  },
  (p) => {
    layer(p, "2", (t) => smoke(t, 23.5, 22.5, 9, 16.5, 15.5, 4.2, "3456"));
    ring(p, 23.5, 23.5, 22.6, 1.2, "p", 0.55, 1);
    for (let i = 0; i < 6; i++) p.px(23.5 + Math.cos((i / 6) * TURN) * 8, 23.5 + Math.sin((i / 6) * TURN) * 8, "o");
  },
  (p) => {
    layer(p, "3", (t) => smoke(t, 23.5, 21, 9, 19, 17, 2.4, "456"));
    ring(p, 23.5, 23.5, 23.6, 1, "o", 0.8, 1);
  },
  (p) => smoke(p, 23.5, 19.5, 9, 20.5, 18, 1, "45"),
]);

effect("dust", [12, 12], 4, [
  (p) => layer(p, "4", (t) => { puff(t, 5.5, 8, 2.6); puff(t, 3, 9, 1.4); puff(t, 8, 9, 1.4); }),
  (p) => layer(p, "4", (t) => { puff(t, 3.4, 7.6, 2.4); puff(t, 8, 7.4, 2.2); puff(t, 5.6, 5.6, 1.6); }),
  (p) => layer(p, "5", (t) => { puff(t, 2.4, 6.4, 1.4, "67"); puff(t, 9, 6, 1.2, "67"); puff(t, 5.6, 3.6, 1, "67"); }),
  (p) => p.px(2, 5, "6").px(1, 5, "6").px(9, 4, "6").px(10, 4, "6").px(5, 2, "6"),
]);

effect("splash", [16, 16], 4, [
  `
  ................
  ................
  ................
  ................
  ................
  ................
  ................
  .......77.......
  ......7HH7......
  ......HGGH......
  .....HGFFGH.....
  ....7GGFFGG7....
  ...HGFFEEFFGH...
  ....GFEEEEFG....
  ......GGGG......
  ................`,
  `
  ................
  ................
  ................
  ................
  ..7....77....7..
  ...7..7HH7..7...
  ...HH.7GG7.HH...
  ....HG.GG.GH....
  ..7.GGHGGHGG.7..
  ...HGFGFFGFGH...
  ..HGFFFEEFFFGH..
  ..GFFEEEEEEFFG..
  .HGFEEEEEEEEFGH.
  ..GGFFEEEEFFGG..
  ....GGGGGGGG....
  ................`,
  `
  ................
  .7............7.
  ...7...77...7...
  .......7H.......
  .H7..........7H.
  .7G..7.HG.7..G7.
  ..G...7GG7...G..
  ...G..HGGH..G...
  ..HGG.GFFG.GGH..
  .HGFGGF..FGGFGH.
  .GFF........FFG.
  HGF..........FGH
  HGF..........FGH
  .GGFF......FFGG.
  ...GGGGGGGGGG...
  ................`,
  `
  ................
  ................
  7..............7
  ................
  ................
  .......77.......
  H..7...HH...7..H
  ................
  .......GG.......
  ..7..........7..
  .HGG........GGH.
  HGF..........FGH
  GF............FG
  HGG..........GGH
  ..GGGG....GGGG..
  .....GGGGGG.....`,
  `
  ................
  ................
  ................
  ................
  ................
  ................
  ................
  ................
  7......HH......7
  ................
  ..HG........GH..
  HG............GH
  G..............G
  HG............GH
  ..GG........GG..
  ....G.GGGG.G....`,
]);

/** The edge of a flat circle on water. Its far side is lighter. */
function oval(p, cx, cy, rx, ry, light, dark, gap = 0) {
  const steps = Math.ceil(rx * 8);
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * TURN;
    if (gap && Math.cos(angle * 6) < gap * 2 - 1) continue;
    p.px(cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry, Math.sin(angle) < 0.1 ? light : dark);
  }
}
effect("ripple", [16, 8], 9, [
  (p) => oval(p, 7.5, 3.5, 2.6, 1, "7", "G"),
  (p) => oval(p, 7.5, 3.5, 4.8, 2, "H", "G"),
  (p) => { oval(p, 7.5, 3.5, 7, 3.2, "H", "F"); oval(p, 7.5, 3.5, 3, 1.2, "H", "G"); },
  (p) => { oval(p, 7.5, 3.5, 7.4, 3.5, "G", "F", 0.5); oval(p, 7.5, 3.5, 5, 2, "G", "F", 0.6); },
], { loop: true });

/** Thin pieces that fly away from the middle. */
function shards(p, step, count, colours, ink) {
  layer(p, ink, (t) => {
    for (let i = 0; i < count; i++) {
      const angle = (i / count + 0.06) * TURN, far = 2 + step * 1.7 + (i % 2);
      const x = 7.5 + Math.cos(angle) * far, y = 7.5 + Math.sin(angle) * far + step * step * 0.12;
      const long = Math.max(0, 2.6 - step * 0.6);
      t.line(x, y, x + Math.cos(angle) * long, y + Math.sin(angle) * long, colours[1], step < 2 ? 2 : 1);
      t.px(x, y, colours[0]).px(x + Math.cos(angle) * long, y + Math.sin(angle) * long, colours[2]);
    }
  });
}
effect("ice_shards", [16, 16], 4, [
  (p) => star(p, 7.5, 7.5, 7.4, 4.6, 3, "77HG", 6),
  ...[0, 1, 2, 3].map((step) => (p) => shards(p, step, 7, "7GF", step < 3 ? "D" : null)),
]);

effect("flame_puff", [16, 16], 4, [
  `
  ................
  ................
  ................
  ................
  ................
  .......j........
  ......jk........
  ......kok.......
  .....koqk.......
  .....kq7ok......
  .....koqok......
  ......kkk.......
  ................
  ................
  ................
  ................`,
  `
  ................
  ................
  ........j.......
  .......jk.......
  ...j...kkj......
  ...jk.jkokj.....
  ....kkkookk.j...
  ...jkoopqokkk...
  ...kkoqq7qokj...
  ...kopq77qok....
  ...kkoqqqpokj...
  ....kkoopokk....
  .....jkkkkj.....
  ................
  ................
  ................`,
  `
  ........j.......
  ..j......j......
  ..jj...jjk..j...
  ...k..jkkkj.jj..
  ...kkjkkokkjk...
  ..jkkkkoookkk...
  .jkkoooppookkj..
  .jkoopp..pookkj.
  .kkoop....pokkj.
  .jkoop....pook..
  ..kkoopp.poookj.
  ..jkkoooooookkj.
  ...jkkkkookkkj..
  .....jkkkkkj....
  .......jj.......
  ................`,
  `
  .....i....j.....
  ..i.......i..i..
  ...j...i........
  .i..j.....jj..i.
  ....jj...jk.....
  ..jjk......kj...
  .jkk........kj..
  .jk..........j..
  ..............j.
  .jk.........kj..
  .ijk.......kkj..
  ...jj.....kj....
  ....ijkk.jji....
  .......jji......
  ................
  ................`,
  `
  ....3......3....
  .3.....3.....3..
  ................
  ...3.....4......
  ................
  ..4..........3..
  ................
  .3............3.
  ................
  ................
  ..3..........4..
  ................
  ....4....3......
  ................
  ................
  ................`,
]);

/** Pieces of something that breaks: they fly up, turn and fall. */
function pieces(name, ink, art) {
  const bits = art.map((bit) => Image.parse(bit));
  effect(name, [24, 24], 4, [0, 1, 2, 3, 4].map((step) => (p) => layer(p, ink, (t) => {
    for (let i = 0; i < 7; i++) {
      if (step === 4 && i % 2) continue;
      const angle = (i / 7 + 0.04) * TURN, far = 3 + step * 2.3;
      const bit = bits[(i + step) % bits.length];
      const x = 12 + Math.cos(angle) * far, y = 13 + Math.sin(angle) * far * 0.8 - 4 * Math.sin(((step + 0.6) / 4.6) * Math.PI);
      t.paste(i % 2 ? bit.flipX() : bit, Math.round(x - bit.w / 2), Math.round(y - bit.h / 2));
    }
  })));
}
pieces("debris", "a", ["fe\ned\n.d", "fed\ndc.", ".e\ned"]);
pieces("debris_stone", "0", ["65\n54\n.4", "654\n43.", ".5\n54"]);
pieces("debris_ice", "D", ["7H\nHG\n.F", "7HG\nGF.", ".H\nHF"]);
pieces("leaves", "r", ["wv.\n.vu", ".w\nvv\nu.", "wvu"]);

// Wind over a tile. h blows to the right and v blows down. Turn them for the other sides.
const gust = (step) => {
  const p = new Painter(16, 16);
  [[2, 9, 0], [6, 12, 7], [10, 8, 3], [13, 11, 11]].forEach(([y, long, start], i) => {
    for (let k = 0; k < long; k++) p.px((start + k + step * 4) % 16, y, k > long - 4 ? "7" : k > 2 ? (i % 2 ? "H" : "6") : "G");
  });
  return p.image;
};
defineSprite("gust", {
  size: [16, 16],
  frames: Object.fromEntries([0, 1, 2, 3].flatMap((step) => [[`h${step}`, (p) => p.paste(gust(step), 0, 0)], [`v${step}`, (p) => {
    const image = gust(step);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(y, x, image.get(x, y));
  }]])),
  anims: { h: { frames: ["h0", "h1", "h2", "h3"], rate: 4 }, v: { frames: ["v0", "v1", "v2", "v3"], rate: 4 } },
});

/** Rings of sound around somebody who shouts. */
effect("ring_shout", [40, 40], 4, [6, 10, 14, 17.5, 19.6].map((r, i) => (p) => {
  layer(p, i < 3 ? "m" : null, (t) => {
    ring(t, 19.5, 19.5, r, i < 3 ? 3 : 1.6, i < 3 ? "o" : "p", i > 3 ? 0.55 : 0);
    if (i < 3) ring(t, 19.5, 19.5, r - 0.6, 1.4, i < 2 ? "7" : "q");
  });
  if (i > 0) ring(p, 19.5, 19.5, r - 5, 1.1, "p", i > 2 ? 0.45 : 0.75, 1);
}));

// A column of light, for Homecoming and warps.
effect("teleport", [24, 32], 4, [2, 5, 9, 8, 4, 1].map((half, i) => (p) => {
  const top = [18, 8, 0, 0, 0, 0][i], bottom = [30, 30, 30, 30, 26, 14][i];
  for (let y = top; y <= bottom; y++) {
    const round = y > bottom - 3 ? bottom - y : 3;
    const wide = Math.max(0.5, half - (3 - round));
    for (let x = Math.ceil(11.5 - wide); x <= 11.5 + wide; x++) {
      const d = Math.abs(x - 11.5) / (half + 0.5);
      // The light has bands that go up, one step in each frame.
      const band = (y + i * 3 + Math.round(d * 3)) % 7 < 2;
      p.px(x, y, d > 0.82 ? "F" : d > 0.55 ? (band ? "H" : "G") : d > 0.25 ? (band ? "7" : "H") : "7");
    }
  }
  if (i > 0 && i < 5) {
    const y = [0, 24, 18, 11, 5][i];
    for (let x = 0; x < 24; x++) {
      const dy = Math.sqrt(Math.max(0, 1 - ((x - 11.5) / 11.5) ** 2)) * 3;
      p.px(x, y + dy, "q").px(x, y + dy + 1, "p");
      if (Math.abs(x - 11.5) > half) p.px(x, y - dy, "p");
    }
  }
  const lights = [[3, 27], [20, 22], [5, 14], [19, 9], [2, 6], [21, 29]];
  lights.forEach(([x, y], n) => {
    const at = y - i * 4 + 4;
    if (at > 0 && i > 0) p.px(x, at, n % 2 ? "A" : "q").px(x, at + 1, n % 2 ? "z" : "p");
  });
}));

effect("glint", [8, 8], 4, [
  `
  ........
  ........
  ........
  ...77...
  ...77...
  ........
  ........
  ........`,
  `
  ........
  ...7....
  ...7....
  .77777..
  ..77777.
  ....7...
  ....7...
  ........`,
  `
  ...q....
  ...7....
  ..q7q...
  q77777..
  ..77777q
  ...q7q..
  ....7...
  ....q...`,
  `
  ........
  ...q....
  ........
  .q.7....
  ....7.q.
  ........
  ....q...
  ........`,
]);

// ---------------------------------------------------------------- signs over heads

const Z = `
  xxxxx
  ...x.
  ..x..
  .x...
  xxxxx`;
const SMALL_Z = `
  xxxx
  ..x.
  .x..
  xxxx`;
const zzz = (spots) => (p) => layer(p, "C", (t) => {
  for (const [x, y, big, colour] of spots) t.text((big ? Z : SMALL_Z).replaceAll("x", colour), x, y);
});
effect("zzz", [12, 12], 18, [
  zzz([[1, 7, false, "G"]]),
  zzz([[2, 5, true, "H"]]),
  zzz([[1, 7, false, "F"], [6, 1, true, "7"]]),
], { loop: true });

const turningStars = (step) => (p) => {
  const stars = [0, 1, 2].map((i) => ((i + step / 4) / 3) * TURN).map((angle) => [7.5 + Math.cos(angle) * 5.4, 3.5 + Math.sin(angle) * 2, Math.sin(angle)]);
  stars.sort((a, b) => a[2] - b[2]).forEach(([x, y, near]) => {
    layer(p, "m", (t) => t.text(near > -0.3 ? `
      .q.
      q7p
      .p.` : `
      ...
      .p.
      ...`, Math.round(x) - 1, Math.round(y) - 1));
  });
};
effect("stars_stun", [16, 8], 6, [0, 1, 2, 3].map(turningStars), { loop: true });

/** A sign that jumps up once and then stays. */
function headSign(name, size, ink, art) {
  defineSprite(name, {
    size,
    frames: { idle: outlined(ink, art), pop0: outlined(ink, art, 1, 3), pop1: outlined(ink, art, 1, 0) },
    anims: { pop: { frames: ["pop0", "pop1", "idle"], rate: 4, loop: false } },
  });
}
headSign("exclaim", [8, 12], "h", `
  .77ll.
  .7lkk.
  .lkkj.
  .lkkj.
  .lkkj.
  ..kj..
  ......
  ..lk..
  ..kj..`);
headSign("question", [8, 12], "C", `
  .7HGG.
  7GFFFF
  GF..FE
  ....FE
  ..GFE.
  ..FE..
  ......
  ..GF..
  ..FE..`);
defineSprite("ellipsis", {
  size: [16, 12],
  frames: Object.fromEntries([1, 2, 3].map((count) => [`f${count - 1}`, (p) => {
    p.rect(1, 1, 14, 7, "7").px(1, 1, ".").px(14, 1, ".").px(1, 7, ".").px(14, 7, ".").rect(2, 7, 12, 1, "6");
    p.text(`
      776
      76.
      6..`, 4, 7).outline("2");
    for (let i = 0; i < count; i++) p.rect(3 + i * 4, 4, 2, 2, "3");
  }])),
  anims: { idle: { frames: ["f0", "f1", "f2"], rate: 14 } },
});

const HEART = `
  .ll..kk.
  l7lkkkkj
  llkkkkkj
  lkkkkkjj
  .kkkkjj.
  ..kkjj..
  ...jj...`;
effect("heart_pop", [12, 14], 6, [
  (p) => layer(p, "h", (t) => t.text(`
    l.k
    lkj
    .j.`, 4, 9)),
  (p) => layer(p, "h", (t) => t.text(HEART, 2, 5)),
  (p) => layer(p, "h", (t) => t.text(HEART, 2, 3)),
  (p) => layer(p, "h", (t) => t.text(HEART, 2, 1)),
  (p) => p.px(2, 2, "l").px(9, 2, "k").px(1, 5, "l").px(10, 5, "k").px(4, 8, "k").px(7, 8, "j").px(5, 0, "l"),
]);

const musicNote = (ink, from, art) => (p) => layer(p, ink, (t) => t.text(art, 1, 1)).swap("nopq", from);
defineSprite("music_note", {
  size: [8, 10],
  frames: {
    a: musicNote("0", "nopq", `
      ..qq..
      ..pqp.
      ..p.po
      ..p.po
      ..p..o
      .qp...
      q7po..
      .oo...`),
    b: musicNote("0", "yzAB", `
      .qqqpp
      .pppoo
      .p...o
      .p...o
      .p...o
      qp..qo
      po..po
      ......`),
    c: musicNote("0", "NOPQ", `
      ..qqp.
      ..p.po
      ..qp.o
      ..p.po
      ..p..o
      .qp...
      q7po..
      .oo...`),
    d: musicNote("0", "DEFG", `
      ...qq.
      ...pp.
      ...p..
      ...p..
      ...p..
      .qqp..
      q7po..
      .oo...`),
  },
});

const AIM = `
  FFF.
  F...
  F...
  ....`;
defineSprite("crosshair", {
  size: [16, 16],
  frames: Object.fromEntries([0, 1].map((step) => [`f${step}`, (p) => {
    layer(p, "C", (t) => {
      const corner = Image.parse(AIM.replaceAll("F", step ? "H" : "F"));
      const near = 1 + step, far = 11 - step;
      t.paste(corner, near, near).paste(corner.flipX(), far, near).paste(corner.flipY(), near, far).paste(corner.flipX().flipY(), far, far);
      t.rect(7, 7, 2, 2, "7");
    });
  }])),
  anims: { idle: { frames: ["f0", "f1"], rate: 12 } },
});

// ---------------------------------------------------------------- shots. The middle is the anchor

function shot(name, size, rate, frames) {
  effect(name, [size, size], rate, frames, { loop: true, anchor: [size / 2, size / 2] });
}

shot("shot_seed", 8, 5, [
  outlined("a", `
    ..gf..
    .gfed.
    .fedd.
    .eddc.
    ..dc..`, 1, 1),
  outlined("a", `
    ......
    .gfed.
    gfeddc
    .eddc.
    ......`, 1, 1),
]);

shot("shot_snow", 10, 6, [
  outlined("E", `
    ..777H..
    .7777HG.
    77777HHG
    77H777HG
    777777HG
    H77HHHGG
    .HHHGGF.
    ..GGGF..`),
  outlined("E", `
    ..777H..
    .777H7G.
    7777777G
    777777HG
    H7777HHG
    HH777HGG
    .H7HHGF.
    ..GGGF..`),
]);

shot("shot_fire", 12, 4, [
  outlined("h", `
    ....k.j...
    .k..kkk...
    .kkkookk.j
    .kkoopokk.
    kkopqqpok.
    .kopq7qokk
    .kkpqqpok.
    jkkoppokk.
    ..kkookkj.
    ...jkkj...`),
  outlined("h", `
    .j..k.....
    ..kkkk.k..
    .kkoookkk.
    jkopppook.
    .koq7qpokk
    kkoqq7pok.
    .kopqqpok.
    .kkooookkj
    ..kkkkkk..
    ...j.k....`),
  outlined("h", `
    ...j...k..
    .j.kkkkk..
    ..kkoookk.
    .kopppookj
    kkoqqqpok.
    .kopq77okk
    jkkoqqpok.
    .kkoppookk
    ..kkkkkk..
    ....kj.j..`),
]);

const NEEDLE_UP = `
  ..7..
  ..7..
  .7wv.
  .wvu.
  .wvu.
  .wvu.
  ..u..
  .....`;
const NEEDLE_DIAGONAL = `
  .....77
  ...wv77
  ..wvvu.
  .wvvu..
  .vvu...
  t.u....
  .t.....`;
defineSprite("shot_needle", {
  size: [10, 10],
  anchor: [5, 5],
  frames: {
    n: outlined("r", NEEDLE_UP, 2, 1),
    s: { flipY: "n" },
    w: (p) => {
      const up = Image.parse(NEEDLE_UP);
      const side = new Image(up.h, up.w);
      for (let y = 0; y < up.h; y++) for (let x = 0; x < up.w; x++) side.set(y, x, up.get(x, y));
      layer(p, "r", (t) => t.paste(side, 1, 2));
    },
    e: { flip: "w" },
    ne: outlined("r", NEEDLE_DIAGONAL, 1, 1),
    nw: { flip: "ne" },
    se: { flipY: "ne" },
    sw: { flip: "se" },
  },
});

// The notes of the Quiet have lost their colour.
shot("shot_note", 10, 6, [
  outlined("I", `
    ....MM..
    ....LML.
    ....L.LK
    ....L..K
    ....L..K
    .MML....
    M7LK....
    .KKJ....`),
  outlined("I", `
    ....MM..
    ....LML.
    ....L.LK
    ....L.K.
    .MMLL.K.
    M7LKL...
    LLKKJ...
    .KJJ....`),
]);

shot("shot_spit", 10, 6, [
  outlined("r", `
    ...wv...
    ..wwvv..
    .w7wvvu.
    .wwvvvu.
    vwvvvuut
    .vvvvuu.
    ..uuut..
    ........`),
  outlined("r", `
    ........
    ..wwvv..
    .w7wvvu.
    wwwvvvuu
    wvvvvvut
    .vvvuuu.
    ..vuut..
    ...ut...`),
]);

shot("shot_bubble", 12, 10, [
  outlined("E", `
    ...HHHG...
    .HH....FG.
    .H.77...F.
    H.77.....F
    H.7......F
    G.......HF
    G......H.F
    .G....HH..
    .FG..HH.F.
    ...FFFF...`),
  outlined("E", `
    ..HHHHHG..
    .H......F.
    H..77....F
    H.7......F
    H........F
    G.......HF
    G......H.F
    .F....H.F.
    ..FFFFFF..
    ..........`),
]);

shot("shot_ice", 10, 5, [
  outlined("D", `
    ...7H...
    ...7HG..
    .7.7HG.F
    ..7HGGF.
    ..HGGFF.
    .H.GFE.E
    ...GFE..
    ....E...`),
  outlined("D", `
    .7...HG.
    .77.HGF.
    ..77HG..
    ...7GF..
    ..HGGFF.
    .HGF.FFE
    .GF...E.
    ........`),
]);

const ROCK = `
  ..6554..
  .665544.
  66555443
  65545443
  55444433
  55434332
  .443332.
  ..3322..`;
shot("shot_rock", 10, 5, [
  outlined("0", ROCK),
  outlined("0", `
    ..5665..
    .566544.
    56655443
    55544433
    54454432
    44443332
    .433322.
    ..3322..`),
]);

// ---------------------------------------------------------------- things to pick up

/** A picture as it looks when it has turned around its middle. factor is its width, from -1 to 1. */
function turnedArt(art, factor) {
  const image = Image.parse(art);
  const out = new Image(image.w, image.h);
  const half = image.w / 2;
  const wide = Math.max(1, half * Math.abs(factor));
  for (let y = 0; y < image.h; y++) {
    for (let x = 0; x < image.w; x++) {
      const from = (x + 0.5 - half) / wide;
      if (Math.abs(from) <= 1) out.set(x, y, image.get(Math.floor(half + from * half * Math.sign(factor) * 0.999), y));
    }
  }
  return out;
}

function pickupNote(name, ink, front, side) {
  effect(name, [10, 12], 8, [
    outlined(ink, front),
    (p) => layer(p, ink, (t) => t.paste(turnedArt(front, 0.72), 1, 1)),
    outlined(ink, side),
    (p) => layer(p, ink, (t) => t.paste(turnedArt(front, -0.72), 1, 1)),
  ], { loop: true });
}

pickupNote("pickup_note1", "r", `
  ...ww...
  ...wvv..
  ...wvvu.
  ...wv.uu
  ...wv..u
  ...wv..u
  .wwwv...
  w7wvu...
  wwvvu...
  .uuu....`, `
  ...wv...
  ...wv...
  ...wv...
  ...wv...
  ...wv...
  ...wv...
  ...wv...
  ...7v...
  ...wu...
  ...vu...`);
pickupNote("pickup_note5", "C", `
  .GGGFFFE
  .GFFFFEE
  .GF...FE
  .GF...FE
  .GF...FE
  .GF...FE
  GGF.GGFE
  G7F.G7FE
  FFE.FFEE
  .E...E..`, `
  ...GF...
  ...GF...
  ...GF...
  ...GF...
  ...GF...
  ...GF...
  ...GF...
  ...7F...
  ...GE...
  ...FE...`);
pickupNote("pickup_note20", "h", `
  .77lkkkj
  .lkkkkjj
  .lk...kj
  .lkkkkjj
  .lk...kj
  .lk...kj
  llk.llkj
  l7k.l7kj
  kkj.kkjj
  .j...j..`, `
  ...7k...
  ...lk...
  ...lk...
  ...lk...
  ...lk...
  ...lk...
  ...lk...
  ...7k...
  ...lj...
  ...kj...`);

effect("pickup_heart", [10, 9], 14, [
  outlined("h", HEART),
  outlined("h", `
    .77..lk.
    777lkkkk
    77lkkkkk
    llkkkkkj
    .lkkkkj.
    ..kkkj..
    ...kj...`),
], { loop: true });

effect("pickup_drum", [10, 10], 14, [
  outlined("a", `
    ..qqqp..
    qg777gfo
    og77ggfn
    lqoooonj
    k7jjjj7i
    kj7jj7ji
    qjj77jin
    .oponnn.`),
  outlined("a", `
    ..777q..
    7777777p
    qg7777fo
    lqpppooj
    k7kjjj7i
    kj7jj7ji
    qjj77jin
    .oponnn.`),
], { loop: true });

effect("pickup_key", [10, 14], 10, [
  outlined("1", `
    ..7655..
    .76..54.
    .7....4.
    .76..54.
    ..7655..
    ...65...
    ...65...
    ...65...
    ...7655.
    ...65.4.
    ...7655.
    ...55...`),
  outlined("1", `
    ..7765..
    .77..55.
    .7....5.
    .76..54.
    ..7655..
    ...75...
    ...75...
    ...75...
    ...7755.
    ...75.4.
    ...7755.
    ...65...`),
], { loop: true });

const PIECE = `
  .qpp....ppo.
  qplkp..p22oo
  pl7kkpp2222o
  pllkkk32222o
  pkkkkk32222o
  pjjjjj32222o
  .p33333222o.
  ..p222222o..
  ...p2222o...
  ....p22o....
  .....oo.....`;
/** A heart piece with a line of light that runs over it. */
const shiningPiece = (light) => (p) => {
  layer(p, "a", (t) => {
    t.text(PIECE, 1, 2);
    for (let y = 0; y < 14; y++) {
      for (let x = 0; x < 14; x++) if (t.image.get(x, y) && (x + y === light || x + y === light + 1)) t.px(x, y, x + y === light ? "7" : "q");
    }
  });
  if (light > 20) p.text(".7.\n777\n.7.", 0, 0);
};
effect("pickup_heart_piece", [14, 14], 9, [5, 10, 15, 30].map(shiningPiece), { loop: true });

// ---------------------------------------------------------------- freed critters, running to the left

function critter(name, ink, rate, frames) {
  effect(name, [12, 10], rate, frames.map((art) => outlined(ink, art)), { loop: true, anim: "move" });
}

critter("critter_mouse", "1", 5, [
  `
  ...66...Q.
  ..6QQ5...Q
  ..6QQ555.Q
  .66555554Q
  606555544.
  P66655544.
  ..T...T...
  .T.....T..`,
  `
  ...66.....
  ..6QQ5..QQ
  ..6QQ555Q.
  .66555554.
  606555544.
  P66655544.
  ...T.T....
  ...TT.....`,
]);
critter("critter_bird", "C", 5, [
  `
  .....GG...
  ....GFF...
  .FFF.FFE..
  F0FFFFEE.E
  pFFFFFFEEE
  oQQFFFEE.E
  ..77FFE...
  ....77....`,
  `
  ..........
  .FFF......
  F0FFFFFE.E
  pFFGGGGFEE
  oQQFFGGGGE
  ..77FFFFE.
  ....77....
  ..........`,
  `
  ..........
  .FFF......
  F0FFFFFE.E
  pFFFFFFEEE
  oQQFGGFE.E
  ..77GGF...
  ....GF....
  ....F.....`,
  `
  ..........
  .FFF......
  F0FFFFFE.E
  pFFGGGGFEE
  oQQFFGGGGE
  ..77FFFFE.
  ....77....
  ..........`,
]);
critter("critter_frog", "r", 7, [
  `
  ..ww......
  .w0wv.....
  .wwwwvvu..
  wwwvvvvvu.
  kwvvvvvuuu
  .wwvvvuuuu
  ..wwvuuvu.
  .vv.v.vvv.`,
  `
  ..ww......
  .w0wvv....
  wwwwvvvu..
  kwvvvvvvu.
  .wwvvvvuuu
  .ww.vvu.uu
  .v...uu..u
  ......uu..`,
  `
  ..........
  ..ww......
  .w0wvvvv..
  wwwwvvvvuu
  kwvvvvvu.u
  .wwvvvu..u
  vv.....uu.
  ..........`,
]);
critter("critter_bug", "0", 5, [
  `
  3..3......
  .3.3.lkk..
  ..33lkk0k.
  .333kkkkkj
  37330kk0kj
  3333kkkkjj
  .3.3.jj.3.
  3..3..3..3`,
  `
  .3..3.....
  .3.3.lkk..
  ..33lkk0k.
  .333kkkkkj
  37330kk0kj
  3333kkkkjj
  ..3.3jj3..
  ..3..3.3..`,
]);
critter("critter_fish", "b", 6, [
  `
  ...pp.....
  ..ppppo..o
  .pppoppooo
  p0poppooo.
  kppppoooo.
  .77ppoo.oo
  ..777o...o
  ..........`,
  `
  ...pp...o.
  ..ppppo.oo
  .pppoppooo
  p0poppooo.
  kppppooo..
  .77ppoo...
  ..777o....
  ..........`,
  `
  ...pp.....
  ..ppppo...
  .pppoppo..
  p0poppooo.
  kppppooooo
  .77ppoo.oo
  ..777o..o.
  ..........`,
]);
