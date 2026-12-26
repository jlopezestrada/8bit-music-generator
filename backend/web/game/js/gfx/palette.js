// The 62 colours of the game. Every pixel is the number of one of them, and pixel art is
// written with one character per colour. "." or a space is transparent (number 0).

const COLOURS = {
  // Cool greys, from ink to white
  0: "#0b0a14", 1: "#1b1928", 2: "#343148", 3: "#57546f", 4: "#837f98", 5: "#aeabbe", 6: "#d8d6df", 7: "#fbfaf5",
  // Sand
  8: "#c9a06a", 9: "#f0d59a",
  // Wood, fur and gold cloth
  a: "#2b1618", b: "#4a2822", c: "#73402c", d: "#a1623a", e: "#cc8f52", f: "#ebc07a", g: "#fbe6b0",
  // Reds
  h: "#4a0f26", i: "#8a1b34", j: "#cf2f3c", k: "#f05d4c", l: "#ff9b7d",
  // Orange to yellow
  m: "#8f3a12", n: "#d0641a", o: "#f49a24", p: "#ffcf3f", q: "#fff3a0",
  // Greens
  r: "#0e2a2a", s: "#17493a", t: "#26703f", u: "#439941", v: "#7cc245", w: "#bfe266",
  // Teals
  x: "#0b3350", y: "#125f7c", z: "#1f97a0", A: "#4fcfb8", B: "#b0f2d4",
  // Blues
  C: "#161c4d", D: "#243a8c", E: "#356bd0", F: "#5aa5f0", G: "#9fdcfb", H: "#dcf6ff",
  // Purples
  I: "#28123f", J: "#4d2272", K: "#7b3bab", L: "#b069dc", M: "#dfaaf3",
  // Pinks
  N: "#6f1a52", O: "#b82f74", P: "#ee6298", Q: "#ffb0c4",
  // Skin
  R: "#5b3230", S: "#95583f", T: "#d08a62", U: "#f3bd93", V: "#ffe2c6",
  // Dull greens, for swamps and ruins
  W: "#33361f", X: "#5c6130", Y: "#8f9247", Z: "#c3c072",
};

export const RAMPS = {
  grey: "01234567", sand: "cde89g", wood: "abcdefg", red: "hijkl", gold: "mnopq", green: "rstuvw",
  teal: "xyzAB", blue: "CDEFGH", purple: "IJKLM", pink: "NOPQ", skin: "RSTUV", olive: "WXYZ",
};

export const CHARS = Object.keys(COLOURS).sort((a, b) => order(a) - order(b));
function order(char) {
  return "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ".indexOf(char);
}

/** The number of each colour, by its character. */
export const C = { ".": 0, " ": 0 };
/** Red, green and blue of each number, from 0 to 255. */
export const RGB = [[0, 0, 0]];
CHARS.forEach((char, i) => {
  C[char] = i + 1;
  const hex = COLOURS[char];
  RGB.push([1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)));
});
export const COUNT = 64;
while (RGB.length < COUNT) RGB.push([255, 0, 255]);

/** One step darker and lighter for each colour, within its ramp. Shadows and glows use them. */
export const DARKER = new Uint8Array(COUNT);
export const LIGHTER = new Uint8Array(COUNT);
for (let i = 0; i < COUNT; i++) DARKER[i] = LIGHTER[i] = i;
const DARKEST = { h: "0", a: "0", m: "b", r: "0", x: "0", C: "0", I: "0", N: "I", R: "a", W: "1", c: "b" };
for (const ramp of Object.values(RAMPS)) {
  for (let i = 0; i < ramp.length; i++) {
    if (i > 0) DARKER[C[ramp[i]]] = C[ramp[i - 1]];
    if (i < ramp.length - 1) LIGHTER[C[ramp[i]]] = C[ramp[i + 1]];
  }
}
for (const [char, dark] of Object.entries(DARKEST)) DARKER[C[char]] = C[dark];
DARKER[C["8"]] = C.d;
DARKER[C["9"]] = C["8"];
for (const [char, light] of Object.entries({ q: "7", w: "q", B: "7", H: "7", M: "7", Q: "V", V: "7", g: "7", l: "Q", Z: "g" })) {
  LIGHTER[C[char]] = C[light];
}

/**
 * Make a table that swaps colours, to draw a sprite in other colours.
 * remap("uvw", "jkl") turns the greens into reds.
 */
export function remap(from, to) {
  const table = new Uint8Array(COUNT);
  for (let i = 0; i < COUNT; i++) table[i] = i;
  [...from].forEach((char, i) => { table[C[char]] = C[to[i] ?? to[to.length - 1]]; });
  return table;
}

/** A table that paints every colour the same, for flashes and silhouettes. */
export function solid(char) {
  return new Uint8Array(COUNT).fill(C[char]).fill(0, 0, 1);
}

export const WHITE_OUT = solid("7");

/** A table that paints everything in the tones of a ramp, from its darkest to its lightest. */
export function tones(ramp) {
  const table = new Uint8Array(COUNT);
  for (let i = 1; i < COUNT; i++) {
    const [r, g, b] = RGB[i];
    const light = (r * 0.3 + g * 0.59 + b * 0.11) / 256;
    table[i] = C[ramp[Math.floor(light ** 0.8 * ramp.length)]];
  }
  return table;
}
