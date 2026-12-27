// Draws a sheet with the frames of some sprites, to look at them.
//
//   node game/tools/sheet.mjs mumble chip --scale 6 --out sheet.png
//   node game/tools/sheet.mjs --file enemies-meadows --bg snow
import { parseArgs } from "node:util";
import { Screen } from "../../web/game/js/gfx/screen.js";
import { spriteNames, getSprite, getFrame } from "../../web/game/js/gfx/sprite.js";
import { textWidth } from "../../web/game/js/gfx/font.js";
import { saveScreen } from "./png.mjs";

const BACKGROUNDS = { grass: ["u", "v"], sand: ["9", "f"], snow: ["6", "H"], dark: ["1", "2"], stone: ["3", "4"], black: ["0", "0"], white: ["7", "7"] };

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    file: { type: "string", multiple: true, default: [] },
    out: { type: "string", default: "sheet.png" },
    scale: { type: "string", default: "4" },
    bg: { type: "string", default: "grass" },
    width: { type: "string", default: "320" },
  },
});

let names = positionals;
for (const file of values.file) {
  const before = new Set(spriteNames());
  await import(`../../web/game/js/sprites/${file}.js`);
  names = [...names, ...spriteNames().filter((name) => !before.has(name))];
}
if (positionals.length || !values.file.length) await import("../../web/game/js/game.js"); // all of them, also those of regions and guardians
if (!names.length) names = spriteNames();

const width = Number(values.width);
const cells = [];
let x = 4, y = 4, row = 0;
for (const name of names) {
  const frames = Object.keys(getSprite(name).frames);
  cells.push({ label: name, x: (x = 4), y: (y += row ? row + 6 : 0) });
  y += 11;
  row = 0;
  for (const frame of frames) {
    const image = getFrame(name, frame);
    const w = Math.max(image.w, textWidth(frame));
    if (x + w + 4 > width) {
      x = 4;
      y += row + 4;
      row = 0;
    }
    cells.push({ image, frame, x, y });
    x += w + 6;
    row = Math.max(row, image.h + 11);
  }
}
const screen = new Screen(width, y + row + 6);
const [a, b] = BACKGROUNDS[values.bg] ?? BACKGROUNDS.grass;
for (let j = 0; j < screen.h; j += 8) for (let i = 0; i < width; i += 8) screen.rect(i, j, 8, 8, (i + j) & 8 ? a : b);
for (const cell of cells) {
  if (cell.label) {
    screen.rect(0, cell.y - 1, width, 10, "0");
    screen.text(cell.label, cell.x, cell.y, "p");
  } else {
    screen.image(cell.image, cell.x, cell.y);
    screen.text(cell.frame, cell.x, cell.y + cell.image.h + 2, "7", { shadow: "0" });
  }
}
saveScreen(values.out, screen, Number(values.scale));
console.log(`${values.out}: ${names.length} sprites, ${width * values.scale} x ${screen.h * values.scale}`);
