// The faces that people show when they speak, 32 x 32. Each one is painted from the back to
// the front: the wall behind, the shoulders, the ears, the head, and then what changes with
// the mood. The frames are calm, happy, sad and angry.

import { Image, Painter } from "../gfx/image.js";
import { defineSprite } from "../gfx/sprite.js";

const SIZE = 32;
const MID = 15.5; // the middle, between two pixels
const GRAIN = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((value) => (value + 0.5) / 16 - 0.5);

/** A wall with a soft light on it. The colours go from the corners to the middle. */
function wall(p, colours) {
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const far = Math.hypot(x - 12, y - 11) / 27 + GRAIN[(y & 3) * 4 + (x & 3)] * 0.16;
      p.px(x, y, colours[Math.max(0, Math.min(colours.length - 1, Math.floor((1 - far) * colours.length * 1.15)))]);
    }
  }
}

/** Paint something on a layer of its own, with a line around it. */
function part(p, line, draw) {
  const layer = new Painter(SIZE, SIZE);
  draw(layer);
  layer.outline(line);
  p.paste(layer.image, 0, 0);
}

/** Paint something only where the layer already has something, such as stripes on a head. */
function onto(layer, draw) {
  const paint = new Painter(SIZE, SIZE);
  draw(paint);
  paint.image.data.forEach((colour, i) => { if (colour && layer.image.data[i]) layer.image.data[i] = colour; });
}

/** Points for the left side, or the same ones mirrored for the right side. */
const turn = (side, points) => points.map(([x, y]) => [side < 0 ? x : SIZE - x, y]);

/** Do something on the left and on the right. side is -1 on the left and 1 on the right. */
function sides(draw) {
  draw((x) => x, -1);
  draw((x) => SIZE - 1 - x, 1);
}

/** A picture whose left top corner is at a point, and the same one mirrored on the other side. */
function stamp(p, text, x, y, twice = false) {
  const image = Image.parse(text);
  p.paste(image, x, y);
  if (twice) p.paste(image.flipX(), SIZE - x - image.w, y);
}

/**
 * Two eyes, with the look of a mood.
 *   x, y: the left top corner of the left one. w, h: their size
 *   iris: a dark and a light colour. white: draws the white of the eye, for a small pupil
 *   fur: the colour of the lids. line: that of closed eyes. brow: that of the brows
 *   heavy: rows that the lid always covers, for tired people
 */
function eyes(p, mood, { x, y, w = 5, h = 6, iris = "cd", white = null, fur, line = "0", brow = line, heavy = 0, raise = 2 }) {
  sides((at, side) => {
    const px = (i, j, colour) => p.px(at(x + i), y + j, colour);
    if (mood === "happy") {
      // Closed with joy: a small arch
      const mid = y + Math.floor(h / 2);
      for (let i = 0; i < w; i++) {
        const edge = i === 0 || i === w - 1;
        p.px(at(x + i), mid - (edge ? 0 : 1), line);
        if (edge) p.px(at(x + i), mid + 1, line);
        if (!edge) p.px(at(x + i), mid, line);
      }
      for (let i = 1; i < w - 1; i++) p.px(at(x + i), mid, fur);
      for (let i = 1; i < w - 1; i++) p.px(at(x + i), mid - 1, line);
      return;
    }
    const round = (i, j) => (i === 0 || i === w - 1) && (j === 0 || j === h - 1);
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        if (round(i, j)) continue;
        let colour = "0";
        if (white) {
          const inside = i >= w - 4 && i < w - 1 && j >= 1 && j < h - 1;
          colour = inside ? (j >= h - 2 ? iris[1] : "0") : white;
        } else if (j >= h - 2) colour = iris[j === h - 1 ? 1 : 0];
        px(i, j, colour);
      }
    }
    // The light comes from the left on both eyes, so it is not mirrored
    const left = side < 0 ? x : SIZE - x - w;
    if (white) p.px(side < 0 ? left + w - 4 : left + 1, y + 1, "7");
    else p.rect(left + 1, y + 1, 2, 2, "7");
    if (!white) p.px(left + w - 2, y + h - 2, "7");
    // The lids. i grows towards the nose
    for (let i = 0; i < w; i++) {
      const inner = i / (w - 1);
      let cut = heavy;
      if (mood === "sad") cut = Math.max(heavy, Math.round((1 - inner) * 2.2));
      if (mood === "angry") cut = Math.max(heavy, Math.round(inner * 2.4 + 0.3));
      if (!cut) continue;
      for (let j = 0; j < cut; j++) px(i, j, fur);
      px(i, cut, line);
    }
    if (!brow || (mood === "calm" && raise < 0)) return;
    for (let i = 0; i < w; i++) {
      const inner = i / (w - 1);
      const slope = mood === "sad" ? 1 - inner * 2 : mood === "angry" ? inner * 2.4 - 0.4 : inner === 0 ? 1 : 0;
      if (mood === "calm" && (i === w - 1)) continue;
      p.px(at(x + i), y - Math.abs(raise) + Math.round(slope), brow);
    }
  });
}

/** Pink cheeks. */
function blush(p, x, y, colour = "Q") {
  sides((at) => p.px(at(x), y, colour).px(at(x + 1), y, colour).px(at(x + 1), y + 1, colour).px(at(x + 2), y + 1, colour));
}

/** A mouth of a line below a nose, whose middle is at y. */
function mouth(p, mood, y, line = "0", { wide = 3, tongue = "P", inside = "h", stem = 1 } = {}) {
  const put = (x, j, colour) => sides((at) => p.px(at(15 - x), y + j, colour));
  if (mood === "happy") {
    for (let i = 0; i <= wide; i++) put(i, 0, line);
    for (let i = 0; i < wide; i++) put(i, 1, inside);
    for (let i = 0; i < wide - 1; i++) put(i, 2, tongue);
    put(wide, 1, line);
    put(wide - 1, 2, line);
    for (let i = 0; i < wide - 1; i++) put(i, 3, line);
    return;
  }
  if (mood === "sad") {
    for (let i = 0; i < wide - 1; i++) put(i, 1, line);
    put(wide - 1, 2, line);
    return;
  }
  if (mood === "angry") {
    for (let i = 0; i < wide; i++) put(i, 1, line);
    put(wide, 2, line);
    return;
  }
  for (let j = 0; j < stem; j++) put(0, j, line);
  put(1, stem, line);
  put(2, stem, line);
  if (wide > 2) put(3, stem - 1, line);
}

function tear(p, x, y) {
  p.px(x, y, "G").px(x, y + 1, "F").px(x - 1, y + 2, "F").px(x, y + 2, "H").px(x + 1, y + 2, "F").px(x, y + 3, "F");
}

/**
 * A beak that points at us. y: its top. wide and long: its size. ramp: dark, middle, light
 * and brightest colours. open: how far the lower part drops.
 */
function beak(p, { y, wide, long, ramp, open = 0, line = "0", x = MID }) {
  if (open) {
    part(p, line, (l) => {
      l.poly([[x - wide / 2, y + 2], [x + wide / 2 + 1, y + 2], [x + 2.5, y + long + open], [x - 1.5, y + long + open]], ramp[1]);
      l.poly([[x - wide / 2 + 1, y + 2], [x + wide / 2, y + 2], [x + 2.5, y + long + open - 1], [x - 1.5, y + long + open - 1]], "j");
    });
    long -= 2;
  }
  part(p, line, (l) => {
    l.poly([[x - wide / 2, y + 1], [x, y - 1], [x + 1, y - 1], [x + wide / 2 + 1, y + 1], [x + 1.5, y + long], [x - 0.5, y + long]], ramp[1]);
    l.poly([[x + 1, y], [x + wide / 2 + 1, y + 1], [x + 1.5, y + long], [x + 1, y + long]], ramp[0]);
    l.poly([[x - wide / 2 + 1, y + 1], [x, y - 1], [x + 1, y - 1], [x, y + long * 0.6]], ramp[2]);
    if (ramp[3]) l.line(x - 0.5, y, x - 0.5, y + Math.floor(long * 0.3), ramp[3]);
  });
}

/** Add a face. draw(p, mood) paints it. */
function face(id, moods, draw) {
  defineSprite(`face_${id}`, {
    size: [SIZE, SIZE],
    frames: Object.fromEntries(moods.map((mood) => [mood, (p) => draw(p, mood)])),
  });
}

face("viola", ["calm", "happy", "sad", "angry"], (p, mood) => {
  wall(p, "def9g");
  part(p, "I", (l) => {
    l.ball(MID, 34, 15, 10, "JJKKLL");
    l.line(6, 28, 13, 31, "M").line(25, 28, 18, 31, "J");
  });
  part(p, "1", (l) => {
    sides((at, side) => l.ball(at(5.5), 6.5, 3.5, 3.5, side < 0 ? "3456" : "2345"));
    sides((at) => l.ellipse(at(6), 7, 1.6, 1.6, "Q"));
  });
  part(p, "1", (l) => {
    l.ball(MID, 15, 11.6, 11.6, "456777");
    // The stripes go over the eyes to the snout
    onto(l, (o) => sides((at, side) => {
      o.poly(turn(side, [[7, 2], [12, 2], [13, 9], [13, 18], [10, 22], [2, 21], [2, 9]]), "2");
      o.poly(turn(side, [[8, 3], [11, 3], [11, 7], [8, 10], [3, 12], [3, 8]]), "3");
    }));
  });
  p.ball(MID, 21.5, 5.5, 4, "56777");
  p.rect(14, 18, 4, 2, "0").rect(15, 20, 2, 1, "0").px(14, 18, "4").px(15, 18, "3");
  mouth(p, mood, 21, "1", { wide: 3 });
  // Round glasses
  sides((at, side) => {
    p.ellipse(at(9), 14, 4.5, 4.5, "a").ellipse(at(9), 14, 4.4, 4.4, side < 0 ? "p" : "o").ellipse(at(9), 14, 3.3, 3.3, "H");
    p.px(at(9) - 3, 12, "7").px(at(9) - 2, 11, "7");
  });
  p.rect(14, 13, 4, 1, "p").px(14, 12, "q");
  eyes(p, mood, { x: 7, y: 11, w: 4, h: 6, iris: "cd", fur: "H", line: "1", brow: null });
  if (mood === "sad" || mood === "angry") sides((at) => p.line(at(6), mood === "sad" ? 9 : 7, at(12), mood === "sad" ? 7 : 9, "7"));
  if (mood === "sad") tear(p, 6, 19);
  sides((at) => p.rect(Math.min(at(8), at(9)), 23, 2, 1, "Q"));
});

face("basso", ["calm", "happy", "sad", "angry"], (p, mood) => {
  wall(p, "CDDEE");
  part(p, "h", (l) => {
    l.ball(MID, 35, 16, 9, "iijjkk");
    l.poly([[11, 26], [21, 26], [16, 33]], "7");
    l.rect(15, 31, 2, 1, "p");
  });
  part(p, "r", (l) => {
    sides((at, side) => l.ball(at(8), 7.5, 6, 6, side < 0 ? "tuvww" : "stuvv"));
    l.ball(MID, 18, 14.4, 9.4, "tuuvvww");
    if (mood === "sad" || mood === "angry") onto(l, (o) => sides((at) => {
      const slope = mood === "sad" ? [5, 2] : [1, 4];
      o.line(at(3), slope[0], at(12), slope[1], "t").line(at(3), slope[0] - 1, at(12), slope[1] - 1, "t");
    }));
  });
  // A pale throat below a very wide mouth
  p.ellipse(MID, 25, 11, 3, "Z").ellipse(MID, 26.5, 8, 1.6, "Y");
  const y = mood === "sad" || mood === "angry" ? -1 : 1;
  for (let x = 3; x <= 28; x++) {
    const bend = Math.round((((x - MID) / 13) ** 2) * 3 * y);
    p.px(x, 22 - bend, "r");
    if (mood === "happy" && Math.abs(x - MID) < 10) {
      const deep = Math.round((1 - ((x - MID) / 10) ** 2) * 4);
      for (let j = 1; j <= deep; j++) p.px(x, 22 - bend + j, j > deep - 2 && Math.abs(x - MID) < 6 ? "k" : "h");
      p.px(x, 23 - bend + deep, "r");
    }
  }
  sides((at) => p.px(at(13), 16, "r").px(at(13), 17, "s"));
  p.px(5, 17, "w").px(7, 19, "w").px(4, 20, "w").px(25, 18, "u").px(27, 20, "u").px(23, 20, "u");
  sides((at) => p.ellipse(at(8), 7.5, 3.9, 3.9, "g"));
  eyes(p, mood, { x: 6, y: 5, w: 5, h: 5, iris: "no", fur: "v", line: "r", brow: null });
  // The monocle, on its chain
  for (let i = 0; i < 40; i++) p.px(23.5 + Math.cos(i / 6.36) * 4.6, 7.5 + Math.sin(i / 6.36) * 4.6, i > 20 && i < 34 ? "q" : i < 12 ? "n" : "p");
  p.px(26, 5, "7").px(27, 6, "7");
  [[28, 12], [29, 14], [29, 16], [28, 18], [28, 20], [27, 22], [26, 24], [25, 26]].forEach(([x, j]) => p.px(x, j, "p"));
});

face("poppy", ["calm", "happy", "sad", "angry"], (p, mood) => {
  wall(p, "yzzAA");
  part(p, "R", (l) => sides((at, side) => {
    const lean = mood === "sad" ? 3 : 0;
    l.poly([[9, 12], [8 - lean, 1 + lean], [10 - lean, -1 + lean], [13, 2], [14, 12]].map(([x, y]) => [side < 0 ? x : SIZE - x, y]), side < 0 ? "V" : "U");
    l.poly([[10, 12], [10 - lean, 2 + lean], [12, 3], [13, 12]].map(([x, y]) => [side < 0 ? x : SIZE - x, y]), "Q");
  }));
  part(p, "m", (l) => {
    l.ball(MID, 34, 13, 8, "ooppqq");
    l.ball(MID, 18, 13.6, 11.6, "noppqq");
  });
  p.line(16, 28, 16, 31, "m");
  p.px(14, 29, "2").px(14, 31, "2");
  p.ellipse(MID, 19.5, 11, 9, "m").ellipse(MID, 20, 10, 8.4, "V");
  p.ellipse(MID, 13, 8, 1.2, "U");
  eyes(p, mood, { x: 7, y: 16, w: 5, h: 7, iris: "cd", fur: "V", line: "a", brow: "R" });
  blush(p, 6, 24, "Q");
  p.rect(15, 22, 2, 1, "P").px(14, 21, "P").px(15, 21, "Q").px(16, 21, "P").px(17, 21, "O");
  mouth(p, mood, 23, "R", { wide: 3 });
  if (mood === "calm" || mood === "happy") p.rect(15, 24 + (mood === "happy" ? -1 : 1), 2, 1, "7");
  if (mood === "sad") tear(p, 7, 23);
});

face("fiddle", ["calm", "happy", "sad", "angry"], (p, mood) => {
  wall(p, "cdeff");
  part(p, "a", (l) => {
    l.ball(MID, 35, 14, 9, "deffg");
    l.poly([[9, 26], [12, 26], [13, 30], [19, 30], [20, 26], [23, 26], [24, 32], [8, 32]], "u");
    l.line(9, 27, 9, 31, "v").rect(12, 30, 8, 1, "t");
  });
  part(p, "1", (l) => {
    sides((at, side) => l.poly([[2, 1], [6, 1], [12, 6], [4, 13]].map(([x, y]) => [side < 0 ? x : SIZE - x, y]), side < 0 ? "5" : "4"));
    sides((at, side) => l.poly([[4, 3], [6, 3], [9, 6], [5, 10]].map(([x, y]) => [side < 0 ? x : SIZE - x, y]), "2"));
    l.ball(MID, 16, 13, 11, "34455");
  });
  // White brows, a dark mask and a white snout
  sides((at, side) => {
    const to = (list) => list.map(([x, y]) => [side < 0 ? x : SIZE - x, y]);
    p.poly(to([[5, 14], [10, 9], [14, 11], [14, 15], [3, 20]]), "7");
    p.poly(to([[4, 18], [9, 12], [14, 14], [14, 18], [8, 23], [4, 21]]), "1");
    p.poly(to([[4, 22], [9, 23], [14, 19], [16, 19], [16, 27], [9, 26]]), "7");
  });
  p.line(15, 5, 15, 12, "2").line(16, 5, 16, 12, "2").px(14, 6, "3").px(17, 6, "3");
  p.ellipse(MID, 19.4, 2.6, 1.5, "0").px(14, 19, "4").px(15, 18.6, "5");
  eyes(p, mood, { x: 7, y: 14, w: 5, h: 5, iris: "de", white: null, fur: "1", line: mood === "happy" ? "7" : "0", brow: null });
  sides((at) => { if (mood !== "happy") p.px(at(7), 18, "3").px(at(11), 18, "3"); });
  mouth(p, mood, 22, "1", { wide: 4 });
});

face("reed", ["calm", "happy", "sad"], (p, mood) => {
  wall(p, "xyzzA");
  part(p, "2", (l) => {
    l.ball(MID, 37, 13, 9, "yyzzA");
    l.rect(11, 20, 10, 10, "5").rect(17, 20, 4, 10, "4").rect(11, 20, 3, 10, "6");
  });
  p.line(23, 17, 30, 23, "2").line(23, 16, 29, 21, "2").line(23, 15, 28, 17, "2"); // long feathers behind his head
  part(p, "2", (l) => {
    l.ball(MID, 15, 10.6, 8.6, "34556");
    l.ellipse(MID, 22, 4.6, 2, "6");
  });
  beak(p, { y: 17, wide: 4, long: 13, ramp: "nopq", line: "m" });
  eyes(p, mood, { x: 7, y: 12, w: 6, h: 6, iris: "no", white: mood === "happy" ? null : "7", fur: "5", line: "1", brow: null, heavy: 1 });
  sides((at) => p.line(at(6), 19, at(9), 20, "4"));
  if (mood === "sad") tear(p, 8, 19);
  part(p, "a", (l) => {
    l.ball(MID, 3, 9, 7, "deffgg");
    l.ellipse(MID, 8, 15, 2.6, "f");
    l.ellipse(13, 7.4, 11, 1.4, "g");
    onto(l, (o) => {
      o.rect(6, 4, 20, 2, "j").rect(6, 4, 8, 1, "k").rect(20, 4, 6, 2, "i");
      for (let x = 2; x < 31; x += 4) o.px(x, 9, "e").px(x + 1, 8, "e");
      for (let x = 9; x < 24; x += 4) o.px(x, 1, "e").px(x + 2, 2, "e");
    });
  });
  p.poly([[21, 4], [23, 0], [28, -1], [26, 3]], "u").line(21, 4, 26, 0, "v"); // a leaf in his hat
});

face("brine", ["calm", "happy", "sad", "angry"], (p, mood) => {
  wall(p, "EFFGH");
  part(p, "C", (l) => {
    l.ball(MID, 36, 15, 10, "DDEEF");
    l.poly([[11, 26], [21, 26], [16, 34]], "7");
    l.poly([[14, 28], [18, 28], [17, 32], [15, 32]], "j");
    l.line(10, 27, 14, 32, "p").line(21, 27, 17, 32, "o");
  });
  part(p, "a", (l) => {
    sides((at, side) => l.ball(at(4), 14, 2.6, 2.8, side < 0 ? "cde" : "bcd"));
    l.ball(MID, 18, 12.4, 10, "bcdde");
  });
  p.ball(MID, 23, 8.5, 5, "eefggg");
  p.ellipse(MID, 19.5, 2.8, 1.8, "0").rect(14, 18, 2, 1, "4");
  mouth(p, mood, 22, "a", { wide: 4 });
  sides((at) => p.px(at(10), 22, "d").px(at(9), 24, "d").px(at(12), 24, "d").line(at(7), 23, at(2), 22, "7").line(at(7), 25, at(3), 26, "7"));
  eyes(p, mood, { x: 7, y: 13, w: 5, h: 7, iris: "cd", fur: "d", line: "a", brow: null });
  // His cap
  part(p, "C", (l) => {
    l.poly([[5, -1], [27, -2], [29, 3], [25, 7], [7, 7], [3, 3]], "7");
    l.poly([[19, -1], [27, -2], [29, 3], [25, 7], [20, 6]], "6");
    l.poly([[6, 5], [26, 5], [26, 9], [6, 9]], "D");
    l.rect(6, 6, 9, 1, "E");
    l.ellipse(MID, 9.4, 9.5, 1.5, "1").rect(8, 9, 8, 1, "3");
    l.ellipse(MID, 5, 2.6, 3, "p").px(14, 3, "q").px(15, 2, "q").rect(15, 4, 2, 3, "n").rect(14, 4, 4, 1, "n");
  });
});

face("morwenna", ["calm", "happy", "sad", "angry"], (p, mood) => {
  wall(p, "rrsst");
  part(p, "I", (l) => l.ball(MID, 37, 15, 9, "JJKKL"));
  part(p, "W", (l) => {
    sides((at, side) => l.ball(at(9), 15.5, 5, 5, side < 0 ? "XYYZ" : "XXYY"));
    l.ball(MID, 21, 13.4, 7.6, "XXYYZZ");
  });
  p.ellipse(MID, 26, 10, 2.4, "Z").ellipse(MID, 27, 7, 1.2, "g");
  const bend = { calm: 1, happy: 3, sad: -2, angry: -2 }[mood];
  for (let x = 4; x <= 27; x++) p.px(x, 24 - Math.round(((x - MID) / 11) ** 2 * bend), "W");
  if (mood === "happy") {
    p.rect(9, 25, 14, 1, "h").rect(10, 26, 12, 1, "h").rect(12, 27, 8, 1, "P").rect(9, 24, 14, 1, "W");
    p.px(11, 25, "7").px(20, 25, "7").px(9, 26, "W").px(22, 26, "W").px(10, 27, "W").px(11, 27, "W").px(20, 27, "W").px(21, 27, "W").rect(12, 28, 8, 1, "W");
  }
  sides((at) => p.px(at(14), 20, "W"));
  for (const [x, y] of [[6, 21], [8, 23], [24, 20], [22, 22], [26, 22], [12, 18]]) p.px(x, y, "g").px(x + 1, y, "X").px(x, y + 1, "X");
  sides((at) => p.ellipse(at(9.4), 15.6, 3.8, 3.8, "p").ellipse(at(9), 14.6, 2.6, 2, "q"));
  eyes(p, mood, { x: 7, y: 13, w: 5, h: 6, iris: "mn", fur: "Y", line: "W", brow: null, heavy: mood === "calm" ? 1 : 0 });
  part(p, "I", (l) => {
    l.poly([[8, 7], [11, 0], [16, -4], [25, -4], [30, 1], [28, 4], [25, 1], [22, 1], [23, 7]], "K");
    l.poly([[9, 7], [12, 0], [16, -3], [17, -3], [14, 2], [13, 7]], "L");
    l.poly([[19, 7], [20, 0], [25, -3], [30, 1], [28, 4], [25, 0], [22, 1], [23, 7]], "J");
    l.poly([[8, 4], [23, 4], [24, 8], [7, 8]], "o");
    l.rect(8, 4, 6, 3, "p").rect(19, 4, 4, 4, "n");
    l.ellipse(MID, 8.6, 15.4, 2.4, "K");
    l.ellipse(10, 8, 9, 1.2, "L").line(3, 8, 8, 7, "M");
    l.rect(4, 10, 24, 1, "J");
  });
  p.rect(14, 4, 4, 4, "q").rect(15, 5, 2, 2, "n");
});

face("cog", ["calm", "happy", "sad", "angry"], (p, mood) => {
  wall(p, "XYYZZ");
  part(p, "2", (l) => {
    l.ball(MID, 36, 14, 9, "556677");
    l.poly([[12, 26], [20, 26], [16, 34]], "d").rect(14, 27, 4, 2, "j").rect(15, 30, 2, 1, "p");
  });
  part(p, "1", (l) => {
    l.ball(MID, 16, 13, 12, "223334");
    l.poly([[8, 5], [10, 1], [12, 4], [15, 0], [17, 4], [21, 1], [22, 6]], "3").line(11, 3, 13, 6, "4").line(15, 2, 16, 5, "4");
  });
  p.rect(3, 13, 26, 3, "m").rect(3, 13, 12, 1, "n");
  p.ball(MID, 22.5, 6.5, 4.4, "34455");
  p.ellipse(MID, 20, 3, 2.2, "P").rect(14, 18, 2, 1, "Q").px(13, 19, "Q").rect(16, 21, 2, 1, "O");
  mouth(p, mood, 23, "1", { wide: 3 });
  if (mood === "calm") p.rect(15, 25, 2, 1, "7");
  sides((at) => { for (const [x, y, x1, y1] of [[8, 21, 4, 20], [8, 23, 4, 24]]) p.line(at(x), y, at(x1), y1, "5"); });
  // His goggles
  sides((at, side) => {
    p.ellipse(at(9), 13, 5.7, 5.7, "a").ellipse(at(9), 13, 5, 5, side < 0 ? "o" : "n").ellipse(at(9) - 0.7, 12.4, 4, 4, side < 0 ? "p" : "o");
    p.ellipse(at(9), 13, 3.7, 3.7, "y").ellipse(at(9), 12.4, 3.3, 3, "z").ellipse(at(9) - 0.5, 11.5, 2.6, 1.8, "A");
    p.px(at(9) - 2, 10, "7").px(at(9) - 1, 10, "7").px(at(9) - 3, 11, "7");
  });
  p.rect(14, 12, 4, 2, "o").rect(14, 12, 4, 1, "p");
  eyes(p, mood, { x: 7, y: 10, w: 5, h: 6, iris: "xy", fur: "z", line: "0", brow: null });
  if (mood === "sad" || mood === "angry") sides((at) => p.line(at(5), mood === "sad" ? 7 : 5, at(13), mood === "sad" ? 5 : 8, "1").line(at(5), mood === "sad" ? 6 : 4, at(13), mood === "sad" ? 4 : 7, "5"));
});

face("celesta", ["calm", "happy", "sad"], (p, mood) => {
  wall(p, "DEEFG");
  part(p, "D", (l) => {
    sides((at, side) => {
      l.poly(turn(side, [[8, 12], [6, 2], [8, -3], [12, -2], [14, 10]]), side < 0 ? "7" : "6");
      l.poly(turn(side, [[9, 12], [8, 3], [11, 2], [13, 10]]), "Q");
      l.poly(turn(side, [[6, 1], [7, -3], [13, -3], [12, 1]]), "1");
    });
  });
  part(p, "D", (l) => {
    l.ball(MID, 36, 15, 10, "FGGHH");
    l.ball(MID, 18, 14, 12, "FGGHH77");
  });
  p.ellipse(MID, 20, 10.6, 9.4, "E").ellipse(MID, 20.4, 9.6, 8.7, "7");
  p.rect(14, 8, 4, 2, "o").rect(15, 7, 2, 4, "o").px(15, 8, "q").px(15, 9, "p").px(14, 8, "p").px(15, 7, "p"); // the pin of her hood
  eyes(p, mood, { x: 8, y: 16, w: 5, h: 7, iris: "DE", fur: "7", line: "C", brow: "5" });
  if (mood !== "happy") sides((at) => p.px(at(7), 17, "C").px(at(7), 16, "C")); // eyelashes
  blush(p, 7, 24);
  p.rect(15, 23, 2, 1, "P").rect(14, 22, 4, 1, "P").px(15, 22, "Q");
  mouth(p, mood, 24, "3", { wide: 3 });
  if (mood === "sad") tear(p, 7, 23);
  p.line(9, 29, 15, 31, "o").line(22, 29, 16, 31, "o");
});

face("qanun", ["calm", "happy", "sad", "angry"], (p, mood) => {
  wall(p, "IJJKK");
  part(p, "a", (l) => {
    l.ball(MID, 36, 14, 10, "566777");
    l.poly([[9, 27], [23, 27], [16, 33]], "z").line(10, 27, 15, 31, "A");
  });
  part(p, "a", (l) => sides((at, side) => {
    const droop = mood === "sad" ? 6 : 0;
    l.poly(turn(side, [[0, 2 + droop], [3, 1 + droop], [11, 9], [9, 17], [4, 14]]), side < 0 ? "f" : "e");
    l.poly(turn(side, [[2, 4 + droop], [9, 10], [8, 15], [4, 12]]), "Q");
    l.line(at(5), 12, at(7), 14, "V");
  }));
  part(p, "a", (l) => {
    l.ball(MID, 18, 10.8, 9.6, "effggg");
    l.poly([[6, 20], [11, 21], [13, 19], [19, 19], [21, 21], [26, 20], [22, 28], [10, 28]], "7");
  });
  p.rect(15, 21, 2, 1, "0").rect(14, 20, 4, 1, "0").px(14, 20, "4");
  mouth(p, mood, 22, "a", { wide: 3 });
  eyes(p, mood, { x: 7, y: 15, w: 5, h: 6, iris: "mn", fur: "g", line: "a", brow: null });
  if (mood === "calm") sides((at) => p.px(at(6), 16, "a"));
  if (mood === "sad" || mood === "angry") sides((at) => p.line(at(6), mood === "sad" ? 14 : 13, at(11), mood === "sad" ? 13 : 15, "c"));
  // The turban
  part(p, "a", (l) => {
    l.ball(MID, 8, 9.6, 6.6, "mnnoopp");
    onto(l, (o) => {
      o.line(5, 9, 14, 3, "n").line(6, 11, 17, 4, "n").line(26, 9, 17, 3, "m").line(25, 12, 14, 4, "m").line(8, 6, 13, 2, "q");
    });
    l.ellipse(MID, 12.4, 10, 1.7, "o").rect(6, 12, 8, 1, "p").rect(20, 13, 6, 1, "n");
  });
  p.poly([[13, 11], [16, 7], [19, 11], [16, 15]], "x").poly([[14, 11], [16, 8], [18, 11], [16, 14]], "A").px(15, 10, "7").px(16, 12, "z");
  if (mood === "sad") tear(p, 7, 21);
});

face("anvil", ["calm", "happy", "sad", "angry"], (p, mood) => {
  wall(p, "hhimn");
  part(p, "a", (l) => {
    l.ball(MID, 36, 16, 10, "bccdde");
    l.poly([[9, 27], [23, 27], [24, 33], [8, 33]], "e").rect(9, 28, 14, 1, "f").line(10, 27, 7, 23, "e").line(21, 27, 25, 23, "d");
  });
  part(p, "a", (l) => {
    sides((at, side) => {
      l.poly(turn(side, [[1, 5], [4, 3], [9, 7], [6, 13]]), side < 0 ? "d" : "c");
      l.poly(turn(side, [[3, 6], [5, 5], [8, 8], [6, 11]]), "T");
    });
    l.ball(MID, 16.5, 13, 11.5, "bccdde");
    l.poly([[8, 9], [7, 4], [10, 5], [11, 1], [14, 3], [16, 0], [18, 3], [21, 1], [22, 5], [25, 4], [24, 9], [20, 7], [16, 11], [12, 7]], "b");
    l.line(11, 3, 12, 6, "c").line(16, 2, 16, 7, "c").line(20, 3, 20, 6, "c");
  });
  part(p, "a", (l) => l.ball(MID, 21.5, 7, 4.6, "SSTTU"));
  sides((at) => p.ellipse(at(12.6), 21.4, 1.3, 1.6, "R").px(at(12), 20, "a"));
  p.line(11, 18, 15, 17, "U");
  // Below the snout, his mouth and tusks
  const smile = mood === "happy";
  p.line(10, 26, 21, 26, "a");
  if (smile) p.rect(12, 27, 8, 1, "h").rect(13, 28, 6, 1, "k").line(13, 29, 18, 29, "a");
  if (mood === "sad" || mood === "angry") p.px(9, 27, "a").px(22, 27, "a");
  else p.px(9, 25, "a").px(22, 25, "a");
  part(p, "a", (l) => sides((at, side) => l.poly(turn(side, [[5, 18], [7, 20], [9, 25], [5, 24]]), "7")));
  sides((at) => p.px(at(7), 23, "6").px(at(8), 24, "6"));
  eyes(p, mood, { x: 6, y: 11, w: 5, h: 5, iris: "bc", white: "7", fur: "c", line: "a", brow: null, heavy: mood === "calm" ? 1 : 0 });
  if (!smile) sides((at) => {
    const [a, b] = { calm: [9, 9], sad: [10, 8], angry: [8, 11] }[mood];
    p.line(at(5), a, at(11), b, "a").line(at(5), a - 1, at(11), b - 1, "b");
  });
});

face("syncope", ["calm", "happy", "sad", "angry"], (p, mood) => {
  wall(p, "mnnoo");
  part(p, "h", (l) => {
    l.ball(MID, 36, 15, 10, "CCDDE");
    l.ellipse(MID, 33, 8, 5, "7").ellipse(19, 33, 5, 5, "6");
  });
  // His scarf, with an end in the wind
  part(p, "h", (l) => {
    l.poly([[22, 25], [27, 21], [32, 20], [32, 26], [27, 27], [23, 30]], "j").line(24, 25, 31, 22, "k").line(26, 27, 31, 25, "i");
    l.ellipse(MID, 27, 10, 3, "j").ellipse(13, 26, 6, 1, "k").line(8, 29, 22, 29, "i");
  });
  part(p, "0", (l) => {
    l.poly([[9, 8], [8, 0], [14, 4], [16, -1], [19, 4], [25, 0], [23, 8]], "D").line(10, 3, 12, 6, "F").line(16, 1, 16, 5, "F");
    l.ball(MID, 15.5, 11.6, 10.6, "CCDDEE");
    onto(l, (o) => o.ellipse(9, 8, 4, 1.4, "F").ellipse(8.4, 7.4, 2, 0.8, "G"));
  });
  // The mask, with a knot behind
  p.poly([[26, 12], [31, 9], [30, 13], [32, 17], [27, 16]], "1").line(27, 13, 30, 11, "3");
  onto({ image: p.image }, (o) => {
    o.poly([[4, 11], [10, 9], [16, 12], [22, 9], [28, 11], [28, 18], [21, 20], [16, 17], [11, 20], [4, 18]], "1");
    o.line(5, 11, 10, 10, "3").line(21, 10, 26, 11, "2");
  });
  eyes(p, mood, { x: 7, y: 11, w: 6, h: 7, iris: "no", white: mood === "happy" ? null : "7", fur: "1", line: mood === "happy" ? "7" : "0", brow: null, heavy: mood === "calm" ? 1 : 0 });
  beak(p, { y: 18, wide: 5, long: 7, ramp: "2346", open: mood === "happy" ? 3 : 0 });
  if (mood === "calm") p.line(9, 8, 13, 7, "C").line(18, 6, 23, 5, "C"); // one brow is higher
  if (mood === "sad") sides((at) => p.line(at(6), 9, at(11), 7, "C"));
  if (mood === "angry") sides((at) => p.line(at(6), 6, at(12), 9, "C"));
});

face("aria", ["calm", "happy", "sad"], (p, mood) => {
  wall(p, "CCDDDE");
  // Her light
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const far = Math.hypot(x - MID, y - 18) + GRAIN[(y & 3) * 4 + (x & 3)] * 4;
      if (far < 18) p.px(x, y, far < 13.8 ? "q" : far < 15.6 ? "F" : "E");
    }
  }
  for (const [x, y] of [[3, 5], [27, 4], [29, 24]]) p.px(x, y, "7").px(x - 1, y, "G").px(x + 1, y, "G").px(x, y - 1, "G").px(x, y + 1, "G");
  part(p, "o", (l) => {
    l.poly([[13, 9], [12, 3], [15, 5], [17, 2], [18, 6], [21, 5], [19, 10]], "7");
    l.ball(MID, 32, 12, 9, "fqq777");
    l.ball(MID, 18, 11.6, 10.6, "gqq7777");
  });
  sides((at) => p.line(at(5), 28, at(9), 31, "g"));
  eyes(p, mood, { x: 7, y: 15, w: 5, h: 7, iris: "DE", fur: "7", line: "2", brow: "g" });
  blush(p, 6, 23);
  if (mood === "happy") {
    p.poly([[13, 21], [16, 19], [19, 21], [16, 23]], "o").rect(14, 23, 4, 2, "O").rect(14, 25, 4, 1, "n").px(15, 24, "P").px(16, 24, "P").px(15, 20, "p").px(14, 21, "p");
  } else {
    p.poly([[13, 21], [16, 19], [19, 21], [16, 25]], "o").px(15, 20, "q").px(14, 21, "p").px(15, 21, "p").line(17, 22, 16, 24, "n");
  }
  if (mood === "sad") tear(p, 8, 22);
});

face("fermata", ["calm", "happy", "sad", "angry"], (p, mood) => {
  wall(p, "IIJJK");
  // Black tails, a white shirt and a white tie
  part(p, "0", (l) => {
    l.ball(MID, 38, 15, 11, "112223");
    l.poly([[11, 26], [21, 26], [18, 33], [14, 33]], "7").line(18, 28, 17, 32, "6");
    l.poly([[10, 27], [13, 28], [14, 33], [10, 33]], "3").poly([[22, 27], [19, 28], [18, 33], [22, 33]], "2");
  });
  part(p, "2", (l) => {
    l.rect(12, 18, 8, 10, "5").rect(12, 18, 3, 10, "6").rect(18, 18, 2, 10, "4");
  });
  part(p, "2", (l) => l.poly([[10, 26], [15, 27], [17, 27], [22, 26], [22, 30], [17, 29], [15, 29], [10, 30]], "7").px(15, 28, "5").px(16, 28, "5"));
  part(p, "2", (l) => {
    l.ball(MID, 12.5, 9.4, 9.4, "345566");
    l.ball(MID, 20, 6, 4, "45566");
    // His red crown
    onto(l, (o) => o.ellipse(MID, 3, 8, 4.4, "j").ellipse(13, 2.6, 4, 2, "k").ellipse(21, 5, 3, 1.6, "i"));
  });
  p.line(23, 6, 29, 9, "3").line(24, 8, 29, 13, "3").line(24, 10, 27, 15, "3"); // thin feathers
  beak(p, { y: 15, wide: 4, long: 14, ramp: "nopq", line: "m" });
  // Tired eyes, below long white brows
  sides((at) => p.ellipse(at(9.6), 13, 3.4, 3.2, "6").line(at(8), 17, at(11), 17, "3"));
  eyes(p, mood, { x: 7, y: 10, w: 6, h: 6, iris: "mn", white: mood === "happy" ? null : "7", fur: "6", line: "1", brow: null, heavy: mood === "calm" ? 2 : 1 });
  sides((at) => {
    const [a, b] = { calm: [10, 8], happy: [9, 7], sad: [11, 7], angry: [7, 10] }[mood];
    p.line(at(5), a, at(12), b, "7").line(at(5), a - 1, at(11), b - 1, "7").px(at(4), a + 1, "7").px(at(4), a + 2, "6").line(at(5), a + 1, at(12), b + 1, "3");
  });
  if (mood === "sad") tear(p, 8, 18);
});

// The people without a name

face("villager_a", ["calm", "happy"], (p, mood) => {
  wall(p, "tuuvv");
  part(p, "h", (l) => {
    l.ball(MID, 36, 14, 10, "ijjkk");
    l.poly([[10, 27], [22, 27], [19, 31], [13, 31]], "7");
  });
  part(p, "2", (l) => sides((at, side) => l.ball(at(6), 8, 6.6, 6.6, side < 0 ? "4556" : "3455").ellipse(at(6.4), 8.6, 4.4, 4.4, "Q").ellipse(at(7), 9.4, 3, 3, "P")));
  part(p, "2", (l) => l.ball(MID, 18, 11.4, 9.6, "455666"));
  p.ball(MID, 23, 6, 3.6, "56677");
  eyes(p, mood, { x: 7, y: 14, w: 5, h: 7, iris: "cd", fur: "6", line: "1", brow: null });
  blush(p, 6, 22);
  p.rect(14, 20, 4, 2, "P").px(14, 20, "Q").px(15, 20, "Q").rect(15, 22, 2, 1, "O");
  mouth(p, mood, 23, "1");
  if (mood === "calm") p.rect(15, 25, 2, 1, "7");
  sides((at) => p.line(at(8), 22, at(2), 20, "3").line(at(8), 24, at(2), 25, "3"));
});

face("villager_b", ["calm", "happy"], (p, mood) => {
  wall(p, "defgg");
  part(p, "a", (l) => {
    l.ball(MID, 37, 14, 10, "ccdde");
    l.rect(10, 29, 12, 4, "E").rect(9, 26, 2, 5, "F").rect(21, 26, 2, 5, "D").px(10, 30, "p").px(21, 30, "p");
  });
  part(p, "2", (l) => l.ellipse(MID, 26.5, 7, 2, "7").rect(17, 26, 5, 2, "6"));
  part(p, "r", (l) => {
    l.poly([[13, 6], [15, 0], [17, 2], [20, 1], [19, 6]], "u");
    l.ball(MID, 14.5, 10.6, 11, "stuuvv");
  });
  eyes(p, mood, { x: 6, y: 9, w: 5, h: 7, iris: "cd", fur: "u", line: "r", brow: null });
  part(p, "m", (l) => {
    if (mood === "happy") l.ellipse(MID, 22, 5.4, 3, "n").ellipse(MID, 21.4, 4, 2.2, "i").ellipse(MID, 23, 2.6, 1, "k");
    l.ellipse(MID, 19, 7, 2.6, "o").ellipse(MID, 17, 4, 2.4, "p").ellipse(MID - 1, 16.4, 2.4, 1.2, "q").rect(10, 19, 5, 1, "p");
  });
  sides((at) => p.px(at(14), 17, "m"));
});

face("villager_c", ["calm", "happy"], (p, mood) => {
  wall(p, "IJJKK");
  part(p, "x", (l) => l.ball(MID, 36, 13, 9, "yyzzA").rect(9, 28, 14, 1, "B"));
  part(p, "b", (l) => {
    sides((at, side) => {
      l.poly(turn(side, [[4, 1], [6, 0], [14, 7], [5, 14]]), side < 0 ? "o" : "n");
      l.poly(turn(side, [[6, 3], [11, 7], [7, 11]]), "Q");
    });
    l.ball(MID, 17, 12.4, 10.4, "mnnoop");
    onto(l, (o) => {
      o.rect(15, 5, 2, 6, "n").rect(12, 6, 1, 4, "n").rect(19, 6, 1, 4, "n");
      sides((at) => o.line(at(2), 17, at(6), 18, "n").line(at(2), 21, at(6), 21, "n"));
      o.ellipse(12, 23, 4.6, 3.6, "7").ellipse(19, 23, 4.6, 3.6, "7").rect(13, 20, 6, 8, "7").rect(12, 26, 9, 2, "6");
    });
  });
  eyes(p, mood, { x: 7, y: 13, w: 5, h: 7, iris: "uw", fur: "o", line: "a", brow: null });
  p.rect(14, 20, 4, 1, "P").rect(15, 21, 2, 1, "O").px(14, 20, "Q");
  mouth(p, mood, 22, "a", { wide: 3 });
  sides((at) => p.line(at(9), 23, at(2), 22, "7").line(at(9), 25, at(3), 27, "7"));
});

face("villager_d", ["calm", "happy"], (p, mood) => {
  wall(p, "yzzAB");
  part(p, "r", (l) => {
    l.ball(MID, 36, 14, 10, "stuuv");
    l.poly([[8, 26], [24, 26], [16, 33]], "j").line(9, 27, 14, 31, "k").line(23, 27, 18, 31, "i");
  });
  part(p, "a", (l) => {
    l.ball(MID, 15.4, 11, 11.4, "deffgg");
    onto(l, (o) => {
      o.poly([[14, 3], [18, 3], [19, 14], [24, 20], [22, 28], [9, 28], [8, 20], [13, 14]], "7").poly([[18, 22], [24, 20], [22, 28], [16, 28]], "6");
    });
  });
  part(p, "a", (l) => sides((at, side) => {
    l.poly(turn(side, [[8, 3], [4, 4], [1, 11], [2, 20], [5, 22], [7, 19], [8, 11], [11, 5]]), side < 0 ? "d" : "c");
    l.line(at(3), 10, at(4), 19, side < 0 ? "e" : "b");
  }));
  eyes(p, mood, { x: 8, y: 11, w: 5, h: 7, iris: "cd", fur: "f", line: "a", brow: "a" });
  p.ellipse(MID, 20, 3, 2, "0").rect(14, 19, 2, 1, "5");
  mouth(p, mood, 22, "a", { wide: 4 });
  if (mood === "calm") p.rect(14, 25, 4, 1, "a").rect(14, 24, 4, 1, "P").rect(15, 25, 2, 1, "O"); // his tongue is out
});

face("villager_e", ["calm", "happy"], (p, mood) => {
  wall(p, "CDDEE");
  part(p, "I", (l) => {
    l.ball(MID, 37, 14, 10, "mnnoo");
    l.rect(14, 28, 4, 4, "p");
  });
  // Horns that curl back and down
  part(p, "W", (l) => sides((at, side) => {
    const curl = [[12, 6], [11, 4], [9.6, 2.6], [8, 2], [6.2, 2], [4.6, 2.8], [3.6, 4.2], [3.2, 6], [3.8, 7.6], [5, 8.4]];
    curl.forEach(([x, y], i) => l.ellipse(at(x), y, 2.4 - i * 0.16, 2.4 - i * 0.16, side < 0 ? "Y" : "X"));
    curl.forEach(([x, y], i) => l.ellipse(at(x) - 0.4, y - 0.6, 1.5 - i * 0.12, 1.4 - i * 0.12, i % 3 === 2 ? "Y" : side < 0 ? "g" : "Z"));
  }));
  part(p, "2", (l) => {
    sides((at, side) => l.poly(turn(side, [[1, 12], [7, 11], [9, 15], [4, 16]]), side < 0 ? "6" : "5").line(at(4), 14, at(8), 13, "Q"));
    l.poly([[13, 24], [19, 24], [18, 29], [16, 32], [14, 29]], "6").line(14, 25, 15, 30, "7");
    l.ball(MID, 13, 8.8, 8.8, "566777");
    l.ball(MID, 21, 6.2, 5.4, "56777");
    l.rect(8, 13, 16, 7, "7").rect(21, 13, 3, 6, "6");
  });
  eyes(p, mood, { x: 7, y: 11, w: 6, h: 6, iris: "op", white: mood === "happy" ? null : "p", fur: "6", line: "2", brow: null, heavy: mood === "happy" ? 0 : 1 });
  if (mood === "calm") sides((at) => p.rect(Math.min(at(8), at(11)), 14, 4, 1, "0").rect(Math.min(at(8), at(11)), 13, 4, 1, "o"));
  sides((at) => p.line(at(6), 9, at(12), 10, "6").px(at(14), 20, "P").px(at(13), 19, "P"));
  p.rect(15, 21, 2, 1, "P");
  mouth(p, mood, 22, "2", { wide: 4 });
});

face("villager_f", ["calm", "happy"], (p, mood) => {
  wall(p, "NOOPQ");
  part(p, "I", (l) => {
    l.ball(MID, 37, 14, 10, "JKKLL");
    l.rect(10, 29, 12, 4, "7").rect(10, 26, 2, 5, "7").rect(20, 26, 2, 5, "6");
  });
  // Rows of spines around the face
  part(p, "a", (l) => {
    for (let ring = 0; ring < 3; ring++) {
      for (let i = 0; i < 17; i++) {
        const angle = Math.PI * (0.86 + (i / 16) * 1.28) + (ring % 2) * 0.12, r = 14.6 - ring * 2.4;
        const x = MID + Math.cos(angle) * r, y = 16.5 + Math.sin(angle) * (r - 0.6);
        l.line(MID + Math.cos(angle) * (r - 4), 16.5 + Math.sin(angle) * (r - 4.6), x, y, ["b", "c", "d"][ring], 2);
        l.px(x, y, ["d", "e", "f"][ring]);
      }
    }
  });
  part(p, "a", (l) => {
    l.ball(MID, 18.6, 9.4, 8.8, "eefggg");
    l.poly([[10, 11], [13, 8], [16, 12], [18, 8], [22, 11], [20, 14], [16, 12], [12, 14]], "g");
  });
  eyes(p, mood, { x: 8, y: 14, w: 5, h: 7, iris: "cd", fur: "g", line: "a", brow: null });
  blush(p, 8, 22);
  p.ellipse(MID, 21.4, 2, 1.4, "0").px(14, 21, "5").px(15, 20, "4");
  mouth(p, mood, 23, "a", { wide: 3 });
});

face("villager_g", ["calm", "happy"], (p, mood) => {
  wall(p, "EFFGG");
  part(p, "x", (l) => l.ball(MID, 37, 13, 10, "yyzzA").rect(10, 28, 12, 1, "g"));
  part(p, "b", (l) => {
    for (const [x, y, r] of [[5, 14, 4], [6, 8, 4.4], [11, 4.6, 4.6], [16, 3.6, 4.4], [21, 4.6, 4.6], [26, 8, 4.4], [27, 14, 4], [4, 20, 3.4], [27, 20, 3.4]]) l.ball(x, y, r, r, "9g77");
  });
  part(p, "b", (l) => {
    sides((at, side) => l.poly(turn(side, [[0, 14], [4, 13], [8, 16], [6, 19], [2, 18]]), side < 0 ? "U" : "T").line(at(3), 16, at(6), 17, "Q"));
    l.ball(MID, 18, 9.4, 9.6, "TUUVVV");
  });
  part(p, "b", (l) => { for (const [x, y] of [[10, 9], [14, 7.6], [18, 7.8], [22, 9]]) l.ball(x, y, 2.8, 2.6, "9g77"); });
  p.ellipse(14, 6, 5, 2.4, "7").ellipse(19, 6, 3, 2, "7").px(12, 8, "g").px(17, 7, "g").px(20, 8, "g");
  eyes(p, mood, { x: 8, y: 14, w: 5, h: 7, iris: "cd", fur: "U", line: "a", brow: null });
  blush(p, 8, 22);
  p.rect(14, 22, 4, 1, "P").rect(15, 23, 2, 1, "O").px(14, 22, "Q");
  mouth(p, mood, 24, "R", { wide: 3 });
});

face("villager_h", ["calm", "happy"], (p, mood) => {
  wall(p, "stuuv");
  // His shell stands up behind him like a chair
  part(p, "a", (l) => {
    l.ball(MID, 30, 15.4, 15, "mmnnoe");
    onto(l, (o) => {
      o.line(3, 22, 9, 26, "a").line(28, 22, 22, 26, "a").line(9, 15, 12, 20, "a").line(22, 15, 19, 20, "a").line(1, 29, 7, 30, "a").line(30, 29, 24, 30, "a");
    });
  });
  part(p, "W", (l) => {
    l.rect(11, 18, 10, 12, "Y").rect(11, 18, 3, 12, "Z").rect(18, 18, 3, 12, "X");
    l.ball(MID, 13, 10.6, 9.6, "XYYZZ");
    l.ball(MID, 18, 8.4, 5, "XYYZZ");
  });
  part(p, "h", (l) => l.poly([[8, 25], [24, 25], [23, 29], [16, 33], [9, 29]], "j").line(9, 26, 16, 26, "k").line(17, 31, 23, 27, "i"));
  p.line(12, 23, 19, 23, "X").ellipse(12, 6, 3, 1, "g");
  eyes(p, mood, { x: 7, y: 11, w: 5, h: 6, iris: "cd", fur: "Z", line: "W", brow: null, heavy: 1 });
  sides((at) => p.line(at(5), 11, at(8), 8, "7").line(at(8), 8, at(12), 9, "7").line(at(5), 12, at(8), 9, "7").line(at(4), 13, at(4), 14, "7").line(at(8), 18, at(10), 18, "X"));
  sides((at) => p.px(at(14), 17, "W"));
  if (mood === "happy") p.line(10, 19, 21, 19, "W").rect(11, 20, 10, 1, "h").rect(13, 21, 6, 1, "P").line(12, 22, 19, 22, "W").px(9, 18, "W").px(22, 18, "W");
  else p.line(10, 20, 21, 20, "W").px(9, 19, "W").px(22, 19, "W");
});

face("kid_a", ["calm", "happy"], (p, mood) => {
  wall(p, "zAABB");
  part(p, "m", (l) => {
    l.ball(MID, 36, 11, 10, "nooppq");
    l.ball(MID, 18, 12.6, 11, "nooppqq");
  });
  // Half of its egg is still on its head
  part(p, "3", (l) => {
    l.ball(MID, 11, 12, 11, "4566777");
    onto(l, (o) => o.ellipse(8, 7, 1.4, 1, "6").ellipse(19, 4, 1.4, 1, "6").ellipse(23, 9, 1, 1, "5"));
    for (let x = 0; x < SIZE; x++) for (let y = 11 + Math.abs(((x + 1) % 6) - 3); y < SIZE; y++) l.px(x, y, 0);
  });
  eyes(p, mood, { x: 6, y: 16, w: 5, h: 7, iris: "cd", fur: "p", line: "a", brow: null });
  blush(p, 5, 24, "l");
  part(p, "m", (l) => {
    if (mood === "happy") l.poly([[13, 22], [19, 22], [17, 27], [15, 27]], "n").poly([[14, 22], [18, 22], [17, 26], [15, 26]], "j");
    l.poly([[12, 22], [16, 19], [20, 22], [16, 25]], "n").poly([[12, 22], [16, 19], [17, 21], [15, 23]], "o").px(15, 20, "q");
  });
});

face("kid_b", ["calm", "happy"], (p, mood) => {
  wall(p, "nooqq");
  part(p, "h", (l) => {
    l.ball(MID, 36, 11, 9, "7");
    onto(l, (o) => o.rect(0, 27, 32, 2, "j").rect(0, 31, 32, 1, "j"));
  });
  part(p, "2", (l) => {
    sides((at, side) => {
      l.poly(turn(side, [[3, 3], [5, 1], [13, 8], [4, 15]]), side < 0 ? "5" : "4");
      l.poly(turn(side, [[5, 5], [10, 9], [6, 12]]), "Q");
    });
    l.ball(MID, 18, 13, 10, "344556");
    onto(l, (o) => {
      o.rect(15, 7, 2, 5, "3").rect(12, 8, 1, 3, "3").rect(19, 8, 1, 3, "3");
      sides((at) => o.line(at(1), 18, at(5), 19, "3").line(at(1), 22, at(5), 22, "3"));
      o.ellipse(12.4, 24, 4, 3, "7").ellipse(18.6, 24, 4, 3, "7").rect(13, 22, 6, 6, "7");
    });
  });
  eyes(p, mood, { x: 6, y: 13, w: 6, h: 8, iris: "EF", fur: "5", line: "1", brow: null });
  blush(p, 5, 23);
  p.rect(15, 21, 2, 1, "P").rect(14, 21, 1, 1, "Q").px(17, 21, "O");
  mouth(p, mood, 22, "1", { wide: 3 });
  if (mood === "calm") p.px(17, 24, "7");
});

face("guard", ["calm", "happy", "angry"], (p, mood) => {
  wall(p, "ijjkk");
  part(p, "C", (l) => {
    l.ball(MID, 37, 15, 10, "DDEEF");
    l.rect(14, 27, 4, 6, "p").rect(14, 27, 1, 6, "q");
  });
  part(p, "2", (l) => {
    l.rect(10, 18, 12, 10, "7").rect(18, 18, 4, 10, "6").rect(20, 18, 2, 10, "5");
    l.ball(MID, 16, 10.4, 8.6, "566777");
  });
  eyes(p, mood, { x: 8, y: 13, w: 5, h: 6, iris: "DE", fur: "7", line: "1", brow: null, heavy: mood === "calm" ? 1 : 0 });
  part(p, "m", (l) => {
    if (mood === "happy") l.ellipse(MID, 24, 4, 3, "n").ellipse(MID, 23.6, 2.6, 2, "i").rect(14, 25, 4, 1, "k");
    l.ellipse(MID, 21.6, 5, 2, "o").ellipse(MID, 19.6, 2.2, 2.4, "o").ellipse(14.6, 19.4, 1.2, 1.4, "p").rect(11, 21, 4, 1, "p").rect(17, 23, 3, 1, "n");
  });
  sides((at) => p.px(at(14), 20, "m"));
  if (mood === "angry") sides((at) => p.line(at(7), 13, at(12), 15, "1"));
  // The helmet and its plume
  part(p, "C", (l) => l.ball(MID, 1, 3.6, 5, "DEEFF"));
  part(p, "1", (l) => {
    l.ball(MID, 10, 12, 8, "3445667");
    for (let y = 12; y < SIZE; y++) for (let x = 0; x < SIZE; x++) l.px(x, y, 0);
    l.rect(3, 10, 26, 3, "o").rect(3, 10, 14, 1, "p").rect(4, 12, 24, 1, "n");
    sides((at, side) => l.poly(turn(side, [[3, 13], [6, 13], [6, 19], [4, 22], [3, 19]]), side < 0 ? "5" : "4"));
    l.poly([[14, 4], [18, 4], [17, 15], [15, 15]], "p").line(17, 4, 17, 13, "n");
  });
  for (let x = 6; x < 27; x += 4) if (Math.abs(x - MID) > 2) p.px(x, 11, "q");
});

face("miner", ["calm", "happy"], (p, mood) => {
  wall(p, "abbcd");
  part(p, "1", (l) => {
    l.ball(MID, 37, 14, 10, "iijjk");
    l.rect(10, 28, 12, 5, "E").rect(9, 25, 3, 6, "E").rect(20, 25, 3, 6, "D").px(10, 29, "p").px(21, 29, "p");
  });
  part(p, "0", (l) => l.ball(MID, 17, 12.4, 10.4, "223344"));
  p.ball(MID, 23, 6.6, 3.8, "34455");
  eyes(p, mood, { x: 8, y: 14, w: 4, h: 5, iris: "23", fur: "3", line: mood === "happy" ? "7" : "0", brow: null });
  p.ellipse(MID, 20, 3, 2.2, "P").rect(14, 18, 2, 1, "Q").px(13, 19, "Q").rect(16, 21, 2, 1, "O");
  mouth(p, mood, 23, "0", { wide: 3 });
  if (mood === "calm") p.rect(14, 25, 2, 2, "7").rect(16, 25, 2, 2, "6");
  sides((at) => p.line(at(9), 22, at(3), 21, "5").line(at(9), 24, at(3), 25, "5"));
  p.px(23, 22, "a").px(24, 23, "a").px(8, 24, "a"); // dust
  part(p, "a", (l) => {
    l.ball(MID, 9, 12.4, 8.4, "noopp");
    for (let y = 10; y < SIZE; y++) for (let x = 0; x < SIZE; x++) l.px(x, y, 0);
    l.ellipse(MID, 10.6, 14, 1.9, "o").rect(4, 10, 11, 1, "p").rect(19, 11, 8, 1, "n");
  });
  // The lamp
  p.ellipse(MID, 6, 4.4, 4.4, "a").ellipse(MID, 6, 3.6, 3.6, "4").ellipse(MID, 6, 2.8, 2.8, "q").ellipse(15, 5.4, 1.6, 1.6, "7");
  for (const [x, y] of [[8, 1], [10, 0], [22, 0], [24, 2]]) p.px(x, y, "q");
});

face("sailor", ["calm", "happy"], (p, mood) => {
  wall(p, "yzzAB");
  part(p, "2", (l) => {
    l.ball(MID, 37, 14, 10, "7");
    onto(l, (o) => o.rect(0, 29, 32, 1, "E").rect(0, 31, 32, 1, "E"));
    l.poly([[8, 26], [24, 26], [16, 33]], "E").poly([[12, 26], [20, 26], [16, 31]], "7").poly([[14, 28], [18, 28], [17, 33], [15, 33]], "j");
  });
  part(p, "2", (l) => l.ball(MID, 17, 11, 10, "566777"));
  sides((at) => p.ellipse(at(9), 15.4, 3.8, 3.6, "6"));
  eyes(p, mood, { x: 6, y: 12, w: 6, h: 6, iris: "no", white: mood === "happy" ? null : "q", fur: "6", line: "1", brow: null, heavy: mood === "happy" ? 0 : 1 });
  beak(p, { y: 18, wide: 6, long: 9, ramp: "nopq", open: mood === "happy" ? 1 : 0, line: "m" });
  if (mood === "calm") p.rect(16, 25, 1, 1, "j").px(15, 25, "j");
  part(p, "D", (l) => {
    l.ellipse(MID, 2, 10, 4.6, "7").ellipse(20, 3, 5, 3, "6");
    l.poly([[4, 5], [28, 5], [27, 10], [5, 10]], "7").poly([[21, 5], [28, 5], [27, 10], [20, 10]], "6");
    l.rect(5, 7, 22, 1, "E");
  });
});

face("monk", ["calm", "happy"], (p, mood) => {
  wall(p, "xxyyz");
  part(p, "a", (l) => {
    l.ball(MID, 37, 15, 10, "ccdde");
    l.ball(MID, 16, 14, 14, "ccddee");
  });
  p.ellipse(MID, 18, 11, 10, "a").ellipse(MID, 18, 10, 9.4, "1");
  sides((at) => p.ellipse(at(11), 18.6, 5, 6, "7"));
  p.ellipse(MID, 23, 8, 4, "7").poly([[14, 9], [18, 9], [17, 16], [15, 16]], "1").line(8, 27, 23, 27, "b").ellipse(MID, 26, 5, 1, "6");
  eyes(p, mood, { x: 8, y: 15, w: 4, h: 6, iris: "23", fur: "7", line: "1", brow: null });
  blush(p, 7, 23);
  part(p, "m", (l) => {
    if (mood === "happy") l.poly([[13, 22], [19, 22], [17, 27], [15, 27]], "n").poly([[14, 22], [18, 22], [17, 26], [15, 26]], "j");
    l.poly([[12, 22], [16, 19], [20, 22], [16, 25]], "o").poly([[12, 22], [16, 19], [17, 21], [15, 23]], "p");
  });
  p.line(11, 31, 14, 29, "g").line(20, 31, 17, 29, "g").rect(14, 28, 4, 1, "g").px(15, 29, "e").px(16, 29, "e");
});

face("nomad", ["calm", "happy"], (p, mood) => {
  wall(p, "cdeff");
  part(p, "m", (l) => {
    l.ball(MID, 37, 15, 10, "899gg");
    l.poly([[9, 25], [23, 25], [21, 30], [16, 32], [11, 30]], "j").line(10, 26, 15, 30, "k").line(22, 27, 17, 30, "i");
  });
  part(p, "x", (l) => {
    l.ball(MID, 15.6, 11, 8, "yyzzAA");
    l.ball(MID, 20.4, 12.4, 5.8, "yzzAAB");
  });
  p.ellipse(MID, 24, 8.4, 2, "B");
  for (let x = 4; x <= 27; x++) p.px(x, 23 - Math.round(((x - MID) / 11) ** 2 * (mood === "happy" ? 3 : 1)), "x");
  if (mood === "happy") p.rect(9, 23, 14, 1, "h").rect(11, 24, 10, 1, "P").rect(12, 25, 8, 1, "x");
  sides((at) => p.px(at(13), 19, "x").px(at(12), 18, "y"));
  for (const [x, y] of [[6, 19], [8, 20], [24, 19], [22, 20], [14, 14], [17, 13], [16, 16]]) p.px(x, y, "y");
  sides((at) => p.ellipse(at(9), 13.5, 3.8, 3.8, "x").ellipse(at(9), 13.5, 3, 3, mood === "happy" ? "A" : "p"));
  if (mood === "happy") eyes(p, mood, { x: 7, y: 11, w: 5, h: 5, fur: "A", line: "x" });
  else sides((at) => p.line(at(9), 11, at(9), 16, "0").line(at(8), 12, at(8), 15, "n").px(at(10), 12, "q").px(at(10), 13, "q").line(at(6), 10, at(12), 11, "x").line(at(7), 11, at(11), 11, "y"));
  part(p, "h", (l) => {
    l.ball(MID, 4, 11.4, 6, "hiijjkk");
    onto(l, (o) => o.line(4, 5, 15, -1, "i").line(5, 8, 21, -1, "i").line(13, 9, 27, 2, "h").line(7, 3, 12, 0, "l"));
    l.ellipse(MID, 7.4, 12, 1.5, "j").rect(5, 7, 10, 1, "k");
    l.poly([[26, 6], [30, 9], [31, 17], [28, 15], [26, 9]], "i").line(28, 8, 30, 14, "j");
  });
});

face("musician_a", ["calm", "happy"], (p, mood) => {
  wall(p, "defgg");
  part(p, "0", (l) => {
    l.ball(MID, 37, 14, 9, "11223");
    l.poly([[12, 27], [20, 27], [16, 33]], "7");
  });
  part(p, "2", (l) => {
    l.rect(10, 18, 12, 11, "z");
    onto(l, (o) => {
      for (let y = 20; y < 30; y++) for (let x = 10; x < 22; x++) o.px(x, y, ["L", "A", "z", "K"][(x + (y >> 1) * 3 + (x > 17 ? 2 : 0)) & 3]);
    });
    l.ball(MID, 15, 10.4, 8.8, "344556");
  });
  sides((at) => p.ellipse(at(9), 14.5, 3.6, 3.6, "n").ellipse(at(9), 14.5, 2.8, 2.8, "o"));
  eyes(p, mood, { x: 7, y: 12, w: 4, h: 5, iris: "00", fur: "o", line: "0", brow: null });
  beak(p, { y: 17, wide: 4, long: 7, ramp: "3567", open: mood === "happy" ? 2 : 0, line: "1" });
  p.ellipse(MID, 17, 2.6, 1.2, "7").px(16, 18, "6").px(17, 18, "6");
  part(p, "h", (l) => {
    l.ball(17, 5, 13, 4.8, "hijjkk").rect(16, -1, 2, 2, "j");
    l.rect(6, 8, 20, 2, "i").rect(6, 8, 8, 1, "j");
  });
  // The scroll of a violin
  part(p, "a", (l) => {
    l.poly([[25, 23], [28, 22], [32, 32], [28, 33]], "d").line(26, 24, 29, 32, "e").line(28, 24, 31, 32, "b");
    l.ellipse(26, 20.6, 2.6, 2.6, "n").px(25, 19, "p").px(26, 19, "p").px(24, 20, "p");
  });
  p.rect(26, 20, 2, 2, "m").px(26, 21, "p");
});

face("musician_b", ["calm", "happy"], (p, mood) => {
  wall(p, "stuvv");
  part(p, "a", (l) => {
    l.ball(MID, 37, 14, 10, "ccdde");
    l.ellipse(MID, 33, 8, 6, "g").ellipse(MID, 28, 7, 3, "o");
  });
  part(p, "a", (l) => {
    l.ball(MID, 16.6, 11.4, 10.4, "bccdde");
    onto(l, (o) => o.ellipse(MID, 20, 9.4, 8.4, "o").ellipse(13, 18, 6, 5, "o").ellipse(20, 24, 5, 4, "n").ellipse(11, 24, 3, 2, "p"));
  });
  eyes(p, mood, { x: 7, y: 13, w: 5, h: 7, iris: "cd", fur: "o", line: "a", brow: null });
  part(p, "m", (l) => {
    if (mood === "happy") l.poly([[13, 22], [19, 22], [17, 27], [15, 27]], "e").poly([[14, 22], [18, 22], [17, 26], [15, 26]], "i");
    l.poly([[13, 22], [16, 18], [19, 22], [16, 25]], "p").poly([[16, 18], [19, 22], [16, 25]], "e").px(15, 20, "q").px(15, 21, "q");
  });
  blush(p, 6, 22, "l");
  part(p, "C", (l) => {
    l.poly([[23, 7], [25, 1], [29, -1], [30, 3], [27, 8]], "7").line(29, 1, 25, 7, "5"); // a feather
    l.ball(MID, 4, 11.6, 6.4, "DDEEFF");
    l.ellipse(MID, 8, 12.4, 1.8, "D").rect(5, 7, 20, 1, "p").rect(18, 7, 8, 1, "o");
  });
});
