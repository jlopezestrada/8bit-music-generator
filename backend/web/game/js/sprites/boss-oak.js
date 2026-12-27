// The pictures of Hollow Oak: Webster Senior, Grumbole, and the furniture of the tree.

import { defineSprite } from "../gfx/sprite.js";

/** A ball with its own dark line around it, so that it stands out from what is behind. */
function blob(p, cx, cy, rx, ry, ramp, line = "0") {
  return p.ellipse(cx, cy, rx + 1, ry + 1, line).ball(cx, cy, rx, ry, ramp);
}

// Webster Senior, a gentleman

const LEGS = {
  // For each of the four legs of the left side: knee and foot. The right side is their mirror.
  stand: [[-17, -13, -20, 3], [-21, -8, -26, 9], [-19, -2, -22, 14], [-12, 3, -13, 17]],
  step: [[-16, -15, -22, 0], [-21, -10, -24, 11], [-20, -4, -25, 12], [-11, 2, -10, 17]],
  up: [[-14, -20, -6, -29], [-20, -14, -14, -26], [-20, -4, -24, -14], [-13, 3, -17, -4]],
  flat: [[-20, -4, -29, 4], [-23, 1, -31, 10], [-20, 7, -28, 16], [-12, 9, -17, 18]],
  crouch: [[-19, -14, -20, 5], [-24, -8, -25, 11], [-22, -1, -23, 15], [-14, 5, -14, 18]],
};

function leg(p, cx, cy, [kx, ky, fx, fy], side) {
  const at = (x) => cx + x * side;
  p.line(cx - 7 * side, cy + 2, at(kx), cy + ky, "0", 5).line(at(kx), cy + ky, at(fx), cy + fy, "0", 5);
  p.line(cx - 7 * side, cy + 2, at(kx), cy + ky, "J", 3).line(at(kx), cy + ky, at(fx), cy + fy, "J", 3);
  p.line(cx - 7 * side, cy + 1, at(kx), cy + ky - 1, "K").line(at(kx), cy + ky, at(kx + (fx - kx) / 2), cy + ky + (fy - ky) / 2, "K");
  // White spats on small black shoes.
  p.ellipse(at(fx), cy + fy, 3, 2.4, "0").rect(at(fx) - 1, cy + fy - 2, 3, 2, "7").px(at(fx) + side, cy + fy - 1, "5").px(at(fx) - 1, cy + fy + 1, "4");
}

function spider(p, { legs = "stand", dy = 0, eyes = "open", hat = [0, 0], mouth = "calm", cup = null, monocle = true } = {}) {
  const cx = 36, cy = 34 + dy;
  LEGS[legs].forEach((one, i) => { if (!(cup && i === 0)) leg(p, cx, cy, one, 1); });
  for (const one of LEGS[legs]) leg(p, cx, cy, one, -1);
  // His round back, with the pattern of a waistcoat.
  blob(p, cx, cy - 8, 17, 13, "IJJKL");
  for (const [x, y] of [[-9, -14], [0, -18], [9, -14], [-13, -7], [13, -7]]) p.px(cx + x, cy + y, "M").px(cx + x + 1, cy + y, "L").px(cx + x, cy + y + 1, "L");
  // The head.
  blob(p, cx, cy + 4, 13, 10, "IJKKL");
  // Bow tie.
  p.poly([[cx - 8, cy + 11], [cx, cy + 14], [cx - 8, cy + 18]], "i").poly([[cx + 8, cy + 11], [cx, cy + 14], [cx + 8, cy + 18]], "i")
    .poly([[cx - 7, cy + 12], [cx, cy + 14], [cx - 7, cy + 16]], "j").poly([[cx + 8, cy + 12], [cx, cy + 14], [cx + 8, cy + 16]], "j").rect(cx - 1, cy + 13, 3, 3, "k");
  // Eyes: two large ones, and small ones above.
  for (const [x, y] of [[-10, -1], [10, -1]]) p.px(cx + x, cy + y, "7").px(cx + x, cy + y + 1, "k");
  for (const side of [-1, 1]) {
    const ex = cx + side * 5;
    if (eyes === "open" || eyes === "wide" || eyes === "angry") {
      const r = eyes === "wide" ? 4 : 3.4;
      p.ellipse(ex, cy + 1, r, r, "7").rect(ex - 1 + (side < 0 ? 1 : 0), cy, 2, 3, "0").px(ex - 1 + (side < 0 ? 1 : 0), cy, "3");
      if (eyes === "angry") p.line(ex - 4, cy - 2 + (side < 0 ? -1 : 2), ex + 4, cy - 2 + (side < 0 ? 2 : -1), "0", 2);
    } else if (eyes === "dizzy") {
      p.ellipse(ex, cy + 1, 3.4, 3.4, "7").line(ex - 2, cy - 1, ex + 2, cy + 3, "0").line(ex + 2, cy - 1, ex - 2, cy + 3, "0");
    } else {
      p.line(ex - 3, cy + 1, ex, cy - 1, "0").line(ex, cy - 1, ex + 3, cy + 1, "0").line(ex - 3, cy + 2, ex, cy, "0").line(ex, cy, ex + 3, cy + 2, "0");
    }
  }
  if (monocle) {
    const mx = cx + 5, my = cy + 1;
    for (let i = 0; i < 24; i++) p.px(mx + Math.cos(i / 3.82) * 4.6, my + Math.sin(i / 3.82) * 4.6, i < 9 ? "o" : "p");
    p.px(mx - 2, my - 2, "H").line(mx + 4, my + 3, mx + 7, my + 9, "o");
  } else p.line(cx + 9, cy + 9, cx + 13, cy + 16, "o").ellipse(cx + 14, cy + 18, 2.6, 2.6, "p").ellipse(cx + 14, cy + 18, 1.4, 1.4, "H");
  // A large grey moustache, and what is below.
  if (mouth === "open") p.ellipse(cx, cy + 10, 3.4, 2.6, "0").ellipse(cx, cy + 11, 2, 1.2, "j");
  p.px(cx - 3, cy + 10, "7").px(cx + 3, cy + 10, "7").px(cx - 3, cy + 11, "6").px(cx + 3, cy + 11, "6");
  for (const side of [-1, 1]) {
    p.ellipse(cx + side * 4, cy + 7, 4.4, 2, "4").ellipse(cx + side * 4, cy + 6.6, 3.8, 1.3, "6").line(cx + side * 7, cy + 7, cx + side * 11, cy + 4, "5", 2).px(cx + side * 11, cy + 3, "6");
  }
  p.px(cx, cy + 6, "3");
  // The top hat.
  const [hx, hy] = hat;
  const x = cx + hx, y = cy - 9 + hy;
  p.ellipse(x, y + 1, 12, 3.2, "0").ellipse(x, y, 11, 2.2, "2").rect(x - 7, y - 13, 15, 13, "0").rect(x - 6, y - 12, 13, 12, "1").rect(x - 6, y - 12, 3, 12, "2").rect(x - 5, y - 12, 1, 10, "4")
    .rect(x - 6, y - 4, 13, 3, "j").rect(x - 6, y - 4, 3, 3, "k").ellipse(x, y - 12.5, 6.4, 1.4, "3");
  if (cup) {
    const [ux, uy] = cup;
    p.line(cx - 10, cy + 5, cx - 19, cy - 3, "0", 5).line(cx - 19, cy - 3, cx + ux, cy + uy, "0", 5);
    p.line(cx - 10, cy + 5, cx - 19, cy - 3, "J", 3).line(cx - 19, cy - 3, cx + ux, cy + uy, "J", 3).line(cx - 19, cy - 4, cx + ux, cy + uy - 1, "K");
    p.rect(cx + ux - 4, cy + uy - 6, 8, 6, "0").rect(cx + ux - 3, cy + uy - 5, 6, 4, "7").rect(cx + ux - 3, cy + uy - 5, 6, 1, "m").rect(cx + ux - 3, cy + uy - 3, 6, 1, "P").rect(cx + ux + 4, cy + uy - 5, 2, 3, "6");
  }
  return p;
}

defineSprite("webster_senior", {
  size: [72, 56],
  frames: {
    idle0: (p) => spider(p),
    idle1: (p) => spider(p, { dy: 1, hat: [0, -1] }),
    move0: (p) => spider(p, { legs: "step", hat: [0, -1] }),
    move1: (p) => spider(p, { legs: "stand", dy: -1 }),
    glint: (p) => { spider(p, { legs: "crouch", dy: 1, eyes: "angry" }); p.line(41, 28, 41, 42, "7").line(34, 36, 48, 36, "7").line(38, 33, 44, 39, "H").line(44, 33, 38, 39, "H").ellipse(41, 36, 2, 2, "7"); },
    crouch: (p) => spider(p, { legs: "crouch", dy: 2, eyes: "angry", hat: [0, 1] }),
    jump: (p) => spider(p, { legs: "up", dy: 4, eyes: "wide", hat: [0, -5] }),
    land: (p) => spider(p, { legs: "flat", dy: 1, eyes: "wide", mouth: "open", hat: [0, -4] }),
    dizzy0: (p) => spider(p, { legs: "flat", dy: 1, eyes: "dizzy", mouth: "open", hat: [-4, 3], monocle: false }),
    dizzy1: (p) => spider(p, { legs: "flat", dy: 0, eyes: "dizzy", mouth: "open", hat: [-3, 2], monocle: false }),
    throw0: (p) => spider(p, { cup: [-24, -18], eyes: "angry" }),
    throw1: (p) => spider(p, { dy: 1, eyes: "angry", mouth: "open" }),
    talk: (p) => spider(p, { mouth: "open", hat: [0, -2] }),
  },
  anims: {
    idle: { frames: ["idle0", "idle1"], rate: 22 }, move: { frames: ["move0", "move1"], rate: 7 }, talk: { frames: ["talk", "idle0"], rate: 8 },
    glint: { frames: ["glint", "crouch"], rate: 6 }, crouch: { frames: ["crouch"] }, jump: { frames: ["jump"] }, land: { frames: ["land"] },
    dizzy: { frames: ["dizzy0", "dizzy1"], rate: 10 }, windup: { frames: ["throw0"] }, throw: { frames: ["throw1"] },
  },
});

defineSprite("webster_senior_free", {
  size: [72, 56],
  frames: {
    idle0: (p) => spider(p, { eyes: "happy", cup: [-22, -8] }),
    idle1: (p) => spider(p, { eyes: "happy", cup: [-20, -10], dy: 1, hat: [0, -1], mouth: "open" }),
  },
  anims: { idle: { frames: ["idle0", "idle0", "idle1"], rate: 26 } },
});

defineSprite("oak_teacup", {
  size: [14, 12],
  frames: {
    a: (p) => p.rect(2, 3, 8, 6, "7").rect(3, 9, 6, 1, "6").rect(2, 3, 8, 1, "m").rect(2, 6, 8, 1, "P").rect(10, 4, 2, 3, "6").px(3, 5, "H").outline("0"),
  },
});

// Grumbole

const FUR = "12334";

/** One of his great hands. nails point down (1), up (-1) or to a side (2, -2). */
function hand(p, x, y, way = 1) {
  blob(p, x, y, 9, 7, "NOPPQ");
  for (let i = 0; i < 4; i++) {
    const k = i - 1.5;
    const [ax, ay, bx, by] = Math.abs(way) === 2
      ? [x + 6 * Math.sign(way), y + k * 3.6, x + 13 * Math.sign(way), y + k * 4.4]
      : [x + k * 4.4, y + 4 * way, x + k * 5, y + 10 * way];
    p.line(ax, ay, bx, by, "0", 5).line(ax, ay, bx, by, "f", 3).line(ax, ay, bx, by, "g").px(bx, by, "7");
  }
  p.ellipse(x - 2, y - 2, 3, 2, "Q");
}

function moleHead(p, cx, y, { eyes = "open", mouth = "shut", glasses = [0, 0, 0], cap = [0, 0], flame = 0, look = 0 } = {}) {
  // Muzzle and cheeks.
  blob(p, cx, y + 9, 15, 10, "23345", "1");
  if (mouth === "roar") {
    p.ellipse(cx, y + 17, 9, 7, "0").ellipse(cx, y + 18, 7.4, 5.4, "h").ellipse(cx, y + 21, 5, 2.6, "k").rect(cx - 4, y + 11, 4, 4, "7").rect(cx + 1, y + 11, 4, 4, "7");
  } else if (mouth === "tongue") {
    p.ellipse(cx, y + 16, 5, 3, "0").rect(cx - 3, y + 15, 6, 8, "k").rect(cx - 3, y + 15, 2, 8, "l").rect(cx - 4, y + 23, 8, 1, "0").rect(cx - 2, y + 22, 4, 1, "j").rect(cx, y + 16, 1, 5, "j");
  } else if (mouth === "smile") {
    p.line(cx - 7, y + 14, cx - 3, y + 17, "0", 2).line(cx - 3, y + 17, cx + 3, y + 17, "0", 2).line(cx + 3, y + 17, cx + 7, y + 14, "0", 2).rect(cx - 3, y + 17, 3, 3, "7").rect(cx + 1, y + 17, 3, 3, "7");
  } else {
    p.line(cx - 6, y + 17, cx, y + 15, "0", 2).line(cx, y + 15, cx + 6, y + 17, "0", 2).rect(cx - 3, y + 16, 3, 4, "7").rect(cx + 1, y + 16, 3, 4, "7").rect(cx, y + 16, 1, 4, "0").rect(cx - 3, y + 20, 7, 1, "0");
  }
  // Whiskers.
  for (const side of [-1, 1]) for (const [a, b] of [[7, 5], [10, 11]]) p.line(cx + side * 13, y + a, cx + side * 23, y + b, "6");
  // The nose, which does most of the seeing.
  blob(p, cx, y + 7, 8, 6, "NOPPQ");
  p.ellipse(cx - 3, y + 4, 2.4, 1.6, "V").px(cx - 3, y + 9, "N").px(cx - 2, y + 9, "N").px(cx + 3, y + 9, "N").px(cx + 4, y + 9, "N");
  // Thick glasses in front of tiny eyes.
  const [gx, gy, tilt] = glasses;
  for (const side of [-1, 1]) {
    const x = cx + side * 11 + gx, yy = y - 4 + gy + side * tilt;
    p.ellipse(x, yy, 8, 8, "0").ellipse(x, yy, 7, 7, "o").ellipse(x, yy, 6.4, 6.4, "p").ellipse(x, yy, 5.2, 5.2, "D").ellipse(x, yy, 5, 5, "F").ellipse(x - 1, yy - 1, 3.6, 3.6, "G").px(x - 3, yy - 3, "7").px(x - 2, yy - 3, "7").px(x - 3, yy - 2, "7");
    if (eyes === "open" || eyes === "angry") p.rect(x - 1 + look, yy - 1, 3, 4, "0").px(x - 1 + look, yy - 1, "7");
    if (eyes === "angry") for (let i = -6; i <= 6; i++) {
      const lid = Math.round(4.4 - side * i * 0.45);
      p.rect(x + i, yy - Math.round(Math.sqrt(49 - i * i)), 1, Math.round(Math.sqrt(49 - i * i)) - 6 + lid, "3").px(x + i, yy - 6 + lid, "0");
    }
    if (eyes === "dizzy") for (let i = 0; i < 26; i++) p.px(x + Math.cos(i / 3) * i * 0.17, yy + Math.sin(i / 3) * i * 0.17, "0");
    if (eyes === "shut") p.line(x - 3, yy, x, yy + 2, "0", 2).line(x, yy + 2, x + 3, yy, "0", 2);
    if (eyes === "happy") p.line(x - 3, yy + 1, x, yy - 2, "0", 2).line(x, yy - 2, x + 3, yy + 1, "0", 2);
  }
  p.line(cx - 4 + gx, y - 6 + gy - tilt / 2, cx + 4 + gx, y - 6 + gy + tilt / 2, "0", 3).line(cx - 4 + gx, y - 6 + gy - tilt / 2, cx + 4 + gx, y - 6 + gy + tilt / 2, "p");
  // The cap of an acorn as a helmet, with the end of a candle on it.
  const hx = cx + cap[0], hy = y - 18 + cap[1];
  p.ellipse(hx, hy, 21, 10, "0").rect(hx - 21, hy, 43, 3, "0").ball(hx, hy, 20, 9, "bccde");
  for (let row = 0; row < 5; row++) for (let i = -5; i <= 5; i++) {
    const x = hx + i * 4 + (row % 2) * 2, yy = hy - 6 + row * 3;
    if (((x - hx) / 19) ** 2 + ((yy - hy) / 8) ** 2 < 1) p.px(x, yy, "a").px(x + 1, yy, "b").px(x, yy - 1, "f");
  }
  p.rect(hx - 20, hy + 1, 41, 3, "c").rect(hx - 20, hy + 1, 41, 1, "e").rect(hx - 20, hy + 4, 41, 1, "0");
  p.rect(hx - 3, hy - 15, 7, 8, "0").rect(hx - 2, hy - 14, 5, 7, "V").rect(hx - 2, hy - 14, 2, 7, "7").px(hx + 2, hy - 12, "U").px(hx + 2, hy - 11, "U").rect(hx - 3, hy - 8, 7, 2, "U");
  if (flame) p.ellipse(hx + (flame === 2 ? 1 : 0), hy - 19, 2.6, 4, "n").ellipse(hx + (flame === 2 ? 1 : 0), hy - 18, 1.6, 2.8, "p").px(hx, hy - 17, "7").px(hx, hy - 23, "o");
  else p.px(hx, hy - 15, "0").px(hx, hy - 16, "3").px(hx + 1, hy - 18, "4").px(hx, hy - 20, "4");
}

/**
 * The mole. sink is how many pixels of him are below the ground, and hands the place of the
 * left and the right one: [x, y, way] from the middle of his body.
 */
function mole(p, { sink = 0, dy = 0, hands = [[-27, 14, 1], [27, 14, 1]], lean = 0, dirt = true, behind = false, ...head } = {}) {
  const cx = 48 + lean, cy = 58 + sink + dy;
  if (behind) for (const [x, y, way] of hands) hand(p, 48 + x, cy + y, way);
  // Arms, body, and the lighter belly.
  for (const [x, y] of hands) p.line(cx + Math.sign(x) * 16, cy - 2, 48 + x, cy + y, "0", 13).line(cx + Math.sign(x) * 16, cy - 2, 48 + x, cy + y, "2", 11).line(cx + Math.sign(x) * 15, cy - 4, 48 + x - 1, cy + y - 3, "3", 5);
  blob(p, cx, cy, 25, 23, FUR);
  p.ellipse(cx, cy + 9, 14, 12, "3").ellipse(cx, cy + 10, 12, 10, "4");
  for (let i = 0; i < 30; i++) p.px(cx - 21 + ((i * 37) % 43), cy - 12 + ((i * 23) % 31), i % 3 ? "2" : "4");
  moleHead(p, cx + Math.round(lean / 2), cy - 12, head);
  if (!behind) for (const [x, y, way] of hands) hand(p, 48 + x, cy + y, way);
  // What is below the ground is not drawn.
  if (dirt) {
    p.rect(0, 78, 96, 10, ".");
    const w = 34;
    p.ellipse(48, 79, w, 7, "0").ellipse(48, 79, w - 1, 6, "b").ellipse(46, 78, w - 5, 4.4, "c");
    for (let i = 0; i < 22; i++) {
      const x = 48 - w + 3 + ((i * 29) % (w * 2 - 6)), yy = 76 + ((i * 7) % 8);
      p.ellipse(x, yy, 1.6 + (i % 3) * 0.7, 1.4 + (i % 2), i % 4 ? "c" : "d").px(x - 1, yy - 1, "e");
    }
  }
  return p;
}

/** Only the earth that he pushes up. */
function molehill(p, size, seed) {
  const w = 14 + size * 6, h = 5 + size * 3;
  p.ellipse(48, 82, w, h, "0").rect(0, 84, 96, 4, ".").ellipse(48, 82, w - 1, h - 1, "b").ellipse(46, 81, w - 4, h - 2, "c").rect(0, 84, 96, 4, ".");
  for (let i = 0; i < 12 + size * 6; i++) {
    const a = (i * 2.4 + seed) % 6.28, r = ((i * 13 + seed * 5) % 10) / 10;
    const x = 48 + Math.cos(a) * (w - 3) * r, y = 82 - Math.abs(Math.sin(a)) * (h - 2) * r;
    p.ellipse(x, y, 1 + (i % 3) * 0.6, 1 + (i % 2) * 0.5, i % 3 ? "d" : "c").px(x - 1, y - 1, "e");
  }
}

const UP = [[-31, -22, -1], [31, -22, -1]];

defineSprite("grumbole", {
  size: [96, 88],
  frames: {
    idle0: (p) => mole(p, { flame: 1 }),
    idle1: (p) => mole(p, { flame: 2, dy: 1 }),
    talk: (p) => mole(p, { flame: 2, mouth: "roar", eyes: "angry" }),
    sleep0: (p) => mole(p, { sink: 8, eyes: "shut", mouth: "shut", hands: [[-24, 8, 1], [24, 8, 1]] }),
    sleep1: (p) => mole(p, { sink: 6, eyes: "shut", mouth: "tongue", hands: [[-24, 9, 1], [24, 9, 1]] }),
    hill0: (p) => molehill(p, 1, 1),
    hill1: (p) => molehill(p, 1, 4),
    big0: (p) => molehill(p, 3, 2),
    big1: (p) => molehill(p, 3, 5),
    rise0: (p) => mole(p, { sink: 44, flame: 1, eyes: "angry", hands: [[-24, 14, 1], [24, 14, 1]] }),
    rise1: (p) => mole(p, { sink: 20, flame: 2, eyes: "angry", mouth: "roar", hands: UP }),
    pop0: (p) => mole(p, { dy: -5, flame: 1, eyes: "angry", mouth: "roar", hands: UP }),
    pop1: (p) => mole(p, { dy: -3, flame: 2, eyes: "angry", mouth: "roar", hands: [[-33, -18, -1], [33, -18, -1]] }),
    dive: (p) => mole(p, { sink: 26, flame: 1, hands: [[-15, -4, 1], [15, -4, 1]], eyes: "angry" }),
    ready0: (p) => mole(p, { flame: 1, hands: [[-34, -16, -1], [26, 12, 1]], lean: 2, look: -1 }),
    ready1: (p) => mole(p, { flame: 2, hands: [[-34, -18, -1], [26, 12, 1]], lean: 2, look: -1 }),
    pluck: (p) => mole(p, { flame: 1, hands: [[-31, 10, -2], [26, 10, 1]], lean: -3, mouth: "roar" }),
    chord0: (p) => mole(p, { flame: 1, hands: UP, look: 0, eyes: "angry" }),
    chord1: (p) => mole(p, { flame: 2, dy: 3, hands: [[-32, 8, -2], [32, 8, 2]], mouth: "roar", eyes: "angry" }),
    dizzy0: (p) => mole(p, { dy: 2, eyes: "dizzy", mouth: "tongue", glasses: [2, 2, 3], cap: [5, 2], hands: [[-26, 15, 1], [26, 15, 1]] }),
    dizzy1: (p) => mole(p, { dy: 3, lean: 2, eyes: "dizzy", mouth: "tongue", glasses: [1, 3, 2], cap: [6, 3], hands: [[-26, 15, 1], [26, 15, 1]] }),
    tired0: (p) => mole(p, { dy: 3, eyes: "shut", mouth: "tongue", flame: 1, hands: [[-24, 15, 1], [24, 15, 1]] }),
    tired1: (p) => mole(p, { dy: 5, eyes: "shut", mouth: "tongue", flame: 2, hands: [[-24, 14, 1], [24, 14, 1]] }),
  },
  anims: {
    idle: { frames: ["idle0", "idle1"], rate: 16 }, talk: { frames: ["talk", "idle0"], rate: 9 }, sleep: { frames: ["sleep0", "sleep1"], rate: 40 },
    hill: { frames: ["hill0", "hill1"], rate: 5 }, big: { frames: ["big0", "big1"], rate: 4 },
    rise: { frames: ["rise0", "rise1"], rate: 4, loop: false }, pop: { frames: ["pop0", "pop1"], rate: 6 }, dive: { frames: ["dive", "rise0", "big0"], rate: 6, loop: false },
    ready: { frames: ["ready0", "ready1"], rate: 5 }, pluck: { frames: ["pluck"] }, chord: { frames: ["chord0"] }, strike: { frames: ["chord1"] },
    dizzy: { frames: ["dizzy0", "dizzy1"], rate: 12 }, tired: { frames: ["tired0", "tired1"], rate: 14 },
  },
});

defineSprite("grumbole_free", {
  size: [96, 88],
  frames: {
    idle0: (p) => mole(p, { flame: 1, eyes: "happy", mouth: "smile", hands: [[-25, 13, 1], [25, 13, 1]] }),
    idle1: (p) => mole(p, { flame: 2, dy: 1, eyes: "happy", mouth: "smile", hands: [[-25, 13, 1], [25, 13, 1]] }),
    wave0: (p) => mole(p, { flame: 1, eyes: "happy", mouth: "smile", hands: [[-25, 13, 1], [31, -16, -1]] }),
    wave1: (p) => mole(p, { flame: 2, eyes: "happy", mouth: "smile", hands: [[-25, 13, 1], [34, -13, -1]] }),
  },
  anims: { idle: { frames: ["idle0", "idle1", "idle0", "idle1", "wave0", "wave1", "wave0", "wave1", "idle0", "idle1"], rate: 14 } },
});

defineSprite("oak_clod", {
  size: [12, 12],
  frames: { a: (p) => p.ball(6, 6, 4.4, 4, "bcde").px(4, 8, "a").px(8, 5, "f").px(7, 9, "a").outline("0") },
});

// The furniture

function acorn(p, x, y) {
  p.ellipse(x, y + 1, 4, 5, "a").ball(x, y + 1, 3, 4, "cdefg").ellipse(x, y - 2, 4.4, 2.6, "a").ball(x, y - 2, 3.8, 1.8, "bcd").px(x, y - 5, "b").px(x - 1, y - 3, "e");
}

defineSprite("oak_acorn", { size: [12, 14], frames: { a: (p) => acorn(p, 6, 7) } });
defineSprite("oak_acorns", { size: [18, 18], frames: { a: (p) => { acorn(p, 9, 6); acorn(p, 5, 12); acorn(p, 13, 12); } } });

defineSprite("oak_lamp", {
  size: [18, 22],
  frames: {
    idle0: (p) => p.ellipse(9, 20, 5, 1.6, "s").rect(7, 10, 4, 10, "V").rect(10, 10, 1, 10, "T").rect(7, 13, 4, 1, "U").ball(9, 8, 7.4, 5.4, "mnop").rect(2, 11, 15, 1, "m").px(5, 6, "q").px(6, 6, "q").px(9, 4, "7").px(12, 7, "q").px(8, 8, "q").rect(5, 12, 8, 1, "p").outline("0"),
    idle1: (p) => p.ellipse(9, 20, 5, 1.6, "s").rect(7, 10, 4, 10, "V").rect(10, 10, 1, 10, "T").rect(7, 13, 4, 1, "U").ball(9, 8, 7.4, 5.4, "nopq").rect(2, 11, 15, 1, "n").px(5, 6, "7").px(6, 6, "7").px(9, 4, "7").px(12, 7, "7").px(8, 8, "7").rect(5, 12, 8, 1, "q").outline("0"),
  },
  anims: { idle: { frames: ["idle0", "idle0", "idle1"], rate: 21 } },
});

function egg(p, tilt, blink) {
  p.ellipse(8 + tilt, 9, 6, 7.6, "3").ball(8 + tilt, 9, 5.6, 7.2, "45667");
  p.line(3 + tilt, 6, 13 + tilt, 9, "4").line(2 + tilt, 11, 13 + tilt, 5, "5").line(4 + tilt, 14, 13 + tilt, 12, "4").line(8, 0, 8 + tilt, 3, "6");
  if (blink) p.px(6 + tilt, 9, "0").px(9 + tilt, 9, "0").px(6 + tilt, 10, "0").px(9 + tilt, 10, "0");
  else p.rect(5 + tilt, 10, 2, 1, "2").rect(9 + tilt, 10, 2, 1, "2");
  p.line(3, 17, 6, 15, "5").line(13, 17, 10, 15, "5").outline("1");
}
defineSprite("oak_egg", {
  size: [17, 19],
  frames: { idle0: (p) => egg(p, 0, true), idle1: (p) => egg(p, 0, false), idle2: (p) => egg(p, 1, true), idle3: (p) => egg(p, -1, true) },
  anims: { idle: { frames: ["idle0", "idle0", "idle0", "idle1", "idle0", "idle0", "idle2", "idle3", "idle2", "idle3"], rate: 11 } },
});

defineSprite("oak_crate", {
  size: [16, 20],
  frames: {
    a: (p) => {
      p.rect(0, 0, 16, 20, "0").rect(1, 1, 14, 5, "f").rect(1, 3, 14, 1, "e").rect(1, 1, 14, 1, "g").rect(5, 1, 1, 5, "d").rect(10, 1, 1, 5, "d");
      p.rect(1, 7, 14, 12, "d").rect(2, 8, 12, 10, "c").rect(1, 7, 14, 1, "e").rect(1, 7, 1, 12, "e").rect(2, 12, 12, 1, "b");
      p.px(1, 8, "g").px(14, 8, "f").px(1, 18, "f").px(14, 18, "b");
      p.rect(7, 9, 1, 7, "g").rect(8, 9, 3, 1, "g").rect(10, 9, 1, 5, "g").ellipse(6, 16, 1.4, 1, "g").ellipse(9, 14, 1.4, 1, "g");
    },
  },
});

defineSprite("oak_tea", {
  size: [34, 28],
  frames: {
    a: (p) => {
      p.rect(15, 18, 4, 9, "c").ellipse(17, 26, 7, 1.6, "b").ellipse(17, 14, 16, 6, "0").ellipse(17, 17, 15, 6, "N").ellipse(17, 13, 15, 5, "Q").ellipse(17, 13, 13, 4, "V");
      for (let x = 3; x < 32; x += 4) p.px(x, 20 - Math.abs(x - 17) / 5, "P").px(x + 1, 21 - Math.abs(x - 17) / 5, "Q");
      p.ellipse(17, 8, 6, 5, "0").ball(17, 8, 5, 4, "EFGH").rect(15, 2, 4, 2, "p").px(17, 1, "o").line(23, 8, 26, 5, "0", 3).line(23, 8, 26, 5, "F").rect(9, 6, 2, 5, "E").px(14, 6, "7");
      p.rect(4, 10, 6, 4, "0").rect(5, 10, 4, 3, "7").rect(5, 10, 4, 1, "m").rect(25, 11, 6, 4, "0").rect(26, 11, 4, 3, "7").rect(26, 11, 4, 1, "m");
    },
  },
});

/** A framed picture of a relative. */
function portrait(p, extra) {
  p.rect(0, 0, 20, 16, "0").rect(1, 1, 18, 14, "p").rect(1, 14, 18, 1, "n").rect(18, 1, 1, 14, "n").rect(3, 3, 14, 10, "s").rect(3, 3, 14, 4, "t");
  for (const x of [5, 7, 13, 15]) p.line(10, 9, x, 13 - (x % 2), "I");
  p.ball(10, 9, 4, 3.4, "IJKL").px(8, 8, "7").px(9, 8, "7").px(11, 8, "7").px(12, 8, "7").px(9, 9, "0").px(11, 9, "0");
  extra(p);
}
defineSprite("oak_portrait_a", { size: [20, 16], frames: { a: (p) => portrait(p, (q) => q.ellipse(10, 5, 4, 1.6, "Q").px(7, 4, "P").px(13, 4, "P").rect(9, 11, 3, 1, "Q")) } });
defineSprite("oak_portrait_b", { size: [20, 16], frames: { a: (p) => portrait(p, (q) => q.rect(8, 3, 5, 3, "b").rect(6, 5, 9, 1, "b").rect(8, 10, 5, 1, "5").px(7, 9, "5").px(13, 9, "5")) } });

// Roots that are tight like strings

defineSprite("oak_strings", {
  size: [34, 34],
  frames: {
    a: (p) => {
      // An arch of roots with four strings.
      p.line(4, 32, 3, 10, "0", 7).line(3, 10, 10, 3, "0", 7).line(10, 3, 24, 3, "0", 7).line(24, 3, 31, 10, "0", 7).line(31, 10, 30, 32, "0", 7);
      p.line(4, 32, 3, 10, "c", 5).line(3, 10, 10, 3, "c", 5).line(10, 3, 24, 3, "c", 5).line(24, 3, 31, 10, "c", 5).line(31, 10, 30, 32, "c", 5);
      p.line(3, 30, 2, 10, "e", 1).line(2, 9, 9, 2, "e", 2).line(10, 1, 24, 1, "f", 1).line(29, 9, 28, 30, "d", 1);
      p.rect(4, 29, 27, 5, "0").rect(5, 30, 25, 3, "c").rect(5, 30, 25, 1, "e");
      for (const [x, top] of [[10, 6], [15, 5], [20, 5], [25, 6]]) p.rect(x, top, 1, 24, "g").rect(x + 1, top, 1, 24, "a").px(x, 30, "p");
      p.ellipse(6, 5, 3, 2, "u").px(5, 4, "v").ellipse(28, 4, 3, 2, "t").px(27, 3, "u");
    },
  },
});

defineSprite("oak_peg", {
  size: [18, 14],
  frames: { a: (p) => p.ellipse(9, 9, 7, 4, "a").ball(9, 8, 6.4, 3.6, "bcde").rect(7, 3, 4, 5, "d").rect(7, 3, 1, 5, "f").rect(6, 2, 6, 2, "e").outline("0") },
});
defineSprite("oak_knob", {
  size: [12, 10],
  frames: { a: (p) => p.ball(6, 5, 4.4, 3.4, "cdef").px(4, 3, "g").rect(5, 8, 2, 1, "c").outline("0") },
});
