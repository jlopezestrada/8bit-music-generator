// Pictures that only Prelude Meadows has: crops, hives, the playground, the waterfall, hens and ducks.

import { defineSprite, defineRecolour, getFrame } from "../gfx/sprite.js";
import "./index.js";
import { hash2 } from "../core/rng.js";

// Water and stone

/** Four pictures of falling water, for a cliff three tiles wide. */
function fall(step) {
  return (p) => {
    for (let x = 2; x < 46; x++) {
      const lane = hash2(x >> 1, 3, 5);
      const edge = x < 4 || x > 43;
      for (let y = 0; y < 52; y++) {
        const run = (y * 2 + Math.floor(lane * 40) - step * 4 + 400) % 32;
        p.px(x, y, edge ? "F" : run < 6 ? "7" : run < 13 ? "H" : run < 22 ? "G" : "F");
      }
    }
    for (let i = 0; i < 9; i++) {
      const up = (i * 5 + step * 3) % 7;
      p.ball(3 + i * 5.2, 53 - up * 0.5, 4, 3.5, "GH77");
    }
    p.rect(2, 0, 44, 1, "H");
  };
}
defineSprite("meadow_fall", {
  size: [48, 58],
  frames: { a: fall(0), b: fall(2), c: fall(4), d: fall(6) },
  anims: { idle: { frames: ["a", "b", "c", "d"], rate: 7 } },
});

// The bees

/** A hive of straw. Its rings of rope are wider or narrower with its size. */
function hive(w, h) {
  return (p) => {
    const cx = p.w / 2, base = p.h - 4;
    p.rect(2, base, p.w - 4, 3, "d").rect(2, base, p.w - 4, 1, "f").rect(4, base + 3, 2, 1, "b").rect(p.w - 6, base + 3, 2, 1, "b");
    p.ball(cx, base - h / 2 + 1, w / 2, h / 2 + 1, "ndfg");
    for (let y = base - h + 3; y < base - 1; y += 4) for (let x = 0; x < p.w; x++) if (p.image?.get?.(x, y)) p.px(x, y, "d");
    p.ellipse(cx, base - 3, 2.4, 2.4, "a");
    p.rect(cx - 1, base - h - 2, 2, 3, "f");
    p.outline("a");
  };
}
defineSprite("meadow_hive_a", { size: [28, 32], frames: { idle: hive(24, 24) } });
defineSprite("meadow_hive_b", { size: [24, 26], frames: { idle: hive(19, 18) } });
defineSprite("meadow_hive_c", { size: [20, 21], frames: { idle: hive(15, 13) } });
defineSprite("meadow_hive_d", { size: [16, 17], frames: { idle: hive(11, 9) } });

defineSprite("meadow_bee", {
  size: [9, 9],
  frames: {
    a: (p) => p.ball(4, 5, 3, 2, "opq").rect(4, 4, 1, 3, "a").rect(6, 4, 1, 3, "a").px(2, 4, "0").ellipse(4, 2, 1, 1.5, "H").ellipse(6, 2, 1, 1.5, "G"),
    b: (p) => p.ball(4, 5, 3, 2, "opq").rect(4, 4, 1, 3, "a").rect(6, 4, 1, 3, "a").px(2, 4, "0").rect(3, 3, 5, 1, "H"),
  },
  anims: { idle: { frames: ["a", "b"], rate: 3 } },
});

function butterfly(open) {
  return (p) => {
    if (open) p.ellipse(2, 3, 2, 2.4, "P").ellipse(7, 3, 2, 2.4, "P").px(2, 6, "O").px(7, 6, "O").px(2, 3, "q").px(7, 3, "q");
    else p.ellipse(4, 3, 1, 2.4, "P").ellipse(6, 3, 1, 2.4, "O");
    p.rect(4, 2, 2, 5, "0");
  };
}
defineSprite("meadow_butterfly", {
  size: [10, 9],
  frames: { a: butterfly(true), b: butterfly(false) },
  anims: { idle: { frames: ["a", "a", "b"], rate: 7 } },
});
defineRecolour("meadow_butterfly_blue", "meadow_butterfly", "PO", "GE");

// Animals of the farm and the pond. They look to the left

const hen = (dy, peck) => (p) => {
  p.ball(9, 9 + dy, 5, 4, "567").poly([[12, 7 + dy], [15, 3 + dy], [15, 9 + dy]], "6");
  p.line(8, 10 + dy, 12, 10 + dy, "5").px(9, 11 + dy, "5");
  const hx = peck ? 3 : 5, hy = peck ? 10 : 4;
  p.ball(hx, hy, 2.4, 2.4, "67").rect(hx - 1, hy - 4, 3, 2, "j").px(hx - 3, hy, "o").px(hx - 4, hy, "o").px(hx - 1, hy - 1, "0").px(hx - 2, hy + 2, "j");
  p.px(8, 14, "n").px(11, 14, "n").px(8, 13, "n").px(11, 13, "n").outline("1");
};
defineSprite("meadow_hen", {
  size: [17, 16],
  frames: { a: hen(0, false), b: hen(1, false), peck: hen(0, true) },
  anims: { idle: { frames: ["a", "a", "a", "b", "peck", "b", "peck", "b"], rate: 14 }, move: { frames: ["a", "b"], rate: 6 } },
});

const duck = (dy, low) => (p) => {
  p.ball(9, 8 + dy, 6, 3.4, "9g7").poly([[13, 6 + dy], [16, 4 + dy], [15, 9 + dy]], "g");
  p.line(8, 8 + dy, 12, 8 + dy, "9");
  if (low) p.ball(4, 8, 2.4, 2.2, "tuv");
  else p.ball(5, 4 + dy, 2.6, 2.6, "tuv").rect(4, 7 + dy, 3, 1, "7").px(4, 3 + dy, "0").rect(1, 4 + dy, 2, 1, "o").rect(1, 5 + dy, 2, 1, "n");
  p.outline("1");
};
defineSprite("meadow_duck", {
  size: [18, 13],
  frames: { a: duck(0, false), b: duck(1, false), dip: duck(1, true) },
  anims: { idle: { frames: ["a", "b", "a", "b", "a", "b", "dip", "dip"], rate: 26 }, move: { frames: ["a", "b"], rate: 14 } },
});

const crow = (peck, wings) => (p) => {
  p.ball(8, 7, 4, 3, "123").poly([[11, 6], [15, 5], [14, 9]], "1");
  const hx = peck ? 3 : 5, hy = peck ? 9 : 4;
  p.ball(hx, hy, 2.2, 2.2, "123").px(hx - 1, hy - 1, "p").rect(hx - 4, hy, 2, 1, "o");
  if (wings) p.poly([[6, 6], [13, 0], [12, 6]], "2").line(6, 6, 13, 0, "3");
  else p.line(7, 11, 7, 12, "o").line(9, 11, 9, 12, "o");
  p.outline("0");
};
defineSprite("meadow_crow", {
  size: [17, 14],
  frames: { a: crow(false, false), peck: crow(true, false), fly: crow(false, true) },
  anims: { idle: { frames: ["a", "a", "peck", "a", "peck"], rate: 15 }, move: { frames: ["fly", "a"], rate: 5 } },
});

// The farm

/** A row of plants, four tiles wide. */
function row(paint, count, seed) {
  return (p) => {
    for (let i = 0; i < count; i++) paint(p, Math.round(((i + 0.5) * p.w) / count), p.h - 2, hash2(i, seed, 9));
    p.outline("r");
  };
}
const wheat = (p, x, y, r) => {
  const top = y - 14 - Math.floor(r * 5);
  p.line(x, y, x, top, "8").px(x - 1, y - 3, "u").px(x + 1, y - 5, "u");
  for (let k = 0; k < 4; k++) p.px(x - 1, top + k * 2, "p").px(x + 1, top + 1 + k * 2, "o").px(x, top + k * 2, "q");
};
const cabbage = (p, x, y) => {
  for (const [dx, dy] of [[-5, -2], [5, -2], [-4, -7], [4, -7], [0, 0]]) p.ball(x + dx, y - 3 + dy / 2, 3, 2.6, "tuv").px(x + dx, y - 3 + dy / 2, "w");
  p.ball(x, y - 6, 4, 3.4, "uvwB").line(x, y - 8, x, y - 4, "u").px(x - 2, y - 6, "7");
};
const pumpkin = (p, x, y, r) => p.ball(x, y - 4, 6 + r, 4.6, "mnop").line(x, y - 8, x, y - 1, "n").line(x - 3, y - 7, x - 3, y - 2, "n").rect(x, y - 11, 2, 3, "t").px(x + 3, y - 10, "u");
const sunflower = (p, x, y, r) => {
  const top = y - 19 - Math.floor(r * 4);
  p.line(x, y, x, top, "t", 2).ellipse(x - 3, y - 7, 2.5, 1.5, "u").ellipse(x + 4, y - 10, 2.5, 1.5, "u");
  p.ellipse(x, top, 5.4, 5.4, "o").ellipse(x, top - 0.6, 4.6, 4.6, "p").ellipse(x, top, 2.4, 2.4, "c").px(x - 1, top - 1, "d");
};
defineSprite("meadow_wheat", { size: [64, 24], frames: { idle: row(wheat, 13, 1) } });
defineSprite("meadow_cabbages", { size: [64, 14], frames: { idle: row(cabbage, 4, 2) } });
defineSprite("meadow_pumpkins", { size: [64, 16], frames: { idle: row(pumpkin, 4, 3) } });
defineSprite("meadow_sunflowers", { size: [64, 32], frames: { idle: row(sunflower, 5, 4) } });

defineSprite("meadow_bale", {
  size: [16, 20],
  frames: {
    idle: (p) => {
      p.rect(1, 2, 14, 6, "p").rect(1, 8, 14, 10, "o").rect(1, 17, 14, 1, "n").rect(4, 2, 2, 16, "d").rect(10, 2, 2, 16, "d");
      for (let i = 0; i < 26; i++) p.px(1 + Math.floor(hash2(i, 1, 2) * 14), 3 + Math.floor(hash2(i, 2, 2) * 14), i % 2 ? "q" : "n");
      p.frame(0, 1, 16, 18, "m");
    },
  },
});

defineSprite("meadow_pole", {
  size: [16, 24],
  frames: { idle: (p) => p.rect(7, 4, 3, 19, "d").rect(7, 4, 1, 19, "e").rect(2, 9, 13, 2, "d").rect(2, 9, 13, 1, "e").px(13, 12, "p").px(3, 12, "p").outline("a") },
});

defineSprite("meadow_king", {
  size: [28, 40],
  frames: {
    idle: (p) => {
      const image = getFrame("scarecrow");
      p.paste(image, Math.round((28 - image.w) / 2), 40 - image.h);
      const top = 40 - image.h, cx = 14;
      p.rect(cx - 5, top - 1, 11, 3, "p").px(cx - 5, top - 3, "p").px(cx - 5, top - 2, "p").px(cx, top - 4, "q").rect(cx, top - 3, 1, 2, "p").px(cx + 5, top - 3, "p").px(cx + 5, top - 2, "p").px(cx, top, "j");
    },
  },
});

// Games of the children

defineSprite("meadow_swing", {
  size: [48, 44],
  frames: {
    a: swing(-3), b: swing(0), c: swing(3),
  },
  anims: { idle: { frames: ["b"], rate: 20 }, move: { frames: ["a", "b", "c", "b"], rate: 14 } },
});
function swing(dx) {
  return (p) => {
    p.line(8, 4, 2, 42, "d", 2).line(8, 4, 13, 42, "c", 2).line(39, 4, 34, 42, "c", 2).line(39, 4, 45, 42, "d", 2);
    p.rect(6, 2, 36, 3, "e").rect(6, 4, 36, 1, "c");
    for (const [x, way] of [[18, dx], [30, -dx]]) p.line(x - 3, 5, x - 3 + way, 28, "5").line(x + 3, 5, x + 3 + way, 28, "5").rect(x - 4 + way, 28, 9, 3, x === 18 ? "j" : "E");
    p.outline("a");
  };
}

defineSprite("meadow_slide", {
  size: [40, 42],
  frames: {
    idle: (p) => {
      p.line(7, 8, 7, 40, "d", 2).line(14, 8, 14, 40, "c", 2);
      for (let y = 14; y < 40; y += 6) p.rect(8, y, 7, 2, "e");
      p.poly([[13, 8], [20, 8], [37, 34], [37, 39], [30, 39]], "k").line(20, 8, 37, 34, "l", 2).line(13, 8, 30, 39, "j", 2).rect(5, 2, 2, 8, "d").rect(15, 2, 2, 8, "d").rect(5, 1, 12, 2, "p");
      p.outline("a");
    },
  },
});

defineSprite("meadow_seesaw", {
  size: [44, 22],
  frames: {
    a: (p) => p.poly([[17, 20], [27, 20], [22, 11]], "4").line(3, 17, 40, 7, "p", 3).line(3, 19, 40, 9, "o").rect(6, 11, 2, 5, "j").rect(36, 3, 2, 5, "j").outline("a"),
    b: (p) => p.poly([[17, 20], [27, 20], [22, 11]], "4").line(3, 7, 40, 17, "p", 3).line(3, 9, 40, 19, "o").rect(6, 3, 2, 5, "j").rect(36, 11, 2, 5, "j").outline("a"),
  },
  anims: { idle: { frames: ["a"], rate: 30 }, move: { frames: ["a", "b"], rate: 32 } },
});

const dummy = (lean) => (p) => {
  p.line(8, 24, 8 + lean / 2, 14, "c", 2);
  p.ball(8 + lean, 14, 5.4, 6, "nofg").line(3 + lean, 12, 13 + lean, 12, "d").line(3 + lean, 16, 13 + lean, 16, "d");
  p.ball(8 + lean * 1.5, 5, 4.4, 4.2, "dfg7").px(6 + lean * 1.5, 5, "0").px(10 + lean * 1.5, 5, "0").line(6 + lean * 1.5, 7, 10 + lean * 1.5, 7, "a");
  p.ellipse(8 + lean, 14, 2.6, 2.6, "7").ellipse(8 + lean, 14, 1.2, 1.2, "j").outline("a");
};
defineSprite("meadow_dummy", {
  size: [22, 26],
  anchor: [9, 26],
  frames: { idle: dummy(0), a: dummy(3), b: dummy(-2), c: dummy(1) },
  anims: { idle: { frames: ["idle"], rate: 60 }, hit: { frames: ["a", "b", "c", "idle"], rate: 5, loop: false } },
});

/** A toadstool that rings. */
const toadstool = (dy) => (p) => {
  p.rect(6, 11, 5, 7, "g").rect(9, 11, 2, 7, "9").ball(8.5, 8 + dy, 7, 5.4 - dy, "ijkl").ellipse(5, 6 + dy, 1.4, 1.2, "7").ellipse(11, 7 + dy, 1.7, 1.2, "7").px(8, 4 + dy, "7").px(7, 14, "0").px(10, 14, "0").outline("0");
};
defineSprite("meadow_toad_red", {
  size: [18, 20],
  frames: { idle: toadstool(0), a: toadstool(2), b: toadstool(-1) },
  anims: { idle: { frames: ["idle"], rate: 60 }, hit: { frames: ["a", "b", "idle"], rate: 6, loop: false } },
});
defineRecolour("meadow_toad_gold", "meadow_toad_red", "ijkl", "mnop");
defineRecolour("meadow_toad_blue", "meadow_toad_red", "ijkl", "CDEF");

// The village and the roads

defineSprite("meadow_barrier", {
  size: [68, 24],
  frames: {
    idle: (p) => {
      p.rect(2, 6, 6, 17, "3").rect(2, 6, 2, 17, "4").rect(60, 6, 6, 17, "3").rect(60, 6, 2, 17, "4").ball(5, 5, 4, 4, "nopq").ball(63, 5, 4, 4, "nopq");
      for (let x = 8; x < 60; x++) p.rect(x, 9, 1, 6, (x >> 3) & 1 ? "7" : "j").px(x, 14, (x >> 3) & 1 ? "5" : "i");
      p.outline("0");
    },
  },
});

defineSprite("meadow_laundry", {
  size: [64, 34],
  frames: { a: laundry(0), b: laundry(1) },
  anims: { idle: { frames: ["a", "b"], rate: 34 } },
});
function laundry(sway) {
  return (p) => {
    p.rect(1, 3, 3, 30, "d").rect(1, 3, 1, 30, "e").rect(60, 3, 3, 30, "d").rect(60, 3, 1, 30, "e").line(3, 6, 32, 9, "6").line(32, 9, 61, 6, "6");
    p.poly([[7, 8], [19, 9], [19 + sway, 25], [7 + sway, 25]], "7").rect(8 + sway, 22, 11, 2, "Q");
    p.poly([[23, 9], [35, 9], [35 + sway, 15], [32 + sway, 14], [32 + sway, 23], [26 + sway, 23], [26 + sway, 14], [23 + sway, 15]], "F").rect(27 + sway, 11, 4, 2, "H");
    p.poly([[40, 9], [48, 8], [49 + sway, 24], [45 + sway, 24], [44 + sway, 15], [43 + sway, 24], [39 + sway, 24]], "k");
    p.poly([[52, 8], [56, 8], [56 + sway, 16], [53 + sway, 18], [51 + sway, 16]], "p");
    p.outline("1");
  };
}

defineSprite("meadow_banner", {
  size: [96, 58],
  frames: {
    idle: (p) => {
      p.rect(6, 6, 4, 51, "d").rect(6, 6, 1, 51, "e").rect(86, 6, 4, 51, "d").rect(86, 6, 1, 51, "e").ball(8, 5, 4, 4, "nopq").ball(88, 5, 4, 4, "nopq");
      p.rect(8, 10, 80, 16, "j").rect(8, 10, 80, 2, "l").rect(8, 24, 80, 2, "i");
      for (let i = 0; i < 10; i++) p.rect(8 + i * 8, 26, 4, 3, "7").rect(12 + i * 8, 26, 4, 3, "0").rect(8 + i * 8, 29, 4, 3, "0").rect(12 + i * 8, 29, 4, 3, "7");
      // Two beetles, nose to nose
      p.ball(36, 18, 6, 4, "tuvw").ball(29, 18, 2.4, 2.4, "0").line(36, 14, 36, 21, "r").ball(60, 18, 6, 4, "nopq").ball(67, 18, 2.4, 2.4, "0").line(60, 14, 60, 21, "m");
      p.outline("a");
    },
  },
});

defineSprite("meadow_flag", {
  size: [16, 30],
  frames: {
    a: (p) => p.rect(3, 2, 2, 27, "5").poly([[5, 3], [14, 6], [5, 11]], "j").line(5, 4, 12, 6, "l").outline("1"),
    b: (p) => p.rect(3, 2, 2, 27, "5").poly([[5, 3], [13, 8], [5, 11]], "j").line(5, 4, 11, 7, "l").outline("1"),
  },
  anims: { idle: { frames: ["a", "b"], rate: 16 } },
});
defineRecolour("meadow_flag_blue", "meadow_flag", "jl", "EG");

const gramophone = (dy) => (p) => {
  p.rect(2, 16, 14, 6, "c").rect(2, 16, 14, 1, "e").rect(2, 21, 14, 1, "b").ellipse(8, 15, 5, 1.6, "1").px(8, 15, "j");
  p.line(12, 15, 13, 10 + dy, "o", 2).poly([[12, 11 + dy], [16, 9 + dy], [19, 1 + dy], [6, 3 + dy]], "p").ellipse(12.5, 3 + dy, 6.5, 2.8, "o").ellipse(12.5, 3 + dy, 4.6, 1.6, "m").outline("a");
};
defineSprite("meadow_gramophone", {
  size: [22, 24],
  frames: { idle: gramophone(0), a: gramophone(1) },
  anims: { idle: { frames: ["idle"], rate: 60 }, play: { frames: ["idle", "a"], rate: 14 } },
});

defineSprite("meadow_basket", {
  size: [16, 14],
  frames: { idle: (p) => p.ball(5, 5, 3, 3, "ijkl").ball(10, 5, 3, 3, "ijkl").ball(7.5, 3.6, 3, 3, "ijkl").rect(2, 7, 12, 6, "d").rect(2, 7, 12, 1, "f").line(2, 10, 13, 10, "e").outline("a") },
});
defineSprite("meadow_yarn", {
  size: [16, 14],
  frames: { idle: (p) => p.ball(5, 6, 3.4, 3.4, "NOPQ").ball(10, 5, 3.4, 3.4, "DEFG").line(8, 1, 13, 9, "6").rect(2, 8, 12, 5, "d").rect(2, 8, 12, 1, "f").line(2, 11, 13, 11, "e").outline("a") },
});
defineSprite("meadow_nest", {
  size: [18, 9],
  frames: { idle: (p) => p.ellipse(8.5, 5, 7.6, 3, "d").ellipse(8.5, 4, 6, 2, "b").line(1, 4, 5, 7, "f").line(12, 7, 16, 4, "f").ball(6, 4, 2, 2, "g7").outline("a") },
});
defineSprite("meadow_clapper", {
  size: [12, 14],
  frames: { idle: (p) => p.rect(5, 1, 2, 8, "o").rect(5, 1, 1, 8, "p").ball(6, 9.5, 3.6, 3.6, "mopq").outline("0") },
});

// The old mill, where the colours have gone out of the wood
defineRecolour("meadow_mill_old", "windmill", "defgzABy", "XY888343");
defineSprite("meadow_sail", {
  size: [44, 16],
  frames: {
    idle: (p) => {
      p.line(0, 8, 43, 8, "c", 2).line(6, 2, 30, 2, "d").line(6, 14, 36, 14, "d");
      for (let x = 6; x < 38; x += 6) p.line(x, 2, x, 14, "d");
      p.poly([[8, 4], [16, 4], [15, 7], [8, 7]], "9").poly([[25, 10], [36, 10], [34, 13], [25, 13]], "8").outline("a");
    },
  },
});

/** A bridge of planks that stands on its end, and leans to the left until it lies down. */
function drawbridge(lean) {
  return (p) => {
    const x0 = 44, tall = 46 - lean * 0.55;
    for (let k = 0; k < 6; k++) {
      const a = k / 6, b = (k + 1) / 6;
      const left = x0 - 4 - lean * a, left2 = x0 - 4 - lean * b, y = 62 - tall * a - 16, y2 = 62 - tall * b - 16;
      p.poly([[left, y + 16], [left2, y2 + 16], [left2, y2], [left, y]], k % 2 ? "d" : "e");
      p.line(left2, y2 + 16, left2, y2, "b");
    }
    p.rect(x0 - 3, 6, 5, 56, "c").rect(x0 - 3, 6, 1, 56, "e").ball(x0 - 0.5, 5, 3.4, 3.4, "nopq").line(x0 - 2, 8, x0 - 4 - lean, 62 - tall - 14, "5").outline("a");
  };
}
defineSprite("meadow_drawbridge", { size: [56, 64], anchor: [46, 64], frames: { up: drawbridge(3), tilt: drawbridge(20), low: drawbridge(36) } });
