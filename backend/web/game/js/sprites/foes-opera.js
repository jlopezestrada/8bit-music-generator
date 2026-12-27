// The enemies of Cadence at dusk and of the Silent Opera, and what they throw: usher,
// bowblade, metronome, dancer, silencer.

import { Painter } from "../gfx/image.js";
import { defineSprite, defineRecolour } from "../gfx/sprite.js";

const TURN = Math.PI * 2;

/** Paint something in its own layer with an outline, and put it on the picture. */
function layer(p, ink, paint) {
  const top = new Painter(p.w, p.h);
  paint(top);
  if (ink) top.outline(ink);
  return p.paste(top.image, 0, 0);
}
const names = (name, count) => Array.from({ length: count }, (_, i) => `${name}${i}`);
const series = (name, count, make) => Object.fromEntries(Array.from({ length: count }, (_, i) => [`${name}${i}`, make(i)]));
const flipped = (frames) => Object.fromEntries(frames.map((name) => [name.replace("left", "right"), { flip: name }]));

// ---------------------------------------------------------------- usher
// A goose in the uniform of the Opera. It takes its work very seriously.

const FEATHERS = "4566777";

function shield(t, x, y, r) {
  t.ellipse(x, y, r, r + 1, "n").ellipse(x - 0.4, y - 0.4, r - 0.6, r + 0.4, "p").ellipse(x, y, r - 1.4, r - 0.4, "K").ellipse(x - 0.8, y - 1, r - 2.6, r - 2, "L");
  // A note, so that everybody knows whose door this is.
  if (r > 4) t.rect(x, y - 3, 1, 5, "q").rect(x + 1, y - 3, 1, 1, "q").px(x + 2, y - 2, "q").rect(x - 1, y + 1, 2, 2, "q");
}

function hat(t, x, y, w) {
  t.rect(x, y, w, 3, "K").rect(x, y, w, 1, "L").rect(x, y + 3, w, 1, "p").px(x + w - 1, y + 3, "n").px(x + w - 1, y + 1, "J").px(x + w - 1, y + 2, "J");
}

function eye(t, x, y, look, wide = false) {
  if (look === "open") t.rect(x, y, wide ? 2 : 1, 2, "0");
  if (look === "cross") t.rect(x, y + 1, wide ? 2 : 1, 1, "0").rect(wide ? x : x - 1, y, 2, 1, "4");
  if (look === "tired") t.rect(wide ? x : x - 1, y + 1, 2, 1, "0");
}

/** Pose: step (0 to 2), look ("open", "cross" or "tired"), bow (pixels that the head hangs), guard (the shield is up). */
const goose = {
  left: ({ step = 0, look = "open", bow = 0, guard = true, lean = 0 } = {}) => (p) => {
    const y = step ? -1 : 0, x = -lean;
    layer(p, "a", (t) => {
      t.rect(10, 23 - (step === 1 ? 2 : 0), 1, 3, "n").rect(8, 25 - (step === 1 ? 2 : 0), 3, 1, "o");
      t.rect(15, 23 - (step === 2 ? 2 : 0), 1, 3, "n").rect(13, 25 - (step === 2 ? 2 : 0), 3, 1, "o");
      t.poly([[17, 13 + y], [23, 11 + y], [21, 18 + y]], "6").px(21, 12 + y, "7");
      t.ball(14 + x, 18 + y, 6.6, 5.2, FEATHERS);
      // A waistcoat with a gold button
      t.poly([[8 + x, 14 + y], [15 + x, 13 + y], [14 + x, 22 + y], [9 + x, 22 + y]], "K").rect(8 + x, 14 + y, 6, 1, "L").px(10 + x, 17 + y, "p").px(10 + x, 20 + y, "p");
      t.line(16 + x, 17 + y, 19 + x, 19 + y, "5").line(15 + x, 19 + y, 18 + x, 20 + y, "5");
    });
    layer(p, "a", (t) => {
      const hx = 9 + x - bow, hy = 7 + y + bow * 2;
      t.line(12 + x, 15 + y, hx + 1, hy + 1, "7", 4).line(13 + x, 15 + y, hx + 2.6, hy + 2, "5");
      t.ball(hx, hy, 3.6, 3.2, FEATHERS);
      t.poly([[hx - 2, hy - 1], [hx - 2, hy + 3], [hx - 7, hy + 2]], "o").line(hx - 6, hy + 1.6, hx - 3, hy, "p").px(hx - 3, hy + 2, "n");
      eye(t, hx - 1, hy - 1, look);
      hat(t, hx - 2, hy - 6, 6);
    });
    if (guard) layer(p, "0", (t) => t.ellipse(6 + x, 18 + y, 2.8, 5.8, "n").ellipse(5.4 + x, 17.6 + y, 2.2, 5.2, "p").ellipse(5.2 + x, 17.8 + y, 1.4, 4, "K").rect(4 + x, 15 + y, 1, 4, "L"));
  },
  down: ({ step = 0, look = "open", bow = 0, guard = true, lean = 0 } = {}) => (p) => {
    const y = (step ? -1 : 0) + lean;
    layer(p, "a", (t) => {
      t.rect(9, 23 - (step === 1 ? 2 : 0), 1, 3, "n").rect(8, 25 - (step === 1 ? 2 : 0), 3, 1, "o");
      t.rect(14, 23 - (step === 2 ? 2 : 0), 1, 3, "n").rect(13, 25 - (step === 2 ? 2 : 0), 3, 1, "o");
      t.ball(11.5, 18 + y, 6.8, 5.4, FEATHERS);
      t.poly([[8, 13 + y], [16, 13 + y], [14, 22 + y], [10, 22 + y]], "K").rect(8, 13 + y, 8, 1, "L").rect(11, 14 + y, 2, 8, "J").px(8, 14 + y, "p").px(15, 14 + y, "p");
      for (const by of [16, 19]) t.px(10, by + y, "p").px(13, by + y, "p");
    });
    layer(p, "a", (t) => {
      const hy = 7 + y + bow * 2;
      t.rect(10, hy + 1, 4, 14 + y - hy, "7").rect(13, hy + 1, 1, 14 + y - hy, "5");
      t.ball(11.5, hy, 4, 3.4, FEATHERS);
      eye(t, 9, hy - 1, look, true);
      eye(t, 13, hy - 1, look, true);
      t.ellipse(11.5, hy + 1.6, 2.2, 1.6, "o").rect(10, hy + 1, 3, 1, "p").rect(10, hy + 3, 4, 1, "n");
      hat(t, 8, hy - 6, 8);
    });
    if (guard) layer(p, "0", (t) => shield(t, 8, 19 + y, 4.4));
  },
  up: ({ step = 0, bow = 0, guard = true, lean = 0 } = {}) => (p) => {
    const y = (step ? -1 : 0) - lean;
    if (guard) layer(p, "0", (t) => shield(t, 16, 16 + y, 4));
    layer(p, "a", (t) => {
      const hy = 7 + y + bow * 2;
      t.rect(10, hy + 1, 4, 14 + y - hy, "7").rect(13, hy + 1, 1, 14 + y - hy, "5");
      t.ball(11.5, hy, 4, 3.4, FEATHERS);
      hat(t, 8, hy - 6, 8);
    });
    layer(p, "a", (t) => {
      t.rect(9, 23 - (step === 1 ? 2 : 0), 1, 3, "n").rect(8, 25 - (step === 1 ? 2 : 0), 3, 1, "o");
      t.rect(14, 23 - (step === 2 ? 2 : 0), 1, 3, "n").rect(13, 25 - (step === 2 ? 2 : 0), 3, 1, "o");
      t.ball(11.5, 18 + y, 6.8, 5.4, FEATHERS);
      t.rect(7, 13 + y, 10, 5, "K").rect(7, 13 + y, 10, 1, "L").rect(7, 17 + y, 10, 1, "J").rect(9, 15 + y, 6, 1, "p");
      t.poly([[9, 19 + y], [15, 19 + y], [12, 25 + y]], "6").line(11, 20 + y, 11, 22 + y, "7");
    });
  },
};
const gooseFrames = Object.fromEntries(["left", "down", "up"].flatMap((dir) => [
  [`${dir}0`, goose[dir]()], [`${dir}1`, goose[dir]({ step: 1 })], [`${dir}2`, goose[dir]({ step: 2 })],
  [`ready_${dir}`, goose[dir]({ look: "cross", lean: -1 })],
  [`thrust_${dir}`, goose[dir]({ look: "cross", lean: 2, guard: false })],
  [`tired0_${dir}`, goose[dir]({ look: "tired", bow: 1, guard: false })], [`tired1_${dir}`, goose[dir]({ look: "tired", bow: 2, guard: false })],
]));
defineSprite("usher", {
  size: [24, 26],
  frames: { ...gooseFrames, ...flipped(Object.keys(gooseFrames).filter((name) => name.includes("left"))) },
  anims: Object.fromEntries(["left", "right", "down", "up"].flatMap((dir) => [
    [`idle_${dir}`, { frames: [`${dir}0`] }],
    [`move_${dir}`, { frames: [`${dir}1`, `${dir}0`, `${dir}2`, `${dir}0`], rate: 7 }],
    [`tired_${dir}`, { frames: [`tired0_${dir}`, `tired1_${dir}`], rate: 14 }],
  ])),
});
defineRecolour("usher_tough", "usher", "JKLM567no", "1hij345de");

// Its spear has the head of a treble clef's end. It is drawn apart, so that it can move.
const spear = (p) => layer(p, "0", (t) => {
  t.rect(7, 3, 20, 2, "d").rect(7, 3, 20, 1, "e").rect(25, 2, 2, 4, "o").rect(9, 2, 2, 4, "n").rect(9, 2, 2, 1, "p");
  t.poly([[8, 1], [8, 7], [1, 4]], "6").line(2, 3, 7, 1.4, "7").line(3, 4, 7, 4, "4");
});
const upright = (flip) => (p) => {
  const t = new Painter(28, 8);
  spear(t);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 28; x++) p.image.set(y, flip ? 27 - x : x, t.image.get(x, y));
};
defineSprite("usher_spear", { size: [28, 8], anchor: [14, 4], frames: { left: spear, right: { flip: "left" } } });
defineSprite("usher_spear_v", { size: [8, 28], anchor: [4, 14], frames: { up: upright(false), down: upright(true) } });
defineSprite("usher_shield", { size: [14, 14], anchor: [7, 7], frames: { idle: (p) => layer(p, "0", (t) => shield(t, 6.5, 6.5, 5)) } });

// ---------------------------------------------------------------- bowblade
// The bow of a violin that has lost its violin. The pearl on its handle is its eye.

export const BOW_ANGLES = 16;
const bow = (step, look) => (p) => {
  const angle = (step / BOW_ANGLES) * TURN;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const at = (along, side) => [15.5 + cos * along - sin * side, 15.5 + sin * along + cos * side];
  // The side of the hair always looks down, or to the left when it stands.
  const side = cos > 0.01 || (Math.abs(cos) <= 0.01 && sin < 0) ? 1 : -1;
  layer(p, "a", (t) => {
    const stick = [];
    for (let i = 0; i <= 24; i++) stick.push(at(-11 + i, side * (-2.4 + Math.sin((i / 24) * Math.PI) * 1.8)));
    for (let i = 0; i < 24; i++) t.line(...stick[i], ...stick[i + 1], i > 20 ? "p" : "d", 2);
    for (let i = 1; i < 22; i++) t.px(stick[i][0], stick[i][1] - 0.6, "f");
    t.line(...at(-7, side * 2.6), ...at(12.6, side * 1.4), look === "tired" ? "5" : "7").line(...at(-7, side * 1.8), ...at(12, side * 0.8), "6");
    t.line(...at(12.4, side * -1.6), ...at(12.6, side * 2), "7");
  });
  layer(p, "0", (t) => {
    const [x, y] = at(-8.5, side * 0.6);
    t.ball(x, y, 4, 3.8, "0123").rect(Math.round(x) - 2, Math.round(y) - 2, 4, 4, look === "tired" ? "2" : look === "angry" ? "k" : "6");
    if (look === "tired") t.rect(Math.round(x) - 2, Math.round(y), 4, 1, "5");
    else t.px(Math.round(x) - 2, Math.round(y) - 2, "7").rect(Math.round(x) - 1, Math.round(y) - 1, 2, 2, "0").px(Math.round(x) - 1, Math.round(y) - 1, "7");
    const [ex, ey] = at(-12.6, side * -0.6);
    t.ball(ex, ey, 1.6, 1.6, "nopq");
  });
};
defineSprite("bowblade", {
  size: [32, 32],
  anchor: [16, 16],
  frames: { ...series("calm", BOW_ANGLES, (i) => bow(i, "open")), ...series("angry", BOW_ANGLES, (i) => bow(i, "angry")), ...series("tired", BOW_ANGLES, (i) => bow(i, "tired")) },
  anims: { idle: { frames: ["calm12"] }, move: { frames: ["calm12"] } },
});
defineRecolour("bowblade_tough", "bowblade", "adfp76", "IKMqQP");

// ---------------------------------------------------------------- metronome
// It has counted for so long that it cannot stop. The pendulum is drawn by its class.

const wooden = (look, lid = 0) => (p) => {
  layer(p, "a", (t) => {
    t.rect(3, 24, 18, 4, "c").rect(3, 24, 18, 1, "e").rect(3, 27, 18, 1, "b").rect(4, 28, 3, 1, "n").rect(17, 28, 3, 1, "n");
    t.poly([[8, 3], [16, 3], [21, 24], [3, 24]], "d");
    for (let y = 3; y < 24; y++) {
      const half = 4 + ((y - 3) / 21) * 5;
      t.px(12 - half, y, "f").px(12 - half + 1, y, "e").px(11 + half, y, "b").px(11 + half - 1, y, "c");
    }
    t.rect(8, 2 - lid, 8, 2, "e").rect(8, 2 - lid, 8, 1, "g").rect(10, 1 - lid, 4, 1, "p");
    if (lid) t.rect(9, 4 - lid, 6, lid, "a");
    // The dark glass behind the pendulum, with a scale
    t.poly([[9.6, 5], [14.4, 5], [16.4, 16], [7.6, 16]], look === "warn" || look === "shoot" ? "h" : "1");
    for (let y = 6; y < 15; y += 2) t.px(12 - 2 - (y - 5) * 0.12, y, "p");
  });
  const glow = look === "warn" || look === "shoot";
  // Eyes and mouth on the board at its foot
  if (look === "stuck") for (const x of [6, 14]) p.px(x, 17, "0").px(x + 2, 17, "0").px(x + 1, 18, "0").px(x, 19, "0").px(x + 2, 19, "0");
  else if (look === "sleepy") p.rect(6, 19, 4, 1, "0").rect(14, 19, 4, 1, "0").px(6, 18, "b").px(17, 18, "b");
  else for (const x of [6, 14]) p.rect(x, 17, 4, 3, "7").rect(x + (glow ? 1 : x === 6 ? 2 : 0), 18, 2, 2, "0").rect(x, 17, 4, 1, glow ? "7" : "b");
  if (look === "shoot") p.ellipse(11.5, 22, 2.6, 1.8, "0").ellipse(11.5, 22, 1.4, 0.9, "p");
  else if (glow) p.rect(10, 21, 4, 2, "0").rect(11, 22, 2, 1, "k");
  else p.rect(10, 22, 4, 1, "a");
};
defineSprite("metronome", {
  size: [24, 30],
  frames: { idle: wooden("open"), blink: wooden("sleepy"), warn: wooden("warn", 1), shoot: wooden("shoot", 3), stuck: wooden("stuck") },
  anims: { idle: { frames: ["idle", "idle", "idle", "idle", "blink"], rate: 20 } },
});
defineRecolour("metronome_tough", "metronome", "abcdefg", "0123456");
defineSprite("metronome_weight", { size: [7, 6], anchor: [3, 3], frames: { idle: (p) => layer(p, "a", (t) => t.rect(1, 1, 5, 4, "o").rect(1, 1, 5, 1, "q").rect(5, 1, 1, 4, "n")), hot: (p) => layer(p, "h", (t) => t.rect(1, 1, 5, 4, "k").rect(1, 1, 5, 1, "l")) } });

// ---------------------------------------------------------------- dancer
// Nobody has ever seen the face behind the mask. It would like to stop, but the show goes on.

/** Pose: arms ("side", "up", "out" or "bow"), leg, skirt (how wide), turn (0 front to 3), y, look. */
const ballet = ({ arms = "side", leg = 0, skirt = 7.5, turn = 0, y = 0, look = "open", low = 0 } = {}) => (p) => {
  const c = 11.5;
  const top = 6 + y + low;
  layer(p, "I", (t) => {
    // Legs with the shoes of a dancer
    const foot = 26 + y;
    if (leg === 2) t.line(c, 19 + y, c + 8, 17 + y, "U").line(c + 6, 17 + y, c + 9, 17 + y, "P").line(c - 0.5, 20 + y, c - 0.5, foot, "V").rect(c - 1, foot - 2, 2, 2, "P");
    else if (leg === 1) t.line(c - 1, 20 + y, c - 4, foot - 2, "V").px(c - 4, foot - 1, "P").px(c - 5, foot - 2, "P").line(c + 1, 20 + y, c + 5, foot - 3, "U").px(c + 5, foot - 2, "P").px(c + 6, foot - 3, "P");
    else t.rect(9, 20 + y, 2, foot - 22 - y, "V").rect(13, 20 + y, 2, foot - 22 - y, "U").rect(9, foot - 2, 2, 2, "P").rect(13, foot - 2, 2, 2, "O");
    // The skirt has three layers of feathers
    t.ellipse(c, 19 + y + low * 0.4, skirt, 2.8, "J").ellipse(c, 18 + y + low * 0.4, skirt - 0.6, 2.5, "K").ellipse(c - 0.6, 17.2 + y + low * 0.4, skirt - 2, 1.8, "L");
    for (let i = 0; i < 5; i++) t.px(c - skirt + 1.5 + i * ((skirt * 2 - 3) / 4), 20 + y + (i % 2) + low * 0.4, "L");
    t.poly([[9, 11 + y + low], [15, 11 + y + low], [14, 17 + y + low * 0.6], [10, 17 + y + low * 0.6]], "K").rect(9, 11 + y + low, 3, 5, "L").px(12, 13 + y + low, "p");
  });
  layer(p, "I", (t) => {
    const s = 12 + y + low;
    if (arms === "side") t.line(8, s, 4, s + 4, "U", 2).line(15, s, 19, s + 4, "T", 2);
    if (arms === "up") t.line(8, s, 5, s - 5, "U", 2).line(5, s - 5, 9, s - 11, "U", 2).line(15, s, 18, s - 5, "T", 2).line(18, s - 5, 14, s - 11, "T", 2);
    if (arms === "out") t.line(8, s, 1, s - 1, "U", 2).line(15, s, 22, s - 1, "T", 2).px(1, s - 2, "p").px(22, s - 2, "p");
    if (arms === "bow") t.line(8, s, 3, s + 5, "U", 2).line(15, s, 13, s + 4, "T", 2);
  });
  layer(p, "0", (t) => {
    // Hair in a knot, with a long feather
    t.ball(c, top, 4.8, 4.6, "1IJJ").ball(c + (turn === 1 ? 2 : turn === 3 ? -2 : 0), top - 5, 2, 1.6, "IJK");
    if (turn === 2) t.rect(9, top + 1, 6, 1, "p");
    else {
      const x = turn === 1 ? -1.6 : turn === 3 ? 1.6 : 0, wide = turn ? 2.8 : 4;
      t.ellipse(c + x, top + 0.6, wide, 3.6, "6").ellipse(c + x - 0.4, top + 0.2, wide - 0.6, 3.1, "7");
      const eyes = turn ? [c + x] : [c - 2, c + 2];
      for (const ex of eyes) {
        if (look === "open") t.rect(Math.round(ex), top, 1, 2, "0").px(Math.round(ex), top - 1, "p");
        if (look === "shut") t.rect(Math.round(ex) - 1, top + 1, 2, 1, "0");
        if (look === "dizzy") t.px(ex - 1, top - 1, "0").px(ex, top, "0").px(ex - 1, top + 1, "0").px(ex + 1, top - 1, "0").px(ex + 1, top + 1, "0");
      }
      t.px(c + x, top + 3, "j").px(c + x + 2, top + 2, "E").px(c + x + 2, top + 3, "F");
    }
  });
  layer(p, null, (t) => t.line(c + 3, top - 4, c + 6, top - 6, "O").line(c + 4, top - 4, c + 7, top - 5, "P").px(c + 7, top - 6, "Q"));
};
defineSprite("dancer", {
  size: [24, 28],
  frames: {
    idle0: ballet({ arms: "side" }), idle1: ballet({ arms: "side", y: -1, look: "shut" }),
    enter: ballet({ arms: "up", y: -1 }), warn0: ballet({ arms: "up", leg: 0, y: -1, look: "shut" }), warn1: ballet({ arms: "up", y: -2, skirt: 6.5, look: "shut" }),
    spin0: ballet({ arms: "out", leg: 2, skirt: 9, y: -1 }), spin1: ballet({ arms: "out", leg: 1, skirt: 9, y: -1, turn: 1 }), spin2: ballet({ arms: "out", leg: 2, skirt: 9, y: -1, turn: 2 }), spin3: ballet({ arms: "out", leg: 1, skirt: 9, y: -1, turn: 3 }),
    bow0: ballet({ arms: "bow", low: 3, look: "dizzy", leg: 1 }), bow1: ballet({ arms: "bow", low: 4, look: "dizzy", leg: 1 }),
    leap: ballet({ arms: "out", leg: 1, skirt: 9, y: -1 }),
  },
  anims: {
    idle: { frames: ["idle0", "idle1"], rate: 15 }, move: { frames: ["leap"] }, warn: { frames: ["warn0", "warn1"], rate: 5 },
    spin: { frames: names("spin", 4), rate: 3 }, bow: { frames: ["bow0", "bow1"], rate: 12 },
  },
});
defineRecolour("dancer_tough", "dancer", "JKLPOQ", "hijpoq");
const rose = (turn) => (p) => layer(p, "h", (t) => {
  t.line(6, 6, 6 + Math.round(Math.cos(turn * TURN) * 4), 6 + Math.round(Math.sin(turn * TURN) * 4), "u").ball(5.5, 5.5, 3, 2.8, "ijkl").px(5, 5, "i").px(6, 6, "i").px(5, 4, "l");
});
defineSprite("shot_rose", { size: [12, 12], anchor: [6, 9], frames: series("f", 4, (i) => rose(i / 4)), anims: { fly: { frames: names("f", 4), rate: 5 } } });

// ---------------------------------------------------------------- silencer
// A mute for a trumpet. Everything is too loud for it.

const mute = ({ wide = 0, high = 0, look = "sleepy", hand = false, y = 0 } = {}) => (p) => {
  const c = 11.5;
  layer(p, "a", (t) => {
    const top = 5 + y - high, foot = 21 + y;
    // A cone that stands on its thin end, with strips of cork
    for (let row = top; row <= foot; row++) {
      const part = (row - top) / (foot - top);
      const half = (8.6 + wide) * (1 - part) + 4 * part + (part > 0.86 ? 0.8 : 0);
      for (let x = Math.ceil(c - half); x <= Math.floor(c + half); x++) {
        const at = (x - c) / half;
        t.px(x, row, at < -0.72 ? "e" : at < -0.45 ? "g" : at < 0.1 ? "f" : at < 0.55 ? "e" : at < 0.82 ? "d" : "c");
      }
    }
    for (const at of [-0.8, 0, 0.8]) for (let row = foot - 5; row <= foot; row++) t.px(c + at * 4.2, row, "9").px(c + at * 4.2 + 1, row, "8");
    t.ellipse(c, top, 8.6 + wide, 2.8, "d").ellipse(c, top - 0.4, 8 + wide, 2.3, "f").ellipse(c, top - 0.2, 6 + wide, 1.5, "b").ellipse(c, top, 5 + wide, 1.1, "a");
  });
  const ey = 10 + y - high * 0.4;
  if (look === "sleepy") for (const x of [6, 13]) p.rect(x, ey, 4, 3, "7").rect(x, ey, 4, 1, "c").rect(x, ey + 1, 4, 1, "0").rect(x + 1, ey + 2, 2, 1, "0");
  if (look === "wide") for (const x of [6, 13]) p.rect(x, ey - 1, 4, 4, "7").rect(x + 1, ey, 2, 2, "0").px(x, ey - 2, "a").px(x + 3, ey - 2, "a");
  if (look === "shut") for (const x of [6, 13]) p.rect(x, ey + 1, 4, 1, "0").px(x, ey + 2, "0").px(x + 3, ey + 2, "0");
  if (look === "shut") p.ellipse(c, ey + 5.5, 1.8, 1.6, "0").px(c, ey + 5, "h");
  else if (look === "wide") p.rect(10, ey + 5, 4, 1, "0");
  else p.rect(11, ey + 5, 2, 1, "0");
  if (hand) layer(p, "a", (t) => t.rect(11, ey + 3, 2, 6, "V").px(12, ey + 3, "U").rect(10, ey + 6, 5, 3, "V").rect(10, ey + 8, 5, 1, "T"));
  else layer(p, "a", (t) => t.ellipse(3.5, 15 + y, 1.6, 1.6, "V").ellipse(19.5, 15 + y, 1.6, 1.6, "U"));
};
defineSprite("silencer", {
  size: [24, 24],
  frames: {
    idle0: mute({ hand: true }), idle1: mute({ hand: true, y: 1 }), move0: mute({}), move1: mute({ y: 1 }),
    warn0: mute({ wide: 1, high: 1, look: "wide" }), warn1: mute({ wide: 2, high: 2, look: "wide" }),
    shh: mute({ wide: -1, high: 0, look: "shut", y: 1 }),
  },
  anims: { idle: { frames: ["idle0", "idle1"], rate: 24 }, move: { frames: ["move0", "move1"], rate: 10 }, warn: { frames: ["warn0", "warn1"], rate: 6 } },
});
defineRecolour("silencer_tough", "silencer", "abcdefg89", "012345623");

/** What floats over the player while the tools do not work: a note with a line through it. */
defineSprite("muted", { size: [11, 11], anchor: [5, 11], frames: { idle: (p) => {
  p.ellipse(5, 5, 5, 5, "0").ellipse(5, 5, 4, 4, "k").ellipse(5, 5, 3, 3, "7").rect(5, 2, 1, 5, "0").rect(6, 2, 2, 1, "0").rect(3, 6, 2, 2, "0").line(2, 2, 8, 8, "k");
} } });
