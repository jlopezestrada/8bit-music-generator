// The enemies of Prelude Meadows, and what they throw: mumble, hushbee, restling, muffle.

import { defineSprite, defineRecolour } from "../gfx/sprite.js";

/** A dome of jelly that stands on a row, brighter at its foot where the light falls through. */
function jelly(p, cx, base, rx, height, ramp) {
  for (let y = Math.ceil(base - height); y <= base; y++) {
    const t = (base - y) / height;
    const half = t < 0.35 ? rx * (t < 0.08 ? 0.92 : 1) : rx * Math.sqrt(Math.max(0, 1 - ((t - 0.35) / 0.65) ** 2));
    for (let x = Math.ceil(cx - half); x <= cx + half; x++) {
      const nx = (x - cx) / rx;
      let light = 0.45 - nx * 0.26 + (t - 0.4) * 0.66;
      if (t < 0.45 && t > 0.09) light = Math.max(light, 0.62 - Math.hypot(nx - 0.2, (t - 0.2) * 1.8) * 0.72);
      p.px(x, y, ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(light * ramp.length)))]);
    }
  }
  return p;
}

const JELLY = "DEFG";

// Eyes of a mumble. x and y are the left top corner of three columns.
const EYES = {
  sleepy: (p, x, y) => p.rect(x, y, 3, 1, "C").rect(x, y + 1, 3, 1, "7").px(x + 1, y + 1, "0").px(x + 1, y + 2, "0").px(x, y + 2, "7").px(x + 2, y + 2, "7"),
  open: (p, x, y) => p.rect(x, y - 1, 3, 4, "7").rect(x + 1, y, 1, 2, "0"),
  shut: (p, x, y) => p.rect(x, y + 1, 3, 1, "0").px(x + 1, y + 2, "0"),
  tight: (p, x, y, side) => p.px(x + (side ? 2 : 0), y, "0").px(x + 1, y, "0").px(x + (side ? 0 : 2), y + 1, "0").px(x + 1, y + 1, "0").px(x + (side ? 2 : 0), y + 2, "0").px(x + 1, y + 2, "0"),
  dizzy: (p, x, y) => p.px(x, y, "0").px(x + 2, y, "0").px(x + 1, y + 1, "0").px(x, y + 2, "0").px(x + 2, y + 2, "0"),
};

function mumbleFace(p, x, y, eyes, mouth, wide = 4) {
  EYES[eyes](p, x - wide, y, false);
  EYES[eyes](p, x + wide - 2, y, true);
  const my = y + 4;
  if (mouth === "zig") p.px(x - 1, my, "0").px(x, my + 1, "0").px(x + 1, my, "0").px(x - 2, my + 1, "0");
  if (mouth === "zag") p.px(x - 1, my + 1, "0").px(x, my, "0").px(x + 1, my + 1, "0").px(x - 2, my, "0");
  if (mouth === "open") p.rect(x - 1, my - 1, 3, 3, "0").px(x, my + 1, "P");
  if (mouth === "flat") p.rect(x - 1, my, 3, 1, "0");
}

function mumble(cx, base, rx, height, eyes, mouth, { curl = 0, face = 0, at = 0.55 } = {}) {
  return (p) => {
    jelly(p, cx, base, rx, height, JELLY);
    const top = Math.ceil(base - height);
    p.px(cx + 0.5 + curl, top - 1, "F").px(cx + 1.5 + curl, top - 1, "E").px(cx + 1.5 + curl, top - 2, "F");
    p.px(cx - rx * 0.5, top + 2, "7").px(cx - rx * 0.5 - 1, top + 3, "7").px(cx - rx * 0.5, top + 3, "H");
    mumbleFace(p, Math.round(cx + face), Math.round(base - height * at), eyes, mouth);
    p.outline("C");
  };
}

defineSprite("mumble", {
  size: [18, 18],
  frames: {
    idle0: mumble(8.5, 16, 6.5, 10, "sleepy", "zig", { face: -1 }),
    idle1: mumble(8.5, 16, 7, 9, "sleepy", "zag", { face: -1, curl: 1 }),
    blink: mumble(8.5, 16, 7, 9, "shut", "zig", { face: -1, curl: 1 }),
    ready0: mumble(8.5, 16, 7.5, 7, "tight", "flat", { face: -1, at: 0.72 }),
    ready1: mumble(8.5, 16, 7.5, 6, "tight", "flat", { face: -1, at: 0.78 }),
    jump0: mumble(8.5, 16, 5.4, 13, "open", "open", { face: -1, curl: 1, at: 0.6 }),
    jump1: mumble(8.5, 15, 6.4, 11, "open", "open", { face: -1, at: 0.6 }),
    dizzy: mumble(8.5, 16, 7, 9, "dizzy", "zag", { face: -1 }),
    sleep: mumble(8.5, 16, 7.5, 8, "shut", "flat", { face: -1, at: 0.6 }),
  },
  anims: {
    idle: { frames: ["idle0", "idle1", "idle0", "idle1", "idle0", "blink"], rate: 14 },
    move: { frames: ["idle0", "idle1"], rate: 10 },
    ready: { frames: ["ready0", "ready1"], rate: 4 },
    jump: { frames: ["jump0", "jump0", "jump1"], rate: 9, loop: false },
  },
});
defineRecolour("mumble_tough", "mumble", "CDEFGH", "INOPQQ");

// Two mumbles that got stuck in each other. One of them sleeps through everything.
function mumbleBig(rx, height, left, right, mouths, { base = 26, at = 0.62, lean = 0 } = {}) {
  return (p) => {
    jelly(p, 14.5 + lean, base, rx, height, JELLY);
    const top = Math.ceil(base - height);
    // A notch at the top shows where one ends and the other begins.
    for (let i = 0; i < 4; i++) p.px(14.5 + lean, top + 1 + i, "E").px(15.5 + lean, top + 1 + i, "D");
    p.px(14 + lean, top, ".").px(15 + lean, top, ".").px(16 + lean, top, ".");
    p.px(9 + lean, top, "F").px(10 + lean, top, "E").px(10 + lean, top - 1, "F");
    p.px(20 + lean, top, "E").px(21 + lean, top, "E").px(21 + lean, top - 1, "F");
    p.rect(14 - rx * 0.62, top + 3, 2, 1, "7").rect(13 - rx * 0.62, top + 4, 2, 2, "7").px(13 - rx * 0.62, top + 7, "H");
    const y = Math.round(base - height * at);
    mumbleFace(p, 8 + lean, y, left, mouths[0], 4);
    mumbleFace(p, 20 + lean, y + 1, right, mouths[1], 4);
    p.outline("C");
  };
}

defineSprite("mumble_big", {
  size: [30, 28],
  frames: {
    idle0: mumbleBig(12.5, 17, "sleepy", "shut", ["zig", "flat"]),
    idle1: mumbleBig(13, 16, "sleepy", "shut", ["zag", "open"]),
    ready0: mumbleBig(13.5, 13, "tight", "shut", ["flat", "flat"], { at: 0.72 }),
    ready1: mumbleBig(13.5, 12, "tight", "shut", ["flat", "flat"], { at: 0.76 }),
    jump0: mumbleBig(10.5, 22, "open", "shut", ["open", "flat"]),
    jump1: mumbleBig(12, 19, "open", "sleepy", ["open", "zig"], { base: 25 }),
    dizzy: mumbleBig(13, 16, "dizzy", "shut", ["zag", "flat"]),
    sleep: mumbleBig(13.5, 14, "shut", "shut", ["flat", "flat"]),
  },
  anims: {
    idle: { frames: ["idle0", "idle1"], rate: 18 },
    move: { frames: ["idle0", "idle1"], rate: 12 },
    ready: { frames: ["ready0", "ready1"], rate: 4 },
    jump: { frames: ["jump0", "jump0", "jump1"], rate: 10, loop: false },
  },
});
defineRecolour("mumble_big_tough", "mumble_big", "CDEFGH", "INOPQQ");

defineSprite("mumble_drop", {
  size: [8, 8],
  frames: {
    a: (p) => p.ball(3.5, 4, 2, 2, "OPQ").px(2, 3, "7").outline("N"),
    b: (p) => p.ball(3.5, 4, 2.4, 1.6, "OPQ").px(2, 3, "7").outline("N"),
  },
  anims: { fly: { frames: ["a", "b"], rate: 5 } },
});

// A bumblebee with a plaster on its mouth. It turns around to sting.
function bee({ wing = 0, eye = "sleepy", back = false, tilt = 0, y = 0, wiggle = 0 } = {}) {
  return (p) => {
    const cy = 12 + y, cx = 10.5 + wiggle;
    const x = (dx) => (back ? cx - dx : cx + dx); // dx < 0 is the side of the face
    // Wings
    if (wing === 0) p.ball(x(0), cy - 7, 2.4, 3.6, "FGH7").ball(x(3.6), cy - 6.4, 2, 3, "FGH");
    else if (wing === 1) p.ball(x(1), cy - 5, 4.4, 1.7, "FGH7").ball(x(5), cy - 4.4, 3, 1.4, "FGH");
    // Body with its stripes, from a round face to the sting
    p.ball(x(0), cy, 6.4, 5, "mnopq");
    for (let py = 0; py < p.h; py++) {
      for (let px = 0; px < p.w; px++) {
        const u = (back ? cx - px : px - cx) + Math.abs(py - cy) * 0.12;
        const inside = ((px - x(0)) / 6.4) ** 2 + ((py - cy) / 5) ** 2 <= 1;
        if (inside && ((u >= 0 && u < 2) || (u >= 4 && u < 5.6))) p.px(px, py, py < cy - 1 ? "c" : "b");
      }
    }
    if (wing === 2) p.ball(x(3.4), cy - 2.6, 3.4, 2, "FGH7");
    p.px(x(7), cy + tilt, "5").px(x(8), cy + tilt, "7");
    if (back) p.px(x(7), cy + 1 + tilt, "5").px(x(7), cy - 1 + tilt, "5").px(x(9), cy + tilt, "7");
    // Feet
    p.px(x(-2), cy + 5, "b").px(x(1), cy + 5, "b").px(x(3), cy + 5, "b");
    // Face
    const e = Math.round(x(-3.4));
    if (eye === "sleepy") p.rect(e - 1, cy - 2, 3, 1, "m").rect(e - 1, cy - 1, 3, 2, "7").rect(e, cy - 1, 1, 2, "0");
    if (eye === "angry") p.rect(e - 1, cy - 2, 3, 3, "7").rect(e, cy - 1, 1, 2, "0").rect(e - 1, cy - 3, 3, 1, "b").px(back ? e - 1 : e + 1, cy - 2, "b");
    if (eye === "shut") p.rect(e - 1, cy, 3, 1, "b").px(e - 1, cy - 1, "b").px(e + 1, cy - 1, "b");
    if (eye === "dizzy") p.px(e - 1, cy - 2, "b").px(e + 1, cy - 2, "b").px(e, cy - 1, "b").px(e - 1, cy, "b").px(e + 1, cy, "b");
    const m = Math.round(x(-3.6));
    p.px(m - 1, cy + 1, "7").px(m + 1, cy + 1, "7").px(m, cy + 2, "7").px(m - 1, cy + 3, "7").px(m + 1, cy + 3, "7");
    p.outline("a");
    // Feelers
    const f = Math.round(x(-3)), way = back ? 1 : -1;
    p.line(f, cy - 5, f + way * 2, cy - 7, "a").px(f + way * 3, cy - 7, "a").line(f + way * 2, cy - 4, f + way * 4, cy - 5, "a").px(f + way * 5, cy - 5, "a");
  };
}

defineSprite("hushbee", {
  size: [22, 20],
  frames: {
    fly0: bee({ wing: 0 }),
    fly1: bee({ wing: 1 }),
    ready0: bee({ wing: 0, back: true, eye: "angry", wiggle: -1 }),
    ready1: bee({ wing: 1, back: true, eye: "angry", wiggle: 1, tilt: 1 }),
    dive0: bee({ wing: 0, back: true, eye: "shut", y: 1 }),
    dive1: bee({ wing: 1, back: true, eye: "shut", y: 1 }),
    tired0: bee({ wing: 2, eye: "shut", y: 2 }),
    tired1: bee({ wing: 2, eye: "shut", y: 1 }),
    dizzy: bee({ wing: 2, eye: "dizzy", y: 2 }),
  },
  anims: {
    idle: { frames: ["fly0", "fly1"], rate: 3 },
    move: { frames: ["fly0", "fly1"], rate: 3 },
    ready: { frames: ["ready0", "ready1"], rate: 4 },
    dive: { frames: ["dive0", "dive1"], rate: 2 },
    tired: { frames: ["tired0", "tired1"], rate: 14 },
    sleep: { frames: ["tired0", "tired1"], rate: 24 },
  },
});
defineRecolour("hushbee_tough", "hushbee", "mnopq", "hijkl");

// A rest that nobody plays: the sign for a silent beat, with eyes.
function restling({ sway = 0, eyes = "open", swell = 0, thin = false } = {}) {
  return (p) => {
    const s = sway;
    const path = [
      [4 + s, 1, 0.8], [7 + s * 0.6, 3.4, 1.8], [10, 6.6, 3.4 + swell], [10.6, 9, 3 + swell], [6.8, 12.6, 2.4 + swell * 0.6],
      [6 - s * 0.3, 13.6, 1.9], [11.6 - s * 0.6, 17.6, 1.6], [12.4 - s, 18.6, 1.2], [7.4 - s, 17.8, 1.7], [5 - s, 19, 1.4], [6 - s, 21, 0.9], [8.4 - s, 22, 0.5],
    ];
    const stamp = (dx, dy, less, colour) => {
      for (let i = 0; i < path.length - 1; i++) {
        const [a, b] = [path[i], path[i + 1]];
        for (let t = 0; t <= 1; t += 0.12) {
          const r = a[2] + (b[2] - a[2]) * t - less;
          if (r > 0) p.ellipse(a[0] + (b[0] - a[0]) * t + dx, a[1] + (b[1] - a[1]) * t + dy, r, r, colour);
        }
      }
    };
    stamp(0, 0, 0, thin ? "K" : "J");
    stamp(-0.4, -0.4, 0.7, thin ? "L" : "K");
    stamp(-0.9, -1.1, 1.7, thin ? "M" : "L");
    const ex = 7, ey = 6;
    if (eyes === "open") p.rect(ex, ey, 2, 3, "q").rect(ex + 4, ey, 2, 3, "q").px(ex, ey + 2, "0").px(ex + 4, ey + 2, "0").px(ex, ey + 1, "0").px(ex + 4, ey + 1, "0");
    if (eyes === "wide") p.rect(ex - 1, ey - 1, 3, 4, "7").rect(ex + 4, ey - 1, 3, 4, "7").rect(ex, ey, 1, 2, "0").rect(ex + 5, ey, 1, 2, "0").rect(ex + 2, ey + 4, 2, 1, "0");
    if (eyes === "shut") p.rect(ex, ey + 1, 2, 1, "I").rect(ex + 4, ey + 1, 2, 1, "I").px(ex + 2, ey + 3, "I").px(ex + 3, ey + 3, "I");
    if (eyes === "dizzy") for (const at of [ex - 1, ex + 4]) p.px(at, ey, "q").px(at + 2, ey, "q").px(at + 1, ey + 1, "q").px(at, ey + 2, "q").px(at + 2, ey + 2, "q");
    p.outline("I");
  };
}

defineSprite("restling", {
  size: [18, 24],
  frames: {
    idle0: restling({ sway: 0 }),
    idle1: restling({ sway: 1 }),
    idle2: restling({ sway: -1 }),
    ready0: restling({ eyes: "wide", swell: 0.4 }),
    ready1: restling({ eyes: "wide", swell: 1, sway: 0.6 }),
    hush: restling({ eyes: "shut", swell: 1.2 }),
    tired0: restling({ eyes: "shut", thin: true, sway: 0 }),
    tired1: restling({ eyes: "shut", thin: true, sway: 1 }),
    dizzy: restling({ eyes: "dizzy" }),
  },
  anims: {
    idle: { frames: ["idle0", "idle1", "idle0", "idle2"], rate: 14 },
    move: { frames: ["idle0", "idle1", "idle0", "idle2"], rate: 8 },
    ready: { frames: ["ready0", "ready1"], rate: 5 },
    tired: { frames: ["tired0", "tired1"], rate: 16 },
    sleep: { frames: ["tired0", "tired1"], rate: 24 },
  },
});
defineRecolour("restling_tough", "restling", "JKLM", "ijkl");

// A chubby marmot that holds its huge earmuffs in front of its face, so that it hears nothing.
const pad = (p, x, y, rx = 4, ry = 4.4) => {
  p.ellipse(x, y, rx + 1, ry + 1, "N").ball(x, y, rx, ry, "OPPQ").ellipse(x, y + 0.4, rx * 0.4, ry * 0.4, "O").px(x - rx * 0.5, y - ry * 0.55, "7");
};

function muffle(side, { pads = "guard", step = 0, eyes = "grumpy", y = 0 } = {}) {
  return (p) => {
    const cy = 13 + y;
    const feet = (left, right) => p.rect(left, 20 - (step === 1 ? 1 : 0), 4, 2, "c").rect(right, 20 - (step === 2 ? 1 : 0), 4, 2, "c");
    const ear = (x) => p.ball(x, cy - 7, 2, 2, "cde").px(x, cy - 7, "P");
    if (side === "down") {
      feet(7, 14);
      ear(6);
      ear(18);
      p.ball(12, cy, 8.4, 7.4, "bcdee").ellipse(12, cy + 3, 5, 4, "f").ellipse(11.5, cy + 2.4, 3.6, 3, "g");
      face(p, 12, cy - 3, eyes);
    } else if (side === "left") {
      feet(8, 15);
      p.ball(20.5, cy + 2, 2.6, 2.6, "efg7");
      p.ball(13, cy, 7.6, 7.4, "bcdee").ellipse(9, cy + 3, 3.4, 3.6, "f");
      p.ball(15, cy - 7, 2.2, 2, "cde").px(15, cy - 7, "P");
      sideFace(p, 10, cy - 4, eyes);
    } else {
      feet(7, 14);
      ear(6);
      ear(18);
      p.ball(12, cy, 8.4, 7.4, "bcdde");
      p.ball(12, cy + 3.5, 3.4, 3.2, "efg7");
    }
    p.outline("a");
    if (pads === "none") return;
    const band = (points) => points.forEach(([x0, y0, x1, y1]) => p.line(x0, y0, x1, y1, "N").line(x0, y0 - 1, x1, y1 - 1, "P"));
    if (side === "down") {
      const [dx, dy] = { guard: [5.2, 3], open: [9.6, -2], clap: [3, 2], low: [7, 6] }[pads];
      if (pads !== "low") band([[12 - 7.5, cy - 5, 9, cy - 8], [9, cy - 8, 15, cy - 8], [15, cy - 8, 19.5, cy - 5], [4.5, cy - 5, 12 - dx, cy + dy - 3], [19.5, cy - 5, 12 + dx, cy + dy - 3]]);
      const small = pads === "guard" || pads === "clap" ? 0 : -0.6;
      pad(p, 12 - dx, cy + dy, 3.6 + small, 4.2 + small);
      pad(p, 12 + dx, cy + dy, 3.6 + small, 4.2 + small);
    } else if (side === "left") {
      const at = { guard: [4.4, 3], open: [6, -7], clap: [2.8, 2], low: [6, 6] }[pads];
      if (pads !== "low") band([[16, cy - 6, 11, cy - 8], [11, cy - 8, at[0], cy + at[1] - 3]]);
      pad(p, at[0] + 1.6, cy + at[1] - 0.6, 2.6, 4.2);
      pad(p, at[0], cy + at[1], 2.8, 4.6);
    } else {
      const dx = { guard: 9, open: 10, clap: 8, low: 8.6 }[pads], dy = { guard: 2, open: -4, clap: 1, low: 6 }[pads];
      band([[4.5, cy - 5, 9, cy - 8], [9, cy - 8, 15, cy - 8], [15, cy - 8, 19.5, cy - 5]]);
      for (const sign of [-1, 1]) p.ellipse(12 + dx * sign, cy + dy, 2, 3.4, "N").ellipse(12 + dx * sign, cy + dy, 1, 2.4, "O");
    }
  };
}

function face(p, x, y, eyes) {
  for (const sign of [-1, 1]) {
    const ex = x + sign * 3;
    if (eyes === "grumpy") p.rect(ex - 1, y, 2, 2, "0").px(ex - 1, y, "7").rect(ex - (sign < 0 ? 2 : 1), y - 2, 3, 1, "b").px(ex - sign, y - 1, "b");
    if (eyes === "tight") p.px(ex - sign, y, "0").px(ex, y + 1, "0").px(ex + sign, y, "0").px(ex + sign, y + 2, "0").px(ex - sign, y + 1, "0");
    if (eyes === "dizzy") p.px(ex - 1, y - 1, "0").px(ex + 1, y - 1, "0").px(ex, y, "0").px(ex - 1, y + 1, "0").px(ex + 1, y + 1, "0");
    if (eyes === "shut") p.rect(ex - 1, y + 1, 3, 1, "0");
  }
  p.rect(x - 1, y + 2, 2, 1, "a").rect(x - 1, y + 4, 2, 2, "7").px(x, y + 4, "6");
}

function sideFace(p, x, y, eyes) {
  if (eyes === "grumpy") p.rect(x, y, 2, 2, "0").px(x, y, "7").rect(x - 1, y - 2, 3, 1, "b").px(x - 1, y - 1, "b");
  if (eyes === "tight") p.px(x - 1, y - 1, "0").px(x, y, "0").px(x - 1, y + 1, "0");
  if (eyes === "dizzy") p.px(x - 1, y - 1, "0").px(x + 1, y - 1, "0").px(x, y, "0").px(x - 1, y + 1, "0").px(x + 1, y + 1, "0");
  if (eyes === "shut") p.rect(x - 1, y + 1, 3, 1, "0");
  p.px(x - 5, y + 2, "a").px(x - 4, y + 2, "a").px(x - 3, y + 4, "7");
}

const muffleFrames = {};
const muffleAnims = {};
const POSES = {
  move: [{ step: 1 }, { step: 0 }, { step: 2 }, { step: 0 }],
  idle: [{}, { y: 1 }],
  ready: [{ pads: "open", eyes: "tight" }, { pads: "open", eyes: "tight", y: 1 }],
  clap: [{ pads: "clap", eyes: "shut" }],
  tired: [{ pads: "low", eyes: "shut" }, { pads: "low", eyes: "shut", y: 1 }],
  sleep: [{ pads: "low", eyes: "shut" }, { pads: "low", eyes: "shut", y: 1 }],
  dizzy: [{ pads: "low", eyes: "dizzy" }],
  bare: [{ pads: "none", step: 1, eyes: "tight" }, { pads: "none", eyes: "tight" }, { pads: "none", step: 2, eyes: "tight" }, { pads: "none", eyes: "tight" }],
};
for (const [pose, list] of Object.entries(POSES)) {
  for (const side of ["down", "left", "up"]) {
    const names = list.map((options, i) => {
      const name = `${pose}${i}_${side}`;
      muffleFrames[name] = muffle(side, options);
      return name;
    });
    const rate = { idle: 20, ready: 4, tired: 16, sleep: 26, bare: 5 }[pose] ?? 8;
    muffleAnims[`${pose}_${side}`] = { frames: names, rate };
    if (side !== "left") continue;
    for (const name of names) muffleFrames[name.replace("left", "right")] = { flip: name };
    muffleAnims[`${pose}_right`] = { frames: names.map((name) => name.replace("left", "right")), rate };
  }
}
defineSprite("muffle", { size: [25, 23], frames: muffleFrames, anims: muffleAnims });
defineRecolour("muffle_tough", "muffle", "bcdefgNOPQ", "012345CDEF");

// The soft bang of two earmuffs, which rolls over the grass.
defineSprite("muffle_puff", {
  size: [20, 16],
  frames: Object.fromEntries([0, 1].map((i) => [`fly${i}`, (p) => {
    const r = 5 + i;
    p.ball(6, 9, r - 1, r - 1.6, "PQV7").ball(13, 9, r - 1, r - 1.6, "PQV7").ball(9.5, 6.6 - i * 0.4, r - 0.6, r - 1.4, "PQV7");
    p.px(7, 8, "O").px(11, 8, "O").rect(8, 10, 3, 1, "O").outline("O");
  }])),
  anims: { fly: { frames: ["fly0", "fly1"], rate: 6 } },
});
