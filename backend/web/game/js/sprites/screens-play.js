// Pictures for the menu, the shop, the melodies and the jukebox, and the drawings that they share:
// paper, slots, the cursor, and the names of buttons.

import { tr } from "../core/i18n.js";
import { C } from "../gfx/palette.js";
import { hash2 } from "../core/rng.js";
import { Image } from "../gfx/image.js";
import { defineSprite } from "../gfx/sprite.js";
import { textWidth, plain } from "../gfx/font.js";
import { currentDevice } from "../controls.js";

// ---------------------------------------------------------------- the tabs of the menu

const TABS = {
  bag: ["a", `
    ...ddd...
    ..dc.cd..
    ..eeeee..
    .jjjjjjj.
    .effffee.
    eefppfeed
    eeffffeed
    eeeeeeedd
    .ddddddd.`],
  map: ["a", `
    gg...ggg.
    ggggggg99
    gvvggggF9
    gvvgjgFF9
    gggjgggF9
    ggjggj9g9
    g9g9jgjg9
    gg9ggj999
    .99...99.`],
  book: ["a", `
    .jjjjjjj.
    jkkkkkkj7
    jkgggkkj7
    jkkkkkkj7
    jkggkkkj7
    jkkkkkkj7
    jkkkkkkj7
    jjjjjjjj6
    .7777776.`],
  charm: ["h", `
    ....o....
    ...ooo...
    ....d....
    ..PPPPP..
    .PQ7PPPO.
    .P7PPPPO.
    .PPPPPOO.
    ..PPPOO..
    ...OOO...`],
  note: ["C", `
    ..FFFFFG.
    ..FGGGGF.
    ..FF...F.
    ..F....F.
    ..F....F.
    .FF..EFF.
    FGFF.FGFE
    FFFE.FFFE
    .EE...EE.`],
  gear: ["1", `
    ...566...
    .5.666.6.
    .6666665.
    ..66..65.
    566....64
    566....54
    ..56..54.
    .5555554.
    .4.554.4.`],
};
for (const [id, [ink, art]] of Object.entries(TABS)) {
  defineSprite(`tab_${id}`, { size: [11, 11], frames: { idle: (p) => p.text(art, 1, 1).outline(ink) } });
}

// ---------------------------------------------------------------- signs on the maps

const sign = (id, size, ink, art) => defineSprite(id, { size, anchor: [size[0] >> 1, size[1] >> 1], frames: { idle: (p) => p.text(art, 1, 1).outline(ink) } });

sign("map_chip", [13, 12], "0", `
  o.......o..
  oo.....oo..
  olo...olo..
  nooooooooon
  .noo0oo0oo.
  .nog0gg0go.
  .nggg0gggn.
  ..nggggggn.
  ..zAAAAAz..
  ...zzzzz...`);
sign("map_bell", [9, 10], "a", `
  ...p...
  ..opq..
  .oppqq.
  .oppqp.
  .oppqp.
  ooppppo
  nnnoonn
  ...n...`);
sign("map_bell_off", [9, 10], "1", `
  ...5...
  ..455..
  .45565.
  .45565.
  .45555.
  4455555
  3334433
  ...3...`);
sign("map_door", [11, 10], "0", `
  ..KLLLK..
  .KLMMMLK.
  KLM000MLK
  KL00000LK
  KL0p0p0LK
  KL00000LK
  KL00000LK
  KK00000KK`);
sign("map_goal", [11, 12], "h", `
  .bjj.....
  .bkkjj.jj
  .bklkkkkj
  .bkl7lkkj
  .bklllkkj
  .bkkkjjjj
  .bj......
  .b.......
  .b.......
  bbb......`);
sign("map_chest", [9, 8], "a", `
  .dddde.
  deeeffe
  mmmpmmm
  deepeed
  deeeeec
  cccccc.`);
sign("map_boss", [13, 11], "0", `
  7.........7
  67.......76
  .67iiiii76.
  ..ijjjjji..
  .ijkkkkkji.
  .ijp0k0pji.
  .ijj0k0jji.
  ..ij777ji..
  ...ijjji...`);

const CLOUDS = [[[7, 9, 5], [14, 6, 6], [21, 8, 5], [26, 10, 3]], [[6, 7, 4], [12, 5, 5], [18, 8, 4]], [[5, 10, 3], [11, 7, 5], [18, 5, 5], [25, 8, 5], [30, 10, 3]]];
defineSprite("map_cloud", {
  size: [36, 16],
  anchor: [17, 8],
  frames: Object.fromEntries(CLOUDS.map((puffs, i) => [i, (p) => {
    for (const [x, y, r] of puffs) p.ellipse(x, y, r, r, "7");
    p.rect(0, 12, 36, 4, 0);
    // Curls of ink, as on old maps.
    p.outline("8");
    for (const [x, y, r] of puffs) if (r > 3) p.px(x - 1, y - 1, "9").px(x, y - 2, "9").px(x + 1, y - 1, "9").px(x + 1, y, "9").px(x, y + 1, "9");
    for (let x = 4; x < 30; x += 3) if (p.image.get(x, 11)) p.px(x, 10, "9").px(x + 1, 11, "9");
  }])),
});

defineSprite("compass_rose", {
  size: [37, 37],
  frames: {
    idle: (p) => {
      const c = 18;
      p.ellipse(c, c, 13, 13, "8").ellipse(c, c, 12, 12, "g").ellipse(c, c, 9, 9, "9").ellipse(c, c, 8, 8, "g");
      for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) p.poly([[c + dx * 10, c + dy * 10], [c + dx * 3, c], [c, c + dy * 3]], "8");
      for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
        for (let i = 0; i <= 16; i++) {
          const half = Math.round((1 - i / 16) * 3.4);
          for (let j = -half; j <= half; j++) p.px(c + dx * i - dy * j, c + dy * i + dx * j, dy < 0 ? (j > 0 ? "j" : "k") : j > 0 ? "c" : "d");
        }
      }
      p.px(c, c, "g");
    },
  },
});

// ---------------------------------------------------------------- the notebook

defineSprite("seal_done", {
  size: [26, 26],
  frames: {
    idle: (p) => {
      for (let i = 0; i < 10; i++) p.ellipse(12.5 + Math.cos(i * 0.628) * 8.6, 12.5 + Math.sin(i * 0.628) * 8.6, 3, 3, "i");
      p.ball(12, 12, 9.5, 9.5, "ijjk").ellipse(12, 12, 7, 7, "i").ellipse(12.4, 12.6, 6.4, 6.4, "j");
      p.text(`
        ..lll
        ..l.l
        ..l..
        .ll..
        lll..
        .l...`, 10, 9);
      p.outline("h");
    },
  },
});
defineSprite("quest_marks", {
  size: [9, 9],
  frames: {
    main: (p) => p.text(`
      ...o...
      ...p...
      ooqqqoo
      .opqpo.
      ..opo..
      .oo.oo.
      .o...o.`, 1, 1).outline("m"),
    open: (p) => p.text(`
      ..ddd
      .d...
      .d...
      ..ddd`, 2, 2).rect(0, 0, 9, 9, 0).frame(1, 1, 7, 7, "d"),
    done: (p) => p.text(`
      ......u
      .....uu
      u...uu.
      uu.uu..
      .uuu...
      ..u....`, 1, 1),
  },
});

// ---------------------------------------------------------------- the staff of the melodies

defineSprite("clef", {
  size: [15, 36],
  frames: {
    idle: (p) => p.text(`
      ........77...
      .......7777..
      .......7..7..
      ......77..77.
      ......7...77.
      ......7...77.
      ......7..77..
      ......7..77..
      ......7.77...
      ......7777...
      .....777.....
      ....777......
      ...7777......
      ..777.7......
      .777..7......
      .77...7......
      77....7777...
      77..7777777..
      77.777.7.777.
      77.77..7..77.
      77.77..7...77
      77.77..7...77
      77..77..7..77
      .77.....7..77
      .777....7.77.
      ..7777..777..
      ....777777...
      ........7....
      ........7....
      ...77...7....
      ..7777..7....
      ..7777..7....
      ...77..77....
      ....7777.....`, 1, 1).outline("1"),
  },
});

/** The colours of the four notes of a melody, from dark to light. */
export const KEY_COLOURS = { up: "mopq", left: "tvw7", right: "DFGH", down: "NPQ7" };
const ARROW = ["...#...", "..###..", ".#####.", "...#...", "...#..."];
const turned = {
  up: (x, y) => [x, y], down: (x, y) => [x, 4 - y],
  left: (x, y) => [y + 1, x - 1], right: (x, y) => [5 - y, x - 1],
};
for (const [key, tones] of Object.entries(KEY_COLOURS)) {
  const arrow = (p, colour, dx, dy) => ARROW.forEach((row, y) => [...row].forEach((dot, x) => {
    if (dot === "#") {
      const [ax, ay] = turned[key](x, y);
      p.px(dx + ax, dy + ay, colour);
    }
  }));
  defineSprite(`key_${key}`, {
    size: [15, 15],
    anchor: [7, 7],
    frames: {
      idle: (p) => { p.ball(7, 7, 5.6, 5.6, [tones[1], tones[1], tones[2], tones[2]].join("")).outline(tones[0]); arrow(p, tones[0], 4, 5); },
      bright: (p) => { p.ball(7, 7, 5.6, 5.6, [tones[2], tones[3], tones[3], tones[3]].join("")).outline(tones[1]); arrow(p, tones[1], 4, 5); },
      ghost: (p) => { p.ellipse(7, 7, 5.6, 5.6, "2").outline("3"); arrow(p, "4", 4, 5); },
    },
  });
}

// ---------------------------------------------------------------- the record

const RECORD = 58;
defineSprite("record_big", {
  size: [RECORD, RECORD],
  anchor: [RECORD / 2, RECORD / 2],
  frames: Object.fromEntries([0, 1, 2, 3].map((step) => [`turn${step}`, (p) => {
    const c = (RECORD - 1) / 2;
    for (let y = 0; y < RECORD; y++) {
      for (let x = 0; x < RECORD; x++) {
        const dx = x - c, dy = y - c, d = Math.hypot(dx, dy);
        if (d > c) continue;
        const angle = Math.atan2(dy, dx);
        const shine = Math.abs(Math.sin(angle + 0.75)) < 0.2, soft = Math.abs(Math.sin(angle + 0.75)) < 0.34;
        // The grooves are not quite round, so they seem to swim while it turns.
        const groove = Math.floor(d + 0.6 * Math.sin(angle * 2 + (step * Math.PI) / 2)) % 4 === 0;
        p.px(x, y, d > c - 1 ? "0" : d > c - 2 ? "3" : groove ? (shine ? "4" : soft ? "2" : "0") : shine ? "3" : soft ? "2" : "1");
      }
    }
  }])),
});
defineSprite("record_label", {
  size: [23, 23],
  frames: {
    idle: (p) => p.ellipse(11, 11, 10.4, 10.4, "j").ellipse(11, 11, 8.6, 8.6, "k").poly([[11, 11], [16, 3], [19, 8]], "l").poly([[11, 11], [6, 19], [3, 14]], "l")
      .text(`
        ..777
        ..7.7
        777..
        777..`, 12, 12).ellipse(11, 11, 2, 2, "7").px(11, 11, "0"),
  },
});
defineSprite("record_arm", {
  size: [30, 48],
  anchor: [24, 6],
  frames: {
    idle: (p) => p.ball(24, 6, 5, 5, "3456").line(24, 6, 22, 26, "6", 2).line(25, 6, 23, 26, "4").line(22, 26, 11, 40, "6", 2).line(23, 27, 12, 41, "4").rect(7, 39, 6, 6, "p").rect(7, 43, 6, 2, "n").outline("0"),
  },
});

// ---------------------------------------------------------------- the shop

defineSprite("shop_awning", {
  size: [32, 17],
  frames: {
    idle: (p) => {
      for (const [x, tones] of [[0, "ijk"], [16, "567"]]) {
        p.rect(x, 0, 16, 11, tones[1]).rect(x, 0, 16, 3, tones[2]).rect(x + 14, 0, 2, 11, tones[0]);
        p.ellipse(x + 7.5, 11, 7.6, 4.4, tones[1]).rect(x, 9, 16, 1, tones[0]);
      }
      p.rect(0, 0, 32, 1, "7");
    },
  },
});
defineSprite("sold_stamp", {
  size: [26, 13],
  anchor: [13, 6],
  frames: {
    idle: (p) => p.frame(0, 0, 26, 13, "j").frame(1, 1, 24, 11, "k").rect(2, 2, 22, 9, "7").text(`
      .jj..jj..j...jj.
      j...j..j.j...j.j
      .j..j..j.j...j.j
      ..j.j..j.j...j.j
      jj...jj..jjj.jj.`, 5, 4),
  },
});

// ---------------------------------------------------------------- drawings that the scenes share

const papers = new Map();

/** A sheet of old paper, with worn edges and stains. */
export function drawPaper(screen, x, y, w, h, salt = 1) {
  const key = `${w}x${h}:${salt}`;
  if (!papers.has(key)) {
    const image = new Image(w, h);
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const edge = Math.min(i, j, w - 1 - i, h - 1 - j);
        if (edge === 0 && (i < 2 || i > w - 3) && (j < 2 || j > h - 3)) continue;
        const grain = hash2(i, j, salt), stain = hash2(i >> 4, j >> 4, salt + 9);
        const colour = edge === 0 ? "c" : edge === 1 ? "8" : edge === 2 || (edge < 6 && grain < 0.3 - edge * 0.05) ? "9" : grain > 0.99 || (stain > 0.8 && grain > 0.9) ? "9" : "g";
        image.set(i, j, C[colour]);
      }
    }
    papers.set(key, image);
  }
  screen.image(papers.get(key), x, y);
}

/** A place for an icon of 16 x 16. x and y are its left top corner, and it is 20 pixels wide. */
export function drawSlot(screen, x, y, { size = 20, on = false, empty = false } = {}) {
  screen.rect(x + 1, y + 1, size - 2, size - 2, on ? "f" : empty ? "9" : "8");
  screen.rect(x + 1, y + 1, size - 2, 1, on ? "e" : empty ? "8" : "e");
  screen.rect(x + 1, y + 1, 1, size - 2, on ? "e" : empty ? "8" : "e");
  screen.rect(x + 1, y, size - 2, 1, on ? "j" : empty ? "8" : "d");
  screen.rect(x + 1, y + size - 1, size - 2, 1, on ? "j" : empty ? "8" : "d");
  screen.rect(x, y + 1, 1, size - 2, on ? "j" : empty ? "8" : "d");
  screen.rect(x + size - 1, y + 1, 1, size - 2, on ? "j" : empty ? "8" : "d");
}

/** Four corners around the thing that is chosen. They breathe with the time. */
export function drawCursor(screen, x, y, w, h, age) {
  const out = age % 40 < 20 ? 2 : 3;
  const [left, top, right, bottom] = [x - out, y - out, x + w - 1 + out, y + h - 1 + out];
  for (const [shift, ink] of [[1, "0"], [0, "k"]]) {
    for (const [cx, cy, sx, sy] of [[left, top, 1, 1], [right, top, -1, 1], [left, bottom, 1, -1], [right, bottom, -1, -1]]) {
      for (let i = 0; i < 5; i++) {
        screen.px(cx + sx * i + shift, cy + shift, ink);
        screen.px(cx + shift, cy + sy * i + shift, ink);
      }
    }
  }
}

const EXTRA_NAMES = { keyboard: { prev: "Q", next: "E" }, gamepad: { prev: "L", next: "R" } };

/** How a button is called on this device. "" if it has none. */
export function keyName(game, button) {
  const name = game.buttonName?.(button) ?? button;
  if (name !== button) return name;
  return button in EXTRA_NAMES.keyboard ? EXTRA_NAMES[currentDevice()]?.[button] ?? "" : name;
}

/** Hints such as [Z] Choose, from right to left. hints is a list of [button, text]. */
export function drawHints(screen, game, right, y, hints, { ink = "7", cap = "6" } = {}) {
  let x = right;
  for (const [button, text] of [...hints].reverse()) {
    const label = tr(text), name = keyName(game, button);
    x -= textWidth(label);
    screen.text(label, x, y, ink);
    const w = textWidth(name) + 6;
    x -= w + 3;
    drawKey(screen, x, y - 2, name, cap);
    x -= 8;
  }
}

/** A key of a keyboard with a name on it. */
export function drawKey(screen, x, y, name, cap = "6") {
  const w = textWidth(name) + 6;
  screen.rect(x + 1, y, w - 2, 12, "0");
  screen.rect(x, y + 1, w, 10, "0");
  screen.rect(x + 1, y + 1, w - 2, 9, cap);
  screen.rect(x + 1, y + 10, w - 2, 1, "4");
  screen.text(name, x + 3, y + 2, "0");
}

/** Cut a text with dots if it does not fit. */
export function fit(text, width) {
  if (textWidth(text) <= width) return text;
  let cut = plain(text);
  while (cut && textWidth(`${cut}…`) > width) cut = cut.slice(0, -1).trimEnd();
  return `${cut}…`;
}

/** A text with a line around its letters, to read it on any picture. */
export function outlined(screen, text, x, y, colour = "7", ink = "0", options = {}) {
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) screen.text(text, x + dx, y + dy, ink, options);
  screen.text(text, x, y, colour, options);
}

/** Put the names of the buttons and of the player into a text. mark is the colour of the buttons. */
export function fillText(game, text, mark = "r") {
  return tr(text).replace(/\{(name|attack|tool|roll|menu|map)\}/g, (match, key) => (key === "name" ? game.state.name : `{${mark}}${keyName(game, key)}{/}`));
}

/**
 * The thing to choose next from a list of { x, y } when a direction is pressed: the closest one
 * that lies that way. Returns its number, or -1.
 */
export function nextThing(things, from, dir) {
  const at = things[from];
  if (!at) return things.length ? 0 : -1;
  let best = -1, least = Infinity;
  things.forEach((thing, i) => {
    const dx = thing.x - at.x, dy = thing.y - at.y;
    const [along, across] = dir === "left" ? [-dx, dy] : dir === "right" ? [dx, dy] : dir === "up" ? [-dy, dx] : [dy, dx];
    if (i === from || along <= 0 || Math.abs(across) > along * 3.5) return;
    const far = along + Math.abs(across) * 2;
    if (far < least) [best, least] = [i, far];
  });
  return best;
}

/** Pages that cover the screen keep their own colours, also in dark places and under water. */
export function ownColours(screen) {
  screen.unlit = screen.h;
}

/** Light up a box that is drawn over a dark place. */
export function lightUp(screen, x, y, w, h) {
  if (!screen.lit) return;
  for (let row = Math.max(0, y); row < Math.min(screen.h, y + h); row++) screen.light.fill(2, row * screen.w + Math.max(0, x), row * screen.w + Math.min(screen.w, x + w));
}
