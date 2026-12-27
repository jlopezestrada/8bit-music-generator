// Chiptail, the hero, and Tick, the beetle who lives in Chip's scarf.
//
// Every frame of Chip is put together from parts: a tail, legs, a torso, arms, a head and a
// scarf. The tail follows a curve, so it can swing and bounce by moving a few points.

import { Image, Painter } from "../gfx/image.js";
import { defineSprite, defineRecolour } from "../gfx/sprite.js";
import { C, remap } from "../gfx/palette.js";

const part = (text) => Image.parse(text);
const parts = (texts) => Object.fromEntries(Object.entries(texts).map(([name, text]) => [name, part(text)]));

// Tail

const between = (a, b, c, d, t) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

/** Points of a smooth curve through [x, y, radius] points. */
function curve(points, steps = 72) {
  const last = points.length - 1;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const at = (i / steps) * last, k = Math.min(Math.floor(at), last - 1);
    const near = [points[Math.max(0, k - 1)], points[k], points[k + 1], points[Math.min(last, k + 2)]];
    return [0, 1, 2].map((axis) => between(...near.map((point) => point[axis]), at - k));
  });
}

const AROUND = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];

/**
 * Paint the striped tail along [x, y, radius] points, from its root to its tip.
 * width: the part of the tail that one dark and one pale stripe take. tip: where its pale end
 * starts, from 0 to 1.
 */
function paintTail(p, points, { outline = "a", fur = "mno", stripe = "efg", width = 0.22, tip = 0.64 } = {}) {
  const line = curve(points), { w, h } = p, at = new Int16Array(w * h).fill(-1);
  // How far along the tail each point is, from 0 to 1
  const along = [0];
  line.forEach(([x, y], i) => { if (i) along.push(along[i - 1] + Math.hypot(x - line[i - 1][0], y - line[i - 1][1])); });
  const place = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : at[y * w + x]);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let best = 1.01;
      line.forEach(([cx, cy, r], i) => {
        const d = Math.hypot(x - cx, y - cy) / Math.max(r, 0.1);
        if (d < best) [best, at[y * w + x]] = [d, i];
      });
    }
  }
  // Single pixels that stick out would look like dirt.
  for (let i = 0; i < at.length; i++) {
    const x = i % w, y = (i - x) / w;
    if (at[i] >= 0 && AROUND.slice(1, 5).filter(([dx, dy]) => place(x + dx, y + dy) >= 0).length < 2) at[i] = -1;
  }
  const isPale = (i) => {
    const t = along[i] / along[line.length - 1];
    return t >= tip || ((t + 0.02) / width) % 1 < 0.45;
  };
  const layer = new Painter(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = place(x, y);
      if (i < 0) continue;
      // The neighbours decide too, so that the stripes have clean edges.
      const near = AROUND.map(([dx, dy]) => place(x + dx, y + dy)).filter((other) => other >= 0);
      const pale = near.filter(isPale).length * 2 > near.length;
      const [cx, cy, r] = line[i], light = (cx - x + cy - y) * (0.6 / r);
      layer.px(x, y, (pale ? stripe : fur)[light > 0.35 ? 2 : light > -0.45 ? 1 : 0]);
    }
  }
  p.paste(layer.outline(outline).image, 0, 0);
}

const TAILS = {
  down: [[12, 20.6, 1.6], [18, 19.4, 3], [18.8, 14.8, 2.7], [17, 10.4, 2.6], [17.2, 5, 3.6], [20, 4.4, 2.6], [21.8, 7.6, 0.8]],
  up: [[10.5, 20.6, 1.6], [14.4, 19.4, 3], [17.6, 15, 3.2], [17, 10.2, 2.7], [17.2, 5, 3.6], [20, 4.4, 2.6], [21.8, 7.6, 0.8]],
  up_low: [[11, 20.8, 1.4], [14.6, 20.2, 2.4], [18.4, 18.8, 2.9], [19.6, 15, 3], [21.6, 12.8, 1]],
  left_low: [[12, 20.6, 1.6], [16, 20.2, 2.4], [19.2, 18.8, 2.8], [19.8, 15.4, 2.8], [21.8, 13, 1]],
  left: [[12, 20.6, 1.6], [17.6, 19.6, 3], [18.8, 14.8, 2.8], [17, 10.4, 2.7], [17, 5, 3.7], [20, 4.4, 2.6], [21.8, 7.8, 0.8]],
};

/**
 * Move the tip of a tail, and the rest of it less and less towards its root. curl turns the
 * hook at its end, in pixels. What would leave the picture pushes the whole tail back.
 */
function bend(points, dx, dy = 0, curl = 0) {
  const last = points.length - 1, pull = points.map((_, i) => (i / last) ** 1.4);
  const moved = points.map(([x, y, r], i) => [x + dx * pull[i], y + dy * pull[i] + (i === last ? curl : 0), r]);
  const right = Math.max(0, ...moved.map(([x, , r]) => x + r - 22.6)), top = Math.max(0, ...moved.map(([, y, r]) => r + 1 - y));
  return moved.map(([x, y, r], i) => [x - right * pull[i], y + top * pull[i], r]);
}

/** The same tail on the other side. */
const across = (points) => points.map(([x, y, r]) => [23 - x, y, r]);

// Heads: 14 wide, without the chin, which the scarf hides

const HEADS = parts({
  down: `
    ..b........b..
    ..cb......bc..
    .anna....anna.
    .aoPna..anPma.
    .aoPnaaaanPma.
    .aoonoooonnma.
    .aooooonnnnma.
    aooonnnnnnnnma
    aoonnnnnnnnnma
    ann70nnnn70nma
    agg00gnng00gga
    aVg00gVVg00gVa
    aVllVVaaVVllVa
    .aVVVU77UVVVa.`,
  up: `
    ..b........b..
    ..cb......bc..
    .anna....anna.
    .aonma..anmma.
    .aonmaaaanmma.
    .aoonoooonnma.
    .aooooonnnnma.
    aooonnnnnnnnma
    aoonnnnnnnnnma
    annnnnnnnnnnma
    annnnnnnnnnmma
    annnnnnnnnnmma
    amnnnnnnnnmmma
    .aammmmmmmmaa.`,
  left: `
    ....b.....b...
    ....cb...bc...
    ....anma.anna.
    ....amma.aPna.
    ....aaoaaaPnma
    ...aoooooonnma
    ..aoooonnnnnma
    ..aoonnnnnnnma
    ..annnnnnnnnma
    ..agg70gnnnnma
    .aVVg00gnnnnma
    a0VVg00gnnmnma
    .aVVVVVllnmma.
    ..aU7UVVVVaa..`,
});

// Other faces, painted over the last rows of a head: from row 9 in front, from row 8 on the side
const FACES = parts({
  down_shut: `
    annnnnnnnnnnma
    agnannnnnnanga
    aVaaagVVgaaaVa
    aVllVVaaVVllVa
    .aVVVU77UVVVa.`,
  down_happy: `
    annnnnnnnnnnma
    agnangVVgnanga
    aVanaVaaVanaVa
    aVllaV77VallVa
    .aVVVaaaaVVVa.`,
  down_hurt: `
    anannnnnnnnama
    agnaannnnaanga
    aVannVaaVnnaVa
    aVllVaaaaVllVa
    .aVVakjjkaVVa.`,
  down_wide: `
    an777nnnn777na
    ag707gnng707ga
    aV777gaag777Va
    aVllVVVVVVllVa
    .aVVVakkaVVVa.`,
  down_dizzy: `
    ananannnnanana
    agnannnnnnanga
    aVanaVaaVanaVa
    aVllVVVVVVllVa
    .aVVVaaaaVVVa.`,
  down_sing: `
    annnnnnnnnnnma
    agnangVVgnanga
    aVanaVaaVanaVa
    aVllVVVVVVllVa
    .aVVVakkaVVVa.`,
  down_fierce: `
    anaannnnnnaama
    agg7aannaa7gga
    aVg00gVVg00gVa
    aVllVVaaVVllVa
    .aVVVU77UVVVa.`,
  left_fierce: `
    ..annnaannnnma
    ..agaa7gnnnnma
    .aVVg00gnnnnma
    a0VVg00gnnmnma
    .aVVVVVllnmma.
    ..aU7UVVVVaa..`,
  left_shut: `
    ..annnnnnnnnma
    ..aggnnnnnnnma
    .aVVannannnnma
    a0VVgaagnnmnma
    .aVVVVVllnmma.
    ..aU7UVVVVaa..`,
  left_hurt: `
    ..annnnnnnnnma
    ..agannnnnnnma
    .aVVnaannnnnma
    a0VVannnnnmnma
    .aVVaaVllnmma.
    ..aakkaVVVaa..`,
});

// Scarfs, with the loose end apart so that it can fly

const SCARFS = parts({
  down: `
    .ayyyyyyyyya.
    azAAAAAAzzzya
    .azzzzzzyyya.`,
  up: `
    .ayyyyyyyyya.
    azAAAAAAzzzya
    .azzzzzzyyya.`,
  left: `
    .ayyyyyyyya.
    azAAAAAzzzya
    .azzzzzzyya.`,
  end_down: `
    zAz
    yzy
    .zz
    .y.`,
  end_down2: `
    zAz
    yzy
    zz.
    .y.`,
  // On the side, the end hangs at rest and flies in a run
  end_left: `
    aaa..
    zAAa.
    azzza
    .azAa
    .ayza
    ..aa.`,
  end_left2: `
    aaa..
    zAAa.
    azzza
    ayAza
    .aya.
    ..a..`,
  end_left_fly: `
    ....aa.
    aaaaAAa
    zAAzzza
    yzzyaya
    aaaa.a.`,
  end_left_fly2: `
    aaaa...
    zAAAaaa
    yzzzzAa
    aayyzza
    ...aaa.`,
  end_up: `
    zAz
    yzy
    zz.
    y..`,
  end_up2: `
    zAz
    yzy
    .zz
    .y.`,
});

// Bodies

const TORSOS = parts({
  down: `
    annVVnna
    anVVVVma
    anVVVVma
    anVVVVma
    annVVnma
    annnnnma`,
  up: `
    annnnnma
    annnnnma
    annnnnma
    annnnnma
    annnnnma
    annnnnma`,
  left: `
    .aVnnnnma
    aVVnnnnma
    aVVnnnnma
    aVVnnnnma
    aVVnnnnma
    .annnnnma`,
});

const LEGS = parts({
  // 12 wide, from the hips to the ground
  down: `
    ..annnnnma..
    .agnnaannga.
    ..aaa..aaa..`,
  down_step: `
    ..annnnnma..
    .aggnaaaaa..
    ..aaa.......`,
  up: `
    ..annnnnma..
    .annnaannma.
    ..aaa..aaa..`,
  up_step: `
    ..annnnnma..
    .annnaaaaa..
    ..aaa.......`,
  left: `
    ..annnnnnma.
    .aggnnaggnma
    .aaaaaaaaaa.`,
  left_step: `
    ..annnnnnma.
    aggnaaaagnma
    aaaa....aaa.`,
  left_pass: `
    ...annnnnma.
    ..aggnnnaaa.
    ..aaaaaa....`,
});

const ARMS = parts({
  hang: `
    .aa
    ann
    anm
    aVa
    .a.`,
  side: `
    .mm.
    mnnm
    mnnm
    aVVa
    .aa.`,
  side_front: `
    ..aaa
    aannn
    aVnnm
    .aaa.`,
  side_back: `
    aaa.
    nnna
    annV
    .aaa`,
});

/**
 * Paint Chip. dir is "down", "up" or "left".
 * tail: its points. legs: a name of LEGS. turn: mirror the legs. face: a name of FACES.
 * lift: how far the head and the torso are above the ground. nod: extra for the head.
 * lean: how far the upper body moves sideways. arms: "hang", "swing_a", "swing_b", "up" or a
 * function that paints them. front: a function that paints on top of everything but the tail.
 * end: which picture of the loose end of the scarf, or null.
 */
function chip(p, dir, {
  tail = TAILS[dir], legs = dir, turn = false, lift = 0, nod = 0, lean = 0, face = null, arms = "hang", end = "", front = null,
} = {}) {
  const side = dir === "left", top = 16 - lift, x = side ? 6 : 5;
  const legsImage = turn ? LEGS[legs].flipX() : LEGS[legs];
  const headY = 1 - lift - nod, headX = (side ? 3 : 4) + lean;
  if (dir !== "up") paintTail(p, tail);
  if (arms === "up") raise(p, dir, top);
  p.paste(TORSOS[dir], x + (side ? 1 : 2) + (lean >> 1), top);
  p.paste(legsImage, x, 21);
  if (arms !== "up") paintArms(p, dir, arms, x + (lean >> 1), top);
  p.paste(HEADS[dir], headX, headY);
  if (face) p.paste(FACES[`${dir}_${face}`], headX, headY + (side ? 8 : 9));
  p.paste(SCARFS[dir], headX + 1, headY + 14);
  if (end !== null) p.paste(SCARFS[`end_${dir}${end}`], headX + (side ? 11 : 3), headY + (side ? 13 : 16));
  front?.(p, top);
  if (dir === "up") paintTail(p, tail);
}

function paintArms(p, dir, arms, x, y) {
  if (typeof arms === "function") return arms(p, x, y);
  if (dir === "left") {
    if (arms === "swing_a") p.paste(ARMS.side_front, x + 1, y + 1);
    else if (arms === "swing_b") p.paste(ARMS.side_back, x + 4, y + 1);
    else p.paste(ARMS.side, x + 3, y + 1);
    return;
  }
  const right = ARMS.hang.flipX();
  const swing = arms === "swing_a" ? 1 : arms === "swing_b" ? -1 : 0;
  p.paste(ARMS.hang, x, y + 1 - swing).paste(right, x + 9, y + 1 + swing);
}

/** Both arms up, to carry something. The head hides all but the paws. */
function raise(p, dir, top) {
  if (dir === "left") {
    reach(p, 12, top - 4, 16, top - 13);
    reach(p, 8, top - 3, 3, top - 12);
  } else {
    reach(p, 7, top - 3, 2, top - 12);
    reach(p, 14, top - 3, 18, top - 12);
  }
}

/** An arm from a shoulder to a paw, two pixels thick. */
function reach(p, x0, y0, x1, y1) {
  const layer = new Painter(p.w, p.h), steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / steps), y = Math.round(y0 + ((y1 - y0) * i) / steps);
    layer.rect(x, y, 2, 2, "n");
  }
  const { image } = layer, shade = [];
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (image.get(x, y) && !image.get(x, y + 1)) shade.push([x, y]);
  for (const [x, y] of shade) layer.px(x, y, "m");
  layer.rect(x1, y1, 2, 2, "V").px(x1 + 1, y1 + 1, "U");
  p.paste(layer.outline("a").image, 0, 0);
}

/**
 * Paint the Tuning Fork: two prongs, a bend, a stem and a wooden handle. The steel is 7, 6, 5
 * and 4, so it can change colour. angle is in eighths of a turn: 0 up, 1 up right, 2 right...
 * x, y is the paw.
 */
export function paintFork(p, x, y, angle) {
  const turn = (angle / 8) * Math.PI * 2, sin = Math.sin(turn), cos = Math.cos(turn);
  const tip = angle % 2 ? 10.5 : 9.9, bend = 5.4; // how far from the paw the prongs end and start
  const layer = new Painter(p.w, p.h);
  for (let j = 0; j < p.h; j++) {
    for (let i = 0; i < p.w; i++) {
      const dx = i - Math.round(x) + 0.5, dy = j - Math.round(y) + 0.5;
      const along = dx * sin - dy * cos, across = dx * cos + dy * sin;
      const wide = along > bend ? Math.abs(across) : Math.hypot(across, along - bend); // from the middle of the U
      const light = across * (cos + sin) * -0.7;
      if (along > 2 && along < tip && wide > 1.7 && wide < 3.7) {
        const end = along > tip - 2;
        layer.px(i, j, light > 0.4 ? (wide < 2.8 ? "6" : "7") : light > -1.6 ? (end ? "7" : "6") : wide < 2.8 ? "5" : end ? "6" : "4");
      } else if (Math.abs(across) < 1.2 && along <= 3 && along > -3) layer.px(i, j, along > 1 ? "5" : light > 0 ? "e" : "c");
    }
  }
  p.paste(layer.outline("a").image, 0, 0);
}

/** Tables for the fork that Chip holds in charge_* and play, for each level of the fork. */
export const FORK_TABLES = { 1: null, 2: remap("654", "GFE"), 3: remap("654", "pon") };

/**
 * The swing of the fork in each direction, in four steps: [angle in eighths of a turn, x, y of
 * the paw in Chip's frame]. tools.js draws the fork with the same numbers.
 */
export const SWINGS = {
  down: [[6, 3, 17], [5, 3, 20], [4, 10, 20], [3, 16, 20]],
  up: [[2, 18, 13], [1, 17, 8], [0, 10, 3], [7, 3, 8]],
  left: [[1, 17, 12], [7, 2, 13], [6, 2, 18], [5, 3, 20]],
};

const frames = {}, anims = {};
const anim = (name, list, rate, loop = true) => { anims[name] = { frames: list, rate, loop }; };
/** Add a frame to the left, and the same to the right. */
const both = (name, paint) => {
  frames[name] = paint;
  if (name.includes("left")) frames[name.replace("left", "right")] = { flip: name };
};

for (const dir of ["down", "up", "left"]) {
  const tail = TAILS[dir], names = dir === "left" ? ["left", "right"] : [dir];

  const idle = [[0, 0, 0, 0], [-0.5, 0.2, -1, 0], [-0.7, 1, 0, 1], [-0.2, 0.8, 1, 1]];
  idle.forEach(([dx, dy, curl, breath], i) => {
    both(`idle_${dir}${i}`, (p) => chip(p, dir, { tail: bend(tail, dx, dy, curl), nod: -breath, end: i > 1 ? "2" : "" }));
  });
  if (dir !== "up") both(`idle_${dir}_blink`, (p) => chip(p, dir, { tail, face: "shut" }));

  const fly = dir === "left" ? ["_fly", "_fly2"] : ["", "2"];
  const steps = [
    { legs: `${dir}_step`, arms: "swing_a", tail: bend(tail, -1.6, 0.4, 1), end: fly[0] },
    { legs: dir === "left" ? "left_pass" : dir, lift: 1, tail: bend(tail, -0.6, -0.4), end: fly[1] },
    { legs: `${dir}_step`, turn: dir !== "left", arms: "swing_b", tail: bend(tail, 0.4, 1, -1), end: fly[0] },
    { legs: dir === "left" ? "left_pass" : dir, lift: 1, tail: bend(tail, -0.6, -0.4), end: fly[1] },
  ];
  steps.forEach((step, i) => both(`walk_${dir}${i}`, (p) => chip(p, dir, step)));

  // The arm that swings the fork
  const lunge = { down: [0, 1, 1, 0], up: [0, 0, -1, 0], left: [0, 0, -1, -1] }[dir];
  SWINGS[dir].forEach(([, px, py], i) => {
    const shoulder = { down: [i < 2 ? 6 : 11, 17], up: [i < 2 ? 14 : 7, 16], left: [i ? 7 : 13, 17] }[dir];
    const arm = (q) => reach(q, ...shoulder, px, py);
    both(`attack_${dir}${i}`, (p) => chip(p, dir, {
      tail: bend(dir === "up" ? TAILS.up_low : tail, [1, -1, -2, -1][i], [1, 0, 1.5, 1][i]),
      face: dir === "up" ? null : "fierce",
      legs: i === 0 ? dir : `${dir}_step`, turn: dir !== "left" && i > 1,
      lean: dir === "left" ? lunge[i] : 0, nod: dir === "left" ? 0 : -lunge[i],
      end: fly[i % 2],
      arms: dir === "up" ? arm : () => {},
      front: dir === "up" ? null : arm,
    }));
  });

  both(`hurt_${dir}`, (p) => chip(p, dir, {
    tail: bend(tail, 1, -1).map(([x, y, r]) => [x - 0.3, y, r + 0.5]), face: dir === "up" ? null : "hurt", lift: 1, end: fly[1],
    arms: (q) => {
      if (dir === "left") return reach(q, 9, 16, 4, 14);
      reach(q, 6, 16, 2, 14);
      reach(q, 14, 16, 18, 14);
    },
  }));

  // Arms up, with something on top of the head
  [0, 1].forEach((i) => both(`carry_idle_${dir}${i}`, (p) => chip(p, dir, { tail: bend(tail, 0.3 * i, 1.4 * i), nod: -i, arms: "up", end: i ? "2" : "" })));
  steps.forEach((step, i) => both(`carry_walk_${dir}${i}`, (p) => chip(p, dir, { ...step, arms: "up" })));

  // Pushing, with all the weight of a squirrel
  [0, 1].forEach((i) => both(`push_${dir}${i}`, (p) => chip(p, dir, {
    ...(i ? { legs: dir === "left" ? "left_pass" : `${dir}_step`, turn: dir !== "left" } : { legs: `${dir}_step` }),
    tail: bend(tail, i ? 1 : -0.6, i ? 1.4 : 0.2), lean: dir === "left" ? -1 : 0, nod: dir === "up" ? 0 : -1, face: dir === "up" ? null : "shut",
    arms: (q) => {
      if (dir !== "up") return;
      reach(q, 6, 15, 3, 10 + i);
      reach(q, 14, 15, 17, 11 - i);
    },
    front: (q) => {
      if (dir === "left") reach(q, 8, 18, 2, 17 + i);
      if (dir === "down") {
        reach(q, 5, 18, 6, 20 + i);
        reach(q, 15, 18, 14, 21 - i);
      }
    },
  })));

  for (const name of names) {
    const list = [0, 1, 2, 3].map((i) => `idle_${name}${i}`);
    const blink = dir === "up" ? list[0] : `idle_${name}_blink`;
    anim(`idle_${name}`, [...list, ...list, blink, ...list.slice(1)], 16);
    anim(`walk_${name}`, [0, 1, 2, 3].map((i) => `walk_${name}${i}`), 6);
    anim(`attack_${name}`, [0, 1, 2, 3].map((i) => `attack_${name}${i}`), 3, false);
    anim(`carry_idle_${name}`, [`carry_idle_${name}0`, `carry_idle_${name}1`], 24);
    anim(`carry_walk_${name}`, [0, 1, 2, 3].map((i) => `carry_walk_${name}${i}`), 7);
    anim(`push_${name}`, [`push_${name}0`, `push_${name}1`], 12);
  }
}

/**
 * Spinning: four views, each one twice, with the tail flung away from the fork.
 * Each step is [view, angle of the fork, paw, tail]. tools.js draws the fork with them too.
 */
export const SPIN = [
  ["down", 4, [10, 20], TAILS.down],
  ["right", 3, [17, 20], across(TAILS.left)],
  ["right", 2, [20, 17], across(TAILS.left_low)],
  ["up", 1, [17, 8], [[11, 20.6, 1.6], [7.6, 19.8, 2.6], [4.4, 18, 2.9], [3.8, 14.4, 2.8], [1.8, 12.4, 1]]],
  ["up", 0, [10, 3], TAILS.up_low],
  ["left", 7, [2, 13], TAILS.left],
  ["left", 6, [2, 18], TAILS.left_low],
  ["down", 5, [3, 20], bend(TAILS.down, -1, 1, 1)],
];
SPIN.forEach(([view, , [px, py], tail], i) => {
  const flip = view === "right", dir = flip ? "left" : view;
  const paint = (p) => {
    const arm = (q) => reach(q, { left: 7, up: 12, down: 9 }[dir], 17, flip ? 22 - px : px, py);
    chip(p, dir, {
      tail: flip ? across(tail) : tail, legs: `${dir}_step`, turn: dir !== "left" && i > 3, face: dir === "up" ? null : "fierce",
      end: dir === "left" ? "_fly" : "", arms: dir === "up" ? arm : () => {}, front: dir === "up" ? null : arm,
    });
  };
  if (flip) frames[`spin${i}`] = (p) => { const q = new Painter(24, 24); paint(q); p.paste(q.image.flipX(), 0, 0); };
  else frames[`spin${i}`] = paint;
});
anim("spin", SPIN.map((_, i) => `spin${i}`), 2);

// Rolling: a ball with the tail wrapped around it

const BALL = { x: 11.5, y: 15.5, r: 7.4 };

/**
 * Chip curled up and seen from the side, as a map of materials: o fur, c pale stripes, w muzzle,
 * s scarf, p pink and k lines. The light goes on after the turn, so that it stays at the top.
 */
const CURLED = `
  ......kkkkk......
  ....kkooocckk....
  ...kkoooccccok...
  ..kpkkkooccoook..
  .kopookkkooooook.
  .koooooookkoocck.
  kooooooooskkcccck
  kooooooooosskccck
  kookookooosskccok
  kwwokkooossskoook
  kkwwwppoossskoook
  .kwwwwwwossskook.
  .kwkwwwwssskccok.
  ..kwwwsssskccck..
  ...kssskkoocck...
  ....kkkooockk....
  ......kkkkk......`;
const SHADES = { o: "mno", c: "efg", w: "UVV", s: "yzA", p: "lll", k: "aaa" };

/** Paint the ball seen from the side, turned by some quarters. */
function ballSide(p, quarter) {
  const rows = CURLED.trim().split("\n").map((row) => row.trim());
  for (let y = 0; y < 17; y++) {
    for (let x = 0; x < 17; x++) {
      let [u, v] = [x, y];
      for (let i = 0; i < quarter; i++) [u, v] = [16 - v, u];
      const light = (16 - x - y) / 16;
      const shade = SHADES[rows[v][u]];
      if (shade) p.px(x + 3, y + 7, shade[light > 0.35 ? 2 : light > -0.4 ? 1 : 0]);
    }
  }
}

/**
 * Paint the ball rolling up or down the screen. turn goes from 0 to 1. The striped tail goes
 * around the middle, with the back on both sides of it.
 */
function ballFront(p, turn) {
  if (Math.abs(((turn + 1) % 1) - 0.13) < 0.01) return p.paste(CURLED_FRONT, 3, 4); // the face is in front
  const layer = new Painter(p.w, p.h);
  for (let y = 7; y < 24; y++) {
    for (let x = 3; x < 21; x++) {
      const nx = (x - BALL.x) / BALL.r, ny = (y - BALL.y) / BALL.r;
      if (nx * nx + ny * ny > 1) continue;
      const light = -nx * 0.6 - ny * 0.75, level = light > 0.5 ? 2 : light > -0.5 ? 1 : 0;
      const nz = Math.sqrt(1 - nx * nx - ny * ny);
      const around = (Math.atan2(ny, nz) / (Math.PI * 2) + turn + 2) % 1; // place on the ball
      const wide = Math.abs(nx);
      const pale = (around * 7 + 0.2) % 1 < 0.45;
      let colour = (pale ? "efg" : "mno")[level];
      if (wide > 0.62) colour = "mno"[level];
      else if (wide > 0.5) colour = "a";
      if (around < 0.13) colour = "mno"[level];
      if (around >= 0.13 && around < 0.24) colour = wide > 0.56 ? "mno"[level] : "UVV"[level];
      if (around >= 0.24 && around < 0.33) colour = "yzA"[level];
      layer.px(x, y, colour);
    }
  }
  p.paste(layer.outline("a").image, 0, 0);
}
const CURLED_FRONT = part(`
  ...b.........b...
  ...cb.......bc...
  ..anna.....anna..
  ..aoPnaaaaanPma..
  ..aoonooooonnma..
  ..aoooooonnnnma..
  .aooooonnnnnnnma.
  .aooonnnnnnnnnma.
  aoonnnnnnnnnnnnma
  aonannannnannanma
  annnaannnnnaannma
  annllVVVVVVVllnma
  annVVVVaaaVVVVnma
  aynVVVV777VVVVnya
  azyVVVVVVVVVUUyza
  azAzzVVVVVVVzzzya
  .azAAAzzzzzzzyya.
  .aazzzzzzzyyyyaa.
  ...aayyyyyyyaa...
  .....aaaaaaa.....`);

for (let i = 0; i < 4; i++) {
  both(`roll_left${i}`, (p) => ballSide(p, i));
  frames[`roll_down${i}`] = (p) => ballFront(p, 0.13 - i / 4);
  frames[`roll_up${i}`] = (p) => ballFront(p, 0.63 + i / 4);
}
for (const dir of ["down", "up", "left", "right"]) anim(`roll_${dir}`, [0, 1, 2, 3].map((i) => `roll_${dir}${i}`), 5);

// Swimming: only the head, the scarf and the tail are above the water

function swim(p, dir, i) {
  const side = dir === "left", headX = side ? 3 : 4, headY = 5 + i;
  const tail = [[14, 21, 2], [18.6, 18.8, 2.9], [18, 13.8 + i, 2.9], [20.2, 11 + i, 2.3], [21.8, 13.4 + i, 0.8]];
  if (dir !== "up") paintTail(p, tail);
  p.paste(HEADS[dir], headX, headY).paste(SCARFS[dir], headX + 1, headY + 14);
  if (dir === "up") paintTail(p, tail);
  if (dir === "left") p.paste(SCARFS.end_left_fly2, headX + 11, headY + 13);
  // The water covers the rest: foam, and the paws that paddle.
  const line = 21;
  for (let y = line; y < 24; y++) for (let x = 0; x < 24; x++) p.px(x, y, ".");
  const paws = side ? [[2 + i * 3, line - 1]] : [[3, line - 1 - i], [18, line - 2 + i]];
  if (dir !== "up") for (const [x, y] of paws) p.rect(x - 1, y, 4, 1, "a").rect(x, y, 2, 1, "V").rect(x, y - 1, 2, 1, "a");
  const foam = i ? ".GH7HHGGGGGGGGGHHH7HHGG." : "..G7HHGGGGGGGGGGHH77HG..";
  [...foam].forEach((colour, x) => { if (colour !== ".") p.px(x, line, colour); });
  [...(i ? "G...GGG........GGG...G.." : ".GG..GG..........GG..GG.")].forEach((colour, x) => { if (colour !== ".") p.px(x, line + 1, colour); });
}
for (const dir of ["down", "up", "left"]) {
  for (let i = 0; i < 2; i++) both(`swim_${dir}${i}`, (p) => swim(p, dir, i));
  for (const name of dir === "left" ? ["left", "right"] : [dir]) anim(`swim_${name}`, [`swim_${name}0`, `swim_${name}1`], 14);
}

// Holding the fork back until it hums

const CHARGE = { down: [3, 17, 0], up: [17, 15, 0], left: [17, 17, 0] };
for (const dir of ["down", "up", "left"]) {
  const [px, py, angle] = CHARGE[dir];
  [0, 1].forEach((i) => both(`charge_${dir}${i}`, (p) => {
    const hold = (q) => {
      reach(q, ...{ down: [6, 17], up: [14, 17], left: [12, 18] }[dir], px, py);
      paintFork(q, px + 1, py + 1, angle);
      q.rect(px, py, 2, 2, "V").px(px + 1, py + 1, "U");
      if (i) q.px(px + 1, py - 13, "7").px(px + 3, py - 12, "7").px(px - 2, py - 12, "7");
    };
    chip(p, dir, {
      tail: bend(dir === "down" ? TAILS.down : dir === "up" ? TAILS.up_low : TAILS.left_low, 0, i), legs: `${dir}_step`, nod: dir === "up" ? 0 : -1,
      lean: { down: 2, up: -1, left: -1 }[dir], face: dir === "up" ? null : "fierce", arms: () => {},
      front: dir === "up" ? null : hold, end: i ? "2" : "",
    });
    if (dir === "up") hold(p);
  }));
  for (const name of dir === "left" ? ["left", "right"] : [dir]) anim(`charge_${name}`, [`charge_${name}0`, `charge_${name}1`], 5);
}

// Poses that face the player

const pose = (name, options) => { frames[name] = (p) => chip(p, "down", options); };
const tailUp = [[12, 20.6, 1.6], [18.2, 19.2, 3.1], [19, 14, 2.7], [17, 9.4, 2.7], [17.4, 4.8, 3.8], [20.2, 4, 2.6], [21.8, 7, 0.8]];

[0, 1].forEach((i) => pose(`get${i}`, {
  tail: bend(tailUp, -i, 0.6 * i), face: "happy", lift: 1 - i, end: i ? "2" : "",
  arms: (q) => { q.paste(ARMS.hang.flipX(), 14, 16 + i); reach(q, 7, 13, 2, 3 + i); },
}));
anim("get", ["get0", "get1"], 14);

[0, 1].forEach((i) => pose(`play${i}`, {
  tail: bend(TAILS.down, i ? 1 : -2, i ? 1.5 : 0), face: i ? "sing" : "shut", nod: -i, lean: 1 + i, end: i ? "2" : "",
  arms: (q) => q.paste(ARMS.hang.flipX(), 14 + i, 17),
  front: (q) => {
    reach(q, 7, 17, 3, 17);
    paintFork(q, 4, 18, 0);
    q.rect(3, 17, 2, 2, "V").px(4, 18, "U");
    if (i) q.px(1, 3, "B").px(4, 1, "B").px(7, 3, "B");
  },
}));
anim("play", ["play0", "play1"], 15);

[0, 1].forEach((i) => pose(`wave${i}`, {
  tail: bend(tailUp, i ? 0.6 : -1, 0.5), face: "happy",
  arms: (q) => { q.paste(ARMS.hang.flipX(), 14, 17); reach(q, 7, 14, i ? 1 : 3, i ? 7 : 4); },
}));
anim("wave", ["wave0", "wave1"], 10);

/** Sitting on the ground, with the feet towards the player. */
function sit(p, { face = null, tail = TAILS.down, tilt = 0 } = {}) {
  paintTail(p, tail);
  p.paste(TORSOS.down, 7, 17);
  p.paste(ARMS.hang, 4, 17).paste(ARMS.hang.flipX(), 15, 17);
  p.paste(HEADS.down, 4 + tilt, 3);
  if (face) p.paste(FACES[`down_${face}`], 4 + tilt, 12);
  p.paste(SCARFS.down, 5 + tilt, 17).paste(SCARFS.end_down, 7, 19);
  p.paste(FOOT, 4, 19).paste(FOOT.flipX(), 13, 19);
}
const FOOT = part(`
  .aaa..
  aVVna.
  aVQVna
  aVVVna
  .aaaa.`);
frames.sit = (p) => sit(p);
anim("sit", ["sit"], 60);

// Losing all hearts: once around, and down on the ground
frames.dead0 = (p) => sit(p, { face: "hurt", tail: bend(tailUp, 1, 0) });
frames.dead1 = (p) => sit(p, { face: "dizzy", tilt: 1, tail: [[13, 20, 1.9], [17.4, 20, 2.6], [20, 17, 2.4], [20.6, 13.6, 1.5]] });
anim("dead", ["hurt_down", "hurt_left", "hurt_up", "hurt_right", "hurt_down", "dead0", "dead1"], 7, false);

// Asleep, with the tail as a blanket
const FOOT_ASLEEP = `
  .aaaa.
  annVVa
  anVVVa`;
[0, 1].forEach((i) => {
  frames[`sleep${i}`] = (p) => {
    const layer = new Painter(24, 24);
    layer.ellipse(14, 19.5, 7, 3.6, "n").ellipse(13, 18.6, 4, 2, "o").outline("a");
    p.paste(layer.image, 0, 0);
    p.paste(HEADS.left, 0, 9).paste(FACES.left_shut, 0, 17);
    paintTail(p, [[20.8, 20.6, 1.6], [20, 17.4 - i * 0.4, 2.8], [16.4, 15.8 - i * 0.7, 3.2], [12.6, 17 - i * 0.4, 3.2], [10.8, 20.4, 2.2]]);
    p.text(FOOT_ASLEEP, 14, 20);
    for (let x = 3; x < 22; x++) if (p.image.get(x, 22) || p.image.get(x, 23)) p.px(x, 23, "a"); // the ground
  };
});
anim("sleep", ["sleep0", "sleep1"], 40);

// Falling into a hole
frames.fall0 = (p) => {
  const q = new Painter(24, 24);
  chip(q, "down", { face: "wide", tail: tailUp, arms: "up", lift: 0 });
  p.paste(q.image, 0, 0);
};
frames.fall1 = (p) => {
  paintTail(p, [[13, 18, 1], [16.6, 17, 1.8], [16.6, 13.6, 1.6], [16.4, 10.6, 2.2], [18.6, 11, 1]], { width: 0.3 });
  p.text(`
    ..b....b..
    .aca..aca.
    .anPaaPna.
    .aoonnnma.
    aoonnnnnma
    an77nn77ma
    ag70gg07ga
    aVVVaaVVVa
    .azAAAzya.
    aVannggnVa
    .annVVnna.
    ..anaana..
    ...a..a...`, 6, 7);
};
frames.fall2 = (p) => {
  p.text(`
    .a..a..
    anaanaa
    anonmfa
    a0V0aga
    .zAzafa
    .anmaa.
    ..aa...`, 9, 11);
};
anim("fall", ["fall0", "fall1", "fall2"], 7, false);

defineSprite("chip", { size: [24, 24], frames, anims });
// The echo of the Echo Mirror: Chip made of cold light
defineRecolour("chip_echo", "chip", "abcmnoefgUVPlkjyzA", "xxyyzAABHGHAGAzEFG");

// Tick, 12 x 12: a gold beetle with a pendulum on its back

const TICK = parts({
  body: `
    ...aaaaaa...
    ..aqqpmpoa..
    .aq7ppmoona.
    .annnmmnnma.
    .agg0gg0gfa.
    .all0gg0lla.
    ..aggaagfa..
    ...aa..aa...`,
  // In the air the shell opens, so the body looks smaller
  flying: `
    ....aaaa....
    ...aqppoa...
    ..aqpmmona..
    ..ag0gg0fa..
    ..al0gg0la..
    ..aggaagfa..
    ....a..a....`,
  shut: `
    .aggggggffa.
    .alaaggaala.
    ..aggaagfa..`,
  talk: `
    .all0aa0lla.
    ..agakkafa..`,
  wide: `
    .a777gg777a.
    .a707gg707a.
    .a777aa777a.
    ..aggkkgfa..`,
  wing_up: `
    HH...
    H7H..
    GH7Ha
    .GHpp
    ..apo`,
  wing_down: `
    ...a.
    ..app
    HHHHo
    H77GG
    .GGG.`,
  weight: `
    lkj
    kji`,
});

/** Paint Tick. swing: where the tip of the pendulum is, from -3 to 3. */
function tick(p, { swing = 0, y = 4, face = null, wings = null } = {}) {
  const low = Math.abs(swing) > 2 ? 1 : 0, x = Math.round(5 + swing);
  p.line(5.5, y + 1, x + 0.5, low, "b").paste(TICK.weight, x - 1, low);
  if (wings) {
    const at = y + (wings === "wing_up" ? -3 : 1);
    p.paste(TICK[wings], 0, at).paste(TICK[wings].flipX(), 7, at);
  }
  p.paste(wings ? TICK.flying : TICK.body, 0, y);
  if (face) p.paste(TICK[face], 0, y + { shut: 4, talk: 5, wide: 3 }[face]);
}

defineSprite("tick", {
  size: [12, 12],
  frames: {
    idle0: (p) => tick(p, { swing: -3 }),
    idle1: (p) => tick(p),
    idle2: (p) => tick(p, { swing: 3 }),
    idle3: (p) => tick(p),
    idle_blink: (p) => tick(p, { face: "shut" }),
    fly0: (p) => tick(p, { swing: -1, y: 4, wings: "wing_up" }),
    fly1: (p) => tick(p, { swing: 0, y: 3, wings: "wing_down" }),
    fly2: (p) => tick(p, { swing: 1, y: 4, wings: "wing_up" }),
    talk0: (p) => tick(p, { swing: -2, face: "talk" }),
    talk1: (p) => tick(p, { swing: 2 }),
    surprised: (p) => tick(p, { face: "wide" }),
  },
  anims: {
    idle: { frames: ["idle0", "idle1", "idle2", "idle3", "idle0", "idle1", "idle2", "idle_blink"], rate: 15 },
    fly: { frames: ["fly0", "fly1", "fly2", "fly1"], rate: 4 },
    talk: { frames: ["talk0", "talk1"], rate: 9 },
    surprised: { frames: ["surprised"], rate: 30 },
  },
});

// Portraits for the dialogues, 32 x 32. The wall, the light and the eyes are like those of the
// other people, in people-more.js

const GRAIN = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((value) => (value + 0.5) / 16 - 0.5);

/** A wall with a soft light on it. The colours go from the corners to the middle. */
function wall(p, colours) {
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      const far = Math.hypot(x - 12, y - 11) / 27 + GRAIN[(y & 3) * 4 + (x & 3)] * 0.16;
      p.px(x, y, colours[Math.max(0, Math.min(colours.length - 1, Math.floor((1 - far) * colours.length * 1.15)))]);
    }
  }
}

/** Paint something on a layer of its own, with a line around it. */
function outlined(p, line, draw) {
  const layer = new Painter(p.w, p.h);
  draw(layer);
  p.paste(layer.outline(line).image, 0, 0);
}

/** Paint something only where a layer already has something. */
function onto(layer, draw) {
  const paint = new Painter(layer.w, layer.h);
  draw(paint);
  paint.image.data.forEach((colour, i) => { if (colour && layer.image.data[i]) layer.image.data[i] = colour; });
}

// The left eye of each mood. The light is on the left of both eyes, so an open right eye is the
// same picture, with the lids of LIDS turned around
const EYE = part(`
  .000.
  07700
  07700
  00000
  00c00
  0cc70
  .ddd.`);
const EYES = parts({
  happy: `
    ..aaa..
    .aaaaa.
    aa...aa
    a.....a`,
  shut: `
    a.....a
    aa...aa
    .aaaaa.
    .a.a...`,
  surprised: `
    .aaaaa.
    a77777a
    a77777a
    a70077a
    a70077a
    a77777a
    a77776a
    .aaaaa.`,
});

/** Two eyes. x: left side of each one. y: their top. fur: the colour of the lids. */
function eyes(p, mood, [left, right], y, fur, iris = null) {
  if (EYES[mood]) {
    const image = EYES[mood], at = y + { happy: 2, shut: 3, surprised: -1 }[mood];
    p.paste(image, left - 1, at).paste(mood === "surprised" ? image : image.flipX(), right - 1, at);
    return;
  }
  for (const x of [left, right]) p.paste(EYE, x, y, iris);
  for (let i = 0; i < 6; i++) {
    // i goes from the outer side of the eye to the nose
    const cut = mood === "sad" ? 2 - Math.floor(i / 2) : mood === "angry" ? Math.floor((i + 1) / 2) : -1;
    if (cut < 0) continue;
    for (const x of [left - 1 + i, right + 5 - i]) p.rect(x, y, 1, cut, fur).px(x, y + cut, "a");
  }
}

const CHIP_EAR = part(`
  .b.......
  .cb......
  .acb.....
  .anca....
  .aoPca...
  .aoPPna..
  .aoPPPna.
  .aoOPPnna
  .aoOPPnnn
  .aoOOPnnn
  ..aonnnnn
  ...aonnnn`);
// The loose hair on the forehead
const CHIP_HAIR = part(`
  ..aaa....
  .aoooaa..
  ..aaoooa.
  aaaaoooaa
  .ooooooo.
  ..ooooon.`);
const CHIP_MOUTHS = parts({
  calm: `
    a..aa..a
    .aa77aa.
    ..a77a..
    ...aa...`,
  happy: `
    aaaaaaaa
    ah7777ha
    ahh77hha
    .aikkia.
    ..aaaa..`,
  sad: `
    ........
    ..aaaa..
    .a....a.`,
  angry: `
    ........
    .aaaaaa.
    a767767a
    .aaaaaa.`,
  surprised: `
    ..aaaa..
    ..a77a..
    ..ahha..
    ...aa...`,
});

function chipFace(p, mood) {
  wall(p, "rsttuu");
  paintTail(p, [[19, 33, 4], [27, 29, 4.2], [27.4, 22, 3.8], [24.6, 15, 3.6], [24.4, 7, 5.4], [29, 5.6, 3.6], [31.4, 10.4, 1]]);
  outlined(p, "a", (l) => l.ball(13.5, 36, 12, 8, "mnnno")); // shoulders
  p.paste(CHIP_EAR, 2, 0).paste(CHIP_EAR.flipX(), 17, 0);
  outlined(p, "a", (l) => {
    l.ellipse(13.5, 14, 10, 8, "n").ellipse(13.5, 19, 11.3, 6.6, "n");
    onto(l, (o) => {
      o.ellipse(9, 9.5, 6, 3.6, "o").ellipse(12, 7, 6, 1.6, "o"); // light
      o.rect(22, 9, 3, 9, "m").rect(23, 6, 3, 3, "m"); // shade
      o.ellipse(5.5, 20.5, 5, 4.6, "g").ellipse(21.5, 20.5, 5, 4.6, "g"); // cheeks
      o.ellipse(13.5, 22, 7.6, 4.6, "V").ellipse(5, 22.6, 4.6, 3, "V").ellipse(22, 22.6, 4.6, 3, "V");
      o.rect(3, 25, 22, 1, "U").rect(24, 20, 2, 5, "f");
    });
  });
  p.paste(CHIP_HAIR, 9, 2);
  eyes(p, mood, [6, 17], 12, "n");
  p.rect(3, 20, 3, 2, "l").rect(22, 20, 3, 2, "l");
  p.rect(12, 18, 4, 1, "a").rect(13, 19, 2, 1, "a").px(13, 18, "c");
  p.paste(CHIP_MOUTHS[mood] ?? CHIP_MOUTHS.calm, 10, 20);
  if (mood === "sad") p.rect(5, 19, 2, 3, "G").px(5, 19, "7").px(6, 21, "F").px(5, 18, "G");
  // The scarf
  outlined(p, "x", (l) => {
    l.ellipse(13.5, 28.5, 11, 2.6, "z").rect(4, 27, 17, 1, "A").rect(3, 28, 12, 1, "A").rect(6, 30, 17, 1, "y").px(24, 28, "y");
  });
}

defineSprite("face_chip", {
  size: [32, 32],
  frames: Object.fromEntries(["calm", "happy", "sad", "angry", "surprised", "shut"].map((mood) => [mood, (p) => chipFace(p, mood)])),
});

const TICK_WEIGHT = part(`
  .aaaaaaaa.
  akklljjjia
  akkljjjjia
  .akkjjjia.
  .akkjjjia.
  ..aaaaaa..`);
const TICK_MOUTHS = parts({
  calm: `
    ........
    .a....a.
    ..aaaa..`,
  happy: `
    aaaaaaaa
    ai7777ia
    .aikkia.
    ..aaaa..`,
  angry: `
    ..aaaa..
    .a7667a.
    a.aaaa.a`,
  surprised: `
    ..aaaa..
    ..aiia..
    ..akka..
    ..aaaa..`,
});
const BLUE = remap("cd", "DE");

/** swing: how far the pendulum on Tick's back leans, in pixels at its tip. */
function tickFace(p, mood, swing) {
  wall(p, "IIJJK");
  const at = (y) => 15.5 + (swing * (12 - y)) / 12, drop = Math.abs(swing) > 5 ? 1 : 0;
  outlined(p, "a", (l) => l.line(at(12), 12, at(drop), drop, "6", 2));
  p.paste(TICK_WEIGHT, Math.round(at(4 + drop) - 4.5), 2 + drop);
  outlined(p, "a", (l) => {
    l.ball(15.5, 20.5, 13.4, 11.5, "mmnnooppq");
    onto(l, (o) => {
      o.line(15.5, 8, 15.5, 15, "m", 2).ellipse(8.5, 13, 1.8, 1.2, "7").px(5, 16, "7").px(5, 17, "7");
      o.ellipse(15.5, 22.6, 11, 7.9, "a").ellipse(15.5, 23.2, 10, 7.4, "g").rect(23, 19, 2, 9, "f");
    });
  });
  // Feelers
  p.paste(FEELER, 4, 6).paste(FEELER.flipX(), 21, 6);
  eyes(p, mood, [8, 19], 17, "g", BLUE);
  if (mood === "calm") p.paste(BROW, 7, 15).paste(BROW.flipX(), 19, 15); // bossy
  p.rect(6, 25, 3, 2, "l").rect(23, 25, 3, 2, "l").paste(TICK_MOUTHS[mood], 12, 24);
  // The edge of Chip's scarf, and the hands that hold it
  p.rect(0, 28, 32, 1, "x").rect(0, 29, 32, 1, "A").rect(20, 29, 12, 1, "z").rect(0, 30, 32, 2, "z").rect(12, 31, 20, 1, "y");
  p.paste(HAND, 5, 27).paste(HAND, 23, 27);
}
const FEELER = part(`
  .aa......
  aqpa.....
  apoaa....
  .aa.aa...
  .....aa..
  ......aa.
  ......aa.`);
const BROW = part(`
  aaaa..
  .aaaaa`);
const HAND = part(`
  .aaa.
  apona
  apona
  .aaa.`);

defineSprite("face_tick", {
  size: [32, 32],
  frames: {
    calm: (p) => tickFace(p, "calm", -9),
    happy: (p) => tickFace(p, "happy", 9),
    angry: (p) => tickFace(p, "angry", 0),
    surprised: (p) => tickFace(p, "surprised", 0),
  },
});
