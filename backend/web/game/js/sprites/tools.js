// What Chip holds, swings and throws: the Tuning Fork and the tools.

import { Image, Painter } from "../gfx/image.js";
import { defineSprite, defineRecolour } from "../gfx/sprite.js";
import { Rng } from "../core/rng.js";
import { paintFork, SPIN, SWINGS } from "./hero.js";

const TAU = Math.PI * 2;
const part = (text) => Image.parse(text);

// Names of the animations that a sprite needs from a list of frames: name0, name1...
const series = (name, count) => Array.from({ length: count }, (_, i) => `${name}${i}`);

// The Tuning Fork

/**
 * Paint the light that the fork leaves behind, as a crescent.
 * from and to are angles in eighths of a turn, clockwise from the top. The light is widest at
 * "to", where the fork is. colours go from the edge of the fork to the oldest light.
 */
function trail(p, cx, cy, from, to, { outer, inner, colours, stretch = 1 }) {
  const span = to - from;
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      const dx = x - cx, dy = (y - cy) / stretch;
      const d = Math.hypot(dx, dy);
      let angle = (Math.atan2(dx, -dy) / TAU) * 8 - from;
      angle = span < 0 ? -angle : angle;
      angle = ((angle % 8) + 8) % 8;
      const age = 1 - angle / Math.abs(span); // 0 at the fork, 1 where the light ends
      if (age < 0 || age > 1) continue;
      const full = (outer - inner) * (1 - age) ** 0.7;
      const thick = full * Math.min(1, 0.45 + (age * Math.abs(span)) * 1.6); // round at the front
      const edge = outer - age * 1.2 - (full - thick) / 2; // the light also shrinks a little as it gets old
      if (d > edge || d < edge - thick) continue;
      const rim = (edge - d) / Math.max(thick, 1);
      const level = Math.floor((age * 0.75 + rim * 0.55) * colours.length);
      p.px(x, y, colours[Math.min(level, colours.length - 1)]);
    }
  }
}

/** The paw around the handle, in front of the fork. */
function paintPaw(p, x, y) {
  p.rect(x - 1, y, 4, 2, "a").rect(x, y - 1, 2, 4, "a").rect(x, y, 2, 2, "V").px(x + 1, y + 1, "U");
}

const LIGHT = "77BBAAz"; // the fork is steel and its light is mint. The recolours change both
const swings = {};
for (const dir of ["down", "up", "left"]) {
  const steps = SWINGS[dir];
  steps.forEach(([angle, px, py], i) => {
    swings[`${dir}${i}`] = (p) => {
      // Chip's frame starts at 8, 7 in this picture.
      const back = [0.7, 2, 2.8, 1.6][i]; // how long the light is
      trail(p, 19, 23, angle + back, angle, { outer: 18.5, inner: (dir === "left" ? [14, 11, 10, 12] : [13, 7, 7, 11])[i], colours: LIGHT, stretch: dir === "up" ? 1.1 : 1 });
      paintFork(p, px + 9, py + 8, angle);
      paintPaw(p, px + 8, py + 7);
    };
  });
}
for (let i = 0; i < 4; i++) swings[`right${i}`] = { flip: `left${i}` };

defineSprite("fork_swing", {
  size: [40, 40],
  anchor: [20, 31], // draw it at the same place as Chip
  frames: swings,
  anims: Object.fromEntries(["down", "up", "left", "right"].map((dir) => [dir, { frames: series(dir, 4), rate: 3, loop: false }])),
});
defineRecolour("fork_swing_2", "fork_swing", "654BAz", "GFEHGF");
defineRecolour("fork_swing_3", "fork_swing", "654BAz", "ponqpo");

// The spin: the fork goes once around Chip, against the clock like the frames of Chip's spin
const spins = {};
SPIN.forEach(([, angle, [px, py]], i) => {
  spins[`spin${i}`] = (p) => {
    // Chip's frame starts at 12, 7 in this picture.
    trail(p, 23.5, 24, angle + [2.6, 4.2, 5.6, 6, 6, 6, 5, 3.6][i], angle, { outer: 22.5, inner: 14, colours: LIGHT });
    paintFork(p, px + 13, py + 8, angle);
    paintPaw(p, px + 12, py + 7);
  };
});
defineSprite("fork_spin", {
  size: [48, 48],
  anchor: [24, 31], // draw it at the same place as Chip
  frames: spins,
  anims: { spin: { frames: series("spin", 8), rate: 2 } },
});
defineRecolour("fork_spin_2", "fork_spin", "654BAz", "GFEHGF");
defineRecolour("fork_spin_3", "fork_spin", "654BAz", "ponqpo");

// The Cymbal: a brass disc that turns while it flies

defineSprite("cymbal", {
  size: [12, 12],
  frames: {
    fly0: `
      ....bbbb....
      ..bbqqpobb..
      .bq77qooonb.
      .bqq7qoonnb.
      bpqqqppnnnob
      bppppqppoppb
      bppoppnppppb
      bonnnppqqqpb
      .bnnooq7qqb.
      .bnoooq77qb.
      ..bbopqqbb..
      ....bbbb....`,
    fly1: `
      ............
      ...bbbbbb...
      .bbnooqq7bb.
      .bnnnoq77qb.
      bonnnpqqqqpb
      boooppqppoob
      booppnpppoob
      bpqqqqpnnnob
      .bq77qonnnb.
      .bb7qqoonbb.
      ...bbbbbb...
      ............`,
    fly2: { flip: "fly0" },
    fly3: { flipY: "fly1" },
  },
  anims: { fly: { frames: series("fly", 4), rate: 3 } },
});

// The Boom Drum, which swells before it blasts

const DRUM = part(`
  ................
  ................
  ....aaaaaaaa....
  ..aaVV7777VVaa..
  .aVV77777777VVa.
  .afVVVVVVVVVVfa.
  .aqffVVVVVVffoa.
  .appqqffffooona.
  .ajkppoooonnjia.
  .akjgkjjjjigiia.
  .akjjgkjjgjjiia.
  .akjjjggggjjiia.
  .aqkjjgjjgjjioa.
  .appqgjjjjgooaa.
  ..aapppooonnaa..
  ....aaaaaaaa....`);
const DRUM_2 = part(`
  ................
  ....aaaaaaaa....
  ..aaVV7777VVaa..
  .aVV77777777VVa.
  aVV7777777777VVa
  affVVVVVVVVVVffa
  aqqffVVVVVVffooa
  aappqqffffooonaa
  .akkppoooonnjia.
  .aklgkkkkjjgjia.
  aklkkgkkkjgjjjia
  akkkkkggggjjjjia
  aqkkkgkkjjgjjjoa
  .appgkkkjjjgona.
  .aaappppoooonaa.
  ...aaaaaaaaaa...`);
const DRUM_3 = part(`
  ...aaaaaaaaaa...
  .aaV77777777Vaa.
  aVV7777777777VVa
  aV777777777777Va
  aVV7777777777VVa
  affVVVVVVVVVVffa
  aqqffVVVVVVffppa
  aaqqqqffffppppaa
  aqllqqppppppkkoa
  aqlgllkkkkkkgkoa
  aqllgllkkkkgkkoa
  apllllggggkkkkoa
  aplllgllkkgkkkoa
  aqqqglllkkkgppoa
  .aaqqqqpppppoaa.
  ...aaaaaaaaaa...`);
defineSprite("boomdrum", {
  size: [16, 16],
  frames: {
    idle: (p) => p.paste(DRUM, 0, 0),
    tick0: (p) => p.paste(DRUM, 0, 0).swap("jik", "kjl"),
    tick1: (p) => p.paste(DRUM_2, 0, 0),
    tick2: (p) => p.paste(DRUM_3, 0, 0),
  },
  anims: { idle: { frames: ["idle"], rate: 30 }, tick: { frames: ["tick0", "tick1", "tick2"], rate: 20, loop: false } },
});

// The Harp Hook

defineSprite("hook_tip", {
  size: [8, 8],
  anchor: [4, 4],
  frames: {
    up: `
      ...aa...
      ..aqpa..
      .aqppoa.
      aqpaapoa
      apa..aoa
      aoa66ana
      .a.65.a.
      ...54...`,
    down: { flipY: "up" },
    left: `
      ...aaa..
      ..aqppa.
      .aqpaa..
      aqpa.665
      appa.554
      .apoaa..
      ..aonna.
      ...aaa..`,
    right: { flip: "left" },
  },
});

defineSprite("hook_link", {
  size: [4, 4],
  anchor: [2, 2],
  frames: {
    link: `
      .aa.
      aq6a
      a65a
      .aa.`,
  },
});

// Rings

/** A round wave. gap leaves holes in it, so it looks weaker. */
function ring(p, radius, colours, { gap = 0, flat = 1, spin = 0 } = {}) {
  const c = p.w / 2 - 0.5;
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      const dx = x - c, dy = (y - c) / flat, d = radius - Math.hypot(dx, dy);
      if (d < 0 || d >= colours.length) continue;
      if (gap && ((Math.atan2(dy, dx) / TAU + spin + 1) * 12) % 1 < gap) continue;
      const colour = colours[Math.floor(d)];
      if (colour !== ".") p.px(x, y, colour);
    }
  }
}

defineSprite("echo_ring", {
  size: [48, 48],
  anchor: [24, 24],
  frames: {
    ring0: (p) => ring(p, 6, "A7BA"),
    ring1: (p) => { ring(p, 12, "A7BAz"); ring(p, 5, "zA"); },
    ring2: (p) => { ring(p, 17.5, "zB7Az"); ring(p, 10, "zAz"); },
    ring3: (p) => { ring(p, 21.5, "zABAz", { gap: 0.2 }); ring(p, 14, "zAz", { gap: 0.4, spin: 0.04 }); },
    ring4: (p) => { ring(p, 23.6, "zAz", { gap: 0.5, spin: 0.02 }); ring(p, 18, "yz", { gap: 0.65, spin: 0.06 }); },
  },
  anims: { ring: { frames: series("ring", 5), rate: 4, loop: false } },
});

// Splinters of ice that point up, up and right, and right. The others are the same, turned
const SPLINTERS = [`
  ..E..
  .EHE.
  .EHE.
  EH7GE
  EH7GE
  EH7GE
  EHGGE
  .EFE.
  ..E..`, `
  .....EE
  ...EEHE
  ..EH7GE
  .EH77E.
  EH77GE.
  EG7GE..
  .EFE...
  ..E....`, `
  ..EEEEE..
  .EHHHHHEE
  EFG77777E
  .EGGGGGEE
  ..EEEEE..`].map((text) => part(text));

/** Eight splinters of ice around a circle. */
function splinters(p, radius) {
  const c = p.w / 2;
  for (let i = 0; i < 8; i++) {
    let image = SPLINTERS[i % 4 === 0 ? 0 : i % 2 ? 1 : 2];
    if (i > 4) image = image.flipX();
    if (i > 2 && i < 6) image = image.flipY();
    const angle = (i / 8) * TAU;
    p.paste(image, Math.round(c + Math.sin(angle) * radius - image.w / 2), Math.round(c - Math.cos(angle) * radius - image.h / 2));
  }
}

/** Loose snow between two circles. */
function snow(p, from, to, amount, seed) {
  const random = new Rng(seed);
  for (let i = 0; i < amount; i++) {
    const angle = random.next() * TAU, d = random.range(from, to);
    p.px(p.w / 2 + Math.cos(angle) * d, p.h / 2 + Math.sin(angle) * d, random.pick(["7", "H", "G"]));
  }
}

defineSprite("frost_ring", {
  size: [64, 64],
  anchor: [32, 32],
  frames: {
    ring0: (p) => { p.ellipse(31.5, 31.5, 6, 6, "G").ellipse(31.5, 31.5, 4, 4, "7"); ring(p, 8, "FH"); },
    ring1: (p) => { ring(p, 13, "F77HG"); splinters(p, 11); },
    ring2: (p) => { snow(p, 4, 14, 16, 3); ring(p, 20, "F77HGF"); splinters(p, 19); },
    ring3: (p) => { snow(p, 6, 20, 30, 5); ring(p, 25, "FH7HGF"); splinters(p, 24.5); },
    ring4: (p) => { snow(p, 8, 25, 34, 7); ring(p, 28.5, "FHGF", { gap: 0.18 }); splinters(p, 27.5); },
    ring5: (p) => { snow(p, 14, 31, 40, 9); ring(p, 31.6, "GF", { gap: 0.5 }); },
  },
  anims: { ring: { frames: series("ring", 6), rate: 4, loop: false } },
});

// The fire of the Sun Horn

defineSprite("sun_flame", {
  size: [16, 16],
  frames: {
    burn0: `
      ................
      .......j........
      .......jj....j..
      ..j...jnj.......
      .....jnnj.......
      .....jnonj..j...
      ....jnoonj.jj...
      ...jnooponjnj...
      ..jnoopponnnj...
      ..jnoppqpoonj...
      .jnoppqqppoonj..
      .jnopqq7qpponj..
      .jnopq77qppnnj..
      ..jnopqqqponj...
      ...jnnpppnnj....
      ....jjjjjjj.....`,
    burn1: `
      .........j......
      ........jj......
      ...j...jnj......
      ......jnnj......
      ......jnonj.....
      ...j.jnoonj.....
      ...jjjnopnnj..j.
      ...jnnopponj....
      ..jnooppponnj...
      ..jnoppqqponnj..
      .jnoppqqqpponj..
      .jnopq77qpponj..
      .jnnpq77qppnj...
      ..jnopqqqponj...
      ...jnnpppnnj....
      ....jjjjjjj.....`,
    burn2: { flip: "burn0" },
    burn3: { flip: "burn1" },
  },
  anims: { burn: { frames: series("burn", 4), rate: 5 } },
});

// Small things

defineSprite("spark", {
  size: [8, 8],
  anchor: [4, 4],
  frames: {
    spark0: `
      ........
      ...pp...
      ..p77p..
      .p7777p.
      .p7777p.
      ..p77p..
      ...pp...
      ........`,
    spark1: `
      ...qq...
      ...qq...
      ..p77p..
      qq7777pp
      qq7777pp
      ..p77p..
      ...pp...
      ...pp...`,
    spark2: `
      ...p....
      ........
      .q...p..
      ........
      p......p
      ..o.....
      .....p..
      ...o....`,
  },
  anims: { spark: { frames: ["spark0", "spark1", "spark2"], rate: 4, loop: false } },
});

defineSprite("bubble", {
  size: [12, 12],
  anchor: [6, 6],
  frames: {
    bubble0: `
      ............
      ....FFFF....
      ..FFG..GFF..
      ..FH7....F..
      .FGH7.....F.
      .FG.......F.
      .F........F.
      .F.......GF.
      ..F.....HF..
      ..FFG.GHFF..
      ....FFFF....
      ............`,
    bubble1: `
      ....FFFF....
      ..FFG..GFF..
      ..FH7....F..
      .FGH7.....F.
      .FG.......F.
      .F........F.
      .F........F.
      .F.......GF.
      .FF.....HFF.
      ..FFG.GHFF..
      ....FFFF....
      ............`,
    pop: `
      .G...GG...G.
      ..H......H..
      ............
      G..........G
      ............
      H..........H
      H..........H
      ............
      G..........G
      ............
      ..H......H..
      .G...GG...G.`,
  },
  anims: { bubble: { frames: ["bubble0", "bubble1"], rate: 16 }, pop: { frames: ["pop"], rate: 6, loop: false } },
});

// A note of light that circles around Chip and stops shots
defineSprite("shield_note", {
  size: [12, 12],
  anchor: [6, 6],
  frames: {
    note0: `
      ....xxxxxxx.
      ....xB7BBAx.
      ....xBAAAzx.
      ....xBxxxAx.
      ....xBx.xAx.
      ....xBx.xAx.
      .xxxxBxxxAx.
      xB7BABxB7zx.
      xBBAAxxBAzx.
      xAAAzxxxxx..
      .xxxx.......
      ............`,
    note1: `
      ............
      ....xxxxxxx.
      ....x777BBx.
      ....x7BBBAx.
      ....x7xxxBx.
      ....x7x.xBx.
      ....x7x.xBx.
      .xxxx7xxxBx.
      x777B7x77Ax.
      x7BBBxxBBAx.
      xBBBAxxxxx..
      .xxxx.......`,
  },
  anims: { shield: { frames: ["note0", "note1"], rate: 12 } },
});
