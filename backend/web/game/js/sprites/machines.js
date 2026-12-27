// The machines of the dungeons: large gears, blocks that follow the beat, fans, lamps with a
// beam of light, stones that sing, balls on chains, floors that crumble and bouncy mushrooms.

import { defineSprite, defineRecolour } from "../gfx/sprite.js";
import { Image, Painter } from "../gfx/image.js";

const TURN = Math.PI * 2;

/** Paint something in its own layer with an outline, and put it on the picture. */
function layer(p, ink, paint) {
  const top = new Painter(p.w, p.h);
  paint(top);
  if (ink) top.outline(ink);
  return p.paste(top.image, 0, 0);
}

/** Frames with numbers at the end of their name: series("lit", 4, make) gives lit0 to lit3. */
function series(name, count, make) {
  return Object.fromEntries(Array.from({ length: count }, (_, i) => [`${name}${i}`, make(i)]));
}
const names = (name, count) => Array.from({ length: count }, (_, i) => `${name}${i}`);

/** Swap rows and columns. The light still comes from the top left. */
function transpose(image) {
  const out = new Image(image.h, image.w);
  for (let y = 0; y < image.h; y++) for (let x = 0; x < image.w; x++) out.set(y, x, image.get(x, y));
  return out;
}

/** Whether a point is close to the line between two others. */
function onLine(x, y, x0, y0, x1, y1, width) {
  const long = Math.hypot(x1 - x0, y1 - y0) || 1;
  const along = ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / long;
  const across = Math.abs((x - x0) * (y1 - y0) - (y - y0) * (x1 - x0)) / long;
  return along >= 0 && along <= long && across <= width;
}

// ---------------------------------------------------------------- the gear on the floor

export const FLOOR_GEAR_STEPS = 16; // frames of a quarter of a turn
const PLATE = "2cdef"; // from the shade to the light

/** A flat gear seen from above, to stand on. Teeth come in groups of four, so a quarter of a turn looks like a whole one. */
const floorGear = (size, teeth) => (step) => (p) => {
  const c = size / 2 - 0.5, r = size / 2 - 1.6;
  const turn = (step / FLOOR_GEAR_STEPS) * (TURN / 4);
  layer(p, "a", (t) => {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x - c, dy = y - c, d = Math.hypot(dx, dy);
        const angle = Math.atan2(dy, dx) - turn;
        if (d > (Math.cos(angle * teeth) > -0.15 ? r : r - 3)) continue;
        const light = -(dx + dy) / (d || 1);
        let level = 2;
        if (d > r - 4.5) level = light > 0.5 ? 4 : light > -0.6 ? 3 : 1; // its rim
        else if (d > r - 5.7) level = light > 0.2 ? 1 : 3;
        else {
          // Bent arms, with darker plates between them.
          const arm = Math.abs(Math.sin((angle + d * 0.03) * 2)) * d;
          level = arm < 2.4 ? 3 : arm < 3.4 ? 1 : 2;
          if (level === 2 && (x + y) % 4 === 0 && (x - y) % 4 === 0) level = 1;
        }
        if (d < 5.2) level = d > 4.2 ? 1 : light > 0 ? 4 : 3;
        if (d < 1.8) level = 0;
        t.px(x, y, PLATE[level]);
      }
    }
    // Four bolts show how it turns.
    for (let i = 0; i < 4; i++) {
      const a = turn + (i + 0.5) * (TURN / 4), far = r * 0.56;
      const x = c + Math.cos(a) * far, y = c + Math.sin(a) * far;
      t.px(x, y, "g").px(x + 1, y, "b").px(x, y + 1, "b");
    }
  });
};
for (const [tiles, teeth] of [[2, 12], [3, 16], [4, 20]]) {
  const size = tiles * 16;
  defineSprite(`gear_floor_${tiles}`, { size: [size, size], anchor: [size / 2, size / 2], frames: series("turn", FLOOR_GEAR_STEPS, floorGear(size, teeth)) });
}

// ---------------------------------------------------------------- blocks of the beat

export const BEAT_COLOURS = { red: "hijkl", blue: "CDEFG", green: "rstuv", yellow: "mnopq", purple: "IJKLM" };

const NOTE = `
  ...xx.
  ...x.x
  ...x..
  .xxx..
  .xxx..`;

const beatUp = ([a, b, c, d, e]) => (p) => {
  p.rect(0, 0, 16, 20, a).rect(1, 1, 14, 11, c).rect(1, 1, 14, 1, e).rect(1, 1, 1, 11, d).rect(14, 2, 1, 10, b);
  p.rect(1, 13, 14, 6, b).rect(1, 13, 14, 1, c).rect(1, 18, 14, 1, a);
  p.frame(3, 3, 10, 7, b).rect(4, 4, 8, 5, d);
  p.text(NOTE.replaceAll("x", "7"), 5, 4);
  for (const x of [3, 6, 9, 12]) p.rect(x, 15, 1, 3, a);
};
const beatDown = ([a, b, c]) => (p) => {
  p.rect(0, 4, 16, 16, a).rect(1, 5, 14, 14, b).rect(2, 6, 12, 12, a).rect(3, 7, 10, 10, "1");
  p.px(3, 7, c).px(12, 7, c).px(3, 16, c).px(12, 16, c);
  p.text(NOTE.replaceAll("x", b), 5, 9);
};
const beatSoon = ([a, b, c, d, e]) => (p) => {
  beatDown([a, b, c])(p);
  p.frame(1, 5, 14, 14, e).frame(2, 6, 12, 12, d).text(NOTE.replaceAll("x", e), 5, 9);
};
// The same as a floor, which is only there on its beats.
const floorUp = ([a, b, c, d, e]) => (p) => {
  p.rect(0, 4, 16, 16, a).rect(1, 5, 14, 12, c).rect(1, 5, 14, 1, e).rect(1, 5, 1, 12, d).rect(14, 6, 1, 11, b).rect(1, 17, 14, 2, b);
  p.frame(3, 7, 10, 8, b).text(NOTE.replaceAll("x", e), 5, 8);
};
const corners = (colour) => (p) => {
  for (const [x, y, dx, dy] of [[1, 5, 1, 1], [14, 5, -1, 1], [1, 18, 1, -1], [14, 18, -1, -1]]) for (let i = 0; i < 4; i++) p.px(x + dx * i, y, colour).px(x, y + dy * i, colour);
};
for (const [colour, ramp] of Object.entries(BEAT_COLOURS)) {
  defineSprite(`beat_block_${colour}`, { size: [16, 20], frames: { up: beatUp(ramp), down: beatDown(ramp), soon: beatSoon(ramp) } });
  defineSprite(`beat_floor_${colour}`, { size: [16, 20], frames: { up: floorUp(ramp), down: corners(ramp[2]), soon: (p) => { corners(ramp[4])(p); p.frame(4, 8, 8, 8, ramp[3]); } } });
}

// ---------------------------------------------------------------- a hammer out of a wall

const ramHead = (p) => layer(p, "0", (t) => {
  // Its flat face looks to the right.
  t.rect(2, 3, 3, 10, "n").rect(2, 3, 1, 10, "p").rect(4, 3, 1, 10, "m");
  t.rect(5, 1, 9, 14, "4").rect(5, 1, 9, 1, "7").rect(5, 2, 1, 12, "6").rect(5, 14, 9, 1, "2").rect(13, 1, 1, 14, "3");
  for (let y = 3; y < 13; y++) for (let x = 7; x < 12; x++) t.px(x, y, (x + y) % 6 < 3 ? "p" : "1");
});
const ramBase = (p) => layer(p, "0", (t) => {
  t.rect(1, 1, 11, 14, "3").rect(1, 1, 11, 1, "6").rect(1, 1, 1, 14, "5").rect(1, 14, 11, 1, "2");
  t.rect(12, 3, 3, 10, "4").rect(12, 3, 3, 1, "7").rect(12, 12, 3, 1, "2");
  for (const [x, y] of [[3, 3], [9, 3], [3, 12], [9, 12]]) t.px(x, y, "6").px(x + 1, y + 1, "1");
  t.rect(4, 6, 5, 4, "n").rect(4, 6, 5, 1, "p").rect(4, 9, 5, 1, "m");
});
const turnedTo = (paint) => ({
  e: paint,
  w: { flip: "e" },
  s: (p) => {
    const t = new Painter(16, 16);
    paint(t);
    p.paste(transpose(t.image), 0, 0);
  },
  n: { flipY: "s" },
});
defineSprite("ram_head", { size: [16, 16], anchor: [8, 8], frames: turnedTo(ramHead) });
defineSprite("ram_base", { size: [16, 16], anchor: [8, 8], frames: turnedTo(ramBase) });

// ---------------------------------------------------------------- wind

/** Bellows from above, with their nozzle to the south. wide is how full they are. */
const bellowsDown = (wide) => (p) => layer(p, "a", (t) => {
  const c = 8;
  t.poly([[c - wide, 3], [c + wide, 3], [c + 2, 15], [c - 2, 15]], "j");
  for (let i = -1; i <= 1; i++) t.line(c + i * wide * 0.55, 3, c + i, 14, "i").line(c + i * wide * 0.55 + 1, 3, c + i + 1, 14, "k");
  t.line(c - wide, 3, c - 2, 15, "f").line(c + wide - 1, 3, c + 1, 15, "c");
  t.rect(c - wide, 1, wide * 2, 3, "d").rect(c - wide, 1, wide * 2, 1, "g").rect(c - wide, 3, wide * 2, 1, "b");
  t.rect(c - 2, 15, 4, 4, "4").rect(c - 2, 15, 1, 4, "6").rect(c + 1, 15, 1, 4, "2");
  t.ball(c - 0.5, 1.5, 1.5, 1.5, "nopq");
});
defineSprite("bellows_s", { size: [16, 20], frames: { open: bellowsDown(7), half: bellowsDown(5.5), shut: bellowsDown(4) } });
const upsideDown = (paint) => (p) => {
  const t = new Painter(p.w, p.h);
  paint(t);
  p.paste(t.image.flipY(), 0, 0);
};
defineSprite("bellows_n", { size: [16, 20], frames: { open: upsideDown(bellowsDown(7)), half: upsideDown(bellowsDown(5.5)), shut: upsideDown(bellowsDown(4)) } });

/** A fan in a brass ring that looks at us. step turns its four blades. */
const fanFront = (step, back) => (p) => {
  layer(p, "a", (t) => {
    t.rect(3, 17, 10, 2, "n").rect(3, 17, 10, 1, "p").rect(6, 14, 4, 4, "o");
    t.ellipse(7.5, 8.5, 7, 7, "n").ellipse(7, 8, 6.6, 6.6, "p").ellipse(7.5, 8.5, 5.6, 5.6, back ? "b" : "1");
    for (let y = 3; y < 15; y++) {
      for (let x = 2; x < 14; x++) {
        const dx = x - 7.5, dy = y - 8.5, d = Math.hypot(dx, dy);
        if (d > 5.4) continue;
        const angle = Math.atan2(dy, dx) - (step / 4) * (TURN / 4) - d * 0.09;
        const blade = Math.cos(angle * 4);
        if (blade > 0.05) t.px(x, y, back ? (blade > 0.6 ? "c" : "a") : blade > 0.75 ? "7" : blade > 0.4 ? "6" : "4");
      }
    }
    t.ellipse(7.5, 8.5, 1.4, 1.4, "o").px(7, 8, "q");
    if (back) for (const x of [4, 7, 10]) t.rect(x, 3, 1, 11, "n");
  });
};
/** The same from its side, blowing to the right. */
const fanSide = (step) => (p) => layer(p, "a", (t) => {
  t.rect(3, 17, 10, 2, "n").rect(3, 17, 10, 1, "p").rect(6, 13, 3, 4, "o");
  t.rect(2, 6, 5, 5, "o").rect(2, 6, 5, 1, "q").rect(2, 10, 5, 1, "m").rect(1, 7, 1, 3, "n");
  t.ellipse(9, 8.5, 3.4, 7, "n").ellipse(8.4, 8.2, 3, 6.6, "p").ellipse(9.8, 8.5, 2.2, 5.6, "1");
  const reach = [5, 4, 1.5, 4][step];
  t.line(10, 8.5 - reach, 10, 8.5 + reach, "6").line(11, 8.5 - reach * 0.6, 11, 8.5 + reach * 0.4, "4");
  if (step % 2) t.line(9, 6, 11, 11, "7");
  t.px(11, 8, "q").px(11, 9, "o");
});
defineSprite("fan", {
  size: [16, 20],
  frames: {
    ...series("s", 4, (step) => fanFront(step)), ...series("n", 4, (step) => fanFront(step, true)), ...series("e", 4, fanSide),
    ...Object.fromEntries([0, 1, 2, 3].map((step) => [`w${step}`, { flip: `e${step}` }])),
  },
  anims: { s: { frames: names("s", 4), rate: 3 }, n: { frames: names("n", 4), rate: 3 }, e: { frames: names("e", 4), rate: 3 }, w: { frames: names("w", 4), rate: 3 } },
});

// ---------------------------------------------------------------- light

/** A lamp with a lens. dir is where its light goes. */
const lamp = (dir, on) => (p) => {
  layer(p, "0", (t) => {
    t.ellipse(7.5, 20.5, 6, 2.4, "n").ellipse(7.5, 19.8, 6, 2.2, "p").ellipse(7, 19.4, 4.6, 1.4, "q");
    t.rect(6, 14, 4, 5, "o").rect(6, 14, 1, 5, "q").rect(9, 14, 1, 5, "m");
  });
  layer(p, "0", (t) => {
    const glass = on ? "opq77" : "23456";
    t.ball(7.5, 9, 6, 6, "mnopq");
    t.rect(5, 1, 5, 2, "n").rect(5, 1, 4, 1, "p").rect(7, 0, 1, 1, "q");
    if (dir === "e") t.ball(11, 9, 2.6, 4.4, glass);
    if (dir === "s") t.ball(7.5, 10.5, 4.2, 3.8, glass);
    if (dir === "n") t.ball(7.5, 4.5, 4, 1.8, glass).line(3, 9, 12, 9, "n").px(5, 11, "m").px(7, 11, "m").px(9, 11, "m");
  });
};
defineSprite("beam_lamp", {
  size: [16, 24],
  frames: {
    e_off: lamp("e"), s_off: lamp("s"), n_off: lamp("n"), w_off: { flip: "e_off" },
    e_on: lamp("e", true), s_on: lamp("s", true), n_on: lamp("n", true), w_on: { flip: "e_on" },
  },
});

/** A crystal flower that waits for light. */
const target = (state) => (p) => {
  const on = state > 0;
  layer(p, "0", (t) => {
    t.ellipse(7.5, 20.4, 6, 2.6, "3").ellipse(7.5, 19.6, 6, 2.4, "5").ellipse(7, 19.2, 4.6, 1.6, "6");
    t.rect(6, 14, 4, 5, "4").rect(6, 14, 1, 5, "6").rect(9, 14, 1, 5, "2");
    for (const [x, y] of on ? [[1, 9], [14, 9], [3, 14], [12, 14]] : [[3, 11], [12, 11], [4, 14], [11, 14]]) t.line(7.5, 15, x, y, "o", 3).px(x, y, "q").px(x, y + 1, "p");
  });
  layer(p, on ? "n" : "0", (t) => {
    const ramp = on ? (state === 1 ? "opq77" : "pq777") : "xyzAB";
    t.poly([[8, 1], [13, 7], [8, 15], [3, 7]], ramp[2]);
    t.poly([[8, 1], [8, 15], [3, 7]], ramp[3]).poly([[8, 1], [8, 7], [3, 7]], ramp[4]).poly([[8, 7], [13, 7], [8, 15]], ramp[1]);
    t.line(4, 7, 12, 7, ramp[4]).px(6, 4, "7").px(6, 5, "7");
  });
  if (on) for (const [x, y] of state === 1 ? [[1, 3], [14, 4], [2, 14]] : [[0, 5], [15, 2], [13, 13]]) p.px(x, y, "q");
};
defineSprite("beam_target", { size: [16, 24], frames: { off: target(0), on0: target(1), on1: target(2) }, anims: { on: { frames: ["on0", "on1"], rate: 10 } } });

// ---------------------------------------------------------------- stones that sing

export const TONES = {
  a: { ramp: "mnopq", sound: "play_a" },
  up: { ramp: "hjklV", sound: "play_up" },
  down: { ramp: "CDEFG", sound: "play_down" },
  left: { ramp: "rtuvw", sound: "play_left" },
  right: { ramp: "IJKLM", sound: "play_right" },
};
const MARKS = {
  up: "...x...\n..xxx..\n.xxxxx.\nxxxxxxx\n.......",
  down: "xxxxxxx\n.xxxxx.\n..xxx..\n...x...\n.......",
  left: "....x..\n...xx..\n..xxx..\n.xxxx..\n..xxx..\n...xx..\n....x..",
  right: "..x....\n..xx...\n..xxx..\n..xxxx.\n..xxx..\n..xx...\n..x....",
  a: "..xxx..\n.xx.xx.\n.x...x.\n.xx.xx.\n..xxx..",
};
const toneStone = (tone, lit) => (p) => {
  const [a, b, c, d, e] = TONES[tone].ramp;
  layer(p, "0", (t) => {
    t.ellipse(7.5, 17, 6.6, 2.6, "2").ellipse(7.5, 16, 6.6, 2.6, "4").ellipse(7, 15.6, 5.4, 1.8, "5");
    // A bell of coloured glass, with its mark on the front.
    t.ellipse(7.5, 13.5, 6, 2.4, b).rect(2, 7, 12, 7, c).ellipse(7.5, 7, 5.6, 5, c);
    t.rect(2, 7, 2, 7, d).rect(12, 7, 2, 7, b).ellipse(6.4, 5, 3.4, 2.4, d).line(4, 4, 6, 3, e).px(3, 6, e);
    t.rect(2, 13, 12, 1, b).rect(6, 0, 3, 2, "o").px(6, 0, "q");
  });
  p.text(MARKS[tone].replaceAll("x", lit ? "7" : a), 4, tone === "left" || tone === "right" ? 6 : 7);
  if (lit) {
    p.swap(b + c + d, c + d + e);
    for (const [x, y] of [[0, 3], [15, 3], [0, 9], [15, 9]]) p.px(x, y, e);
  }
};
for (const tone of Object.keys(TONES)) defineSprite(`tone_stone_${tone}`, { size: [16, 20], frames: { idle: toneStone(tone, false), lit: toneStone(tone, true) } });

// ---------------------------------------------------------------- a ball on a chain

defineSprite("spinner_post", {
  size: [16, 18],
  frames: { idle: (p) => layer(p, "0", (t) => {
    t.ellipse(7.5, 14, 6.4, 3, "2").ellipse(7.5, 13, 6.4, 3, "4").ellipse(7, 12.4, 5.2, 2, "5");
    t.rect(4, 4, 8, 9, "3").rect(4, 4, 2, 9, "5").rect(10, 4, 2, 9, "2");
    t.rect(3, 7, 10, 2, "o").rect(3, 7, 9, 1, "q").rect(12, 7, 1, 2, "n");
    t.ball(7.5, 4, 4.4, 3, "23456").px(5, 2, "7").ellipse(7.5, 3.6, 1.4, 1, "0");
  }) },
});
const spikes = (p, r, turn, colour) => {
  for (let i = 0; i < 8; i++) {
    const a = ((i + turn) / 8) * TURN;
    p.line(7.5 + Math.cos(a) * r, 7.5 + Math.sin(a) * r, 7.5 + Math.cos(a) * (r + 2), 7.5 + Math.sin(a) * (r + 2), colour);
  }
};
defineSprite("spinner_ball", {
  size: [16, 16],
  anchor: [8, 8],
  frames: series("roll", 2, (step) => (p) => layer(p, "0", (t) => {
    spikes(t, 4, step / 2, "6");
    t.ball(7.5, 7.5, 4.6, 4.6, "12345").px(5, 5, "7").px(6, 5, "6").px(5, 6, "6");
  })),
  anims: { idle: { frames: ["roll0", "roll1"], rate: 6 } },
});
defineSprite("spinner_blade", {
  size: [16, 16],
  anchor: [8, 8],
  frames: series("cut", 3, (step) => (p) => layer(p, "0", (t) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const dx = x - 7.5, dy = y - 7.5, d = Math.hypot(dx, dy);
        const tooth = (((Math.atan2(dy, dx) / TURN) * 8 + step / 3) % 1 + 1) % 1;
        if (d < 4.4 + tooth * 2.4) t.px(x, y, d < 1.6 ? "o" : d < 2.6 ? "3" : d > 4.4 ? "7" : dx + dy < 0 ? "6" : "4");
      }
    }
  })),
  anims: { idle: { frames: names("cut", 3), rate: 3 } },
});
defineSprite("spinner_link", { size: [6, 6], anchor: [3, 3], frames: { idle: (p) => p.ellipse(2.5, 2.5, 2.4, 2.4, "0").ellipse(2.5, 2.5, 1.4, 1.4, "4").px(2, 1, "6").px(2, 2, "1") } });

// ---------------------------------------------------------------- floors that crumble

const CRACKS = [[4, 2, 7, 6], [7, 6, 6, 9], [6, 9, 9, 13], [7, 6, 12, 5], [6, 9, 2, 11]];
const slab = (cracks) => (p) => {
  p.rect(0, 0, 16, 16, "1").rect(1, 1, 14, 13, "4").rect(1, 1, 14, 1, "6").rect(1, 1, 1, 13, "5").rect(14, 2, 1, 12, "3").rect(1, 14, 14, 1, "2");
  p.px(3, 12, "3").px(11, 10, "3").px(12, 3, "5").px(4, 6, "5");
  for (const [x0, y0, x1, y1] of CRACKS.slice(0, cracks)) p.line(x0, y0, x1, y1, "1").line(x0 + 1, y0 + 1, x1 + 1, y1 + 1, "5");
  for (const [x0, y0, x1, y1] of CRACKS.slice(0, cracks)) p.line(x0, y0, x1, y1, "1");
};
const pieces = (far, small) => (p) => {
  for (const [x, y, w, h] of [[1, 1, 6, 6], [8, 1, 7, 5], [1, 8, 5, 6], [7, 8, 8, 6]]) {
    const cx = x + w / 2 - 8, cy = y + h / 2 - 8;
    const nx = Math.round(x + cx * -far + small / 2), ny = Math.round(y + cy * -far + small / 2 + far * 6);
    p.rect(nx, ny, w - small, h - small, "3").rect(nx, ny, w - small, 1, "4").rect(nx, ny + h - small - 1, w - small, 1, "1");
  }
};
defineSprite("crumble", {
  size: [16, 16],
  frames: { whole: slab(3), shaking: slab(5), fall0: pieces(0, 0), fall1: pieces(0.15, 2), fall2: pieces(0.4, 4) },
  anims: { fall: { frames: ["fall0", "fall1", "fall2"], rate: 5, loop: false } },
});
for (const [theme, ramp] of Object.entries({ oak: "abcde", mill: "abcde", manor: "abcde", tomb: "RmS89", dune: "RmS89", cathedral: "CDFGH", frost: "CDFGH", forge: "12R34", opera: "1IJKL", tide: "xyzAB", mire: "WXXYZ" })) {
  defineRecolour(`crumble_${theme}`, "crumble", "12345", ramp);
}

// ---------------------------------------------------------------- a mushroom that throws

/** high is how tall it is and wide how much its cap spreads. */
const shroom = (high, wide) => (p) => {
  const top = 22 - high;
  layer(p, "N", (t) => {
    t.rect(9, 22 - high * 0.5, 6, high * 0.5, "U").rect(9, 22 - high * 0.5, 2, high * 0.5, "V").rect(14, 22 - high * 0.5, 1, high * 0.5, "T").ellipse(11.5, 21, 4, 1.6, "U");
    t.ball(11.5, top + high * 0.38, wide, high * 0.38, "OOPPQ").ellipse(11.5, top + high * 0.62, wide - 1.6, 1.6, "O");
    for (const [x, y, r] of [[-5.5, 0.34, 1.6], [0, 0.16, 1.9], [5.5, 0.4, 1.5], [-1, 0.52, 1.1]]) t.ellipse(11.5 + (x * wide) / 9.5, top + high * y, r, r * 0.7, "V");
  });
};
defineSprite("bounce_shroom", { size: [24, 24], frames: { idle: shroom(15, 9.5), squash: shroom(8, 11), stretch: shroom(20, 7.5) } });

/** An arrow of light, which shows where a machine leads. It looks to the right. */
const ARROW = "..0......\n..00.....\n..070....\n..0770...\n..07770..\n..0770...\n..070....\n..00.....\n..0......";
defineSprite("way_arrow", { size: [9, 9], anchor: [4, 4], frames: { right: ARROW, left: { flip: "right" }, down: (p) => p.paste(transpose(Image.parse(ARROW)), 0, 0), up: { flipY: "down" } } });
