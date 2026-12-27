// The enemies of Whisperwood, and what they throw: thornback, sporeling, webster, owlet.

import { hash2 } from "../core/rng.js";
import { Painter } from "../gfx/image.js";
import { defineSprite, defineRecolour } from "../gfx/sprite.js";

const TURN = Math.PI * 2;

/** A ring of thorns around a point. Angles are in turns: 0 is right, 0.25 down. */
function thorns(p, cx, cy, rx, ry, from, to, count, length, colours = "cg") {
  for (let i = 0; i < count; i++) {
    const angle = (from + ((to - from) * i) / Math.max(1, count - 1)) * TURN;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    p.line(cx + cos * (rx - 1), cy + sin * (ry - 1), cx + cos * (rx + length), cy + sin * (ry + length), colours[0]);
    p.px(cx + cos * (rx + length), cy + sin * (ry + length), colours[1]);
  }
}

const BACK = "abcd";

// A hedgehog who collects things on its back without knowing it.
const hedgehog = {
  left: ({ step = 0, y = 0, eye = "open" } = {}) => (p) => {
    const cy = 11 + y;
    p.rect(7 + (step === 1 ? -1 : 0), 16, 3, 2, "e").rect(14 + (step === 2 ? 1 : 0), 16, 3, 2, "d");
    thorns(p, 13.5, cy, 7, 6, 0.55, 1.08, 9, 2);
    p.ball(13.5, cy, 7, 6, BACK);
    for (const [x, dy] of [[11, -3], [15, -3], [18, 0], [13, 0], [16, 2], [11, 3]]) p.px(x, cy + dy, "e").px(x - 1, cy + dy + 1, "a");
    // Face with a long nose
    p.ball(7, cy + 2, 4, 3.6, "efgg").poly([[4, cy], [4, cy + 5], [0.5, cy + 3.6]], "f").px(1, cy + 3, "0").px(1, cy + 2, "0").px(2, cy + 2, "0");
    p.ball(9.4, cy - 1.6, 1.8, 1.8, "def");
    eyeOf(p, 5, cy + 1, eye);
    p.px(4, cy + 5, "a").px(5, cy + 5, "a");
    treasure(p, 14, cy - 7);
    p.outline("a");
  },
  down: ({ step = 0, y = 0, eye = "open" } = {}) => (p) => {
    const cy = 10 + y;
    p.rect(8, 16 - (step === 1 ? 1 : 0), 3, 2, "e").rect(13, 16 - (step === 2 ? 1 : 0), 3, 2, "d");
    thorns(p, 11.5, cy, 7.4, 6.4, 0.45, 1.05, 11, 2);
    p.ball(11.5, cy, 7.4, 6.6, BACK);
    p.ball(8, cy - 2, 1.8, 1.8, "def").ball(15, cy - 2, 1.8, 1.8, "def");
    p.ball(11.5, cy + 2.4, 5, 4.4, "efgg");
    eyeOf(p, 8, cy + 1, eye);
    eyeOf(p, 13, cy + 1, eye);
    p.rect(11, cy + 3, 2, 2, "0").px(11, cy + 3, "4").px(11, cy + 6, "a").px(12, cy + 6, "a");
    treasure(p, 11, cy - 8);
    p.outline("a");
  },
  up: ({ step = 0, y = 0 } = {}) => (p) => {
    const cy = 10 + y;
    p.rect(8, 16 - (step === 1 ? 1 : 0), 3, 2, "e").rect(13, 16 - (step === 2 ? 1 : 0), 3, 2, "d");
    thorns(p, 11.5, cy, 7.4, 6.4, 0.4, 1.1, 12, 2);
    p.ball(11.5, cy, 7.4, 6.8, BACK);
    for (const [x, dy] of [[8, -3], [12, -4], [15, -2], [10, 0], [14, 1], [7, 2], [11, 4], [16, 4]]) p.px(x, cy + dy, "e").px(x - 1, cy + dy + 1, "a").px(x, cy + dy - 1, "g");
    p.ball(11.5, cy + 6, 1.6, 1.4, "ef");
    treasure(p, 11, cy - 8);
    p.outline("a");
  },
};

function eyeOf(p, x, y, eye) {
  if (eye === "open") p.rect(x, y, 2, 2, "0").px(x, y, "7");
  if (eye === "shut") p.rect(x - 1, y + 1, 3, 1, "0");
  if (eye === "tight") p.px(x, y, "0").px(x + 1, y + 1, "0").px(x, y + 2, "0");
  if (eye === "dizzy") p.px(x - 1, y - 1, "0").px(x + 1, y - 1, "0").px(x, y, "0").px(x - 1, y + 1, "0").px(x + 1, y + 1, "0");
}

/** A red apple with a leaf, stuck on the thorns. */
function treasure(p, x, y) {
  p.ball(x + 0.5, y + 1.6, 2.2, 2, "ijkl").px(x + 1, y - 1, "b").px(x + 2, y - 1, "v");
}

function spikyBall(turn, { wobble = 0, eye = false } = {}) {
  return (p) => {
    const cx = 11.5 + wobble, cy = 10.5;
    thorns(p, cx, cy, 6.4, 6.4, turn, turn + 11 / 12, 12, 2.4);
    p.ball(cx, cy, 6.6, 6.6, BACK);
    for (let i = 0; i < 5; i++) {
      const angle = (turn * 5 + i / 5) * TURN;
      p.px(cx + Math.cos(angle) * 3.6, cy + Math.sin(angle) * 3.6, "e").px(cx + Math.cos(angle) * 4.4, cy + Math.sin(angle) * 4.4, "g");
    }
    const angle = (turn * 5 + 0.1) * TURN;
    if (!eye) p.ball(cx + Math.cos(angle) * 5.4, cy + Math.sin(angle) * 5.4, 1.8, 1.8, "jkl");
    if (eye) p.rect(cx - 5, cy, 4, 4, "a").px(cx - 4, cy + 1, "7").px(cx - 2, cy + 1, "7").px(cx - 4, cy + 2, "7").px(cx - 2, cy + 2, "7");
    p.outline("a");
  };
}

/** On its back, with its feet in the air. */
function belly(kick) {
  return (p) => {
    thorns(p, 11.5, 12, 7.4, 5, 0, 0.5, 9, 1.6);
    p.ball(11.5, 11.5, 7.6, 5.4, BACK);
    p.ellipse(11.5, 10, 5.4, 4, "f").ellipse(11, 9.4, 4, 2.8, "g");
    p.rect(5 - kick, 4 + kick, 2, 3, "e").rect(16 + kick, 4 + kick, 2, 3, "d").rect(8, 3 + kick, 2, 3, "e").rect(13, 4 - kick, 2, 3, "d");
    eyeOf(p, 9, 9, "dizzy");
    eyeOf(p, 13, 9, "dizzy");
    p.rect(11, 11, 1, 1, "0").rect(10, 13, 3, 1, "P");
    p.outline("a");
  };
}

defineSprite("thornback", {
  size: [24, 19],
  frames: {
    left0: hedgehog.left(), left1: hedgehog.left({ step: 1, y: -1 }), left2: hedgehog.left({ step: 2, y: -1 }), left3: hedgehog.left({ eye: "shut" }),
    down0: hedgehog.down(), down1: hedgehog.down({ step: 1, y: -1 }), down2: hedgehog.down({ step: 2, y: -1 }), down3: hedgehog.down({ eye: "shut" }),
    up0: hedgehog.up(), up1: hedgehog.up({ step: 1, y: -1 }), up2: hedgehog.up({ step: 2, y: -1 }),
    right0: { flip: "left0" }, right1: { flip: "left1" }, right2: { flip: "left2" }, right3: { flip: "left3" },
    curl0: spikyBall(0, { wobble: -1, eye: true }), curl1: spikyBall(0, { wobble: 1, eye: true }),
    ball0: spikyBall(0), ball1: spikyBall(1 / 48), ball2: spikyBall(2 / 48), ball3: spikyBall(3 / 48),
    belly0: belly(0), belly1: belly(1),
    sleep: spikyBall(0),
  },
  anims: {
    idle_left: { frames: ["left0", "left0", "left0", "left3"], rate: 16 }, idle_right: { frames: ["right0", "right0", "right0", "right3"], rate: 16 },
    idle_down: { frames: ["down0", "down0", "down0", "down3"], rate: 16 }, idle_up: { frames: ["up0"], rate: 16 },
    move_left: { frames: ["left1", "left0", "left2", "left0"], rate: 6 }, move_right: { frames: ["right1", "right0", "right2", "right0"], rate: 6 },
    move_down: { frames: ["down1", "down0", "down2", "down0"], rate: 6 }, move_up: { frames: ["up1", "up0", "up2", "up0"], rate: 6 },
    ready: { frames: ["curl0", "curl1"], rate: 3 },
    roll: { frames: ["ball0", "ball1", "ball2", "ball3"], rate: 3 },
    belly: { frames: ["belly0", "belly1"], rate: 9 },
  },
});
defineRecolour("thornback_tough", "thornback", "abcdeg", "0CxyzB");

// A mushroom that wants to sleep. swell goes from 0 to 1.
function mushroom({ squash = 0, swell = 0, eyes = "shut", legs = 0, up = 0, mouth = "none", tilt = 0 } = {}) {
  return (p) => {
    const base = 20 - up, cx = 11.5;
    if (legs) p.rect(8, 19, 2, legs === 1 ? 2 : 3, "e").rect(13, 19, 2, legs === 1 ? 3 : 2, "e").rect(7, legs === 1 ? 20 : 21, 3, 1, "c").rect(13, legs === 1 ? 21 : 20, 3, 1, "c");
    const cheeks = 4.6 + swell * 2.4;
    p.ball(cx, base - 4.6, cheeks, 4.4, "effg").rect(cx - 3, base - 2, 7, 3, "f").rect(cx - 3, base, 7, 1, "e");
    // Cap with spots
    const rx = 8 + swell * 2.4 + squash, ry = 6 + swell * 1.6 - squash * 0.8, cy = base - 9 - swell * 1.4 + squash * 0.6;
    p.ball(cx + tilt, cy, rx, ry, "NOPPQ");
    for (let y = Math.ceil(cy + 1.8); y <= cy + ry + 1; y++) {
      for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
        if (((x - cx) / (cheeks + 0.8)) ** 2 + ((y - (base - 4)) / 5) ** 2 < 1) p.px(x, y, y < cy + 2.8 ? "d" : "g");
        else if (y > cy + 2.8) p.px(x, y, ".");
      }
    }
    p.ball(cx - rx * 0.44 + tilt, cy - ry * 0.3, 2, 1.7, "UV7").ball(cx + rx * 0.36 + tilt, cy - ry * 0.5, 1.6, 1.4, "UV7").ball(cx + rx * 0.62 + tilt, cy + 0.4, 1.2, 1, "UV").px(cx + tilt, cy - ry + 1, "V").px(cx - 1 + tilt, cy - ry + 1, "V");
    const y = Math.round(base - 5);
    const wide = swell > 0.5 ? 3 : 2;
    for (const sign of [-1, 1]) {
      const x = Math.round(cx + sign * wide - 0.5);
      if (eyes === "shut") p.px(x - 1, y, "0").px(x, y + 1, "0").px(x + 1, y, "0");
      if (eyes === "open") p.rect(x, y - 1, 1, 3, "0");
      if (eyes === "tight") p.px(x - sign, y, "0").px(x, y, "0").px(x + sign, y - 1, "0").px(x + sign, y + 1, "0");
      if (eyes === "dizzy") p.px(x - 1, y - 1, "0").px(x + 1, y - 1, "0").px(x, y, "0").px(x - 1, y + 1, "0").px(x + 1, y + 1, "0");
      if (swell > 0) p.px(x + sign * 2, y + 1, "Q").px(x + sign * 2, y + 2, "Q");
    }
    if (mouth === "blow") p.rect(11, y + 1, 2, 3, "0").px(11, y + 2, "h");
    if (mouth === "tiny") p.rect(11, y + 2, 2, 1, "0");
    p.outline("a");
  };
}

defineSprite("sporeling", {
  size: [24, 24],
  frames: {
    sleep0: mushroom({ squash: 0.6 }),
    sleep1: mushroom(),
    idle: mushroom({ eyes: "open", mouth: "tiny" }),
    walk0: mushroom({ eyes: "open", mouth: "tiny", legs: 1, up: 1, tilt: -1 }),
    walk1: mushroom({ eyes: "open", mouth: "tiny", legs: 2, up: 1, tilt: 1 }),
    swell0: mushroom({ eyes: "tight", swell: 0.3, mouth: "tiny" }),
    swell1: mushroom({ eyes: "tight", swell: 0.6, mouth: "tiny", tilt: 0.6 }),
    swell2: mushroom({ eyes: "tight", swell: 1, mouth: "tiny" }),
    swell3: mushroom({ eyes: "tight", swell: 1, mouth: "tiny", up: 1 }),
    puff: mushroom({ eyes: "shut", squash: 1.6, mouth: "blow" }),
    dizzy: mushroom({ eyes: "dizzy", mouth: "tiny", tilt: 1 }),
  },
  anims: {
    idle: { frames: ["idle"], rate: 20 },
    move: { frames: ["walk0", "walk1"], rate: 6 },
    sleep: { frames: ["sleep0", "sleep1"], rate: 32 },
    swell: { frames: ["swell0", "swell0", "swell1", "swell1", "swell2", "swell3", "swell2", "swell3", "swell2", "swell3", "swell2", "swell3", "swell2", "swell3"], rate: 5, loop: false },
    puff: { frames: ["puff"], rate: 20 },
  },
});
defineRecolour("sporeling_tough", "sporeling", "NOPQ", "xyzA");

const cloud = (r, light, hole = 0) => (p) => {
  const blobs = [[14, 13, 8], [8, 15, 5.6], [20, 15, 5.6], [11, 9, 5], [18, 9, 5], [14, 18, 6]];
  for (const [x, y, size] of blobs) p.ball(14 + (x - 14) * r, 13 + (y - 13) * r, size * r, size * r * 0.8, light);
  for (let y = 0; y < 27; y++) for (let x = 0; x < 28; x++) if (hash2(x, y, 5 + hole * 10) < hole) p.px(x, y, ".");
  if (hole < 0.3) for (const [x, y] of [[8, 12], [13, 7], [19, 13], [12, 16], [22, 17], [6, 17], [16, 20]]) p.px(x, y, "7").px(x + 1, y + 1, "K");
};
defineSprite("spore_cloud", {
  size: [28, 27],
  anchor: [14, 22],
  frames: {
    grow0: cloud(0.5, "LMQ"), grow1: cloud(0.8, "LMQ"),
    a: cloud(1, "KLMQ", 0.06), b: cloud(1.06, "KLMQ", 0.1),
    fade0: cloud(0.95, "KLM", 0.45), fade1: cloud(0.8, "KL", 0.72),
  },
  anims: {
    grow: { frames: ["grow0", "grow1"], rate: 5, loop: false },
    idle: { frames: ["a", "b"], rate: 14 },
    fade: { frames: ["fade0", "fade1"], rate: 7, loop: false },
  },
});

defineSprite("spore_seed", {
  size: [10, 10],
  frames: {
    a: (p) => p.ball(4.5, 6, 2.2, 2, "yzA").line(4, 3, 2, 1, "B").line(5, 3, 7, 1, "B").px(4, 2, "7").outline("x"),
    b: (p) => p.ball(4.5, 6, 2.2, 2, "yzA").line(4, 3, 1, 2, "B").line(5, 3, 8, 2, "B").px(5, 2, "7").outline("x"),
  },
  anims: { fly: { frames: ["a", "b"], rate: 8 } },
});

// A well-read spider. Each leg is a line with one knee: [knee x, knee y, foot x, foot y].
const LEGS = {
  stand: [[-7, -5, -10, 6], [-8, -2, -11, 3], [-6, 1, -8, 7], [-4, 3, -5, 8]],
  crouch: [[-8, -4, -11, 4], [-9, 0, -11, 6], [-7, 3, -9, 7], [-4, 4, -6, 7]],
  jump: [[-7, -4, -11, -7], [-8, -1, -11, -2], [-7, 3, -10, 6], [-4, 5, -6, 9]],
  hang: [[-5, -5, -4, -9], [-7, -4, -7, -8], [-6, 3, -4, 6], [-4, 5, -2, 8]],
  walk: [[-7, -5, -11, 4], [-8, -2, -10, 6], [-6, 1, -9, 5], [-4, 3, -6, 8]],
};
function spider(pose, { y = 0, eyes = "open", squash = 0, other = pose } = {}) {
  return (behind) => {
    const p = new Painter(behind.w, behind.h);
    const cx = 12.5, cy = 11 + y;
    for (const [sign, legs] of [[-1, LEGS[pose]], [1, LEGS[other]]]) {
      for (const [kx, ky, fx, fy] of legs) {
        const side = (d) => Math.round(cx - sign * d + sign * 0.5);
        behind.line(side(-3), cy, side(kx), cy + ky, "K").line(side(kx), cy + ky, side(fx), cy + fy, "J").px(side(kx), cy + ky, "L").px(side(fx), cy + fy, "0");
      }
    }
    p.ball(cx, cy - 1, 6.6 + squash, 5.8 - squash, "IJKKL");
    p.ball(cx, cy + 1, 5.6 + squash * 0.6, 4.4 - squash * 0.4, "JKLL");
    // Tuft of hair, in a parting
    p.px(cx - 1, cy - 7 + squash, "K").px(cx - 2, cy - 7 + squash, "L").px(cx + 1.5, cy - 7 + squash, "K").px(cx + 2.5, cy - 8 + squash, "L").px(cx - 3, cy - 8 + squash, "K");
    // Round glasses
    for (const sign of [-1, 1]) {
      const ex = Math.round(cx + sign * 3 - 0.5), ey = Math.round(cy);
      p.rect(ex - 1, ey - 2, 3, 5, "p").rect(ex - 2, ey - 1, 5, 3, "p").rect(ex - 1, ey - 1, 3, 3, "7");
      if (eyes === "open") p.rect(ex, ey, 1, 2, "0");
      if (eyes === "down") p.rect(ex, ey + 1, 1, 1, "0").rect(ex - 1, ey - 1, 3, 1, "M");
      if (eyes === "wide") p.rect(ex, ey, 1, 1, "0");
      if (eyes === "shut") p.rect(ex - 1, ey - 1, 3, 3, "M").rect(ex - 1, ey, 3, 1, "0");
      if (eyes === "dizzy") p.px(ex - 1, ey - 1, "0").px(ex + 1, ey - 1, "0").px(ex, ey, "0").px(ex - 1, ey + 1, "0").px(ex + 1, ey + 1, "0");
    }
    p.rect(12, cy, 2, 1, "p");
    // Fangs and a bow tie
    p.px(11, cy + 4, "7").px(14, cy + 4, "7");
    p.rect(10, cy + 5, 2, 2, "j").rect(14, cy + 5, 2, 2, "j").rect(12, cy + 5, 2, 1, "k");
    behind.paste(p.outline("0").image, 0, 0);
  };
}

defineSprite("webster", {
  size: [26, 21],
  frames: {
    stand0: spider("stand"), stand1: spider("stand", { y: 1, eyes: "open", squash: 0.3 }),
    walk0: spider("walk", { other: "stand" }), walk1: spider("stand", { other: "walk" }),
    crouch0: spider("crouch", { y: 3, eyes: "wide", squash: 0.8 }), crouch1: spider("crouch", { y: 4, eyes: "wide", squash: 0.8 }),
    jump: spider("jump", { eyes: "wide" }),
    hang0: spider("hang", { eyes: "down" }), hang1: spider("hang", { eyes: "down", y: 1 }),
    climb0: spider("hang", { eyes: "open", other: "stand" }), climb1: spider("stand", { eyes: "open", other: "hang" }),
    dizzy: spider("crouch", { y: 3, eyes: "dizzy", squash: 0.6 }),
    sleep: spider("crouch", { y: 3, eyes: "shut", squash: 0.6 }),
  },
  anims: {
    idle: { frames: ["stand0", "stand1"], rate: 12 },
    move: { frames: ["walk0", "walk1"], rate: 5 },
    ready: { frames: ["crouch0", "crouch1"], rate: 4 },
    jump: { frames: ["jump"], rate: 20 },
    hang: { frames: ["hang0", "hang1"], rate: 24 },
    climb: { frames: ["climb0", "climb1"], rate: 5 },
  },
});
defineRecolour("webster_tough", "webster", "IJKLMj", "hhijlE");

defineSprite("web_ball", {
  size: [10, 10],
  frames: {
    a: (p) => p.ball(4.5, 4.5, 3, 3, "567").line(2, 4, 7, 5, "4").line(5, 2, 4, 7, "4").outline("2"),
    b: (p) => p.ball(4.5, 4.5, 3, 3, "567").line(3, 2, 6, 7, "4").line(2, 6, 7, 3, "4").outline("2"),
  },
  anims: { fly: { frames: ["a", "b"], rate: 5 } },
});

// A small owl. look moves its pupils, as [x, y].
function owl({ look = [0, 0], eyes = "open", tall = 0, puff = 0, y = 0, feet = true, tufts = 0 } = {}) {
  return (p) => {
    const cx = 13.5, base = 21 + y, height = 15 + tall, rx = 6.6 + puff;
    const cy = base - height / 2;
    if (feet) p.rect(10, 21, 3, 1, "o").rect(15, 21, 3, 1, "o");
    p.ball(cx, cy + 1, rx, height / 2, "bcdde");
    p.poly([[cx - 6, cy - 4], [cx - 6 - tufts, cy - height / 2 - 2], [cx - 2, cy - height / 2 + 1]], "d").poly([[cx + 6, cy - 4], [cx + 6.5 + tufts, cy - height / 2 - 2], [cx + 2, cy - height / 2 + 1]], "c");
    // Pale belly with small feathers
    p.ellipse(cx, cy + 4, 4, height / 2 - 4, "f");
    for (const [x, dy] of [[-2, 3], [1, 3], [-1, 5], [2, 5], [0, 7]]) p.px(cx + x, cy + dy, "d");
    // Wings folded at its sides
    p.ball(cx - rx + 0.6, cy + 3, 1.8, 4.4, "bcd").ball(cx + rx - 0.6, cy + 3, 1.8, 4.4, "abc");
    owlFace(p, cx, Math.round(cy - 1), eyes, look);
    p.outline("a");
  };
}

function owlFace(p, cx, y, eyes, [lx, ly]) {
  const big = eyes === "wide" ? 1 : 0;
  for (const sign of [-1, 1]) {
    const x = Math.round(cx + sign * 3 - 0.5);
    p.ellipse(x, y, 3 + big * 0.4, 3 + big * 0.4, "g");
    if (eyes === "open" || eyes === "wide") {
      p.ellipse(x, y, 2 + big * 0.4, 2 + big * 0.4, big ? "o" : "p");
      p.rect(x + lx, y + ly - 1, 1, 2, "0").px(x + lx - 1, y + ly, "0").px(x + lx - 1, y + ly - 1, "7");
    }
    if (eyes === "shut") p.rect(x - 1, y, 3, 1, "b").px(x - 2, y - 1, "b").px(x + 2, y - 1, "b");
    if (eyes === "dizzy") p.px(x - 1, y - 1, "0").px(x + 1, y - 1, "0").px(x, y, "0").px(x - 1, y + 1, "0").px(x + 1, y + 1, "0");
  }
  if (big) p.line(cx - 6, y - 4, cx - 2, y - 2, "a").line(cx + 6, y - 4, cx + 2, y - 2, "a");
  p.rect(13, y + 1, 2, 2, "o").px(13, y + 3, "n");
}

/** In the air with its wings out. lift is how high their tips are. */
function flying(lift, eyes = "wide") {
  return (p) => {
    const cx = 13.5, cy = 12;
    for (const sign of [-1, 1]) {
      const at = (d) => cx + sign * d;
      const shape = [[at(3), cy - 3], [at(8), cy - 3 - lift * 0.7], [at(13), cy - lift], [at(12.4), cy + 3 - lift * 0.6], [at(9), cy + 4 - lift * 0.2], [at(3), cy + 4]];
      p.poly(shape, sign < 0 ? "d" : "c");
      p.line(at(4), cy - 3, at(12.4), cy - lift, sign < 0 ? "e" : "d");
      for (let i = 0; i < 3; i++) p.line(at(6 + i * 2.4), cy + 1 - lift * 0.2 * i, at(6.6 + i * 2.4), cy + 3 - lift * 0.3 * i, "b");
    }
    p.ball(cx, cy + 1, 5, 6, "bcdde").ellipse(cx, cy + 4.4, 3, 2.6, "f").px(cx - 1, cy + 5, "d").px(cx + 1, cy + 4, "d");
    p.poly([[cx - 5, cy - 2], [cx - 5.5, cy - 7], [cx - 1, cy - 4]], "d").poly([[cx + 5, cy - 2], [cx + 6, cy - 7], [cx + 1.5, cy - 4]], "c");
    p.rect(11, cy + 7, 2, 2, "o").rect(15, cy + 7, 2, 2, "o");
    owlFace(p, cx, cy - 1, eyes, [0, 1]);
    p.outline("a");
  };
}

defineSprite("owlet", {
  size: [28, 24],
  frames: {
    down: owl({ look: [0, 1] }), left: owl({ look: [-1, 0] }), right: owl({ look: [1, 0] }), up: owl({ look: [0, -1] }),
    blink: owl({ eyes: "shut" }),
    ready0: owl({ eyes: "wide", tall: 2, tufts: 1, puff: 0.4 }), ready1: owl({ eyes: "wide", tall: 3, tufts: 1, puff: 1 }),
    fly0: flying(6), fly1: flying(1), fly2: flying(-3), glide: flying(3),
    doze0: owl({ eyes: "shut", tall: -2, puff: 1 }), doze1: owl({ eyes: "shut", tall: -3, puff: 1.6 }),
    dizzy: owl({ eyes: "dizzy", tall: -1 }),
  },
  anims: {
    idle_down: { frames: ["down"] }, idle_left: { frames: ["left"] }, idle_right: { frames: ["right"] }, idle_up: { frames: ["up"] },
    move: { frames: ["fly0", "fly1", "fly2", "fly1"], rate: 4 },
    blink: { frames: ["blink"] },
    ready: { frames: ["ready0", "ready1"], rate: 4 },
    swoop: { frames: ["glide"] },
    tired: { frames: ["doze0", "doze1"], rate: 20 },
    sleep: { frames: ["doze0", "doze1"], rate: 30 },
  },
});
defineRecolour("owlet_tough", "owlet", "abcdef", "012345");

defineSprite("owl_feather", {
  size: [12, 12],
  anchor: [6, 8],
  frames: { fly: (p) => p.poly([[1, 4], [5, 2], [10, 3], [8, 8], [3, 8]], "5").line(2, 4, 8, 3, "6").line(1, 4, 10, 6, "2").px(5, 7, ".").px(7, 7, ".").outline("0") },
});
