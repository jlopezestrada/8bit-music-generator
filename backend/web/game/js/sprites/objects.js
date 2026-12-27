// Things in rooms: chests, doors, switches, blocks, fires, pots, machines and furniture.
// What is higher than its tile grows upwards, because the anchor is at the bottom.

import { defineSprite, defineRecolour } from "../gfx/sprite.js";
import { Image, Painter } from "../gfx/image.js";
import { DARKER, remap } from "../gfx/palette.js";
import { hash2 } from "../core/rng.js";

const TURN = Math.PI * 2;

/** A frame from a text or a function, with an outline of one pixel around it. */
function drawn(ink, art, x = 1, y = 1) {
  return (p) => layer(p, ink, (t) => (typeof art === "string" ? t.text(art, x, y) : art(t)));
}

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

// ---------------------------------------------------------------- chests

defineSprite("chest", {
  size: [16, 16],
  frames: {
    shut: drawn("a", `
      .qpeeeeeeeepo.
      qqpfffffffedpo
      qpefeeeeeeedpo
      qpeeeeeeeeddpo
      qpccccccccccpo
      poeeedddddddon
      ponccccccccnon
      0000q7ppo00000
      qqqqq00pppoooo
      qpeeqp0oedddpo
      qpdddpoodddcpo
      qpccccccccccon
      podddddddddcon
      .nnmmmmmmmmnm.`, 1, 2 - 1),
    open: drawn("a", `
      .qppppppppppo.
      qqpbbbbbbbbopo
      qpbaaaaaaaabpo
      qpbaaaaaaaabpo
      qpbbbbbbbbbbon
      ponnnnnnnnnnnn
      01111111111110
      01111111111110
      qqqqqqqppppooo
      qpeeepooedddpo
      qpddddddddddpo
      qpccccccccccon
      podddddddddcon
      .nnmmmmmmmmnm.`, 1, 1),
  },
});

// The large ones hold tools. chest_boss holds the key of the guardian.
defineSprite("chest_big", {
  size: [24, 20],
  frames: {
    shut: drawn("0", `
      ..qqppjkkkkkkkkjppoo..
      .qqppjkkllllllkkjppoo.
      qqppjkklkkkkkkkkjjppoo
      qpppjkkkkkkkkkkkjjpppo
      qpppjkkkkkpokkkjjjpppo
      qpppjjkkkqppokjjjippoo
      pppojjjkkpqpojjjiipoon
      ppoojjjjjjpojjjiiipoon
      pooniiiiiqppoiiiiioonn
      0000000007qpo000000000
      qqqqqqqqq7gFpoppppoooo
      qpppiiiiiqFEpoiiihpppo
      qpppjjjjjpEDooiiiippoo
      pppojkkjjjponjjiiipoon
      ppoojkjjjjjjjjjiiipoon
      ppoojjjjjjjjjjiiihpoon
      ppooiiiiiiiiiiiihhpoon
      .noonnooooooonnnnmnnm.`, 1, 1),
    open: drawn("0", `
      ..qqppppppppppppppoo..
      .qqpCCCCCCCCCCCCCCpoo.
      qqpCDDDDDDDDDDDDDDCpoo
      qppCDDEEDDEEDDEEDDCppo
      qppCDDDDDDDDDDDDDDCppo
      qppCDEDDEEDDEEDDEDCpoo
      pppCDDDDDDDDDDDDDDCpoo
      ppoCCCCCCCCCCCCCCCCoon
      poonnnnnnnnnnnnnnnnonn
      0111111111111111111110
      0111111111111111111110
      qqqqqqqqqqqppppppooooo
      qpppiiiiqqppooiiihpppo
      qpppjjjjjppoojiiiippoo
      ppoojkkjjjjjjjjiiipoon
      ppoojjjjjjjjjjiiihpoon
      ppooiiiiiiiiiiiihhpoon
      .noonnooooooonnnnmnnm.`, 1, 1),
  },
});
defineRecolour("chest_boss", "chest_big", "hijklCDEFg", "IJKLMhijkQ");

// ---------------------------------------------------------------- doors

// Every side shows the front of the door, as if it were folded down, so that all of them are
// easy to tell apart. A door has two leaves of 12 x 16 between two posts of 4.

/** An iron strap with rivets, from the post to the middle. */
function straps(p, y, ramp) {
  for (const x of [4, 18]) {
    p.rect(x, y, 10, 1, ramp[2]).rect(x, y + 1, 10, 1, ramp[1]).rect(x, y + 2, 10, 1, ramp[0]);
    for (const dx of [2, 7]) p.px(x + dx, y, "7").px(x + dx, y + 1, ramp[2]).px(x + dx, y + 2, ramp[1]);
  }
}

const CHEVRON = `
  qq......pp
  qpp....ppo
  .qpp..ppo.
  ..qppppo..
  ...qppo...
  ....oo....`;

const PADLOCK = `
  ..6665..
  .65..54.
  .6....4.
  qqqppppo
  qpppppoo
  qpp00poo
  qpp00oon
  ppp00oon
  .ooonnn.`;

const CLEF = `
  ....qq..
  ...q.pp.
  ...q..p.
  ...qppo.
  ..qpp...
  .qpp....
  qpqpppo.
  qp.p..po
  qpqp..po
  .qppppo.
  ...p....
  .p.p....
  .poo....`;

const GEM_PLATE = `
  .4555443.
  456666543
  46DDDDD43
  46DGFED43
  46DFEED43
  455555432
  .3333332.`;

// Each kind paints its front on 32 x 16 pixels, and has a sign for its middle.
const DOORS = {
  key: {
    front: (p) => {
      for (let x = 4; x < 28; x++) {
        const at = (x - 4) % 4;
        p.rect(x, 0, 1, 16, at === 0 ? "e" : at === 3 ? "b" : "d");
        if (at === 1 || at === 2) for (let y = 1; y < 16; y++) if (hash2(x, y >> 1, 5) < 0.16) p.px(x, y, "c");
      }
      p.rect(4, 0, 24, 1, "f").rect(4, 15, 24, 1, "b").rect(15, 0, 2, 16, "a");
      straps(p, 2, "346");
      straps(p, 11, "346");
    },
    sign: [PADLOCK, "0"],
  },
  boss: {
    front: (p) => {
      for (const x of [4, 16]) {
        p.rect(x, 0, 12, 16, "J").rect(x, 0, 12, 1, "q").rect(x, 1, 12, 1, "p").rect(x, 14, 12, 1, "o").rect(x, 15, 12, 1, "m");
        p.rect(x, 0, 1, 15, "q").rect(x + 1, 1, 1, 14, "o").rect(x + 11, 0, 1, 16, "m").rect(x + 10, 1, 1, 14, "o");
        p.rect(x + 2, 2, 8, 12, "J").rect(x + 2, 2, 8, 1, "I").rect(x + 2, 2, 1, 12, "I").rect(x + 3, 3, 7, 1, "K").rect(x + 9, 4, 1, 9, "K");
      }
      // A ruby on each leaf.
      for (const x of [6, 22]) p.text(`
        .oo.
        ollo
        okjn
        ojin
        .nn.`, x, 5);
    },
    sign: [CLEF, "I"],
  },
  shut: {
    // Iron bars. The ones of the north go up, and the others slide into the posts.
    front: (p) => {
      p.rect(0, 0, 32, 16, "1");
      for (let x = 5; x < 28; x += 4) p.rect(x, 0, 1, 15, "7").rect(x + 1, 0, 1, 15, "5").rect(x + 2, 0, 1, 14, "3").px(x + 1, 15, "5");
      for (const y of [2, 11]) p.rect(4, y, 24, 1, "6").rect(4, y + 1, 24, 1, "4").rect(4, y + 2, 24, 1, "2");
    },
    sign: [GEM_PLATE, "0"],
  },
  oneway: {
    front: (p) => {
      for (const x of [4, 16]) {
        p.rect(x, 0, 12, 16, "y").rect(x, 0, 12, 1, "B").rect(x, 0, 1, 16, "A").rect(x + 11, 1, 1, 15, "x").rect(x, 15, 12, 1, "x").rect(x + 1, 1, 10, 1, "z").rect(x + 1, 14, 10, 1, "x");
      }
      for (const x of [6, 25]) for (const y of [3, 12]) p.px(x, y, "B").px(x, y + 1, "x");
    },
    sign: [CHEVRON, "x"],
    turns: true, // the arrows point out of the room
  },
};

/** The stone posts on both sides, which stay when the door is open. */
function posts(p) {
  for (const x of [0, 28]) {
    p.rect(x, 0, 4, 16, "0").rect(x, 1, 4, 14, "4").rect(x, 1, 1, 14, "6").rect(x + 3, 1, 1, 14, "2");
    p.rect(x, 0, 4, 3, "6").rect(x, 0, 4, 1, "7").rect(x, 3, 4, 1, "3").rect(x, 13, 4, 3, "5").rect(x, 13, 4, 1, "6").rect(x, 15, 4, 1, "3").rect(x, 12, 4, 1, "3");
  }
}

const SLIDE = [0, 3, 8, 13]; // pixels that each half has moved while it opens

/**
 * The picture of a door across a passage, lying. The ones on the west and east sides are
 * turned later, so their sign is turned here first. step is 0 when shut, and 1 to 3 when it opens.
 */
function slidingDoor(kind, side, step) {
  const { front, sign: [art, ink], turns } = DOORS[kind];
  const upright = side === "w" || side === "e";
  const whole = new Painter(32, 16);
  front(whole);
  // The lintel throws a shadow on the ones in the north wall.
  if (side === "n") for (let x = 4; x < 28; x++) whole.px(x, 0, "0").px(x, 1, DARKER[whole.image.get(x, 1)]);
  else whole.rect(4, 0, 24, 1, "0").rect(4, 15, 24, 1, "0");
  const picture = Image.parse(art);
  let sign = picture;
  if (turns) {
    // Two arrows, one behind the other.
    const pair = new Painter(picture.w, picture.h + 4);
    pair.paste(picture, 0, 0, remap("qpo", "Azz")).paste(picture, 0, 4);
    sign = side === "n" || side === "w" ? pair.image.flipY() : pair.image;
  } else if (upright) sign = transpose(picture);
  const badge = new Painter(sign.w + 2, sign.h + 2);
  badge.paste(sign, 1, 1).outline(ink);
  whole.paste(badge.image, 16 - (badge.w >> 1), 8 - (badge.h >> 1));

  const p = new Painter(32, 16);
  if (kind === "shut" && side === "n") {
    p.paste(whole.image.crop(4, [0, 5, 10, 14][step], 24, 16), 4, 0);
  } else {
    const gone = SLIDE[step], half = 12 - gone;
    if (half > 0) p.paste(whole.image.crop(4 + gone, 0, half, 16), 4, 0).paste(whole.image.crop(16, 0, half, 16), 16 + gone, 0);
    if (step && half > 0) p.rect(3 + half, 0, 1, 16, "0").rect(28 - half, 0, 1, 16, "0");
  }
  posts(p);
  return p.image;
}

/** A wall that a drum can break. The stones around the hole stay. */
function crackedWall(side, step) {
  const flat = side !== "n";
  const p = new Painter(32, 16);
  const ramp = flat ? "1234" : "2345";
  // Three rows of large stones.
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 32; x++) {
      const row = y < 5 ? 0 : y < 10 ? 1 : 2, top = [0, 5, 10][row], end = [4, 9, 15][row];
      const at = (x + [0, 6, 2][row]) % 11, stone = Math.floor((x + [0, 6, 2][row]) / 11);
      const tone = hash2(stone, row, 4) < 0.4 ? 1 : 0;
      const joint = at === 10 || y === end;
      p.px(x, y, joint ? ramp[0] : at === 0 || y === top ? ramp[3 - tone] : ramp[2 - tone]);
    }
  }
  // The crack: a wide gap in the middle, with light on the edges that look up.
  const light = flat ? "5" : "6";
  const gap = [[13, 14], [13, 15], [14, 16], [15, 17], [15, 18], [14, 18], [13, 17], [12, 17], [12, 16], [13, 17], [14, 18], [15, 19], [16, 19], [16, 18], [15, 17], [15, 16]];
  const branches = [[18, 4, 22, 2], [22, 2, 25, 4], [12, 7, 8, 5], [8, 5, 5, 7], [19, 11, 23, 13], [23, 13, 26, 11], [13, 9, 9, 12]];
  for (const [x0, y0, x1, y1] of branches) p.line(x0, y0 + 1, x1, y1 + 1, light).line(x0, y0, x1, y1, "0");
  gap.forEach(([from, to], y) => p.rect(from, y, to - from + 1, 1, "0").px(to + 1, y, light));
  if (!step) return p.image;

  const reach = [0, 5, 9.5, 12.5][step];
  const hole = (x, y) => Math.abs(x - 15.5) < reach + (hash2(x > 15 ? 1 : 0, y >> 1, 6) - 0.5) * 3;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) if (hole(x, y)) p.px(x, y, hole(x - 1, y) && hole(x + 1, y) ? "." : "0");
  // Pieces that fall out of the hole and stay at its sides.
  const stones = step === 3 ? [[4, 14, 2], [7, 14.5, 1.2], [28, 14, 1.8], [25, 14.6, 1.2]] : [[13, 5, 2.4], [18, 7, 2.8], [15, 11, 2], [20, 12, 1.6], [11, 12, 1.8], [22, 5, 1.4], [9, 6, 1.3]];
  layer(p, "0", (t) => {
    for (const [x, y, r] of stones) {
      const out = step === 2 ? 1.6 : 1;
      t.ball(15.5 + (x - 15.5) * out, Math.min(14 - r / 2, y + (step - 1) * 3), step === 2 ? r * 0.8 : r, step === 2 ? r * 0.7 : r * 0.85, flat ? "2345" : "3456");
    }
  });
  return p.image;
}

/** The frames n, s, w and e, and n_open0 to n_open2 and so on for when it opens. The last one stays. */
function defineDoor(kind, make) {
  const frames = {}, anims = {};
  for (const side of ["n", "s", "w", "e"]) {
    for (let step = 0; step < 4; step++) {
      frames[step ? `${side}_open${step - 1}` : side] = (p) => {
        const image = make(side, step);
        p.image = side === "w" || side === "e" ? transpose(image) : image;
      };
    }
    anims[`${side}_open`] = { frames: names(`${side}_open`, 3), rate: 6, loop: false };
  }
  defineSprite(`door_${kind}`, { size: [32, 16], frames, anims });
}
for (const kind of Object.keys(DOORS)) defineDoor(kind, (side, step) => slidingDoor(kind, side, step));
defineDoor("crack", crackedWall);
// The same weak wall in the stone or wood of each dungeon: door_crack_oak and so on.
const CRACK_THEMES = {
  oak: "abcdef", tide: "xxyzAB", mill: "acdefg", cathedral: "CDEFGH", tomb: "bcd89g", forge: "0a2344", opera: "IIJKLM", manor: "I12345",
};
for (const [theme, ramp] of Object.entries(CRACK_THEMES)) defineRecolour(`door_crack_${theme}`, "door_crack", "123456", ramp);

// ---------------------------------------------------------------- switches and blocks

const CRYSTAL = `
  ......7G......
  .....7HGF.....
  ....7HGGFE....
  ....HHGGFE....
  ...7HHGGFFE...
  ...H7HGGFEE...
  ...HHGGFFEE...
  ...HGGGFFED...
  ....GGFFEE....
  ....GFFEED....
  ..6.5FEED4.3..
  ..6555444333..
  .554444433332.
  ..4433333222..`;
const crystal = (colours, over) => (p) => {
  layer(p, "0", (t) => t.text(CRYSTAL, 1, 1).swap("7HGFED", colours));
  if (over) p.text(over, 0, 0);
};
// Blue is off and red is on.
defineSprite("switch_crystal", {
  size: [16, 16],
  frames: {
    off: crystal("7HGFED"),
    on: crystal("7Qlkji"),
    hit0: crystal("777777"),
    hit1: crystal("77qqpp", `
      ................
      ..7..........7..
      ...7........7...
      ................
      ................
      ................
      7..............7
      ................
      ................
      ..7..........7..`),
    hit2: crystal("77Mqpp", `
      q..............q
      .q............q.
      ................
      ................
      ................
      ................
      ................
      ................
      ................
      .q............q.
      q..............q`),
  },
  anims: { hit: { frames: ["hit0", "hit1", "hit2"], rate: 4, loop: false } },
});

const PLATE_NOTE = `
  ..xx.
  ..xyx
  ..x.y
  xxx..
  xxy..`;
defineSprite("switch_floor", {
  size: [16, 16],
  frames: {
    up: (p) => {
      p.rect(1, 2, 14, 13, "2").rect(2, 1, 12, 15, "2").rect(1, 3, 14, 1, "1");
      p.rect(3, 2, 10, 1, "7").rect(2, 3, 12, 8, "5").rect(2, 3, 12, 1, "6").rect(2, 3, 1, 8, "6").rect(13, 4, 1, 7, "4");
      p.rect(3, 4, 10, 7, "6").rect(3, 4, 10, 1, "7").rect(3, 10, 10, 1, "5");
      p.rect(2, 11, 12, 3, "4").rect(2, 11, 12, 1, "5").rect(2, 13, 12, 1, "3").px(2, 13, "2").px(13, 13, "2").px(2, 3, "5");
      p.text(PLATE_NOTE.replaceAll("x", "j").replaceAll("y", "i"), 5, 5);
    },
    down: (p) => {
      p.rect(1, 2, 14, 13, "2").rect(2, 1, 12, 15, "2").rect(2, 3, 12, 11, "1");
      p.rect(3, 5, 10, 8, "4").rect(3, 5, 10, 1, "3").rect(3, 12, 10, 1, "5").rect(3, 5, 1, 8, "3");
      p.text(PLATE_NOTE.replaceAll("x", "q").replaceAll("y", "p"), 5, 6);
      p.px(2, 2, "o").px(13, 2, "o").px(2, 14, "o").px(13, 14, "o");
    },
  },
});

const lever = (dir) => (p) => {
  const x = 7.5 + dir * 4.4;
  layer(p, "0", (t) => {
    t.text(`
      ..666655554..
      .66655555444.
      .65111111143.
      .65544444433.
      .44444333332.
      ..333332222..`, 1, 9);
    layer(t, "a", (s) => {
      s.line(7.5, 11, x, 5, "d", 2).line(7, 11, x - 0.5, 5, "e");
      s.ball(x, 4, 2.4, 2.4, "ijkl").px(x - 1, 3, "7");
    });
  });
};
defineSprite("lever", { size: [16, 16], frames: { left: lever(-1), right: lever(1), mid: lever(0) } });

const BIG_NOTE = `
  ..xxx.
  ..x.xy
  ..x..y
  ..x...
  xxx...
  xxy...`;
/** A cube of a whole tile: its top, and below it its front. */
function cube(p, ramp, ink, top = 11) {
  p.rect(0, 0, 16, 16, ink);
  p.rect(1, 1, 14, top - 1, ramp[2]).rect(1, 1, 14, 1, ramp[3]).rect(1, 1, 1, top - 1, ramp[3]).rect(14, 2, 1, top - 2, ramp[1]).rect(2, top - 1, 13, 1, ramp[1]);
  p.rect(1, top, 14, 15 - top, ramp[0]).rect(1, top, 14, 1, ramp[1]);
  for (const [x, y] of [[0, 0], [15, 0], [0, 15], [15, 15]]) p.px(x, y, ".");
  return p;
}
defineSprite("block", {
  size: [16, 16],
  frames: {
    idle: (p) => {
      cube(p, "3456", "0");
      p.rect(3, 3, 10, 6, "5").rect(3, 2, 10, 1, "4").rect(2, 3, 1, 6, "4").rect(3, 9, 10, 1, "6").rect(13, 3, 1, 6, "6");
      p.text(BIG_NOTE.replaceAll("x", "3").replaceAll("y", "3"), 5, 3);
      p.px(9, 6, "6").px(5, 9, "4").px(6, 9, "4").px(7, 9, "4").px(11, 6, "6");
      p.px(4, 13, "2").px(5, 13, "2").px(5, 14, "2").px(11, 12, "4").px(12, 12, "4").px(1, 1, "6").px(8, 12, "2");
    },
  },
});
defineRecolour("block_ice", "block", "023456", "xDEFGH");
defineSprite("block_metal", {
  size: [16, 16],
  frames: {
    idle: (p) => {
      cube(p, "2345", "0");
      p.rect(3, 3, 10, 6, "3").rect(3, 3, 10, 1, "2").rect(3, 3, 1, 6, "2");
      p.text(BIG_NOTE.replaceAll("x", "o").replaceAll("y", "n"), 5, 3);
      for (const [x, y] of [[2, 2], [13, 2], [2, 9], [13, 9]]) p.px(x, y, "7");
      for (const x of [2, 13]) p.px(x, 13, "6");
      p.rect(5, 13, 6, 1, "1");
    },
  },
});

const GEM = `
  ..xx..
  .xxxy.
  xxxyyy
  .xyyy.
  ..yy..`;
/** Blocks that crystals move. ramp has five colours, from dark to light. */
function crystalBlock(name, ramp, ink) {
  defineSprite(name, {
    size: [16, 16],
    frames: {
      raised: (p) => {
        cube(p, ramp.slice(1), ink, 10);
        p.rect(3, 3, 10, 5, ramp[2]).rect(3, 3, 10, 1, ramp[1]).rect(3, 3, 1, 5, ramp[1]).rect(3, 7, 10, 1, ramp[4]).rect(12, 3, 1, 5, ramp[4]);
        p.text(GEM.replaceAll("x", "7").replaceAll("y", ramp[4]), 5, 3);
        p.rect(1, 13, 14, 2, ramp[0]);
      },
      half: (p) => {
        p.rect(0, 1, 16, 15, "2").rect(1, 2, 14, 13, "1");
        p.rect(1, 5, 14, 7, ramp[3]).rect(1, 5, 14, 1, ramp[4]).rect(1, 12, 14, 2, ramp[1]).rect(4, 7, 8, 3, ramp[2]);
      },
      lowered: (p) => {
        p.rect(0, 0, 16, 16, "2").rect(1, 1, 14, 14, "1").rect(2, 3, 12, 11, ramp[0]);
        p.rect(3, 4, 10, 9, ramp[1]).rect(5, 6, 6, 5, ramp[0]).rect(3, 4, 10, 1, "1").rect(2, 14, 12, 1, "3");
        p.text(GEM.replaceAll("x", ramp[3]).replaceAll("y", ramp[2]), 5, 6);
        for (const [x, y] of [[0, 0], [15, 0], [0, 15], [15, 15]]) p.px(x, y, ".");
      },
    },
  });
}
crystalBlock("block_red", "hijkl", "0");
crystalBlock("block_blue", "CDEFG", "0");

// ---------------------------------------------------------------- fire

const FLAMES = [`
  ...k....
  ...kk...
  ..kok.k.
  ..kook..
  .kkook..
  .kopokk.
  kkopqok.
  kopq7qok
  kopq7qok
  .kopqpk.`, `
  ....k...
  ...kk...
  .k.kok..
  ..kook..
  ..koopkk
  .kkopok.
  .kopqpkk
  kopq7qok
  kopq7qpk
  .kopqpk.`];
const BIG_FLAMES = [`
  .....k......
  .....kk..k..
  ..k.kkk.....
  ....kokk....
  ...kkookk.k.
  .k.koookkk..
  ..kkoopook..
  .kkooppook..
  .koopppookk.
  kkopqqppook.
  kopqq7qppokk
  kopq777qpook
  .kopq77qpok.
  ..kkoppookk.`, `
  ......k.....
  ..k..kk.....
  .....kkk.k..
  ...k.kokk...
  ..kkkkook...
  ...kookok.k.
  ..kkooopkkk.
  .kkoopppook.
  .kooppqpook.
  kkopqqqppokk
  kopqq77qpook
  kopq777qppok
  .kopq77qpok.
  ..kkoppookk.`];
/** One of the four pictures of a fire. The last two are the first ones turned around. */
function flame(p, step, x, y, big = false) {
  const image = Image.parse((big ? BIG_FLAMES : FLAMES)[step % 2]);
  return layer(p, "i", (t) => t.paste(step > 1 ? image.flipX() : image, x, y));
}

/** Add a sprite with the frame unlit and the animation lit. */
function fire(name, size, body, flames) {
  defineSprite(name, {
    size,
    frames: {
      unlit: (p) => body(p, false),
      ...series("lit", 4, (step) => (p) => {
        body(p, true);
        flames(p, step);
      }),
    },
    anims: { lit: { frames: names("lit", 4), rate: 7 } },
  });
}

fire("torch", [16, 24], (p, lit) => layer(p, "0", (t) => {
  t.text(`
    ..nmmmmmmn..
    .nqppppoonn.
    ..nooooonn..
    ...nnnnnm...
    ....p0on....
    .....po.....
    .....on.....
    .....po.....
    .....on.....
    ....qpon....
    ..qpppooon..
    ..oooonnnm..`, 2, 11);
  if (!lit) t.text(`
    ..3222..
    .312112.`, 4, 10);
}), (p, step) => flame(p, step, 4, 2));

fire("wall_torch", [16, 16], (p, lit) => layer(p, "0", (t) => {
  t.text(`
    qppppoon
    .oooonn.
    ..qpon..
    ..344...
    ...43...`, 4, 10);
  if (!lit) t.text("322212", 5, 9);
}), (p, step) => flame(p, step, 4, 0));

fire("brazier", [16, 24], (p, lit) => layer(p, "0", (t) => {
  t.text(`
    .443333333322.
    54111111111132
    65511111111322
    .655444433322.
    ..6544443332..
    ...55444332...
    ....544433....
    ...54.44.32...
    ..54..43..32..
    ..43..33..21..`, 1, 13);
  if (!lit) t.text(`
    .3a23a2a.
    2a3a22a3a`, 3, 13);
  else t.text(".knkoknk.", 3, 14);
}), (p, step) => flame(p, step, 2, 1, true));

defineSprite("campfire", {
  size: [16, 21],
  frames: {
    unlit: (p) => campfire(p),
    ...series("lit", 4, (step) => (p) => {
      campfire(p);
      flame(p, step, 2, 0, true);
      layer(p, "0", (t) => t.text(`
        .de......dc.
        ..ede..edc..
        ....eddc....`, 2, 14));
    }),
  },
  anims: { lit: { frames: names("lit", 4), rate: 7 } },
});
function campfire(p) {
  layer(p, "0", (t) => {
    for (const [x, y] of [[2.5, 14.5], [5.5, 12.8], [10, 12.8], [13, 14.5]]) t.ball(x, y, 2, 1.6, "2345");
    t.line(4, 16, 11, 13, "d", 2).line(4, 13, 11, 16, "e", 2).px(12, 16, "g").px(4, 16, "g");
    for (const [x, y] of [[3, 17], [6.5, 18], [10, 18], [13, 17]]) t.ball(x, y, 2, 1.6, "3456");
  });
}

// ---------------------------------------------------------------- pots

const POT = `
  ...eeeeeedd...
  ..ebbaaaabdc..
  ..deeeeeddcc..
  ...ccddccbb...
  ..eeeeedddcc..
  .effeeeeeddcc.
  .effeeeeeddcc.
  .efeeeeeedddc.
  .eeeeeeeddddc.
  .deeeeeedddcc.
  .cdeeeeedddcb.
  ..cdddddddcb..
  ...ccdddccb...
  ....bbbbbb....`;
function pot(name, ink, ramp, over) {
  defineSprite(name, { size: [16, 16], frames: { idle: drawn(ink, (t) => t.text(POT, 1, 1).swap("abcdef", ramp).text(over, 1, 1)) } });
}
pot("pot", "a", "abcdef", `
  ..............
  ..............
  ..............
  ..............
  ..............
  ..............
  ..gfgffefedd..
  ..cgcfcfcecd..
  ..gcfcfcecdc..
  ..............
  ..............`);
pot("pot_tide", "0", "xCyzAB", `
  ..............
  ..............
  ..............
  ..............
  ..............
  ..............
  .....77.......
  ...77HH7..7H..
  .77HHEEHHHEE..
  .HEEEEEEEEEE..
  ..EEEEEEEED...
  ..............`);
pot("pot_tomb", "a", "abd89g", `
  ..............
  ..............
  ..............
  ..............
  ..jjjjjjjiii..
  ..............
  ....DDDDD.....
  ...D77E77D....
  ..D..EEE......
  .....D..D.....
  ....DD...D....
  ..............
  ..............`);
pot("pot_forge", "0", "h12345", `
  ..............
  ....noooom....
  ..............
  ..............
  ..............
  .....o........
  ....op...n....
  .....po.n.....
  .n....pon.....
  ..no.op.......
  ....po.o......
  .....o..n.....
  .......n......`);
pot("pot_ice", "C", "DEFFGH", `
  ..............
  ..............
  ..7HHGHHGHG...
  ..7..H..H.G...
  ..H..7....G...
  .....H........
  ...7..........
  ..777......7..
  ...7..........
  ........7.....
  .......7H7....
  ........7.....`);
defineSprite("urn", {
  size: [16, 20],
  frames: {
    idle: drawn("0", `
      ....665544....
      ...61111113...
      ....665443....
      .....5443.....
      .66..5443..43.
      6..66554433..3
      5.6655544433.3
      .5pqqqpppoon3.
      .665K5554J332.
      .66KKK54JJJ32.
      .665K5554J332.
      .555555444332.
      ..5pqpppoon2..
      ..45554443322.
      ...455444332..
      ....4544332...
      .....54433....
      ...5444433322.`, 1, 1),
  },
});

// ---------------------------------------------------------------- signs, shrines and statues

defineSprite("sign", {
  size: [16, 16],
  frames: {
    idle: drawn("a", `
      .effffffffffe.
      egffffffffffed
      efeeeeeeeeeedd
      efebbbebbebbed
      efeeeeeeeeeedd
      efebbebbbbeeed
      efeeeeeeeeeedd
      edddddddddddcc
      .cccccccccccc.
      .....fdc......
      .....edc......
      .....edc......
      .....edc......
      ....uedcu.....`, 1, 1),
  },
});

const bellShrine = (swing) => (p) => {
  layer(p, "0", (t) => t.text(`
    ......qo......
    ....665544....
    ..6655544433..
    .665555444332.
    65544443333222
    .43333222221..
    ..651111143...
    ..651111143...
    ..651111143...
    ..651111143...
    ..651111143...
    ..651111143...
    ..651111143...
    ..651111143...
    ..651111143...
    ..651111143...
    ..651111143...
    ..651111143...
    .66655444333..
    .65KKKKKKJJ2..
    6555544443332.
    4444333332222.`, 1, 1));
  layer(p, "0", (t) => t.text(`
    ..po..
    .qppo.
    .qppo.
    .qppo.
    .qppo.
    qqppoo
    qpppon
    .onnm.`, 5 + swing, 8));
  p.px(7 + swing * 2, 16, "q").px(8 + swing * 2, 16, "p").px(7 + swing * 2, 17, "o").px(8 + swing * 2, 17, "n");
  if (swing) p.px(8 - swing * 6, 8, "7").px(8 - swing * 7, 7, "q");
};
defineSprite("bell_shrine_small", {
  size: [16, 24],
  frames: { idle: bellShrine(0), ring0: bellShrine(-1), ring1: bellShrine(0), ring2: bellShrine(1), ring3: bellShrine(0) },
  anims: { ring: { frames: names("ring", 4), rate: 6 } },
});

const songStone = (glow) => (p) => {
  layer(p, "0", (t) => {
    t.text(`
      ....6655......
      ..66555544....
      ..65555544....
      .6655555443...
      .6555555443...
      .65555554433..
      665555554433..
      655555554433..
      6555555544332.
      6555555544332.
      6555555544332.
      5555555444332.
      5555555444332.
      5555554444332.
      5555554443332.
      4555544443322.
      4444444333322.`, 1, 3);
    t.text(`
      .uv......vu...
      uuvu.uv.uvuutu
      .ttt.tttt.ttt.`, 1, 19);
  });
  const [a, b, c] = glow === null ? "343" : ["AzB", "BA7", "7B7"][glow];
  // A note and two lines of a score, cut into the stone.
  p.text(`
    ...xxx..
    ...x.yx.
    ...x..x.
    ...x..y.
    .xxx....
    .xxy....
    ........
    zzz.zzzz
    ........
    zzzzz.zz`.replaceAll("x", a).replaceAll("y", b).replaceAll("z", glow === null ? "4" : c), 2, 6);
  if (glow === null) p.px(6, 10, "6").px(6, 8, "6").px(5, 11, "6");
};
defineSprite("song_stone_small", {
  size: [16, 24],
  frames: { idle: songStone(null), lit0: songStone(0), lit1: songStone(1), lit2: songStone(2), lit3: songStone(1) },
  anims: { lit: { frames: names("lit", 4), rate: 10 } },
});

const owl = (ring, pupil) => (p) => {
  layer(p, "0", (t) => t.text(`
    .6..........3.
    .65........43.
    .665555554443.
    .655555544433.
    655xx5555xx432
    65xyyx55xyyx32
    65xyyx55xyyx32
    655xx5no5xx432
    .65555nn54443.
    66655555544333
    66565656545332
    65656565454332
    66565656544332
    65656565454332
    .656565654332.
    .565656544322.
    ..55no55no32..
    .655544444332.
    65555444443322
    54444433332222`.replaceAll("x", ring).replaceAll("y", pupil), 1, 3));
};
// The eyes shine when it speaks.
defineSprite("statue_owl", {
  size: [16, 24],
  frames: { idle: owl("3", "2"), talk0: owl("p", "o"), talk1: owl("q", "7") },
  anims: { talk: { frames: ["talk0", "talk1"], rate: 14 } },
});

// ---------------------------------------------------------------- machines

/** A wheel with teeth. step turns it by a quarter of a tooth. */
function gear(p, c, r, teeth, step, spokes) {
  const turn = (step / 4) * (TURN / teeth);
  const root = r - Math.max(1.8, r * 0.16);
  const solid = (dx, dy) => {
    const d = Math.hypot(dx, dy), angle = Math.atan2(dy, dx) - turn;
    if (d > (Math.cos(angle * teeth) > -0.1 ? r : root)) return false;
    return !(spokes && d < r * 0.62 && d > r * 0.3 && Math.abs(Math.sin((angle * spokes) / 2)) * d > 1.7);
  };
  layer(p, "0", (t) => {
    for (let y = 0; y < p.h; y++) {
      for (let x = 0; x < p.w; x++) {
        const dx = x - c, dy = y - c, d = Math.hypot(dx, dy);
        // A pixel is painted when the wheel covers most of it, so that the teeth look even.
        let covered = 0;
        for (let i = 0; i < 16; i++) if (solid(dx + ((i % 4) - 1.5) / 4, dy + ((i >> 2) - 1.5) / 4)) covered++;
        if (covered < 8) continue;
        const side = -(dx + dy) / r; // from the dark side to the light one
        let level = side > 0.55 ? 3 : side > -0.35 ? 2 : 1;
        if (d > r * 0.62 && d < r * 0.62 + 1) level--;
        if (d < r * 0.34 && d > r * 0.34 - 1) level = side > 0 ? 3 : 1;
        if (d < 1.6) level = 0;
        t.px(x, y, d > root - 0.4 && side > 0.9 ? "g" : "bdef"[level]);
      }
    }
  });
}
defineSprite("gear_small", {
  size: [16, 16],
  frames: series("turn", 4, (step) => (p) => gear(p, 7.5, 7, 8, step, 0)),
  anims: { turn: { frames: names("turn", 4), rate: 7 } },
});
defineSprite("gear_big", {
  size: [32, 32],
  frames: series("turn", 4, (step) => (p) => gear(p, 15.5, 15, 14, step, 4)),
  anims: { turn: { frames: names("turn", 4), rate: 7 } },
});

// A brass pipe that blows. The name of the frame is where its mouth looks.
const pipeSide = (p) => layer(p, "a", (t) => {
  ["p", "q", "p", "p", "o", "o", "n", "m"].forEach((colour, y) => t.rect(0, 4 + y, 10, 1, colour));
  for (const x of [2, 6]) t.rect(x, 3, 2, 10, "n").rect(x, 3, 1, 9, "p").px(x, 4, "q");
  t.ellipse(11.5, 7.5, 2.6, 6.5, "o").ellipse(11, 6.6, 2.2, 5.6, "p").px(10, 3, "q").px(10, 4, "q").px(9, 5, "q");
  t.ellipse(12.8, 7.5, 1.6, 5.2, "a").px(13, 11, "b").px(13, 10, "b");
});
defineSprite("pipe_vent", {
  size: [16, 16],
  frames: {
    e: pipeSide,
    w: { flip: "e" },
    s: (p) => layer(p, "a", (t) => {
      ["p", "q", "p", "p", "o", "o", "n", "m"].forEach((colour, x) => t.rect(4 + x, 0, 1, 9, colour));
      t.rect(3, 2, 10, 2, "n").rect(3, 2, 9, 1, "p").px(4, 2, "q");
      t.ellipse(7.5, 9, 6.6, 5, "o").ellipse(7, 8.4, 5.8, 4.2, "p").ellipse(5, 6.6, 1.8, 1, "q");
      t.ellipse(7.5, 9.6, 4.8, 3.2, "a").rect(5, 11, 6, 1, "b");
    }),
    n: (p) => layer(p, "a", (t) => {
      ["p", "q", "p", "p", "o", "o", "n", "m"].forEach((colour, x) => t.rect(4 + x, 5, 1, 11, colour));
      t.rect(3, 11, 10, 2, "n").rect(3, 11, 9, 1, "p").px(4, 11, "q");
      t.ellipse(7.5, 4.6, 6.6, 3.4, "o").ellipse(7, 4, 5.8, 2.6, "p").ellipse(5, 3, 1.8, 0.8, "q").rect(3, 1, 9, 1, "b").rect(5, 1, 6, 1, "a");
    }),
  },
});

/** Bellows from the side, with their nozzle to the right. top is how high the board is. */
const bellows = (top) => (p) => layer(p, "a", (t) => {
  t.poly([[2, top + 1], [18, 13], [18, 16], [2, 18]], "j");
  for (let i = 1; i < 5; i++) {
    const x = 2 + i * 3.4, high = top + ((13 - top) * (x - 2)) / 16;
    t.line(x, high, x, 17, "i").line(x + 1, high, x + 1, 17, "k");
  }
  t.line(1, top, 18, 13, "e", 2).line(1, top - 1, 17, 12, "g").line(2, top + 1, 18, 14, "c");
  t.rect(1, 16, 18, 3, "d").rect(1, 16, 18, 1, "f").rect(1, 18, 18, 1, "b");
  t.rect(18, 13, 2, 5, "4").rect(18, 13, 2, 1, "6").rect(20, 14, 3, 3, "3").rect(20, 14, 3, 1, "5");
  t.ball(2, top - 1, 1.6, 1.6, "nopq");
});
defineSprite("bellows", {
  size: [24, 20],
  frames: { open: bellows(4), half: bellows(9), shut: bellows(14) },
  anims: { pump: { frames: ["open", "half", "shut", "half"], rate: 8 } },
});

/** A steam hammer. y is the lower edge of its head. */
const piston = (y) => (p) => {
  p.ellipse(7.5, 29, 7.5, 2.4, "1");
  layer(p, "0", (t) => {
    t.rect(5, 0, 6, y - 8, "4").rect(5, 0, 1, y - 8, "6").rect(6, 0, 1, y - 8, "7").rect(10, 0, 1, y - 8, "2").rect(9, 0, 1, y - 8, "3");
    for (let row = 2; row < y - 10; row += 5) t.rect(5, row, 6, 1, "3");
    t.rect(3, y - 11, 10, 3, "n").rect(3, y - 11, 10, 1, "p").rect(3, y - 9, 10, 1, "m");
    t.rect(1, y - 8, 14, 9, "4").rect(1, y - 8, 14, 1, "7").rect(1, y - 7, 1, 7, "6").rect(14, y - 7, 1, 7, "2").rect(1, y - 1, 14, 2, "2");
    // Stripes that say: do not stand here.
    for (let x = 1; x < 15; x++) for (let row = 0; row < 3; row++) t.px(x, y - 5 + row, (x + row) % 6 < 3 ? "p" : "1");
  });
};
defineSprite("hammer_piston", {
  size: [16, 32],
  frames: { up: piston(13), mid: piston(21), down: piston(29) },
  anims: { fall: { frames: ["up", "mid", "down"], rate: 3, loop: false }, rise: { frames: ["down", "mid", "up"], rate: 10, loop: false } },
});

const grate = (p) => {
  p.rect(1, 24, 14, 7, "0").rect(2, 24, 12, 6, "3").rect(2, 24, 12, 1, "5").rect(2, 29, 12, 1, "2");
  for (let x = 3; x < 13; x += 3) p.rect(x, 26, 2, 3, "0").rect(x, 28, 2, 1, "i");
};
/** A jet of fire that comes out of the floor. */
const jet = (step, high) => (p) => {
  grate(p);
  layer(p, "i", (t) => {
    for (let y = 27; y > 27 - high; y--) {
      const far = (27 - y) / high;
      const sway = Math.sin(y * 0.55 + (step * TURN) / 4) * 1.5 * far;
      const half = (5.6 - 4 * far ** 2) * (far < 0.12 ? 0.7 : 1) + Math.sin(y * 1.3 + (step * TURN) / 4) * 0.9;
      for (let x = Math.ceil(7.5 + sway - half); x <= 7.5 + sway + half; x++) {
        const d = Math.abs(x - 7.5 - sway) / (half + 0.4) + far * 0.55;
        t.px(x, y, d < 0.32 ? "7" : d < 0.56 ? "q" : d < 0.8 ? "p" : d < 1.05 ? "o" : "k");
      }
    }
  });
  for (let i = 0; i < 3; i++) p.px(3 + ((i * 5 + step * 3) % 11), 27 - high + ((i * 7 + step * 5) % 9), i % 2 ? "k" : "o");
};
defineSprite("flame_jet", {
  size: [16, 32],
  frames: { off: grate, start: jet(0, 9), ...series("jet", 4, (step) => jet(step, 25)) },
  anims: { burn: { frames: names("jet", 4), rate: 5 }, start: { frames: ["start"] } },
});

/** A floor that moves. It has some thickness at its front. */
function platform(w, h) {
  return (p) => {
    p.rect(0, 0, w, h, "0");
    p.rect(1, h - 5, w - 2, 4, "b").rect(1, h - 5, w - 2, 1, "c").rect(1, h - 2, w - 2, 1, "a");
    p.rect(1, 1, w - 2, h - 6, "d");
    for (let x = 1; x < w - 1; x++) for (let y = 1; y < h - 5; y++) {
      const row = y % 5;
      p.px(x, y, row === 0 ? "b" : row === 1 ? "e" : row === 4 ? "c" : (hash2(x >> 2, y, 3) < 0.16 ? "c" : "d"));
      if ((x + (Math.floor(y / 5) % 2) * 9) % 17 === 8 && row) p.px(x, y, "b");
    }
    // A frame of brass with rivets.
    p.rect(1, 1, w - 2, 2, "o").rect(1, 1, w - 2, 1, "q").rect(1, h - 7, w - 2, 2, "n").rect(1, h - 7, w - 2, 1, "o");
    p.rect(1, 1, 2, h - 6, "o").rect(1, 1, 1, h - 6, "q").rect(w - 3, 2, 2, h - 7, "n").rect(w - 3, 3, 1, h - 10, "o");
    if (w < 32) {
      for (const [x, y] of [[2, 2], [13, 2], [2, 9], [13, 9]]) p.px(x, y, "7");
    } else {
      for (const x of [1, w - 5]) for (const y of [1, h - 9]) p.rect(x, y, 4, 4, "o").rect(x, y, 4, 1, "q").rect(x, y, 1, 4, "q").rect(x + 1, y + 1, 2, 2, "p").px(x + 2, y + 2, "m").rect(x + 1, y + 3, 3, 1, "n");
    }
    for (const [x, y] of [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]]) p.px(x, y, ".");
    if (w < 32) return;
    p.ellipse(15.5, 13.5, 6.4, 6.4, "b").ellipse(15.5, 13.5, 5.5, 5.5, "e").ellipse(15.8, 13.8, 5, 5, "d");
    p.text(BIG_NOTE.replaceAll("x", "p").replaceAll("y", "o"), 13, 10);
  };
}
defineSprite("platform", { size: [32, 32], frames: { idle: platform(32, 32) } });
defineSprite("platform_small", { size: [16, 16], frames: { idle: platform(16, 16) } });
defineRecolour("platform_stone", "platform", "abcdemnopq", "1234523456");
defineRecolour("platform_stone_small", "platform_small", "abcdemnopq", "1234523456");

// ---------------------------------------------------------------- light and mirrors

/** A mirror on a stand. The name of the frame is where its glass looks: ne, se, sw or nw. */
const mirrorStand = (glass) => (p) => {
  layer(p, "0", (t) => {
    t.ellipse(7.5, 19.6, 6, 2.6, "3").ellipse(7.5, 18.8, 6, 2.4, "5").ellipse(7, 18.5, 5, 1.8, "6").ellipse(7.5, 18.6, 3.4, 1.2, "4");
    t.rect(7, 14, 2, 5, "4").rect(7, 14, 1, 5, "6");
  });
  layer(p, "0", (t) => {
    // Its lower edge goes up to the right, so the glass looks to the south east.
    t.poly([[2, 7], [13, 1], [13, 11], [2, 17]], "o");
    t.line(2, 7, 12, 1.6, "q").line(2, 7, 2, 16, "p").line(12, 2, 12, 11, "n").line(2, 16, 12, 10.6, "n");
    if (glass) {
      t.poly([[4, 7.6], [11, 3.8], [11, 10], [4, 13.8]], "F");
      t.line(4, 8, 10, 5, "H").line(4, 9, 4, 12, "G").line(5, 12, 10, 6, "7").line(6, 12, 10, 8, "H").line(5, 13, 10, 10, "E");
    } else {
      t.poly([[4, 7.6], [11, 3.8], [11, 10], [4, 13.8]], "d");
      t.line(4, 13, 10, 4, "b").line(4, 8, 10, 10, "b").line(4, 8, 10, 5, "e");
    }
  });
};
defineSprite("mirror_stand", {
  size: [16, 24],
  frames: { se: mirrorStand(true), sw: { flip: "se" }, nw: mirrorStand(false), ne: { flip: "nw" } },
});

/** A beam of light over a tile. h lies from west to east. Sparks move along it. */
const beam = (step) => {
  const p = new Painter(16, 16);
  p.rect(0, 5, 16, 6, "p").rect(0, 6, 16, 4, "q").rect(0, 7, 16, 2, "7");
  for (let x = 0; x < 16; x++) {
    if ((x + step * 4) % 8 < 3) p.px(x, 5, "q").px(x + 1, 10, "q");
    if ((x + step * 4) % 16 < 5) p.px(x, 6, "7").px((x + 7) % 16, 9, "7");
    if ((x + step * 2) % 4 === 0) p.px(x, 4, "o").px((x + 2) % 16, 11, "o");
  }
  return p.image;
};
defineSprite("beam_tile", {
  size: [16, 16],
  anchor: [8, 16],
  frames: {
    ...series("h", 4, (step) => (p) => p.paste(beam(4 - step), 0, 0)),
    ...series("v", 4, (step) => (p) => p.paste(transpose(beam(4 - step)), 0, 0)),
  },
  anims: { h: { frames: names("h", 4), rate: 5 }, v: { frames: names("v", 4), rate: 5 } },
});

// ---------------------------------------------------------------- plants and ways out

const VINE = `
  ....uv....
  .vv.uv....
  vwvuuv....
  .uuutv....
  ....tu.vv.
  ....tuvwvv
  ....uvuuu.
  ...uuv....
  .vvut.....
  vwvut.....
  .uuuu.....
  ....uv.vv.
  ....tuvwvv
  ....tuuuu.
  .vv.tu....
  vwvuuu....
  .uuut.....`;
const mound = (t) => t.ellipse(7.5, 29, 6, 2, "b").ellipse(7.2, 28.4, 5.4, 1.8, "c").ellipse(6.4, 27.8, 3, 0.8, "d");
defineSprite("sprout", {
  size: [16, 32],
  frames: {
    seed: (p) => layer(p, "a", (t) => {
      mound(t);
      t.text(`
        .fe.
        gfed
        fedd
        .dc.`, 6, 24).px(8, 23, "v").px(9, 22, "w");
    }),
    small: (p) => {
      layer(p, "a", mound);
      layer(p, "r", (t) => t.text(`
        .vv.......
        vwvv..vvv.
        uvvvuvwvvv
        .uuuuvvvu.
        ....vuuu..
        ....vu....
        ....vu....
        ....ut....`, 3, 20));
    },
    mid: (p) => {
      layer(p, "a", mound);
      layer(p, "r", (t) => t.paste(Image.parse(VINE), 3, 11));
    },
    tall: (p) => {
      layer(p, "a", mound);
      layer(p, "r", (t) => {
        const vine = Image.parse(VINE);
        t.paste(vine, 3, -3).paste(vine, 3, 11);
        t.text(`
          .QQ.
          QPpQ
          QppP
          .PO.`, 6, 0);
      });
    },
  },
  anims: { grow: { frames: ["seed", "small", "mid", "tall"], rate: 8, loop: false } },
});

const WARP_NOTE = `
  ...qqqqq..
  ...qpppqo.
  ...qpoopo.
  ...qp..po.
  ...qp..po.
  ...qp..po.
  .qqqp.qpo.
  q77ppq7ppo
  qpppopppoo
  .ooo..oo..`;
defineSprite("warp_note", {
  size: [16, 24],
  frames: series("glow", 4, (step) => (p) => {
    const lift = [0, -1, -2, -1][step];
    // A ring of light on the ground, and sparks that go up.
    p.ellipse(7.5, 20.5, 7, 2.6, "z").ellipse(7.5, 20.5, 5.6 + (step % 2), 1.9, "A").ellipse(7.5, 20.5, 3.4, 1, "B");
    layer(p, "b", (t) => t.text(WARP_NOTE, 3, 6 + lift).swap("q", step === 2 ? "7" : "q"));
    for (let i = 0; i < 5; i++) {
      const y = 20 - ((i * 5 + step * 5) % 20);
      p.px([1, 14, 2, 13, 7][i], y, i % 2 ? "B" : "q").px([1, 14, 2, 13, 7][i], y + 1, i % 2 ? "A" : "p");
    }
  }),
  anims: { idle: { frames: names("glow", 4), rate: 9 } },
});

// ---------------------------------------------------------------- furniture

defineSprite("ladder", {
  size: [16, 16],
  frames: {
    idle: `
      .aeda......aeda.
      .aedaaaaaaaaeda.
      .aedffeeeeeeeda.
      .aeddddddcccbda.
      .aedaaaaaaaaeda.
      .aeda......aeda.
      .aeda......aeda.
      .aeda......aeda.
      .aeda......aeda.
      .aedaaaaaaaaeda.
      .aedffeeeeeeeda.
      .aeddddddcccbda.
      .aedaaaaaaaaeda.
      .aeda......aeda.
      .aeda......aeda.
      .aeda......aeda.`,
  },
});

defineSprite("trapdoor", {
  size: [16, 16],
  frames: {
    shut: drawn("a", `
      ffeffeffeffeff
      eedeedeedeeded
      66666666666665
      44444444444443
      eedeedeedeeded
      eedee6655eeded
      eede6edde5eded
      eedd5dddd4dddd
      ddcd5cdcd4cdcd
      ddcdd4444dcdcd
      66666666666665
      44444444444443
      ddcddcddcddcdc
      ccbccbccbccbcb`),
    open: drawn("a", `
      cbbcbbcbbcbbcb
      dccdccdccdccdc
      33333333333332
      ffffffffffffff
      00000000000000
      00000000000000
      00ed000000ed00
      00eddddddded00
      00ecccccccec00
      10dc000000dc01
      10dc000000dc01
      11cbbbbbbbcb11
      22b11111111b22
      dddddddddddddc`),
  },
});

/** A shelf full of books. seed changes them. */
const shelf = (seed) => (p) => layer(p, "a", (t) => {
  t.rect(1, 1, 14, 22, "c").rect(1, 1, 14, 2, "e").rect(1, 1, 14, 1, "f").rect(1, 3, 1, 20, "d").rect(14, 3, 1, 20, "b");
  for (const [row, y] of [4, 10, 16].entries()) {
    t.rect(2, y, 12, 5, "a").rect(2, y + 5, 12, 1, "d");
    let x = 2;
    while (x < 14) {
      const pick = hash2(x, row, seed);
      const [dark, light] = ["ij", "DE", "tu", "no", "JK", "56", "yz"][Math.floor(pick * 7)];
      const wide = Math.min(14 - x, hash2(x, row, seed + 1) < 0.35 ? 1 : 2), high = hash2(x, row, seed + 2) < 0.3 ? 4 : 5;
      if (hash2(x, row, seed + 3) < 0.1) { x += 1; continue; }
      t.rect(x, y + 5 - high, wide, high, light);
      if (wide > 1) t.rect(x + 1, y + 5 - high, 1, high, dark);
      t.px(x, y + 6 - high, "g");
      if (wide > 1 && pick > 0.5) t.px(x, y + 3, "p");
      x += wide;
    }
  }
  t.rect(1, 22, 14, 1, "b");
});
defineSprite("bookshelf", { size: [16, 24], frames: { a: shelf(3), b: shelf(11), c: shelf(27) } });

defineSprite("bed", {
  size: [16, 28],
  frames: {
    idle: drawn("a", `
      .e..........d.
      ffeeeeeeeeeedd
      feddddddddddcd
      feddddddddddcd
      ecbbbbbbbbbbcc
      e777777777776c
      e777777777766c
      e677777777766c
      e667777777665c
      e566666666655c
      eBBBBBBBBBBAAc
      eAAAAAAAAAAAzc
      ezzzzzzzzzzzyc
      ezzz7zzzzzzzyc
      ezzz77zzzzzzyc
      ezzz7z7zzz7zyc
      ez777zzzzz77yc
      ez77zzzzzz7z7c
      ezzzzzzz777zyc
      ezzzzzzz77zzyc
      ezzzzzzzzzzzyc
      eyzzzzzzzzzyyc
      eyyyyyyyyyyyyc
      eddddddddddddc
      dcccccccccccbb
      cb..........bb`),
  },
});
defineRecolour("bed_red", "bed", "yzAB", "ijkl");

const STOVE_FIRE = [`
  .k..o..
  okoopko
  pqppqpo`, `
  ..o..k.
  kopokoo
  opqpqqp`];
const stove = (step) => (p) => {
  layer(p, "0", (t) => t.text(`
    .........54...
    .........43...
    .........54...
    ..3dd3...43...
    .555554..54...
    .433332..43...
    ..3222...54...
    .666666666665.
    66555555555543
    55444444444433
    22111111111111
    43333333333321
    43000000000321
    43011111110321
    43011111110321
    43011111110321
    43000000000321
    43366666663321
    43333333333321
    43222222222321
    32222222222211
    .21........21.`, 1, 1));
  if (step < 0) return;
  p.rect(4, 14, 7, 3, "h").text(STOVE_FIRE[step % 2], 4, 14).px(3, 14, "i").px(11, 14, "i").rect(4, 13, 7, 1, "i").rect(4, 17, 7, 1, "n");
  // Steam from the pan.
  const y = 3 - (step % 4);
  if (y > 0) p.px(3 + (step % 2), y, "6").px(5 - (step % 2), y - 1, "7");
};
defineSprite("stove", {
  size: [16, 24],
  frames: { unlit: stove(-1), ...series("lit", 4, stove) },
  anims: { lit: { frames: names("lit", 4), rate: 9 } },
});

const roundTable = (cloth) => (p) => {
  layer(p, "a", (t) => {
    t.ellipse(11.5, 17, 5.5, 1.8, "c").ellipse(11, 16.5, 4.6, 1.2, "d").rect(10, 11, 4, 6, "d").rect(10, 11, 1, 6, "e").rect(13, 11, 1, 6, "b");
    t.ellipse(11.5, 8.6, 10.6, 5.6, "b").ellipse(11.5, 7.6, 10.6, 5.6, "c").ellipse(11.5, 6.8, 10.6, 5.6, "d").ellipse(11.2, 6.5, 9.8, 5, "e");
    if (!cloth) {
      for (const [x, y, w] of [[5, 4, 6], [13, 5, 5], [4, 7, 5], [11, 8, 7], [7, 10, 6]]) t.rect(x, y, w, 1, "d");
      t.rect(6, 3, 6, 1, "f").rect(4, 5, 3, 1, "f");
      return;
    }
    // The corners of the cloth hang over the edge.
    t.ellipse(11.5, 6.8, 9, 4.6, "7").poly([[3, 9], [11, 11], [6, 16]], "6").poly([[12, 11], [21, 9], [17, 16]], "5");
    t.ellipse(11.5, 6.6, 7.4, 3.4, "k").ellipse(11.5, 6.6, 6.4, 2.6, "7");
  });
  if (cloth) layer(p, "0", (t) => t.text(`
    .Pq.
    PqpP
    .uu.
    .FE.
    .FE.`, 10, 2));
};
defineSprite("table_round", { size: [24, 20], frames: { idle: roundTable(false), cloth: roundTable(true) } });

defineSprite("chair", {
  size: [16, 20],
  frames: {
    down: drawn("a", `
      .effffffffd.
      .edcedcedcd.
      .edaedaedad.
      .edaedaedad.
      .efeeeeeeed.
      .edbbbbbbbd.
      ekkkkkkkkkkc
      ekjjjjjjjjkc
      ejjjjjjjjjic
      fiiiiiiiiiid
      eddddddddddc
      cbbbbbbbbbbb
      dc........cb
      dc........cb
      cb........bb`, 2, 4),
    up: drawn("a", `
      ..kkkkkkkk..
      .kjjjjjjjji.
      effffffffffd
      edddddddddcc
      edaedaedaedc
      edaedaedaedc
      edaedaedaedc
      effeeeeeeedd
      dcccccccccbb
      dbbbbbbbbbbb
      dc........cb
      dc........cb
      dc........cb
      cb........bb`, 2, 5),
    left: drawn("a", `
      ........efe.
      ........edc.
      ........edc.
      ........edc.
      ........edc.
      ........edc.
      kkkkkkkkedc.
      jjjjjjjiedc.
      iiiiiiiiedc.
      fddddddddcc.
      cbbbbbbbbbb.
      dc......dc..
      dc......dc..
      dc......dc..
      cb......cb..`, 2, 4),
    right: { flip: "left" },
  },
});

defineSprite("plant", {
  size: [16, 24],
  frames: {
    idle: (p) => {
      layer(p, "a", (t) => t.text(`
        eeeeeeeedd
        effeeeeedc
        .cddddddb.
        .deeeeddb.
        .cdeedddb.
        ..cddddb..
        ..cbbbbb..`, 3, 16));
      layer(p, "r", (t) => t.text(`
        ......vv......
        ..vv..wvv.vv..
        .vwwv.wvvvwwv.
        vwvvuvwvuvvvuv
        wvu.uuvvuu.uvu
        vu.vvuvuvvv.uv
        u.vwwvuvwwvu.u
        .vwvvuvuvvvvu.
        vwvu.utuu.uvvu
        vvu..tuut..uvu
        vu..vvtuvv..uu
        ...vwvutvvv...
        ...vvu.tuvu...
        ....u.ut..u...
        .....utt......
        ......t.......`, 1, 1));
    },
  },
});

defineSprite("rug", {
  size: [32, 24],
  frames: {
    idle: (p) => {
      for (let y = 1; y < 23; y += 2) p.rect(0, y, 32, 1, "f").px(0, y, "e").px(31, y, "e");
      p.rect(2, 0, 28, 24, "i").rect(3, 1, 26, 22, "j").frame(4, 2, 24, 20, "p").frame(5, 3, 22, 18, "n");
      for (let x = 7; x < 26; x += 3) p.px(x, 1, "k").px(x, 22, "i");
      p.poly([[16, 4.5], [26, 12], [16, 19.5], [6, 12]], "i").poly([[16, 6.5], [23.4, 12], [16, 17.5], [8.6, 12]], "h");
      for (const [x, y] of [[7, 5], [24, 5], [7, 18], [24, 18]]) p.text(".p.\npqp\n.p.", x - 1, y - 1);
      // A lyre in the middle.
      p.text(`
        .q.....p.
        qp.....po
        .p.7.7.o.
        .p.7.7.o.
        .p.7.7.o.
        .qp7.7po.
        ..qpppo..
        ....o....
        ...qpo...`, 11, 7);
    },
  },
});
defineRecolour("rug_blue", "rug", "hijk", "CDEF");
defineRecolour("rug_green", "rug", "hijk", "rstu");

/** The top of a counter. */
const counterTop = (p, x, y, w, h) => {
  p.rect(x, y, w, h, "e");
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (hash2(i >> 2, j, 8) < 0.2) p.px(i, j, "d");
};
const counterFront = (p, left, right) => {
  counterTop(p, 0, 1, 16, 8);
  p.rect(0, 0, 16, 1, "a").rect(0, 1, 16, 1, "f").rect(0, 8, 16, 1, "d").rect(0, 9, 16, 1, "b");
  p.rect(0, 10, 16, 5, "c").rect(0, 15, 16, 1, "a").rect(0, 14, 16, 1, "b");
  for (const x of [1, 9]) p.rect(x, 10, 6, 4, "d").rect(x, 10, 6, 1, "b").rect(x, 10, 1, 4, "b").rect(x + 5, 11, 1, 3, "e").rect(x + 1, 13, 5, 1, "e");
  if (left) p.rect(0, 0, 1, 16, "a").rect(1, 1, 1, 8, "f").px(0, 0, ".");
  if (right) p.rect(15, 0, 1, 16, "a").rect(14, 2, 1, 7, "d").px(15, 0, ".");
};
const counterSide = (p, north, south) => {
  counterTop(p, 1, 0, 14, 16);
  p.rect(0, 0, 1, 16, "a").rect(15, 0, 1, 16, "a").rect(1, 0, 1, 16, "f").rect(14, 0, 1, 16, "d");
  if (north) p.rect(0, 0, 16, 1, "a").rect(1, 1, 14, 1, "f").px(0, 0, ".").px(15, 0, ".");
  if (south) p.rect(1, 8, 14, 1, "d").rect(1, 9, 14, 1, "b").rect(1, 10, 14, 5, "c").rect(2, 10, 12, 4, "d").rect(2, 10, 12, 1, "b").rect(1, 14, 14, 1, "b").rect(0, 15, 16, 1, "a");
};
// h is a middle piece from west to east, and h_l and h_r are its ends. v, v_t and v_b go from
// north to south.
defineSprite("counter", {
  size: [16, 16],
  frames: {
    h: (p) => counterFront(p),
    h_l: (p) => counterFront(p, true),
    h_r: (p) => counterFront(p, false, true),
    v: (p) => counterSide(p),
    v_t: (p) => counterSide(p, true),
    v_b: (p) => counterSide(p, false, true),
  },
});

// ---------------------------------------------------------------- instruments

const piano = (pressed) => (p) => {
  layer(p, "0", (t) => {
    t.rect(2, 1, 28, 21, "b").rect(1, 1, 30, 2, "d").rect(1, 1, 30, 1, "f").rect(2, 3, 28, 1, "a");
    t.rect(2, 4, 28, 9, "c").rect(2, 4, 1, 9, "d").rect(29, 4, 1, 9, "b");
    for (const x of [4, 22]) t.rect(x, 5, 6, 7, "b").rect(x + 1, 6, 5, 6, "d").rect(x + 1, 6, 4, 5, "c").px(x + 2, 8, "p").px(x + 3, 9, "o");
    // A page on the stand.
    t.rect(11, 3, 10, 8, "V").rect(11, 3, 10, 1, "7").rect(20, 4, 1, 7, "g").rect(16, 3, 1, 8, "f").rect(10, 11, 12, 1, "e");
    for (const y of [5, 7, 9]) t.rect(12, y, 4, 1, "5").rect(17, y, 3, 1, "5");
    t.px(13, 5, "1").px(15, 7, "1").px(12, 9, "1").px(18, 7, "1").px(19, 5, "1").px(17, 9, "1");
    // The keys, on a shelf that comes forward.
    t.rect(1, 13, 30, 1, "e").rect(1, 14, 30, 4, "7").rect(1, 18, 30, 1, "d").rect(1, 19, 30, 1, "b");
    for (let x = 1; x < 31; x += 2) t.px(x, 16, "5").px(x, 17, "5");
    for (const x of [3, 5, 9, 11, 13, 17, 19, 23, 25, 27]) t.rect(x, 14, 1, 2, "0");
    t.rect(1, 13, 1, 6, "e").rect(30, 13, 1, 6, "c");
    t.rect(3, 20, 26, 2, "a").rect(14, 20, 4, 1, "p");
    t.rect(1, 20, 3, 3, "c").rect(28, 20, 3, 3, "c").rect(1, 20, 1, 3, "d");
  });
  for (const x of pressed) p.px(x, 16, "p").px(x, 17, "o").px(x, 15, "q");
};
defineSprite("piano", {
  size: [32, 24],
  frames: { idle: piano([]), play0: piano([6, 14, 20]), play1: piano([8, 16, 28]), play2: piano([4, 14, 22]), play3: piano([10, 18, 26]) },
  anims: { play: { frames: names("play", 4), rate: 15 } },
});

const harp = (step) => (p) => {
  const neck = (x) => 5 + Math.sin(((x - 5) / 15) * Math.PI) * 3 - (x - 5) * 0.1;
  const board = (x) => (x < 13 ? 26 : 26 - (x - 12) * 2.7);
  // Each string has a dark line beside it, so that it shows on light floors too.
  const played = step === null ? -1 : [9, 15, 12, 15][step];
  for (let x = 9; x < 18; x += 3) {
    const y0 = neck(x) + 2, y1 = board(x);
    p.line(x + 1, y0, x + 1, y1, "2").line(x, y0, x, y1, x === played ? "7" : x === 9 ? "k" : x === 15 ? "F" : "6");
  }
  layer(p, "a", (t) => {
    t.line(20, 6, 13, 26, "c", 4).line(19.6, 6, 12.6, 26, "d", 3).line(19, 5, 12, 25, "f");
    t.rect(3, 26, 14, 4, "n").rect(3, 26, 14, 1, "q").rect(3, 29, 14, 1, "m").rect(4, 27, 11, 1, "p");
    t.rect(4, 5, 3, 22, "o").rect(4, 5, 1, 22, "q").rect(6, 5, 1, 22, "n");
    for (const y of [8, 15, 22]) t.rect(3, y, 5, 1, "p").rect(3, y + 1, 5, 1, "n");
    for (let x = 5; x <= 20; x++) t.rect(x, neck(x) - 1, 1, 3, "o").px(x, neck(x) - 1, "q").px(x, neck(x) + 1, "n");
    t.ball(5, 4, 3, 3, "mnopq").ball(20, 4, 2.2, 2.2, "mnopq").px(4, 1, "q").px(5, 0, "p");
  });
  if (step !== null) p.px(played - 1, 13, "B").px(played + 2, 15, "B").px(played + 2, 11, "q").px(played - 1, 17, "q");
};
defineSprite("harp_big", {
  size: [24, 32],
  frames: { idle: harp(null), ...series("play", 4, (step) => harp(step)) },
  anims: { play: { frames: names("play", 4), rate: 8 } },
});

const PIPES = [14, 17, 20, 23, 13, 15, 18, 21, 24, 24, 21, 18, 15, 13, 23, 20, 17, 14];
const organ = (step) => (p) => {
  const sounding = step === null ? [] : [[3, 8, 15], [6, 11, 0], [9, 12, 17], [4, 14, 7]][step];
  layer(p, "0", (t) => {
    // The case.
    t.rect(1, 13, 46, 26, "c").rect(1, 13, 1, 26, "d").rect(46, 13, 1, 26, "b").rect(3, 13, 42, 12, "a");
    // Pipes, the highest ones in the two towers and in the middle.
    PIPES.forEach((high, i) => {
      const x = 3 + i * 2 + (i > 3 ? 2 : 0) + (i > 13 ? 2 : 0) + (i > 8 ? 1 : 0), y = 25 - high;
      const lit = sounding.includes(i);
      t.rect(x, y, 2, high, "p").rect(x, y, 1, high, lit ? "7" : "q").rect(x + 1, y, 1, high, lit ? "p" : "o").rect(x, y, 2, 1, lit ? "7" : "n");
      t.rect(x, 20, 2, 1, "a").rect(x, 21, 2, 1, "n");
    });
    t.rect(1, 25, 46, 2, "e").rect(1, 25, 46, 1, "f").rect(1, 27, 46, 1, "b");
    // The desk with two rows of keys, and its pedals.
    for (const x of [4, 37]) t.rect(x, 28, 7, 10, "b").rect(x + 1, 29, 5, 8, "d").rect(x + 1, 29, 5, 1, "e").text("..po\n..p.\n.qo.\n.on.", x + 1, 31);
    t.rect(12, 27, 24, 9, "d").rect(12, 27, 24, 1, "f").rect(12, 35, 24, 1, "b").rect(12, 27, 1, 9, "e");
    for (const y of [28, 32]) {
      t.rect(14, y, 20, 3, "7").rect(14, y + 2, 20, 1, "5");
      for (let x = 15; x < 33; x += 3) t.rect(x, y, 1, 2, "0");
    }
    t.rect(13, 36, 22, 3, "a");
    for (let x = 15; x < 33; x += 3) t.rect(x, 36, 2, 2, "e").rect(x, 38, 2, 1, "c");
    for (const y of [28, 30, 32]) t.px(12, y, "j").px(35, y, "F");
  });
  if (step === null) return;
  const [a, b] = [[16, 25], [20, 30], [18, 28], [22, 31]][step];
  p.rect(a, 29, 2, 1, "p").rect(b, 33, 2, 1, "p");
};
defineSprite("organ", {
  size: [48, 40],
  frames: { idle: organ(null), ...series("play", 4, (step) => organ(step)) },
  anims: { play: { frames: names("play", 4), rate: 15 } },
});

// ---------------------------------------------------------------- pictures, a cage and cooking

const painting = (art) => (p) => {
  p.rect(0, 1, 16, 14, "a").rect(1, 2, 14, 12, "o").rect(1, 2, 14, 1, "q").rect(1, 2, 1, 12, "q").rect(1, 13, 14, 1, "n").rect(14, 3, 1, 11, "n");
  p.rect(2, 3, 12, 10, "b").text(art, 3, 4);
  for (const [x, y] of [[1, 2], [14, 2], [1, 13], [14, 13]]) p.px(x, y, "p");
  p.px(7, 0, "3").px(8, 0, "3");
};
// Mountains, a crane with a baton, and a sunset over the sea.
defineSprite("painting_a", {
  size: [16, 16],
  frames: { idle: painting(`
    GGGGGGqqGG
    GG77GGqqGG
    G7777GG6GG
    GGGGG676GG
    FF76655544
    F7665uuvvF
    vvvvuuuvvv
    uvvuFFGuvu`) },
});
defineSprite("painting_b", {
  size: [16, 16],
  frames: { idle: painting(`
    JJJj66JJKK
    JJJ606JKKK
    Joo665JJ7K
    JJJJ65J7JK
    JJJJ6577JJ
    JJ11711JJJ
    J1111711JJ
    J11117111J`) },
});
defineSprite("painting_c", {
  size: [16, 16],
  frames: { idle: painting(`
    iiijjjjiii
    jjjkkkkjjj
    jkkoppokkj
    kkoq77qokk
    kloq77qolk
    EDDppppDDE
    DDEDqqDEDD
    CDDDDpDDDC`) },
});

const cage = (open) => (p) => layer(p, "0", (t) => {
  t.rect(7, 0, 2, 3, "o").px(7, 0, "q").ellipse(7.5, 9, 6.4, 6.4, "1").rect(1, 9, 14, 10, "1");
  for (let x = 1; x < 15; x++) {
    const top = 9 - Math.sqrt(Math.max(0, 1 - ((x - 7.5) / 6.6) ** 2)) * 6.4;
    if ([1, 4, 7, 8, 11, 14].includes(x)) t.rect(x, top, 1, 19 - top, x < 8 ? "p" : "o");
    t.px(x, top, "p");
  }
  t.rect(1, 9, 14, 1, "q").rect(1, 14, 14, 1, "o");
  if (open) t.rect(5, 10, 6, 8, "1").rect(11, 9, 1, 9, "q").rect(12, 10, 3, 9, "o").rect(13, 11, 1, 7, "1").px(12, 14, "q");
  t.rect(0, 18, 16, 1, "q").rect(0, 19, 16, 2, "o").rect(0, 21, 16, 1, "n").rect(2, 22, 12, 1, "m");
});
defineSprite("cage", { size: [16, 24], frames: { shut: cage(false), open: cage(true) } });

const cauldron = (step) => (p) => {
  const fire = [".k.kk.k.k.", "k.kk.k.kk.", ".kk.kk.k.k", "k.k.kkk.k."][step];
  p.text(`${fire}\n${fire.replaceAll(".", "o").replaceAll("k", "p")}`, 3, 17);
  layer(p, "0", (t) => t.text(`
    ..4444444433..
    .4vvvvvvvvu32.
    4vvwwvvvvvuu32
    54uuuuuuuuu332
    .555444443332.
    54444444433322
    64544444433322
    64544444433321
    .4454444433321
    ..44444433321.
    ...433333221..
    ..32......21..
    ..32......21..`, 1, 5));
  // Bubbles that grow, and pop.
  const bubble = (x, y, phase) => {
    if (phase === 0) p.px(x, y, "w");
    if (phase === 1) p.text(".w.\nwqv\n.v.", x - 1, y - 1);
    if (phase === 2) p.text(".ww.\nw7qv\nwqvv\n.vu.", x - 1, y - 3);
    if (phase === 3) p.px(x - 1, y - 4, "w").px(x + 2, y - 3, "w").px(x, y - 5, "v");
  };
  bubble(4, 7, step);
  bubble(10, 7, (step + 2) % 4);
};
defineSprite("cauldron", { size: [16, 20], frames: series("cook", 4, cauldron), anims: { idle: { frames: names("cook", 4), rate: 10 } } });
