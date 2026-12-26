// The people of the game as they walk around. Their large faces are in people-more.js.
//
// Each one is put together from a head, clothes, arms and feet, so that all of them walk
// in the same way. The animations are idle_, walk_ and down, up, left or right, and some
// people have others of their own.

import { Image, Painter } from "../gfx/image.js";
import { C } from "../gfx/palette.js";
import { defineSprite } from "../gfx/sprite.js";
import { hash2 } from "../core/rng.js";
import "./people-more.js";

const BASE = 24; // rows of most people. The feet stand on the last one
const NECK = 15; // the first row below the head

/** Read a picture. A dye gives the colours that its digits stand for, "0" first. */
function read(text, dye) {
  return Image.parse(dye ? text.replace(/\d/g, (digit) => dye[digit]) : text);
}

/** The same, from only its left half. */
function both(text, dye) {
  const half = read(text, dye);
  return new Image(half.w * 2, half.h).paste(half, 0, 0).paste(half.flipX(), half.w, 0);
}

// Clothes. Digits: 0 outline, 1 dark, 2 middle, 3 light, 4 belt or hem, 5 buckle, 7 hand, 8 its shadow.
const TUNIC = {
  down: `
    ....00000000....
    ....33222211....
    ....32222211....
    ....32222211....
    ....44455444....
    ....32222211....
    ....32222111....`,
  up: `
    ....00000000....
    ....33222211....
    ....32222211....
    ....32222211....
    ....44444444....
    ....32222211....
    ....32222111....`,
  left: `
    .....000000.....
    ....03322110....
    ....03222110....
    ....03222110....
    ....04544440....
    ....03222110....
    ....03222110....`,
};
const DRESS = {
  down: `
    ....00000000....
    ....33222211....
    ....32222211....
    ....44455444....
    ...0322222110...
    ..033223222110..
    ..044444444440..
    ...0000000000...`,
  up: `
    ....00000000....
    ....33222211....
    ....32222211....
    ....44444444....
    ...0322222110...
    ..033223222110..
    ..044444444440..
    ...0000000000...`,
  left: `
    .....000000.....
    ....03322110....
    ....03222110....
    ....04444440....
    ...0332222110...
    ..033223222110..
    ..044444444440..
    ...0000000000...`,
};
const ROBE = {
  down: `
    ....00000000....
    ....33222211....
    ....32222211....
    ....44455444....
    ....32222211....
    ...0322222110...
    ...0322322110...
    ..033223222110..
    ..044444444440..
    ...0000000000...`,
  up: `
    ....00000000....
    ....33222211....
    ....32222211....
    ....44444444....
    ....32222211....
    ...0322222110...
    ...0322322110...
    ..033223222110..
    ..044444444440..
    ...0000000000...`,
  left: `
    .....000000.....
    ....03322110....
    ....03222110....
    ....04444440....
    ....03222110....
    ...0332222110...
    ...0322322110...
    ..033223222110..
    ..044444444440..
    ...0000000000...`,
};
const ARMS = {
  front: `
    .00.
    0331
    0321
    0321
    0781
    .00.`,
  hang: `
    1331.
    1321.
    1321.
    1781.
    .11..`,
  ahead: `
    ..133
    .1321
    1321.
    178..
    .11..`,
  behind: `
    331..
    1321.
    .1321
    ..178
    ..11.`,
};
// Digits: 0 outline, 1 far leg, 2 leg, 3 shoe, 4 its shadow.
const FEET = {
  front: `
    0220
    0220
    0334
    .00.`,
  stand: `
    .....022210.....
    .....022210.....
    ....0333410.....
    .....00000......`,
  a: `
    .....0221100....
    ....02200110....
    ...033400410....
    ....000.0000....`,
  pass: `
    .....022210.....
    .....022110.....
    ....03340140....
    .....000.00.....`,
  b: `
    .....0112200....
    ....01100220....
    ...0141003340...
    ....000..000....`,
};
const EYE = `
  70
  00
  00`;

/**
 * Paint somebody.
 * view is down, up or left. pose is stand, nod, blink, a, pass or b: a and b are the two
 * steps, and pass is the moment between them.
 */
function paint(p, who, view, pose, change = {}) {
  const rise = pose === "pass" ? -1 : 0;
  const nod = rise + (pose === "nod" ? 1 : 0);
  const step = pose === "a" ? 1 : pose === "b" ? -1 : 0;
  const { put, ...place } = placed(p);
  const at = { rise, nod, step, view, pose, put, ...place, ...change };

  if (view !== "up") tail(who, at);
  feet(who, at);
  const body = who.body[view];
  const cloak = who.cloak && view === "up"; // a shell or a cape hides the arms
  if (cloak) arms(who, at);
  put(body, (16 - body.w) / 2, NECK - 1 + (who.low ?? 0) + (who.toes ? 0 : rise)); // a robe always reaches the ground
  if (who.toes && step) put(who.toes, view === "left" ? (step > 0 ? 3 : 8) : step > 0 ? 4 : 9, BASE - 2);
  if (!cloak) arms(who, at);
  if (view === "up") tail(who, at);
  const head = who.head[view];
  const hx = (16 - head.w) / 2, hy = NECK + (who.low ?? 0) - head.h + at.nod;
  put(head, hx, hy);
  eyes(who, at, hx, hy);
  who.front?.(p, at);
}

function tail(who, { put, view, rise, step }) {
  const [image, x, y] = who.tail?.[view] ?? [];
  if (image) put(image, x + (view === "left" ? 0 : step), y + rise);
}

function feet(who, { put, view, pose, step }) {
  if (!who.feet) return;
  const y = BASE - who.feet.front.h;
  if (view === "left") put(who.feet[FEET[pose] ? pose : "stand"], 0, y);
  else {
    put(who.feet.front, 4, y - (step < 0 ? 1 : 0));
    put(who.feet.other, 8, y - (step > 0 ? 1 : 0));
  }
}

function arms(who, { put, view, rise, step }) {
  if (!who.arms) return;
  const y = NECK + (who.low ?? 0) + rise, reach = who.reach ?? 0;
  if (view === "left") {
    if (step > 0) put(who.arms.behind, 7, y);
    else if (step < 0) put(who.arms.ahead, 4, y);
    else put(who.arms.hang, 7, y);
  } else {
    put(who.arms.front, 1 - reach, y - step);
    put(who.arms.other, 15 - who.arms.other.w + reach, y + step);
  }
}

function eyes(who, { put, view, pose }, hx, hy) {
  const spot = who.eyes?.[view];
  if (!spot) return;
  let image = pose === "blink" ? who.lid : who.eye;
  if (who.turned && view === "left") image = image.crop(image.w - 2, 0, 2, image.h); // only the near one
  put(image, hx + spot[0], hy + spot[1]);
  if (view === "down" && !who.turned) put(who.pair ? image.flipX() : image, 16 - image.w - hx - spot[0], hy + spot[1]);
}

/** Where things go on a picture, for the frames that are not made by paint(). */
function placed(p) {
  const left = (p.w - 16) / 2, top = p.h - BASE;
  return { left, top, put: (image, x, y) => p.paste(image, left + x, top + y) };
}

/** Make the picture of a frame larger than the others of its sprite. The feet stay in the middle. */
function widen(p, w, h) {
  p.image = new Image(w, h);
  Object.assign(p, { w, h });
}

/**
 * An arm of two pixels with a line around it, for the poses that the clothes do not have.
 * points are the shoulder, the elbow and the hand. dye is that of a sleeve.
 */
function limb(p, at, points, dye) {
  const dots = [];
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1], [x1, y1] = points[i];
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let j = 0; j <= steps; j++) dots.push([Math.round(at.left + x0 + ((x1 - x0) * j) / steps), Math.round(at.top + y0 + ((y1 - y0) * j) / steps)]);
  }
  const [hx, hy] = dots.at(-1);
  for (const [x, y] of dots) p.rect(x - 1, y, 4, 2, dye[0]).rect(x, y - 1, 2, 4, dye[0]);
  for (const [x, y] of dots) p.rect(x, y, 2, 2, dye[2]);
  for (const [x, y] of dots) p.px(x, y, dye[3]);
  p.rect(hx, hy, 2, 2, dye[7]).px(hx + 1, hy + 1, dye[8]);
}

const IDLE = { idle_down: ["stand", "nod", "blink"], idle_up: ["stand", "nod"], idle_left: ["stand", "nod"] };
const WALK = ["a", "pass", "b", "pass"];

/**
 * Add a person.
 *   head: { down, up, left }: text. down and up are the left half, unless whole is true
 *   body: { down, up, left }: text, or one of the clothes above. dye has the colours of its digits
 *   sleeve: the dye of the arms, if it is not that of the body. none means that the body has them
 *   shoes: the dye of the feet, or null. feetText has others than FEET, such as long thin legs
 *   eyes: { down: [x, y], left: [x, y] } in the head. eye is their picture, and lid that of a
 *     closed one, or fur and lash its colours. pair mirrors the right one, such as for glasses
 *   turned: the head is a bit to the side when it looks down, for long beaks. eye has both eyes
 *   tail: { down, up, left }: [text, x, y]
 *   low: rows that the head and the body are lower, for children and short people
 *   reach: pixels that the arms are further out, for wide ones
 *   toes: the dye of the tips of the shoes that show below a robe
 *   cloak: whether the body covers the arms from behind
 *   front(p, at): paints things on top, such as a scarf
 *   more: other frames and animations
 */
function person(name, { size = [16, BASE], head, whole, body, dye, sleeve = dye, armText = ARMS, shoes, feetText = FEET, toes, eyes, eye = EYE, fur = "6", lash = "1", lid, tail = {}, more, ...rest }) {
  const who = { ...rest, eyes, head: {}, body: {}, tail: {} };
  for (const view of ["down", "up", "left"]) {
    who.head[view] = (view === "left" || whole ? read : both)(head[view]);
    who.body[view] = read(body[view], dye);
    if (tail[view]) who.tail[view] = [read(tail[view][0]), tail[view][1], tail[view][2]];
  }
  if (sleeve !== "none") {
    who.arms = Object.fromEntries(Object.entries(armText).map(([key, text]) => [key, read(text, sleeve)]));
    who.arms.other = who.arms.front.flipX();
  }
  if (shoes) {
    who.feet = Object.fromEntries(Object.entries(feetText).map(([key, text]) => [key, read(text, shoes)]));
    who.feet.other = who.feet.front.flipX();
  }
  if (toes) who.toes = read(`
    333
    444`, toes);
  who.eye = read(eye);
  who.lid = lid ? read(lid) : new Image(who.eye.w, who.eye.h);
  if (!lid) {
    who.lid.data.fill(C[fur]);
    who.lid.data.fill(C[lash], who.eye.w * (who.eye.h - 1));
  }

  const frames = {}, anims = {};
  for (const [anim, poses] of Object.entries(IDLE)) {
    poses.forEach((pose, i) => { frames[`${anim}${i}`] = (p) => paint(p, who, anim.slice(5), pose); });
    anims[anim] = { frames: poses.map((_, i) => `${anim}${i}`), rate: 30 };
  }
  anims.idle_down = { frames: ["idle_down0", "idle_down1", "idle_down0", "idle_down1", "idle_down2", "idle_down1"], rate: 30 };
  for (const view of ["down", "up", "left"]) {
    ["a", "pass", "b"].forEach((pose) => { frames[`walk_${view}_${pose}`] = (p) => paint(p, who, view, pose); });
    anims[`walk_${view}`] = { frames: WALK.map((pose) => `walk_${view}_${pose}`), rate: 8 };
  }
  const extra = more?.(who) ?? {};
  Object.assign(frames, extra.frames);
  Object.assign(anims, extra.anims);
  // Whoever looks right is the picture that looks left, turned around.
  for (const key of Object.keys(frames)) if (key.includes("left")) frames[key.replace("left", "right")] = { flip: key };
  for (const [key, anim] of Object.entries(anims)) {
    if (key.includes("left")) anims[key.replace("left", "right")] = { ...anim, frames: anim.frames.map((frame) => frame.replace("left", "right")) };
  }
  defineSprite(name, { size, frames, anims });
}

// The people with a name

const BELL = [`
  ..b...
  .bqpb.
  bqppb.
  bqppob
  bqpoob
  .bboob
  nn.bb.`, `
  ..bb..
  .bqpb.
  .bqpb.
  bqppob
  bqppob
  bbbbbb
  ..nn..`, `
  ...b..
  .bqpb.
  .bqppb
  bqppob
  bqpoob
  bqobb.
  .bb.nn`].map((text) => read(text));

person("viola", {
  size: [16, 26],
  head: {
    down: `
      .....111
      ....1566
      ...p1655
      ..111554
      .1455111
      .1551677
      .1512677
      ..122267
      ..122267
      .1622267
      .162226p
      .1662266
      .1666667
      ..156660
      ...15666
      ....1111`,
    up: `
      .....111
      ....1566
      ...p1655
      ..111554
      .1455111
      .1451677
      .1512677
      ..122267
      ..122267
      ..122267
      ..122266
      ..152226
      ..155226
      ..155522
      ...15555
      ....1111`,
    left: `
      ..........111...
      .........15661..
      .........165551p
      ........1115541.
      ....1111554111..
      ...177776516551.
      ..17776222226551
      .177222222222651
      .172222222222651
      0022222222226651
      0166662226666651
      .16666666666651.
      ..1166666666551.
      ....11666655511.
      ......111111....`,
  },
  body: {
    down: `
      .....IIIIII.....
      ...IIKLLLLKII...
      ..IKLLLLLLLKJI..
      ..IKLLLppLLKJI..
      ..IJKLLLLLKJJI..
      ...IJKKKKKJJI...
      ...C3IJJJJI2C...
      ...CCCCCCCCCC...`,
    up: `
      .....IIIIII.....
      ...IIKLLLLKII...
      ..IKLLLLLLLKJI..
      ..IKLLLLLLLKJI..
      ..IKLLLLLLKJJI..
      ...IKKLLKKJJI...
      ...CIJKKKJJIC...
      ...CC2IJJI2CC...`,
    left: `
      .....IIIIII.....
      ....IKLLLKJI....
      ...IKLLLLLKJI...
      ...pLLLLLLKJI...
      ...IKLLLLKJJI...
      ...IJKKKKJJI....
      ...C3IJJJI22C...
      ...CCCCCCCCCC...`,
  },
  sleeve: "none", shoes: "0abdc",
  eyes: { down: [3, 9], left: [3, 7] }, pair: true,
  eye: `
    .pp.
    p70p
    p70p
    .pp.`,
  lid: `
    .pp.
    p66p
    p11p
    .pp.`,
  more: (who) => ({
    frames: Object.fromEntries([0, 1, 2].map((i) => [`ring${i}`, (p) => {
      widen(p, 28, BASE);
      paint(p, { ...who, front: (_, at) => {
        limb(p, at, [[11, 16], [14, 13], [15, 8]], "IIKL...65");
        at.put(BELL[i], 14, 10);
      } }, "down", i === 1 ? "blink" : "stand");
    }])),
    anims: { ring: { frames: ["ring0", "ring1", "ring2", "ring1"], rate: 7 } },
  }),
});

const MONOCLE = read(`
  .ppp.
  pH70p
  pH00p
  .ppp.
  ....o`);
const CLOSED_MONOCLE = read(`
  .ppp.
  pvvvp
  psssp
  .ppp.
  ....o`);

person("basso", {
  size: [20, BASE],
  head: {
    down: `
      ....sss...
      ...svvvs..
      ..sv777vs.
      ..sv777vss
      ..svvvvvvv
      .svwvvvvvv
      .svvvvvvvv
      svvvvvvvvv
      svrrvvvvvv
      suZZrrrrrr
      .suZZZZZZZ
      ..suuZZZZZ
      ...sssssss`,
    up: `
      ....sss...
      ...svvus..
      ..svvvuus.
      ..svvvuuss
      ..svvvuuvv
      .svwvvvvvv
      .svvvvvvvv
      svvvvvuvvv
      svvuvvvvvv
      suuvvvvvuv
      .suuuuuuuu
      ..ssuuuuuu
      ....ssssss`,
    left: `
      .....ssss.........
      ....svvvvs........
      ...sv777vus.......
      ...sv777vusss.....
      ..svvvvvvvvvuss...
      .svwvvvvvvvvvuus..
      .svvvvvvvvvvvvus..
      svvvvvvvvvvvvvuus.
      srvvvvvvvvvvvvuus.
      sZrrrrrrrvvvvvuus.
      .sZZZZZZZuuvvuus..
      ..ssZZZZZuuuuus...
      ....sssssssss.....`,
  },
  body: {
    down: `
      ....hhhhhhhhhhhh....
      ...hkkkk7667jjjih...
      ...hkkjjj77jjjjih...
      ...hkjjjjpjjjjjih...
      ...hkjjjjjjjjjiih...
      ...hjjjjjpjjjjiih...
      ....hhjjjjjjiihh....
      ....C3333322221C....`,
    up: `
      ....hhhhhhhhhhhh....
      ...hkkkkkkjjjjjih...
      ...hkkjjjjjjjjjih...
      ...hkjjjjjjjjjjih...
      ...hkjjjjjjjjjiih...
      ...hjjjjppjjjjiih...
      ....hhjjjjjjiihh....
      ....C3333322221C....`,
    left: `
      .....hhhhhhhhh......
      ...hh7kkkjjjjih.....
      ..hkk7jjjjjjjiih....
      ..hpjjjjjjjjjiih....
      ..hkjjjjjjjjjiih....
      ..hpjjjjjjjjiiih....
      ...hhjjjjjjiihh.....
      ....C33322221C......`,
  },
  sleeve: "h5673..vu", reach: 1, shoes: "s23vu",
  eyes: { down: [4, 2], left: [5, 2] }, fur: "v", lash: "s",
  eye: `
    00
    00`,
  front(p, { view, nod, pose, put }) {
    if (view === "down") put(pose === "blink" ? CLOSED_MONOCLE : MONOCLE, 9, 3 + nod);
  },
});

person("poppy", {
  head: {
    down: `
      ...RR...
      ..RVQR..
      ..RVQR..
      ..RUQR..
      ..mUQmmm
      .mpppqqq
      .mppqqqq
      mppommmm
      mpomVVVV
      mpomVVVV
      mpomVVVV
      mpomVVVV
      mppmQVVP
      .mpomUVV
      ..mmoooo
      ....mmmm`,
    up: `
      ...RR...
      ..RUTR..
      ..RTTR..
      ..RTTR..
      ..mTTmmm
      .mpppqqq
      .mppqqqq
      mpppqqqq
      mppppppp
      mppppppp
      mppppppp
      mpoppppp
      mooopppp
      .mooooop
      ..mooooo
      ....mmmm`,
    left: `
      ........RR......
      .......RUQR.....
      .......RUQR.....
      .......RUQR.....
      .....mmmUQm.....
      ....mqqppppm....
      ...mqqqppppom...
      ..mmmmqqppppom..
      .RVVVVmppppppm..
      .RVVVVVmpppppm..
      .RVVVVVmppppom..
      PVVVVVVmppppom..
      .RVVQVVmpppoom..
      ..RUVVmppooom...
      ...RRmooooom....
      .....mmmmm......`,
  },
  low: 2,
  body: {
    down: `
      ....mmmmmmmm....
      ....qppmpppo....
      ...mqppmpppom...
      ...mqpp3pppom...
      ..mqppppppppom..
      ..mmmmmmmmmmmm..`,
    up: `
      ....mmmmmmmm....
      ....qpppppoo....
      ...mqppppppom...
      ...mqppppppom...
      ..mqppppppppom..
      ..mmmmmmmmmmmm..`,
    left: `
      .....mmmmmm.....
      ....mqpppoom....
      ....mqpppoom....
      ...mqpppppoom...
      ...mqpppppoom...
      ...mmmmmmmmmm...`,
  },
  sleeve: "mooppp.VU", armText: {
    front: `
      .00.
      0331
      0321
      0781
      .00.`,
    hang: `
      1331.
      1321.
      1781.
      .11..`,
    ahead: `
      .1331
      1321.
      178..
      .1...`,
    behind: `
      1331.
      .1321
      ..178
      ...1.`,
  },
  shoes: "hiUji",
  eyes: { down: [5, 9], left: [3, 9] }, fur: "V", lash: "R",
});

person("fiddle", {
  head: {
    down: `
      .111....
      14551...
      15543111
      .1445553
      .1455533
      .1677553
      17711162
      77111116
      71111116
      .1117777
      .1677770
      ..167777
      ...11666
      .....111`,
    up: `
      .111....
      14441...
      14444111
      .1445555
      .1455555
      .1455555
      .1445555
      .1444555
      .1444445
      .1344444
      ..133444
      ...11333
      .....111`,
    left: `
      ........111.....
      .......15551....
      ....11115351....
      ...155555544411.
      ..16677555544431
      ..17711777544431
      .177111117754431
      .771111111774431
      0077111166744331
      .177777777444331
      ..1666666644331.
      ...11166643311..
      ......11111.....`,
  },
  body: {
    down: `
      ....rrrrrrrr....
      ....gwffffws....
      ....gwvvvvus....
      ....vvvvvvus....
      ....vvtttuus....
      ....vvvvvuus....
      ....vvvvuuts....`,
    up: `
      ....rrrrrrrr....
      ....gvffffvd....
      ....gfvffvfd....
      ....gffvvffd....
      ....vvvwwvus....
      ....cddvvdcb....
      ....cddvddcb....`,
    left: `
      .....aaaaaa.....
      ....rwvvggfa....
      ....rwvvgffa....
      ....rvvvvfda....
      ....rvvvvvur....
      ....rvtvvuur....
      ....rvvvuuda....`,
  },
  sleeve: "adfgg..54", shoes: "abcdc",
  eyes: { down: [4, 7], left: [4, 6] }, fur: "1", lash: "3",
  eye: `
    70
    00`,
  tail: { left: [`
    .1111.
    155441
    166651
    122221
    .16651
    ..111.`, 10, 15], up: [`
    ..11..
    .1441.
    155441
    122221
    166651
    122221
    .1551.
    ..11..`, 5, 15], down: [`
    .111..
    15541.
    122221
    .16651
    ..111.`, 11, 16] },
});

person("reed", {
  size: [20, 28],
  head: {
    down: `
      .......aaaaa........
      .....aaggffeaa......
      ....agggfffeeda.....
      ....ahjjjjjjiia.....
      .aaaafffffeeeeaaa...
      agggggfffffeeeeedda.
      .aaaaaaaaaaaaaaaaa..
      ....245555555432....
      ....2666666664222...
      ....2666666655.222..
      ...aqqpo666542......
      ..aqppoaa66542......
      apppoaa.265542......
      aaaaa...266542......`,
    up: `
      ........aaaaa.......
      ......aaggffeaa.....
      .....agggfffeeda....
      .....ahjjjjjjiia....
      ...aaaffffffeeeeaaa.
      .aggggfffffffeeeedda
      ..aaaaaaaaaaaaaaaaa.
      .....244455555442...
      .....244222255442...
      ......2422224432....
      .......24224432.....
      .......24454432.....
      .......24454432.....
      .......24455432.....`,
    left: `
      ........aaaaa.......
      ......aaggffeaa.....
      .....agggfffeeda....
      .....ahjjjjjjiia....
      ..aaaaffffffeeeeaaa.
      .aggggfffffffeeeedda
      ..aaaaaaaaaaaaaaaaa.
      .....2455555542.....
      .....26666666522222.
      ..aaa266666655.222..
      aqqqpppp6666542.....
      aaoooooo6666542.....
      ..aaaaaa266542......
      .......2666542......`,
  },
  whole: true, turned: true, low: -5,
  body: {
    down: `
      .....222222.....
      ....zA676zyx....
      ....zA766zyx....
      ....zz767zyx....
      ....zA676zyx....
      ....zz76zzyx....
      ....zA6zzzyx....
      ....66oo5554....
      ....2zzyyyx2....`,
    up: `
      .....222222.....
      ....zAAzzyyx....
      ....zAzzzzyx....
      ....zzzzzyyx....
      ....zzzzyzyx....
      ....zzzzyzyx....
      ....zzzzyzyx....
      ....65555554....
      ....2zzyyyx2....`,
    left: `
      .....222222.....
      ....676zzyx.....
      ....766zzzyx....
      ....6767zzyx....
      ....67zzzzyx....
      ....z7zzzyyx....
      ....zzzzzyyx....
      ....o6655554....
      ....2zzyyyx2....`,
  },
  sleeve: "2344..344",
  shoes: "0123456789",
  feetText: {
    front: `
      ana.
      ana.
      ama.
      ana.
      anoa
      aaaa`,
    stand: `
      .......ana......
      .......ana......
      .......ama......
      .......ana......
      .....annoa......
      .....aaaaa......`,
    a: `
      ......anaba.....
      .....ana.aba....
      .....ama.ama....
      ....ana...aba...
      ..annoa..abba...
      ..aaaaa..aaaa...`,
    pass: `
      ......anaba.....
      ......anaba.....
      ......amamba....
      ......ana.aba...
      ....annoaabba...
      ....aaaaa.aa....`,
    b: `
      ......abana.....
      .....aba.ana....
      .....ama.ama....
      ....aba...ana...
      ..abbba.annoa...
      ..aaaaa.aaaaa...`,
  },
  eyes: { down: [5, 8], left: [8, 8] },
  eye: `
    70..70
    00..00`,
  lid: `
    66..66
    22..22`,
  tail: { left: [`
    222...
    44322.
    .24432
    ..2222`, 10, 14] },
  more: (who) => ({
    frames: Object.fromEntries([0, 1].map((i) => [`fish_left${i}`, (p) => {
      widen(p, 56, 32);
      paint(p, { ...who, arms: null, front: (_, at) => {
        const x = at.left, y = at.top, bob = i;
        p.line(x + 4, y + 14, x - 12, y - 1, "d").line(x + 5, y + 14, x - 4, y + 6, "a");
        p.line(x - 13, y - 1, x - 14, y + 19 + bob, "6");
        p.rect(x - 15, y + 20 + bob, 2, 2, "j").px(x - 15, y + 20 + bob, "7");
        limb(p, at, [[7, 11], [7, 14], [3, 13]], "2344..344");
      } }, "left", i === 1 ? "nod" : "stand");
    }])),
    anims: {
      fish: { frames: ["fish_left0", "fish_left1"], rate: 30 },
      fish_left: { frames: ["fish_left0", "fish_left1"], rate: 30 },
    },
  }),
});

person("brine", {
  head: {
    down: `
      ...CCCCC
      ..C77777
      .C777766
      .C67766p
      ..CDDDpp
      .CDDEEDp
      ..000000
      bcbcdddd
      bdcddddd
      .bcddddd
      .bcddeee
      .bceggg0
      ..beggg0
      ...bbegg
      .....bbb`,
    up: `
      ...CCCCC
      ..C77777
      .C777777
      .C677666
      ..CDDDDD
      .CDEEDDD
      ..CCCCCC
      bcbcdddd
      bdcddddd
      .bcddddd
      .bcccddd
      .bcccccd
      ..bccccc
      ...bbccc
      .....bbb`,
    left: `
      ......CCCCC.....
      ....CC77777C....
      ...C77777766C...
      ...C677776666C..
      ..CppDDDDDDDC...
      .0DpEEDDDDDCC...
      .000000000CCb...
      ...bdddddddbcb..
      ..bddddddddbdcb.
      .0eeedddddddccb.
      .0ggggeddddccb..
      ..bggggeddddcb..
      ...beggdddccb...
      ....bbbbcccb....
      ........bbb.....`,
  },
  body: {
    down: `
      ....CCCCCCCC....
      ....FE77j7ED....
      ....EEE7jEDD....
      ....EpE77pDD....
      ....EEE77EDC....
      ....EpE77pDC....
      ....EED22DDC....`,
    up: `
      ....CCCCCCCC....
      ....FFEEEEDD....
      ....FEEEEEDD....
      ....EEEEEEDD....
      ....EEpEEpDC....
      ....EEECDDDC....
      ....EEECDDDC....`,
    left: `
      .....CCCCCC.....
      ....C7FEEDDC....
      ....C7EEEDDC....
      ....CpEEEDDC....
      ....C7EEEDCC....
      ....CpEEEDDC....
      ....CEEEDDCC....`,
  },
  sleeve: "CCDEpp.dc", shoes: "01231",
  eyes: { down: [4, 8], left: [4, 7] }, fur: "d", lash: "a",
  tail: { left: [`
    .bbb
    bdcb
    bcb.
    bb..`, 12, 19], up: [`
    .bb.
    bdcb
    bdcb
    bccb
    .bb.`, 6, 18] },
});

const CAULDRON = read(`
  ......................
  ......................
  ....0000000000000.....
  ..00233322222222200...
  .0230rrrrrrrrrrr0220..
  .03rtuvvuuuuvvutrr20..
  .02ruvvuuuuuuuvutr20..
  .0220ttuuuuuutt00210..
  003220000000000022100.
  0302333322222222111020
  0203323322222222111020
  .00333222222222211100.
  ..023322222222221110..
  ..012322222222211110..
  ...0122222222111110...
  ....01122221111100....
  ...0200000000000020...
  ...00...........00....`);

person("morwenna", {
  size: [20, BASE],
  whole: true,
  low: 2,
  head: {
    down: `
      ...........IIII.....
      .........IILKKJI....
      ........ILLKKJJKI...
      .......IMLKKKJIIKI..
      ......IMLLKKKJI.II..
      ......ILLKKKKJJI....
      ......IooppoonnI....
      .IIIIIIooppoonnIIII.
      IMMLLLLLLKKKKKKKKKJI
      IKLLLLKKKKKKKKKKKJJI
      .IIJJJJJJJJJJJJJJII.
      ...WXIIIIIIIIIIXW...
      ..WYZYYYYYYYYYYYXW..
      ..WYYYYYYYYYYZYYXW..
      ..WYYYYYYYYYYYYYXW..
      ..WWWWWWWWWWWWWWWW..
      ...WZZZZZZZZZZZZW...
      ....WWWWWWWWWWWW....`,
    up: `
      .....IIII...........
      ....IKLLJII.........
      ...IKIKLLKKI........
      ..IKIIKKLLKKI.......
      ..II.IKKKLLKJI......
      ....IKKKKLLKJJI.....
      ....InooopponnI.....
      .IIIInooopponnIIIII.
      IKLLLKKKKLLLKKKKKKJI
      IKKKKKKKKKKKKKKKKJJI
      .IIJJJJJJJJJJJJJJII.
      ...WXIIIIIIIIIIXW...
      ..WXYYYYYYYYYYYXXW..
      ..WXYYXYYYYYXYYXXW..
      ..WXYYYYYXYYYYYXXW..
      ..WXXYYYYYYYYYXXXW..
      ...WXXXXXXXXXXXXW...
      ....WWWWWWWWWWWW....`,
    left: `
      ...........IIII.....
      .........IILKKJI....
      ........ILLKKJJKI...
      .......IMLKKKJIIKI..
      ......IMLLKKKJI.II..
      ......ILLKKKKJJI....
      ......IooppoonnI....
      .IIIIIIooppoonnIIII.
      IMMLLLLLLKKKKKKKKKJI
      IKLLLLKKKKKKKKKKKJJI
      .IIJJJJJJJJJJJJJJII.
      ...WXIIIIIIIIIXW....
      ..WYYYYYYYYYYYYXW...
      .WYYYYYYYYYYYYYXXW..
      .WYYYYYYYYYZYYYXXW..
      .WWWWWWWWWYYYYYXXW..
      ..WZZZZZZZZYYXXXW...
      ...WWWWWWWWWWWWW....`,
  },
  body: {
    down: `
      ....rrrrrrrr....
      ...rtttsttssr...
      ..rttt9ff9sssr..
      ..rtutssstsssr..
      ..rtutsstssssr..
      ..rssssssssssr..
      .rZZZZZZZZZZZYr.
      ..rrrrrrrrrrrr..`,
    up: `
      ....rrrrrrrr....
      ...rtttttsssr...
      ..rtttttttsssr..
      ..rtutsttssssr..
      ..rtutsstssssr..
      ..rssssssssssr..
      .rZZZZZZZZZZZYr.
      ..rrrrrrrrrrrr..`,
    left: `
      .....rrrrrrr....
      ....rtttttssr...
      ...r9tttttsssr..
      ...r9ttttssssr..
      ...rtutttssssr..
      ..rttutsstsssr..
      ..rZZZZZZZZZYr..
      ...rrrrrrrrrr...`,
  },
  sleeve: "IIJKL..YX", sleeves: "IIJKL..YX", shoes: null, toes: "...ab",
  armText: { ...ARMS, front: `
    .00.
    0331
    0321
    0781
    .00.` },
  eyes: { down: [4, 12], left: [3, 12] }, pair: true,
  eye: `
    qqpW
    p00W
    p00W`,
  lid: `
    YYYW
    WWWW
    YYYW`,
  more: (who) => ({
    frames: Object.fromEntries([0, 1, 2, 3].map((i) => [`stir${i}`, (p) => {
      widen(p, 36, 40);
      const layer = new Painter(20, BASE);
      paint(layer, { ...who, arms: null }, "down", i === 1 ? "nod" : i === 3 ? "blink" : "stand");
      p.paste(layer.image, 8, 2);
      p.paste(CAULDRON, 7, 21);
      // The spoon goes round in the brew, and the brew bubbles
      const x = [13, 17, 22, 18][i], y = [26, 27, 26, 25][i];
      for (const [bx, by] of [[[21, 25], [15, 27]], [[12, 26], [23, 26]], [[14, 25], [19, 28]], [[12, 27], [23, 27]]][i]) p.rect(bx, by - 1, 2, 2, "w").px(bx, by - 1, "q");
      p.line(17, 20, x, y, "a", 2).line(17, 20, x, y, "e").px(x - 1, y, "w").px(x, y, "q").px(x + 1, y, "w");
      p.px([8, 7, 8, 9][i], [22, 18, 14, 11][i], "v").px([28, 29, 28, 27][i], [13, 23, 19, 16][i], "w");
      const at = { left: 0, top: 0 };
      limb(p, at, [[11, 19], [11, 22], [15, 21 + (i & 1)]], who.sleeves);
      limb(p, at, [[23, 19], [23, 21], [18, 19 + (i & 1)]], who.sleeves);
    }])),
    anims: { stir: { frames: ["stir0", "stir1", "stir2", "stir3"], rate: 12 } },
  }),
});

person("cog", {
  size: [20, BASE],
  head: {
    down: `
      .....1.131
      ....131331
      ...1344333
      ..13443333
      .1nnnnnnnn
      .113333333
      7613333333
      7761333333
      6761333333
      .661233344
      ..123344PQ
      ...12344OP
      ....123447
      .....11111`,
    up: `
      .....1.131
      ....131331
      ...1344333
      ..13443333
      .133333333
      .1nnnnnnnn
      761mmmmmmm
      7761333333
      6761333333
      .661233333
      ..12233333
      ...1222222
      ....122222
      .....11111`,
    left: `
      ........1.11........
      .......131331.1.....
      .....1134333131.....
      ....13443333333321..
      ...13443333333321...
      ...1nnnnnnnnnnnnn1..
      ...133333333337621..
      ...133333333376771..
      ...133333333367771..
      .PQ444433333336631..
      .PPO54443333333221..
      ..OO15444333333221..
      ....177113333332..
      .....11..111111.....`,
  },
  body: {
    down: `
      ....22222222....
      ....77dccd66....
      ....776jj665....
      ....77dood65....
      ....776dd665....
      ....77dood55....
      ....776dd655....
      ....66522555....`,
    up: `
      ....22222222....
      ....77777665....
      ....77776665....
      ....76666655....
      ....77666655....
      ....77656655....
      ....77656655....
      ....66522555....`,
    left: `
      .....222222.....
      ....2d776652....
      ....2o776652....
      ....2d766652....
      ....2o766652....
      ....2d766652....
      ....27766552....
      ....26655522....`,
  },
  sleeve: "22567..PO", shoes: "0abdc",
  eyes: { down: [3, 4], left: [3, 4] }, pair: true,
  eye: `
    .pooo.
    pzAABo
    pz70An
    oz00zn
    oyzzzn
    .onnn.`,
  lid: `
    .pooo.
    pzzzzo
    pyyyyn
    o0000n
    oyyyyn
    .onnn.`,
});

person("celesta", {
  size: [16, 28],
  head: {
    down: `
      ..11....
      .1221...
      .1221...
      .57Q5...
      .57Q5...
      .57Q5...
      .57Q5...
      ..57QCCC
      ..CEFFFF
      .CEFFEEE
      .CEF7777
      CEF7HHHo
      CEE77777
      CEE77777
      CED77777
      CDD7Q77P
      .CDD7777
      ..CCDDDD`,
    up: `
      ..11....
      .1221...
      .1221...
      .5665...
      .5665...
      .5665...
      .5665...
      ..566CCC
      ..CEFFFF
      .CEFFFEE
      .CEFFEEE
      CEFFEEEE
      CEFEEEEE
      CEEEEEEE
      CEEEDEEE
      CDEEDEED
      .CDEDDED
      ..CCDDDD`,
    left: `
      .........11.....
      ........1221....
      ........1221....
      .......57Q5.....
      .......57Q5.....
      .......57Q5.....
      ......57Q5......
      ....CC57Q5CC....
      ...CFFF55EEECC..
      ..CFFFFFFEEEDC..
      ..57777FFEEEDDC.
      .5oHHH77FEEEDDC.
      .5777777FEEEDDC.
      .5777777FEEEDDC.
      P7777777EEEDDDC.
      .57Q7777EEEDDC..
      ..577777EEDDDC..
      ...55666CCCCC...`,
  },
  body: ROBE, dye: "DFH7Eo.76", sleeve: "DEGH7..76", shoes: null, toes: "...DC",
  eyes: { down: [4, 12], left: [3, 12] }, fur: "7", lash: "D",
  eye: `
    7D
    DC
    DC`,
});

person("qanun", {
  size: [20, BASE],
  whole: true,
  head: {
    down: `
      ....................
      aa.....aaaaaa.....aa
      aga..aaqpooonaa..aea
      afgaaqqppooonnaaafea
      aefgaqpooooonnagQfda
      .aefapooAAnnnmaQQda.
      .aedaoonzAnnmmaQeda.
      ..aeaoonnnnmmmaeda..
      ...aafggggggffaaa...
      ....afggggggffea....
      ....af7gggg7ffea....
      ....a777007777fa....
      .....a77777777a.....
      ......aaaaaaaa......`,
    up: `
      ....................
      aa.....aaaaaa.....aa
      aea..aapoooonaa..aea
      aefaaqppooonnnaaafea
      adffapooooonnnafffda
      .adfaooooonnnmaffda.
      .adeapoonnnnmmaeeda.
      ..adaoooonnmmmaeda..
      ...aaeaaaaaaaaeaa...
      ....affffffeeeda....
      ....aeffffeeedda....
      ....aeeeeeeeddda....
      .....adddddddda.....
      ......aaaaaaaa......`,
    left: `
      .............aaa....
      .......aaaa.agga....
      .....aaqpooaagfa....
      ....aqqpooonafQga...
      ....aqpoooonaQQga...
      ...aqpooooonnaQda...
      ...aAAooonnnmada....
      ...azAnnnnmmmmaa....
      ....aggggggfffea....
      ...agggggggffeda....
      .0g77gggggfffeda....
      ..a777777gffeda.....
      ...aa77777ffea......
      .....aaaaaaaa.......`,
  },
  body: ROBE, dye: "aA677zp.gf", sleeve: "az677..gf", shoes: null, toes: "...cb",
  eyes: { down: [6, 8], left: [5, 8] }, fur: "g", lash: "a",
  tail: { left: [`
    ..aaa.
    aagfga
    affefa
    .aada.
    ...a..`, 11, 16], up: [`
    ..aa..
    .afga.
    affgga
    afffea
    .aeba.
    ..aa..`, 5, 16] },
});

const HAMMER = read(`
  .000000000.
  06655444330
  05544443320
  04433333210
  .000000000.`);
const SPARKS = [[], [[2, 22, "p"], [0, 19, "q"], [14, 21, "p"], [16, 18, "q"], [3, 15, "7"], [13, 15, "o"], [1, 23, "o"], [16, 23, "o"]],
  [[-1, 17, "o"], [-3, 21, "p"], [17, 15, "p"], [18, 21, "o"], [1, 13, "o"]]];

person("anvil", {
  size: [20, BASE],
  head: {
    down: `
      .......aaa
      .aaa..abcb
      .addaabccb
      .adUdabbcc
      ..addbcccc
      ...acddddd
      ..acdddddd
      ..acdddddd
      ..acddUTTT
      .a7adUTTTT
      .a7aaTRTTT
      ..a7aSSSSS
      ...aaccccc
      .....aaaaa`,
    up: `
      .......aaa
      .aaa..abcc
      .acdaabcbc
      .accdabccb
      ..accbbcbc
      ...acdbccb
      ..acdddbcc
      ..acddddbb
      ..acdddddd
      ..accddddd
      ..acccdddd
      ...accccdd
      ....aacccc
      ......aaaa`,
    left: `
      ........aaaaa.......
      ....aa.abcbbca......
      ...addabcbccbba.....
      ...adUdabbccbcba....
      ...acddddccbbbba....
      ..acdddddddcbcba....
      ..adddddddddcbca....
      .aUTdddddddddcca....
      aUTTTddddddddcca....
      aRTTTa7ddddddcca....
      aTTTTaa7dddddca.....
      .aSSSSa7adddcca.....
      ..aaaaaacccca.......
      ......aaaaaa........`,
  },
  body: {
    down: `
      .....aaaaaaaaaa.....
      ....a4beeeeeeb3a....
      ....a4feeeeeed3a....
      ....a4feeeeeed3a....
      ....a4fedddded3a....
      ....a3feeeeeec3a....
      .....afeeeeddca.....`,
    up: `
      .....aaaaaaaaaa.....
      ....a44e4444d33a....
      ....a444e44d333a....
      ....a4444ed4333a....
      ....a444d44d333a....
      ....abcccbbcccba....
      .....a33333333a.....`,
    left: `
      .....aaaaaaaa.......
      ....af444444ba......
      ...afe4444433a......
      ...afe4444433a......
      ...afecccccc3a......
      ...afeed44333a......
      ....aeed3333a.......`,
  },
  sleeve: "aacdd..Tc", reach: 2, armText: {
    front: `
      .000.
      03331
      03231
      03211
      03281
      07881
      .000.`,
    hang: `
      13321
      13221
      13221
      17781
      .111.`,
    ahead: `
      ..1332
      .13221
      13221.
      1778..
      .111..`,
    behind: `
      3321..
      13221.
      .13221
      ..1778
      ..111.`,
  },
  shoes: "01231",
  eyes: { down: [6, 6], left: [5, 6] }, fur: "d", lash: "a",
  eye: `
    aa
    70
    70`,
  more: (who) => {
    const swing = (left, right, head, { face = "stand", nod = 0, sparks = 0 } = {}) => (p) => {
      widen(p, 36, 36);
      paint(p, { ...who, arms: null, front(_, at) {
        const { left: ox, top: oy, put } = at;
        const [hx, hy] = head;
        p.line(ox + left.at(-1)[0] + 1, oy + left.at(-1)[1] + 1, ox + hx, oy + hy, "a", 2).line(ox + left.at(-1)[0] + 1, oy + left.at(-1)[1], ox + hx, oy + hy, "e");
        put(HAMMER, hx - 5, hy - 2);
        limb(p, at, right, "aacdd..Tc");
        limb(p, at, left, "aacdd..Tc");
        for (const [x, y, colour] of SPARKS[sparks]) p.px(ox + x, oy + y, colour);
      } }, "down", face, { nod });
    };
    return {
      frames: {
        hammer0: swing([[2, 15], [-3, 14], [-3, 9]], [[13, 16], [15, 19], [12, 20]], [-3, 1]),
        hammer1: swing([[2, 15], [-1, 10], [2, 4]], [[13, 16], [15, 19], [12, 20]], [5, -4], { nod: -1 }),
        hammer2: swing([[2, 15], [1, 18], [5, 17]], [[13, 15], [14, 18], [9, 17]], [7, 21], { nod: 2, face: "blink", sparks: 1 }),
        hammer3: swing([[2, 15], [0, 17], [5, 15]], [[13, 15], [15, 17], [9, 15]], [7, 19], { nod: 1, sparks: 2 }),
      },
      anims: { hammer: { frames: ["hammer0", "hammer1", "hammer2", "hammer3"], rate: 8 } },
    };
  },
});

const SCARF = [`
  hh......
  kjhhhh..
  jjkkjjhh
  hhjjjkkh
  ..hhhhjh
  ......h.`, `
  hh...hh.
  kjhhhkjh
  jjkkkjjh
  hhjjjhh.
  ..hhh...`, `
  kjh
  jjh
  kjh
  jjh
  hih
  .h.`, `
  kjh
  jjh
  kjjh
  hjjh
  .hh.`].map((text) => read(text));
const STREAMER = [`
  hhhh...........
  kjkkhhh...hhhh.
  jjjjkkkhhhkkkjh
  hhhjjjjkkkjjhh.
  ...hhhhjjjhh...
  .......hhh.....`, `
  hhh.....hhh....
  kkkhhhhhkkkhh..
  jjjkkkkkjjjkkh.
  hhhjjjjjhhjjjjh
  ...hhhhh..hhhh.`].map((text) => read(text));
const WING = read(`
  CCCC......
  DEEECCC...
  CDDEEEECC.
  .CDDDDDEFC
  ..CCDDCCC.
  ....CC....`);
const GLEE = read(`
  .77
  7..
  ...`);
const CACKLE = [`
  .4554.
  45555.
  .hjjh.
  .3PP3.
  ..33..`, `
  .4554.
  455554
  3hjjh3
  .3hh3.
  ......`].map((text) => read(text));

person("syncope", {
  size: [24, BASE],
  head: {
    down: `
      .......C..CC....
      ..CC..CEC.CEC...
      ..CEC.CFECCDC...
      ...CEECEFEDDC...
      ...CDEEFFEDDCC..
      ..CDEFFFEEDDDC..
      ..CEFEEEEDDDDC..
      .00000000000000.
      0000000000000000
      000000000000000.
      .0D000067600000.
      .0DDD0567640DD0.
      ..CDD0456640DC..
      ...CCD04440CC...
      .....CC000C.....`,
    up: `
      .......C..CC....
      ..CC..CEC.CEC...
      ..CEC.CFECCDC...
      ...CEECEFEDDC...
      ...CDEEFFEDDCC..
      ..CDEFFFEEDDDC..
      ..CEFEEEEDDDDC..
      .00000000000000.
      0000000110000000
      .00000100100000.
      .0DDD0100010DD0.
      .CDDDD0DD0DDDDC.
      ..CDDDDDDDDDDC..
      ...CCDDDDDDCC...
      .....CCCCCC.....`,
    left: `
      .......CC..CC...
      ......CEC.CEC...
      .....CFEC.CEDC..
      ...CCEEFECEDDC..
      ..CDEFFFEEDDC...
      .CDEFFFEEEDDDC..
      .CEEFEEEDDDDDC..
      .0000000000000..
      .00000000000000.
      4000000000000000
      6640000000000.00
      56664400DDDDC..0
      .4456640DDDC....
      ...444CDDDCC....
      ......CCCCC.....`,
  },
  whole: true,
  body: {
    down: `
      ....hhhhhhhh....
      ...hjkkjjjjih...
      ....hhjjjihh....
      ....C777777C....
      ....67777776....
      ....66777766....
      ....CC6666CC....`,
    up: `
      ....hhhhhhhh....
      ...hjkkkjjjih...
      ....hhjjjihh....
      ....7DDDDDD6....
      ....7EDDDDD6....
      ....CDDDDDDC....
      ....CCDDDDCC....`,
    left: `
      .....hhhhhh.....
      ....hjkkjjih....
      ....C7hhhhC.....
      ....777DDDC.....
      ....7777DDC.....
      ....67777CC.....
      ....C666CCC.....`,
  },
  sleeve: "CCDE7..EF", sleeves: "CCDE7..EF", shoes: "01342",
  eyes: { down: [3, 8], left: [3, 8] }, fur: "0", lash: "4",
  eye: `
    77.
    7p0
    770`,
  tail: { down: [`
    .......CCC.
    .....CCFDDC
    ....CDFAzDC
    ....CEAzDDC
    ...CEAzDDC.
    ..CDEzyDC..
    .CDDzyDC...
    CDDDDCC....
    .CDDC......`, 9, 12], left: [`
    CC.......
    DDCC.....
    CEEDCCC..
    .CDAzEEC.
    ..CDDzAFC
    ...CDDDDC
    ....CCCC.`, 10, 16], up: [`
    CEEDC
    CEADC
    CEADC
    CEADC
    CFzDC
    CEzDC
    CDDDC
    .CCC.`, 5, 16] },
  front(p, { view, pose, step, rise, put }) {
    const low = pose === "nod" || pose === "pass" ? 1 : 0;
    if (view === "left") put(SCARF[step ? 1 : low], 10, 13 + rise);
    else put(SCARF[2 + low], view === "up" ? 9 + step : 4 + step, 16 + rise);
  },
  more: (who) => ({
    frames: {
      ...Object.fromEntries(["a", "b"].map((pose, i) => [`dash_left${i}`, (p) => {
        widen(p, 48, BASE);
        const { put } = placed(p);
        put(STREAMER[i], 11, 13);
        put(who.tail.left[0], 11, 15 + i);
        put(who.feet[pose], 0, BASE - 4);
        put(who.body.left, -1, NECK - 1);
        put(WING, 5, 15 + i);
        put(who.head.left, -4, NECK + 1 - who.head.left.h);
        put(who.eye, -1, NECK + 9 - who.head.left.h);
        [[17, 6], [20, 11], [15, 21]].forEach(([x, y], line) => p.line(x + 16 + i * 2, y, x + 20 + i * 2 + line, y, "7"));
      }])),
      ...Object.fromEntries([0, 1].map((i) => [`laugh${i}`, (p) => paint(p, { ...who, eyes: null, arms: null, front(_, at) {
        who.front(p, at);
        const y = 2 + at.nod;
        for (const x of [3, 10]) at.put(GLEE, x, y + 6);
        at.put(CACKLE[i], 5, y + 8);
        limb(p, at, [[2, 15], [1, 18], [4, 18]], who.sleeves);
        limb(p, at, [[12, 15], i ? [14, 13] : [13, 18], i ? [15, 9] : [10, 18]], who.sleeves);
      } }, "down", i ? "stand" : "nod")])),
    },
    anims: {
      dash_left: { frames: ["dash_left0", "dash_left1"], rate: 5 },
      laugh: { frames: ["laugh0", "laugh1"], rate: 9 },
    },
  }),
});

person("fermata", {
  size: [20, 32],
  head: {
    down: `
      ........hhhh........
      .......hkkjjh.......
      ......hkjjjjih......
      ......26666652......
      ....276666666652....
      ....777666666652....
      ......2666666652....
      ......2666666ppa....
      .......26665aopffa..
      .......26652.aaoffa.
      .......26652...aaofa
      .......26652.....aaa
      ......2666542.......
      ......27777652......
      ......257776642.....`,
    up: `
      ........hhhh........
      .......hkjjjh.......
      ......hkjjjjih......
      ......25666542......
      ....275666655472....
      ....776666665577....
      .....2566655442.....
      .....2456555442.....
      ......24555442......
      .......255542.......
      .......255542.......
      .......255542.......
      .......255542.......
      ......26777762......
      ......25666542......`,
    left: `
      ........hhhh........
      .......hkkjjh.......
      ......hkjjjjih......
      ......26666652......
      .....26666666522....
      .....26666666777....
      ..aaaa666666652.....
      afffffp66666552.....
      .aaaooo6666542......
      ....aaaa266542......
      ........26652.......
      ........26652.......
      .......266542.......
      ......26777652......
      ......25777662......`,
  },
  whole: true, turned: true,
  low: -7,
  body: {
    down: `
      ....11177111....
      ...127jiij321...
      ...1327777321...
      ...1327767221...
      ...13226p2211...
      ...1322672211...
      ...13221p2211...
      ...1322212211...
      ...1221111211...
      ...1210330121...
      ...1210330121...
      ...1J10330121...
      ...1K10330K21...
      ...1K1.33.1K1...`,
    up: `
      ....11177111....
      ...1332222221...
      ...1322222211...
      ...1322222211...
      ...1322212211...
      ...1322212211...
      ...132p22p211...
      ...1322112211...
      ...1322112211...
      ...1322112211...
      ...1322112211...
      ...1322102211...
      ...1221.12211...
      ...111...1111...`,
    left: `
      .....1177111....
      ....17732221....
      ....177322221...
      ....177322221...
      ....167322221...
      ....177322221...
      ....167322211...
      .....13222211...
      .....13222211...
      .....103322211..
      .....1033122211.
      ......033.12221.
      ......033.1K221.
      ......033..1KK1.`,
  },
  sleeve: "1123.6.65", armText: {
    front: `
      .00.
      0331
      0321
      0321
      0321
      0321
      0551
      0781
      .00.`,
    hang: `
      .133.
      1331.
      1321.
      1321.
      1321.
      1551.
      1781.
      .11..`,
    ahead: `
      ..133
      ..131
      .1321
      1321.
      1321.
      551..
      781..
      11...`,
    behind: `
      133..
      1321.
      .1321
      .1321
      ..132
      ..155
      ...78
      ...11`,
  },
  shoes: "01330",
  eyes: { down: [7, 4], left: [9, 4] },
  eye: `
    11..11
    70..70
    54..54`,
  lid: `
    66..66
    11..11
    54..54`,
  more: conductor,
});

/** What only the Maestro does. The poses of his arms are [elbow, hand, point of the baton], [elbow, hand]. */
function conductor(who) {
  const pose = (left, right, { view = "down", face = "stand", nod = 0, glint = false } = {}) => (p) => {
    widen(p, 40, 44);
    paint(p, { ...who, arms: null, front(_, at) {
      const [elbow, hand, tip] = left;
      baton(p, at, hand, tip, glint);
      limb(p, at, [[3, 9], elbow, hand], "0123.6.65");
      limb(p, at, [[11, 9], ...right], "0123.6.65");
    } }, view, face, { nod });
  };
  const frames = {
    baton_up0: pose([[-1, 3], [0, -4], [4, -16]], [[14, 13], [12, 17]]),
    baton_up1: pose([[-1, 3], [0, -4], [4, -16]], [[14, 13], [12, 17]], { glint: true }),
    baton_down0: pose([[-3, 8], [-6, 3], [-10, -5]], [[14, 13], [12, 17]]),
    baton_down1: pose([[-1, 12], [1, 16], [-5, 23]], [[14, 13], [12, 17]], { face: "blink", nod: 1 }),
    conduct0: pose([[-3, 6], [-6, 0], [-8, -10]], [[17, 6], [20, 0]]),
    conduct1: pose([[-1, 13], [2, 11], [-6, 6]], [[15, 13], [12, 11]], { nod: 1 }),
    conduct2: pose([[-3, 11], [-8, 9], [-16, 6]], [[17, 11], [22, 9]]),
    conduct3: pose([[-3, 8], [-5, 3], [-12, -3]], [[16, 13], [18, 17]], { face: "blink", nod: 1 }),
    sad0: pose([[0, 13], [1, 17], [-1, 23]], [[14, 13], [13, 17]], { face: "blink", nod: 2 }),
    sad1: pose([[0, 13], [1, 17], [-1, 23]], [[14, 13], [13, 17]], { face: "blink", nod: 3 }),
  };
  [0, 1].forEach((i) => {
    frames[`kneel${i}`] = (p) => {
      widen(p, 40, 44);
      paint(p, { ...who, low: -1, feet: null, arms: null, body: { down: KNEELING }, front(_, at) {
        baton(p, at, [15, 22], [23, 22]);
        limb(p, at, [[3, 15], [1, 18], [4, 20]], "0123.6.65");
        limb(p, at, [[11, 15], [13, 18], [10, 20]], "0123.6.65");
      } }, "down", "blink", { nod: 2 + i });
    };
  });
  return {
    frames,
    anims: {
      baton_up: { frames: ["baton_up0", "baton_up0", "baton_up0", "baton_up1"], rate: 14 },
      baton_down: { frames: ["baton_down0", "baton_down1"], rate: 6, loop: false },
      conduct: { frames: ["conduct0", "conduct1", "conduct2", "conduct3"], rate: 15 },
      sad: { frames: ["sad0", "sad1"], rate: 45 },
      kneel: { frames: ["kneel0", "kneel1"], rate: 45 },
    },
  };
}

const KNEELING = read(`
  .....11177111.....
  ....127jiij321....
  ....1327777321....
  ...132776722211...
  ...132277222211...
  ...132227222211...
  ..12222112222211..
  ..12333003333211..
  .123330000333321..
  .1222211112222211.
  11KK1111111111KK11`);

function baton(p, { left, top }, [x0, y0], [x1, y1], glint) {
  const [a, b, c, d] = [left + x0, top + y0, left + x1, top + y1];
  p.line(a + 1, b, c + 1, d, "1").line(a, b + 1, c, d + 1, "1").line(a, b, c, d, "7");
  if (glint) p.line(c - 2, d, c + 2, d, "q").line(c, d - 2, c, d + 2, "q").px(c, d, "7");
}

// Aria is so small that she has her own drawings. She shines, so the line around her is
// light, and her shadows are blue. A wren holds its tail up

const FROM_BEHIND = `
  .777777.
  .777777.
  .777777.
  777pp777
  .7p7Hp7.
  ..o7Ho..`;

const ARIA = `
  ..........pp..
  ..........p7p.
  ....ppppp.p7Ho
  ...p77777pp7Ho
  ..p7777777p7Ho
  ..p7777777oHo.
  ..pnn77nn7o7o.
  ..pQ7nn7Q77o..
  .p77777777Ho..
  .p777777H7Go..
  .oH77777HGGo..
  ..oHH7HHGGo...
  ...ooooooo....
  ....n..n......`;

/** She turns into light: part of her is gone, and the rest rises as sparks. */
function fading(p, gone) {
  const whole = read(ARIA);
  for (let y = 0; y < whole.h; y++) {
    for (let x = 0; x < whole.w; x++) {
      const colour = whole.get(x, y), luck = hash2(x, y, 7);
      if (!colour) continue;
      if (luck > gone) p.px(x, y, gone > 0.5 && (colour === C.o || colour === C.p) ? "q" : colour);
      else if (luck < gone * 0.3) p.px(x, y - 2 - Math.floor(luck * 12), luck < 0.08 ? "7" : "q");
    }
  }
}

defineSprite("aria", {
  size: [14, 14],
  frames: {
    idle_down0: `
      ..........pp..
      ..........p7p.
      ....ppppp.p7Ho
      ...p77777pp7Ho
      ..p7777777p7Ho
      ..p0777707oHo.
      ..p0777707o7o.
      ..pQ7nn7Q77o..
      .p77777777Ho..
      .p777777H7Go..
      .oH77777HGGo..
      ..oHH7HHGGo...
      ...ooooooo....
      ....n..n......`,
    idle_down1: `
      ..............
      ..........pp..
      ..........p7p.
      ....ppppp.p7Ho
      ...p77777pp7Ho
      ..p7777777p7Ho
      ..p0777707oHo.
      ..p0777707o7o.
      ..pQ7nn7Q77o..
      .p77777777Go..
      .oH77777HGGo..
      ..oHH7HHGGo...
      ...ooooooo....
      ....n..n......`,
    idle_down2: { base: "idle_down0", over: `
      777777
      nn77nn`, at: [3, 5] },
    idle_up0: `
      ..............
      ..............
      ....pppppp....
      ...p777777p...
      ..p77777777p..
      ..p77pppp77p..
      ..p7p7777p7o..
      ..p7p7H7Hp7o..
      .p77p7H7Hp7Ho.
      .p777p7H7p7Go.
      .oH77p7H7oHGo.
      ..oHHo7HooGo..
      ...oooooooo...
      .....n..n.....`,
    idle_up1: `
      ..............
      ..............
      ..............
      ....pppppp....
      ...p777777p...
      ..p77pppp77p..
      ..p7p7777p7o..
      ..p7p7H7Hp7o..
      .p77p7H7Hp7Ho.
      .p777p7H7p7Go.
      .oH77p7H7oHGo.
      ..oHHo7HooGo..
      ...oooooooo...
      .....n..n.....`,
    idle_left0: `
      ...........pp.
      ..........p77p
      ....pppp..p7Ho
      ...p7777pp7Ho.
      ..p77777777Ho.
      ..p7077777Ho..
      nnp7077777Go..
      .no7777H77Go..
      ..pQ77H7HHGo..
      ..p777H7HGGo..
      ..oH777HHGo...
      ...oHHHGGo....
      ....ooooo.....
      .....n.n......`,
    idle_left1: `
      ..............
      ...........pp.
      ..........p77p
      ....pppp..p7Ho
      ...p7777pp7Ho.
      ..p77777777Ho.
      ..p7077777Ho..
      nnp7077777Go..
      .no7777H77Go..
      ..pQ77H7HGGo..
      ..oH777HHGo...
      ...oHHHGGo....
      ....ooooo.....
      .....n.n......`,
    fly0: `
      .pp........pp.
      p77p.pppp.p77p
      pH77p7777p77Ho
      .pH77777777Ho.
      ..p70777707o..
      ..p70777707o..
      ..pQ77nn77Qo..
      ..p77777777o..
      ...oH7777Ho...
      ....oHHHGo....
      .....oooo.....
      ..............
      ..............
      ..............`,
    fly1: `
      ..............
      .....pppp.....
      ....p7777p....
      ...p777777p...
      .ppp077770ppp.
      p777077770777p
      pH77Q7nn7Q77Ho
      .oHH777777HHo.
      ..oooH777Hoo..
      ....oHHHGo....
      .....oooo.....
      ..............
      ..............
      ..............`,
    fly2: `
      ..............
      ..............
      .....pppp.....
      ....p7777p....
      ...p777777p...
      ..p70777707o..
      ..p70777707o..
      ..pQ77nn77Qo..
      .p7777777777o.
      p77oH7777Ho77o
      pHo.oHHGo..oHo
      .o...ooo....o.
      ..............
      ..............`,
    fly_left0: `
      .......ppp....
      ......p777p...
      ...ppp.p77Ho..
      ..p777pp7Ho.pp
      ..p077777Hop7o
      nnp077777H77Ho
      .npQ77777HHHo.
      ..oH7777HHGo..
      ...ooHHHGoo...
      .....oooo.....
      ..............
      ..............
      ..............
      ..............`,
    fly_left1: `
      ..............
      ..............
      ...ppp......pp
      ..p777pppppp7o
      ..p077777777Ho
      nnp077pppp7Ho.
      .npQ7p7777Ho..
      ..oH77pHHHo...
      ...ooHHoooo...
      .....ooo......
      ..............
      ..............
      ..............
      ..............`,
    fly_left2: `
      ..............
      ..............
      ...pppp.....pp
      ..p7777pppppHo
      ..p077777777Ho
      nnp07777777Ho.
      .npQ7p777pHo..
      ..oH7p777Hoo..
      ...ooHp77Ho...
      .....oo7Ho....
      .......oo.....
      ..............
      ..............
      ..............`,
    idle_right0: { flip: "idle_left0" },
    idle_right1: { flip: "idle_left1" },
    fly_right0: { flip: "fly_left0" },
    fly_right1: { flip: "fly_left1" },
    fly_right2: { flip: "fly_left2" },
    fly_up0: { base: "fly0", over: FROM_BEHIND, at: [3, 3] },
    fly_up1: { base: "fly1", over: FROM_BEHIND, at: [3, 3] },
    fly_up2: { base: "fly2", over: FROM_BEHIND, at: [3, 4] },
    fade0: (p) => fading(p, 0.25),
    fade1: (p) => fading(p, 0.55),
    fade2: (p) => fading(p, 0.85),
    sing0: { base: "idle_down0", over: `
      777777
      nn77nn
      Q7nn7Q
      77NN77
      777777`, at: [3, 5] },
    sing1: `
      ..........pp..
      ....ppppp.p7p.
      ...p77777pp7Ho
      ..p7777777p7Ho
      ..p7777777pHo.
      ..pnn77nn7o7o.
      ..pQ7nn7Q77o..
      .pp7nNNn777oo.
      p777nOOn77777o
      oH777nn777HGGo
      .ooH7777HGGoo.
      ..oHHHHGGGo...
      ...ooooooo....
      ....n..n......`,
  },
  anims: {
    idle_down: { frames: ["idle_down0", "idle_down1", "idle_down0", "idle_down1", "idle_down2", "idle_down1"], rate: 24 },
    idle_up: { frames: ["idle_up0", "idle_up1"], rate: 24 },
    idle_left: { frames: ["idle_left0", "idle_left1"], rate: 24 },
    idle_right: { frames: ["idle_right0", "idle_right1"], rate: 24 },
    walk_down: { frames: ["fly0", "fly1", "fly2", "fly1"], rate: 5 },
    walk_up: { frames: ["fly_up0", "fly_up1", "fly_up2", "fly_up1"], rate: 5 },
    walk_left: { frames: ["fly_left0", "fly_left1", "fly_left2", "fly_left1"], rate: 5 },
    walk_right: { frames: ["fly_right0", "fly_right1", "fly_right2", "fly_right1"], rate: 5 },
    fly: { frames: ["fly0", "fly1", "fly2", "fly1"], rate: 5 },
    fly_left: { frames: ["fly_left0", "fly_left1", "fly_left2", "fly_left1"], rate: 5 },
    fly_right: { frames: ["fly_right0", "fly_right1", "fly_right2", "fly_right1"], rate: 5 },
    sing: { frames: ["sing0", "sing1"], rate: 15 },
    fade: { frames: ["fade0", "fade1", "fade2"], rate: 24, loop: false },
  },
});

// The people without a name

const SPEAR = read(`
  .2.
  272
  275
  242
  mnm
  .e.
  .e.
  .d.
  .e.
  .d.
  .e.
  .d.
  .e.
  .d.
  .e.
  .d.
  .d.
  .c.
  .d.
  .c.
  .c.
  .b.`);
const FIST = read(`
  .22.
  2772
  2762
  .22.`);
const LANTERN = read(`
  .44.
  2pp2
  oqqo
  opqo
  2222`);

person("villager_a", { // a mouse in a red dress
  head: {
    down: `
      .2222...
      26QQ62..
      2QPQQ522
      2QQQQ555
      26QQ5666
      .2256666
      ..256666
      ..266666
      ..266666
      ..2Q6666
      ..22667P
      ...22666
      ....2222`,
    up: `
      .2222...
      266552..
      26555522
      25555555
      25555666
      .2255666
      ..256666
      ..256666
      ..255666
      ..255566
      ..225555
      ...22555
      ....2222`,
    left: `
      ........222.....
      ......225552....
      ....222QQQ552...
      ..22666QQQ552...
      ..26666QQQ552...
      .266666655552...
      .266666666552...
      P266666666552...
      .226Q66666552...
      ..2266666522....
      ....222222......`,
  },
  body: DRESS, dye: "hijk7p.65", shoes: "0abdc",
  eyes: { down: [4, 6], left: [3, 5] }, fur: "6",
  tail: { left: [`
    ...NN
    ..NPN
    .NPN.
    NPN..
    NN...`, 11, 17], up: [`
    NN.....
    PPNNN.N
    .NPPPNP
    ..NNNN.`, 8, 20] },
});

person("villager_b", { // a drake in blue dungarees
  head: {
    down: `
      ....rrrr
      ...rtuvv
      ..rtuvvv
      ..rtuuvv
      ..rtuuuu
      ..rtuuuu
      ..rtuupp
      ..rtnppq
      ...rnooo
      ...rtnnn
      ...27777
      ....2666`,
    up: `
      ....rrrr
      ...rtuuu
      ..rtuuvv
      ..rtuuuu
      ..rtuuuu
      ..rtuuuu
      ..rttuuu
      ..rttttt
      ...rtttt
      ...rsttt
      ...27777
      ....2666`,
    left: `
      .....rrrrr......
      ....rvvuutr.....
      ...rvvuuuttr....
      ...ruuuuuutr....
      ...ruuuuuutr....
      .nnpuuuuuutr....
      npqppuuuuutr....
      npppputuuttr....
      .nnnnrtuutr.....
      .....rtuutr.....
      .....277762.....
      .....266662.....`,
  },
  body: {
    down: `
      ....00000000....
      ....fFeffDdd....
      ....fFEEEDdd....
      ....eEpEpDDd....
      ....FEEEEDDC....
      ....FEEDEEDC....
      ....EEEDEDDC....`,
    up: `
      ....00000000....
      ....feFffDdd....
      ....eeeFDddd....
      ....eeeFDddd....
      ....FEEEEDDC....
      ....FEEDEEDC....
      ....EEEDEDDC....`,
    left: `
      .....000000.....
      ....aeFfedda....
      ....aFEEDdda....
      ....CFEEDdda....
      ....CFEEEDDC....
      ....CFEEEDDC....
      ....CEEEEDCC....`,
  },
  sleeve: "abdef..db", shoes: "0CDon",
  eyes: { down: [3, 4], left: [4, 3] }, fur: "u", lash: "r",
  tail: { left: [`
    ..ab
    abdb
    bdeb
    .bb.`, 11, 17], up: [`
    .aa.
    adea
    bdeb
    .bb.`, 6, 18] },
});

person("villager_c", { // a ginger cat
  head: {
    down: `
      .bb.....
      .bob....
      .bQob...
      .bQoobbb
      .boooono
      .bppoono
      bboooooo
      bnoooooo
      bnoooo77
      .bQoo77P
      .bnoo777
      ..bnoo66
      ...bbbbb`,
    up: `
      .bb.....
      .bob....
      .boob...
      .boonbbb
      .bpooono
      .bpooono
      .boooooo
      .bnonnoo
      .bnooooo
      .bnonnoo
      .bnnoooo
      ..bnnnnn
      ...bbbbb`,
    left: `
      ......bb........
      .....bob...bb...
      .....bQob.bob...
      ....boQobbnob...
      ...bpooonoonob..
      ..bpooooonooob..
      ..booooooooonb..
      .b7oooooononob..
      P777ooooooonnb..
      b777Qooooononb..
      .b66oooooonnb...
      ..bb6ooonnbb....
      ....bbbbbb......`,
  },
  body: DRESS, dye: "xxyzBp.on", shoes: "0abdc",
  eyes: { down: [4, 6], left: [4, 6] }, fur: "o", lash: "b",
  tail: { left: [`
    .bb.
    bonb
    .bob
    bnob
    boob
    bbb.`, 12, 15], up: [`
    .bb..
    bonb.
    .bonb
    .bonb
    bonb.
    .bb..`, 7, 16] },
});

person("villager_d", { // a dog with a red neckerchief
  head: {
    down: `
      ....aaaa
      ..aadffg
      .addeffg
      acddeffg
      accdefgg
      accdefgg
      accdeggg
      accdeg77
      acca7770
      .aaae777
      ..aef777
      ...aefPP
      ....aaaa`,
    up: `
      ....aaaa
      ..aadeee
      .addeeff
      acddeeff
      accdeeee
      accdeeee
      accdeeee
      accddeee
      accadddd
      .aaadddd
      ..acdddd
      ...accdd
      ....aaaa`,
    left: `
      .....aaaaa......
      ....agffeeaa....
      ...agffeddccda..
      ...affeedcccda..
      ..aggfeedcccba..
      ..agggfeedccba..
      .aggggffedccba..
      a07777ffedcba...
      a77777ggedba....
      .a7777gfeda.....
      ..aPP7gfeda.....
      ...aaaffeda.....
      ......aaaa......`,
  },
  body: {
    down: `
      ....aaaaaaaa....
      ....jkkjjjih....
      ....tjkkjiut....
      ....vujjiuts....
      ....vuuuuuts....
      ....444ff333....
      ....vuuuuuts....`,
    up: `
      ....aaaaaaaa....
      ....jkkjjjih....
      ....vukjiuts....
      ....vuuiuuts....
      ....vuuuuuts....
      ....44444333....
      ....vuuuuuts....`,
    left: `
      .....aaaaaa.....
      ....hkkjjjih....
      ....rkjjiuur....
      ....rvjuuutr....
      ....rvuuuutr....
      ....24444332....
      ....rvuuuutr....`,
  },
  sleeve: "rstuv..fd", shoes: "0abdc",
  eyes: { down: [4, 5], left: [4, 5] }, fur: "f", lash: "a",
  tail: { left: [`
    ..aa
    .aea
    adfa
    ada.
    .a..`, 11, 15], up: [`
    .aa.
    afea
    aeda
    .aa.`, 6, 18] },
});

person("villager_e", { // an old goat
  head: {
    down: `
      ..WW....
      .WZYW...
      .WYXW222
      ..WYX677
      222W6777
      25667777
      .2256777
      ..266777
      ..266777
      ..256777
      ..25667Q
      ...2567P
      ....2566
      .....277
      ......26`,
    up: `
      ..WW....
      .WZYW...
      .WYXW222
      ..WYX566
      222W5667
      24556677
      .2255667
      ..255666
      ..255666
      ..255566
      ..245555
      ...24555
      ....2222`,
    left: `
      .......WWWW.....
      ......WZYYXW....
      ......WWWXYW....
      .....2667YXW....
      ....26777XW22...
      ...26777766552..
      ..277777766652..
      ..2777777622222.
      .277777776652...
      .P77777766652...
      .27Q777766552...
      ..22667766552...
      ....7726652.....
      ....672222......
      .....6..........`,
  },
  body: TUNIC, dye: "ImnopI.53", shoes: "0IJ43",
  eyes: { down: [4, 7], left: [4, 6] },
  eye: `
    222
    p00
    qpp`,
  lid: `
    777
    222
    666`,
  pair: true,
});

person("villager_f", { // a hedgehog with an apron
  head: {
    down: `
      ...a..a.
      .a.aabae
      .abebceb
      aacbebcc
      abebcggg
      .abcgggg
      aecggggg
      abcggggg
      .abggggg
      aebQgggg
      .abfggg0
      ..aafggg
      ....aaaa`,
    up: `
      ...a..a.
      .a.aabae
      .abebceb
      aacbebcc
      abebcebc
      .abcebcb
      aebecbec
      abcbecbb
      .abecbec
      aebcbecb
      .abecbcb
      ..aabbeb
      ....aaaa`,
    left: `
      ......a..a..a...
      ...aaabaabaea...
      ..affbebcebeaa..
      .agggfbecbceba..
      .agggggcebecbea.
      .aggggggbcbeba..
      .aggggggcebcbea.
      0ggggggfbcebea..
      .agQgggfcebcbea.
      ..aaggffbeceba..
      ....aaaffbbaa...
      .......aaaa.....`,
  },
  body: {
    down: `
      ....00000000....
      ....KL7777KJ....
      ....KL7777KJ....
      ....K766667J....
      ...K77777776J...
      ..KL7776K7763J..
      ..IIIIIIIIIIII..`,
    up: `
      ....00000000....
      ....K7KKK7KJ....
      ....K7LKK7KJ....
      ....66777666....
      ...KLK7K7KKJJ...
      ..KLK77K77KKJJ..
      ..IIIIIIIIIIII..`,
    left: `
      .....000000.....
      ....I77KKKJI....
      ....I77KKKJI....
      ....I666776I....
      ...I777LKKKJI...
      ..I7776LKKKKJI..
      ..IIIIIIIIIIII..`,
  },
  sleeve: "IIJKL..fd", shoes: "0abdc",
  eyes: { down: [4, 6], left: [3, 4] }, fur: "g", lash: "a",
});

person("villager_g", { // a sheep in a teal dress
  head: {
    down: `
      ....bbbb
      ..bb7777
      .b777g77
      .b7g7777
      b777777g
      b77g7g77
      .b9gg9gg
      bUbTUUUU
      .bTUUUUU
      ..bUUUUU
      ..bQUUUU
      ..bTUUUP
      ...bTUUU
      ....bbbb`,
    up: `
      ....bbbb
      ..bb7777
      .b777g77
      .b7g7777
      b777777g
      b77g7g77
      .b77777g
      b7g77g77
      .b7777g7
      .bg7g777
      .bg977g9
      ..b9g9g9
      ...b9999
      ....bbbb`,
    left: `
      ......bbbbb.....
      ....bb77777bb...
      ...b7777g7777b..
      ..b777g777g77gb.
      ..b7g77777777gb.
      ..bgg7g77g7g7gb.
      ..bUUbbbgg7gg9b.
      .bUUUUUUbbbb99b.
      .bUUUUUUTUUUb9b.
      .PUUUUUUTTTTb9b.
      .bUUQUUUTbbbgb..
      ..bTUUUTg7g9b...
      ...bbbbbbbbb....`,
  },
  body: DRESS, dye: "xxyzgg.UT", sleeve: "bd9g7..UT", shoes: "0abcb",
  eyes: { down: [4, 8], left: [3, 7] }, fur: "U", lash: "b",
});

person("villager_h", { // an old tortoise
  size: [20, BASE],
  head: {
    down: `
      ...WWWWW
      ..WYYZZg
      .WXYZZgg
      .WYYZZZZ
      WX777ZZZ
      WXYYZZZZ
      WXYYZZZZ
      WXYYZZZX
      .WXYYZZZ
      .WXXXXXX
      ..WXYYZZ
      ...WWWWW`,
    up: `
      ...WWWWW
      ..WYYZZZ
      .WXYYZZZ
      .WXYYYZZ
      WXXYYYYY
      WXXYYYYY
      WXXYYYYY
      WXXYYYYY
      .WXXYYYY
      .WXXXYYY
      ..WXXXXX
      ...WWWWW`,
    left: `
      ....WWWWWW......
      ..WWgZZZYYWW....
      ..WgZZZZZYYXW...
      .WZZZZZZZYYXW...
      .WZ7777ZZYYXW...
      WZZZZZZZZYYXW...
      WZZZZZZZZYYXW...
      WXXXXXZZZYYXW...
      .WZZZZXZYYXXW...
      ..WXXXYYYXXW....
      ...WWWWYYXW.....
      .......WWW......`,
  },
  body: {
    down: `
      ......WXYYXW......
      ..aa.hhhhhhhh.aa..
      .aeeahjkkkjihaeca.
      .aeahgjjjjifhamma.
      aeeahfgjjiffehncca
      aenahfffkifeehoncb
      aoeahfffjifeehmoda
      adoaheeeffeedhamca
      addahfffffeedhadba
      .aabheeeeeddchbaa.`,
    up: `
      ......aaaaaa......
      ...aaaeffedaaaa...
      ..aefffaeedadcba..
      .aefffeaeeddadcba.
      .aeffeaooonnadcca.
      .aaaaaoppoonnaaaa.
      .aeeeeaoonnnadcca.
      .addeeemnnnmadcba.
      ..adddeaaaadccba..
      ...aaaaacbcaaaa...`,
    left: `
      .....WXXXaaaa.....
      ....hhhhhaeeeaa...
      ....hkjhaeefeada..
      ...agjhafeeoaedda.
      ...agfafeeaonadca.
      ...affafeaaoonaca.
      ...agfaeeeaanadcb.
      ...affadeeddaaccb.
      ...agfaaddddccbb..
      ....aeeeaabbbbb...`,
  },
  cloak: true, reach: 1, low: 1,
  sleeve: "WWXYZ..ZX", shoes: "WXXYX",
  eyes: { down: [3, 5], left: [3, 5] },
  eye: `
    XX
    70
    00`,
  lid: `
    ZZ
    WW
    ZZ`,
});

const KIDS = {
  down: `
    ....00000000....
    ....33222211....
    ....44444444....
    ....33222211....
    ....44444444....`,
  up: `
    ....00000000....
    ....33222211....
    ....44444444....
    ....33222211....
    ....44444444....`,
  left: `
    .....000000.....
    ....03322110....
    ....04444440....
    ....03322110....
    ....04444440....`,
};
const SHORT_ARMS = {
  front: `
    .00.
    0331
    0321
    0781
    .00.`,
  hang: `
    1331.
    1321.
    1781.
    .11..`,
  ahead: `
    .1331
    1321.
    178..
    .1...`,
  behind: `
    1331.
    .1321
    ..178
    ...1.`,
};

person("kid_a", { // a chick that still wears its egg
  low: 2,
  head: {
    down: `
      ....2222
      ..226777
      ..267777
      .2677777
      .2677777
      .2657627
      .m2mm2p2
      mpqppppp
      mppppppp
      mpppppnn
      mpppppoq
      .mPpppnn
      .moopppp
      ..mmmmmm`,
    up: `
      ....2222
      ..225677
      ..256777
      .2566777
      .2566677
      .2556626
      .m2mm2p2
      mppppppp
      mppppppp
      mppppppp
      moppppop
      .mopoppo
      .moooooo
      ..mmmmmm`,
    left: `
      .....22222......
      ...227777622....
      ..27777776652...
      ..27777776652...
      .2777777766652..
      .2677267762652..
      .m2mm2m22m2m2...
      .mqqppppppppom..
      .mqpppppppppom..
      nppppppppppoom..
      nnpppppppppoom..
      .mpPpppppppom...
      .mpppppppooom...
      ..mmmmmmmmmm....`,
  },
  body: {
    down: `
      ...mmmmmmmmmm...
      ...mqqppppoom...
      ...mqqqpppoom...
      ...mpppppooom...
      ....mmoooomm....`,
    up: `
      ...mmmmmmmmmm...
      ...mpppppooom...
      ...mppppooonm...
      ...mpppqpooom...
      ....mmopomm.....`,
    left: `
      ....mmmmmmm.....
      ...mqqpppoom.mm.
      ...mqqppppooopm.
      ...mpppppoooom..
      ....mmoooomm....`,
  },
  sleeve: "mmopq..po", armText: SHORT_ARMS, shoes: "mnnon",
  eyes: { down: [4, 8], left: [3, 7] }, fur: "p", lash: "m",
});

person("kid_b", { // a kitten in a striped jumper
  low: 2,
  head: {
    down: `
      .22.....
      .252....
      .2Q52...
      .2Q55222
      .2555535
      .2665535
      22555555
      24555555
      24555577
      .2Q5577P
      .2455777
      ..245566
      ...22222`,
    up: `
      .22.....
      .252....
      .2552...
      .2555222
      .2655535
      .2655535
      .2555555
      .2453355
      .2455555
      .2453355
      .2445555
      ..244444
      ...22222`,
    left: `
      ......22........
      .....252...22...
      .....2Q52.252...
      ....25Q522452...
      ...26555355432..
      ..265555535552..
      ..255555555542..
      .2755555545352..
      P7775555555442..
      2777Q555545342..
      .266555555442...
      ..2265554422....
      ....222222......`,
  },
  body: KIDS, dye: "hhjk7..54", shoes: "0CDED", armText: SHORT_ARMS,
  eyes: { down: [4, 6], left: [4, 6] }, fur: "5", lash: "2",
  tail: { left: [`
    .22.
    2542
    .252
    2452
    2552
    .22.`, 12, 15], up: [`
    .22..
    2542.
    .2542
    .2542
    2542.
    .22..`, 7, 17] },
});

person("guard", { // a goose of the city guard, with a spear
  size: [20, BASE],
  head: {
    down: `
      ......CC
      .....CFF
      .....CEF
      ...222EF
      ..25672E
      .2456672
      .24ppppp
      .2oooooo
      ..236777
      ..267777
      ..26777o
      ...267oq
      ...256on
      ....2677`,
    up: `
      ......CC
      .....CFF
      .....CEF
      ...222EF
      ..25672E
      .24566CE
      .2455665
      .24ppppp
      .2oooooo
      ..245566
      ..256666
      ...25666
      ...25666
      ....2566`,
    left: `
      .......CCCC.....
      ......CFFEEC....
      .....2CEEEEDC...
      ....2772CDEDC...
      ...276665CDDC...
      ..2766665542C...
      ..2ppppppooo2...
      .2oooooooonnn2..
      ..2777776662....
      .27777777662....
      nqo777776652...
      noon7776652....
      .nn2277662......
      ....277662......`,
  },
  body: {
    down: `
      ....CCCCCCCC....
      ....EFFpFEED....
      ....EFEpEEED....
      ....pppppppo....
      ....EFEpEEED....
      ....EFEpEEDD....
      ....EEDoDDDC....`,
    up: `
      ....CCCCCCCC....
      ....EFFFFEED....
      ....EFFEEEED....
      ....ooooooon....
      ....EFFEEEED....
      ....EFEEEEDD....
      ....EEDDDDDC....`,
    left: `
      .....CCCCCC.....
      ....CpFEEEDC....
      ....CpFEEEDC....
      ....CoooooonC...
      ....CpFEEEDC....
      ....CpFEEEDC....
      ....CoEEDDDC....`,
  },
  sleeve: "23567..76", shoes: "2mnon",
  eyes: { down: [4, 8], left: [3, 8] }, fur: "7", lash: "2",
  eye: `
    22
    70
    00`,
  front: (p, at) => spear(at),
});

function spear({ put, view, rise, step }) {
  const x = view === "up" ? 14 : view === "left" ? -1 : 0;
  put(SPEAR, x - 1, 1 + rise + (view === "left" ? 0 : step));
  // The hand that holds it
  if (view === "left") put(FIST, -1, 16 + rise);
}

person("miner", { // a mole with a lamp
  head: {
    down: `
      ....mmmm
      ..mmpqqq
      .mppqpp1
      .moppp17
      .moopp17
      mnnnnnn1
      mmmmmmmm
      .1233333
      .1233333
      .1233344
      .1233445
      ..12344P
      ...1234P
      ....1111`,
    up: `
      ....mmmm
      ..mmpqqq
      .mppqppp
      .mopppnp
      .moopppp
      mnnnnnnn
      mmmmmmmm
      .1233333
      .1233333
      .1233333
      .1223333
      ..122222
      ...12222
      ....1111`,
    left: `
      .....mmmmm......
      ...mmqqqppmm....
      ..11pqpppppom...
      .1771pppppnom...
      .177qppppnoom...
      mm11nnnnnnnnnm..
      mmmmmmmmmmmmmm..
      ..1333333333321.
      ..1333333333321.
      114443333333321.
      P44433333333221.
      PO154433333221..
      ...1111333221...
      .......1111.....`,
  },
  body: {
    down: `
      ....11111111....
      ....jDkkkjDi....
      ....jDkkkjDi....
      ....DEEEEEDC....
      ....DE7EE7DC....
      ....DEEEEDDC....
      ....DEEDEDDC....`,
    up: `
      ....11111111....
      ....jDkkkjDi....
      ....jDkkjjDi....
      ....DEEEEEDC....
      ....DEEEEEDC....
      ....DEEDEDDC....
      ....DEEDEDDC....`,
    left: `
      .....111111.....
      ....1kkDjji1....
      ....1kkDjji1....
      ....CEEEEDDC....
      ....CEEEEDDC....
      ....CEEEDDDC....
      ....CEEEDDCC....`,
  },
  sleeve: "11ijk..PO", shoes: "0CDcb",
  eyes: { down: [4, 7], left: [4, 7] }, fur: "3", lash: "1",
  eye: `
    70
    00`,
  front(p, { put, view, rise, step }) {
    if (view === "down") put(LANTERN, 0, 19 + rise - step);
    else if (view === "up") put(LANTERN, 11, 19 + rise + step);
    else put(LANTERN, step > 0 ? 10 : step < 0 ? 2 : 6, 19 + rise);
  },
});

person("sailor", { // a gull with a sailor's cap
  head: {
    down: `
      ...DDDDD
      ..D77777
      ..D67777
      ..DEEEEE
      .D777777
      ..DDDDDD
      ..256777
      ..267777
      ..267777
      ..26777p
      ..2567po
      ...267oj
      ...2567n
      ....2222`,
    up: `
      ...DDDDD
      ..D77777
      ..D66777
      ..DEEEEE
      .D667777
      ..DDDDDD
      ..256666
      ..256677
      ..256677
      ..256666
      ..245666
      ...24555
      ...24555
      ....2222`,
    left: `
      .....DDDDD......
      ....D777776D....
      ....D777766D....
      ....DEEEEEDDDD..
      ...D77777766DED.
      ....DDDDDDDD.DD.
      ....26777752....
      ...277777752....
      ...277777752....
      .npp77777752....
      npooo7777652....
      nn.j27776652....
      ....2677652.....
      .....22222......`,
  },
  body: {
    down: `
      ....22222222....
      ....EE7jj7ED....
      ....7E7jj7E6....
      ....EE77j7ED....
      ....77777766....
      ....EEEEEEDD....
      ....77777666....`,
    up: `
      ....22222222....
      ....EEEEEEDD....
      ....E777777D....
      ....EEEEEEDD....
      ....77777766....
      ....EEEEEEDD....
      ....77777666....`,
    left: `
      .....222222.....
      ....DjEEEED2....
      ....7j777E62....
      ....DEEEEDD2....
      ....77777662....
      ....DEEEEDD2....
      ....77777662....`,
  },
  sleeve: "22456..32", shoes: "2CDon",
  eyes: { down: [4, 7], left: [4, 7] }, fur: "7", lash: "2",
  eye: `
    22
    70
    00`,
  tail: { left: [`
    22..
    5532
    3112
    .22.`, 11, 18], up: [`
    2552
    2352
    2112
    .22.`, 6, 18] },
});

person("monk", { // a penguin of the cathedral
  low: 1,
  head: {
    down: `
      ....aaaa
      ..aacddd
      .acddddd
      .acdcccc
      acdcaaaa
      acda1111
      acd17711
      acd77777
      acd77777
      acd7777o
      acd767on
      .acdQ777
      ..accccc
      ...aaaaa`,
    up: `
      ....aaaa
      ..aacddd
      .acddddd
      .acddddd
      acdddddd
      acdddddd
      acdddddd
      accddddd
      accddddd
      acccdddd
      accccccc
      .acbcccc
      ..aacccc
      ....aaaa`,
    left: `
      ......aaaaa.....
      ....aacdddda....
      ...accdddddda...
      ...acadddddcca..
      ..aa1accdddcca..
      ..a111accddccca.
      .a17771acddccca.
      .a77777acddccca.
      nno7777acddccba.
      .nn7777accdccba.
      ..a7Q77accccba..
      ...a77aacccbba..
      ....aaaacccba...
      .......aaaaa....`,
  },
  body: {
    down: `
      ....aaaaaaaa....
      ....ddddddcc....
      ....dddccdcb....
      ....ggggggff....
      ....dddfgdcb....
      ...addddfddcba..
      ...addcddgdcba..
      ..aedcdddcdccba.
      ...aaaaaaaaaa...`,
    up: `
      ....aaaaaaaa....
      ....eddddddc....
      ....dddddddc....
      ....ggggggff....
      ....dddddddc....
      ...adddddddcba..
      ...addcdddccba..
      ..aedcdddcdccba.
      ...aaaaaaaaaa...`,
    left: `
      .....aaaaaa.....
      ....aedddcca....
      ....aedddcca....
      ....aggggffa....
      ....aeddfdca....
      ...aeddddgcca...
      ...aedddcddcba..
      ..aeddcdddccba..
      ...aaaaaaaaaa...`,
  },
  sleeve: "aacde..11", shoes: null, toes: "...on",
  eyes: { down: [4, 7], left: [3, 6] }, fur: "7", lash: "1",
  eye: `
    70
    00`,
});

person("nomad", { // a lizard with a sand cloak
  head: {
    down: `
      ....hhhh
      ..hhjkkk
      .hjjkkjj
      .hijjjjj
      .hhiiiii
      ..hhhhhh
      .xAABBBB
      xyAABBBB
      xzAAABBB
      xzAAAAAA
      xzzAA1AA
      .xxxxxxx
      ..xBBBBB
      ...xxxxx`,
    up: `
      ....hhhh
      ..hhjkkk
      .hjjkkjj
      .hjjjjjj
      .hiijjjj
      ..hhhiij
      .xzzhhih
      xyzzAhjj
      xyzzzhjj
      xyyzzhij
      .xyyyhii
      .xyyyyhh
      ..xxyyyy
      ....xxxx`,
    left: `
      ......hhhhh.....
      ....hhkkkjjhh...
      ...hkkkjjjjiih..
      ...hjjjjjjiiih..
      ...hhiiiiiiihh..
      ....hhhhhhhhjkh.
      ...xBBBAAAzhjih.
      .xxBBBAAAzzxhjh.
      xBBBBBAAAzzyxhh.
      x1BAAAAAAzzyx...
      xAAAAAAAzzyyx...
      xxxxxxxAzyyx....
      .xBBBBBzyyx.....
      ..xxxxxxxx......`,
  },
  body: {
    down: `
      ....mmmmmmmm....
      ...e99g99e8em...
      ...m9gg99988m...
      ...m9g999888m...
      ...mjjjjjiiim...
      ...m9g9mm988m...
      ..m99g9zz9988m..
      ..m9g99zz9988m..
      ..mjjjjxxiiiim..
      ...mmmmmmmmmm...`,
    up: `
      ....mmmmmmmm....
      ...m99g99e88m...
      ...m9gg99988m...
      ...m9g999888m...
      ...m9g99g988m...
      ...m9g99g988m...
      ..m99g99g9988m..
      ..m9g999g9988m..
      ..mjjjjjjiiiim..
      ...mmmmmmmmmm...`,
    left: `
      .....mmmmmmm....
      ....mggg998em...
      ....mggg9988m...
      ....mgg99988m...
      ....mjjjjiiim...
      ....mg999988m...
      ...mgg9999988m..
      ...mg99999988m..
      ...mjjjjjiiiim..
      ....mmmmmmmmm...`,
  },
  sleeve: "none", shoes: null, toes: "...yx",
  eyes: { down: [3, 7], left: [5, 7] }, fur: "A", lash: "x",
  eye: `
    pq
    00
    pp`,
  tail: { left: [`
    ...xx
    ..xzx
    xxzx.
    zzx..
    xx...`, 12, 18], up: [`
    .xx..
    xzzx.
    .xzzx
    ..xzx
    ..xx.`, 8, 19] },
});

const VIOLIN = {
  down: read(`
    ........aa
    .......ab.
    ......ab..
    .mmm.ab...
    mpoomb....
    monaomm...
    mnaonom...
    .mnnnnm...
    ..mmmm....`),
  left: read(`
    mm........
    .bam.mmm..
    ..bammoom.
    ...bnaonnm
    ....monnm.
    .....mmm..`),
};

person("musician_a", { // a pigeon with a violin
  head: {
    down: `
      ......hj
      ...hhhhk
      ..hkkkjj
      .hjkjjjj
      ..hhhhhh
      ..233444
      ..234455
      ..234455
      ..234456
      ..23447q
      ...2347p
      ...2LzLo
      ...2zAzL
      ....2zzA`,
    up: `
      ......hj
      ...hhhhj
      ..hkkjjj
      .hjjjjjj
      ..hhhhhh
      ..233344
      ..233444
      ..233444
      ..233444
      ..233344
      ...23333
      ...2KzKK
      ...2zyzK
      ....2zzy`,
    left: `
      .......hhhhh....
      .....hhkkjjih...
      ....hkkjjjjiih..
      ....hjjjjjjiih..
      .....hhhhhhhh...
      ....24444332....
      ...244554332....
      ...245554332....
      .22755544332....
      qpp775444332....
      .on.2443332.....
      ....2LzAKy2.....
      ....2AzLzy2.....
      .....2zzy2......`,
  },
  body: {
    down: `
      ....11111111....
      ....2257j722....
      ....22677722....
      ....22677722....
      ....22767722....
      ....22277221....
      ....22111221....`,
    up: `
      ....11111111....
      ....33222221....
      ....32222221....
      ....32222211....
      ....32222211....
      ....32212211....
      ....22212211....`,
    left: `
      .....111111.....
      ....17322211....
      ....17322211....
      ....17322211....
      ....16322211....
      ....11322211....
      ....11222111....`,
  },
  sleeve: "11234..54", shoes: "1hjkj",
  eyes: { down: [3, 6], left: [4, 6] }, fur: "4", lash: "2",
  eye: `
    oo
    p0
    oo`,
  tail: { left: [`
    22..
    4432
    2333
    .222`, 11, 18], up: [`
    2442
    2432
    2332
    .22.`, 6, 18] },
  front: (p, at) => violin(p, at),
  more: (who) => ({
    frames: Object.fromEntries([0, 1, 2, 3].map((i) => [`play${i}`, (p) => {
      paint(p, { ...who, front: (_, at) => violin(p, at, [-3, 0, 3, 0][i], true) }, "down", ["stand", "nod", "blink", "nod"][i]);
    }])),
    anims: { play: { frames: ["play0", "play1", "play2", "play3"], rate: 8 } },
  }),
});

/** The violin below the beak, and the bow over it. slide moves the bow. */
function violin(p, { put, view, rise, left, top }, slide = 0, playing = false) {
  if (view === "up") return;
  if (view === "left") {
    put(VIOLIN.left, -2, 13 + rise);
    p.line(left + 4 + slide, top + 10 + rise, left + 1 + slide, top + 20 + rise, "a").line(left + 5 + slide, top + 10 + rise, left + 2 + slide, top + 20 + rise, "7");
    return;
  }
  if (!playing) {
    put(VIOLIN.down, 6, 12 + rise);
    p.line(left, top + 9 + rise, left + 1, top + 20 + rise, "a").line(left + 1, top + 9 + rise, left + 2, top + 20 + rise, "7");
    return;
  }
  put(VIOLIN.down, 5, 11 + rise);
  p.line(left + 1 - slide, top + 20 + rise + slide, left + 11 - slide, top + 14 + rise + slide, "a");
  p.line(left + 1 - slide, top + 19 + rise + slide, left + 11 - slide, top + 13 + rise + slide, "7");
}

person("musician_b", { // a robin with a flute
  head: {
    down: `
      .....CCC
      ...CCEFF
      ..CEFFEE
      ..CEEEEE
      .Cpppppp
      ..CCCCCC
      ..accdll
      ..acnooo
      ..acnooo
      ..acnooo
      ..acnooq
      ..aacnop
      ...aanoo
      ....aaaa`,
    up: `
      .....CCC
      ...CCEFF
      ..CEFFEE
      ..CDEEEE
      .Coooooo
      ..CCCCCC
      ..accddd
      ..accdde
      ..accdde
      ..accddd
      ..acccdd
      ..aacccc
      ...aaccc
      ....aaaa`,
    left: `
      ......CCCC.7....
      ....CCFFEEC76...
      ...CFFEEEED65...
      ...CEEEEEDDC....
      ..Cppppppooo....
      ..CCCCCCCCCC....
      ...anlddddcca...
      ..anooodddcca...
      ..anoooodddca...
      .qpooooodddca...
      nppooooodddca...
      .aaoooooddca....
      ...anooodcca....
      ....aaaaaaa.....`,
  },
  body: {
    down: `
      ....aaaaaaaa....
      ....ddoonncc....
      ....dgooonfc....
      ....eggonggc....
      ....dggggggc....
      ....ddggggcc....
      ....cdd77ccb....`,
    up: `
      ....aaaaaaaa....
      ....eeddddcc....
      ....edddddcc....
      ....edddddcc....
      ....ddddddcc....
      ....dddcdccc....
      ....ddccdccb....`,
    left: `
      .....aaaaaa.....
      ....aoodddca....
      ....aoodddca....
      ....agodddca....
      ....aggdddca....
      ....aggddcca....
      ....a7gdccca....`,
  },
  sleeve: "aabde..ed", shoes: "amnon",
  eyes: { down: [4, 7], left: [4, 7] }, fur: "o", lash: "a",
  tail: { left: [`
    aa..
    dcba
    .cdc
    ..aa`, 11, 18], up: [`
    addb
    addb
    acdb
    .aa.`, 6, 18] },
  front: (p, at) => flute(p, at, 0),
  more: (who) => ({
    frames: Object.fromEntries([0, 1, 2, 3].map((i) => [`play${i}`, (p) => {
      paint(p, { ...who, arms: null, front: (_, at) => flute(p, at, i, true) }, "down", ["stand", "nod", "blink", "nod"][i]);
    }])),
    anims: { play: { frames: ["play0", "play1", "play2", "play3"], rate: 8 } },
  }),
});

/** The flute. While it plays, it is at the beak, with both wings on it. */
function flute(p, at, i, playing = false) {
  const { put, view, rise, nod, step } = at;
  if (playing) {
    const y = 13 + nod;
    put(FLUTE.play, 5, y - 2);
    limb(p, at, [[2, 15], [2, 17], [7, y + 2 + (i & 1)]], "aabde..ed");
    limb(p, at, [[12, 15], [14, 16], [12, y + 2 - (i >> 1)]], "aabde..ed");
  } else if (view === "down") put(FLUTE.rest, 0, 13 + rise - step);
  else if (view === "left") put(FLUTE.rest, step > 0 ? 9 : step < 0 ? 1 : 5, 14 + rise);
}
const FLUTE = {
  play: read(`
    2222222222.
    27757575762
    2222222222.`),
  rest: read(`
    ....22
    ...275
    ..2752
    .2752.
    .752..
    275...
    22....`),
};
