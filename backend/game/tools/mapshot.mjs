// Draws a map, or a part of it, to look at it.
//
//   node game/tools/mapshot.mjs oak --out oak.png                      # a whole dungeon
//   node game/tools/mapshot.mjs world --rect 80,96,40,20 --scale 3     # left, top, width and height in tiles
//   node game/tools/mapshot.mjs oak --room hub --grid                  # one room, with the names of its things
//   node game/tools/mapshot.mjs test --file /path/to/test-map.mjs      # a map that is not in the game yet
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import { TILE } from "../../web/game/js/core/const.js";
import { Screen } from "../../web/game/js/gfx/screen.js";
import { getFrame } from "../../web/game/js/gfx/sprite.js";
import { loadMap } from "../../web/game/js/world/map.js";
import { drawGround } from "../../web/game/js/gfx/terrain.js";
import { tallTile } from "../../web/game/js/gfx/tall.js";
import { PROPS } from "../../web/game/js/world/props.js";
import { saveScreen } from "./png.mjs";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    file: { type: "string" },
    rect: { type: "string" },
    room: { type: "string" },
    out: { type: "string", default: "map.png" },
    scale: { type: "string", default: "1" },
    grid: { type: "boolean", default: false }, // lines every 10 tiles, with their numbers
    tick: { type: "string", default: "0" },
  },
});
if (values.file) await import(pathToFileURL(values.file));
else await import("../../web/game/js/game.js"); // everything, also the sprites of each region

const map = loadMap(positionals[0] ?? "world");
const room = values.room ? map.rooms.find(({ id }) => id === values.room) : null;
if (values.room && !room) throw new Error(`The map has no room called ${values.room}: ${map.rooms.map(({ id }) => id).join(", ")}`);
const [x, y, w, h] = room ? [room.x, room.y, room.w, room.h] : values.rect ? values.rect.split(",").map(Number) : [0, 0, map.w, map.h];
const screen = new Screen(w * TILE, h * TILE);
screen.ox = -x * TILE;
screen.oy = -y * TILE;
const tick = Number(values.tick);
drawGround(screen, map, x, y, x + w - 1, y + h - 1, tick);

const standing = [];
for (let ty = y; ty < y + h + 3; ty++) {
  for (let tx = x - 2; tx < x + w + 2; tx++) {
    if (!map.inside(tx, ty)) continue;
    const tall = tallTile(map, tx, ty, tick);
    if (tall) standing.push({ sort: (ty + 1) * TILE, draw: () => screen.image(tall.image, tx * TILE + tall.dx, ty * TILE + tall.dy) });
  }
}
for (const object of map.objects) {
  if (object.type === "prop") {
    const prop = PROPS[object.prop];
    if (!prop) throw new Error(`There is no prop called ${object.prop}`);
    const image = getFrame(prop.sprite ?? object.prop);
    const left = (object.x + prop.w / 2) * TILE - image.w / 2, bottom = (object.y + prop.h) * TILE;
    standing.push({ sort: bottom, draw: () => screen.image(image, left, bottom - image.h) });
  } else if (values.grid) {
    standing.push({ sort: 1e9, draw: () => { screen.frame(object.x * TILE, object.y * TILE, TILE, TILE, "k"); screen.text(object.type, object.x * TILE + 1, object.y * TILE + 4, "7", { shadow: "0" }); } });
  }
}
standing.sort((a, b) => a.sort - b.sort).forEach((item) => item.draw());
if (values.grid) {
  for (let gx = Math.ceil(x / 10) * 10; gx < x + w; gx += 10) {
    screen.rect(gx * TILE, y * TILE, 1, h * TILE, "k");
    screen.text(String(gx), gx * TILE + 2, y * TILE + 2, "q", { shadow: "0" });
  }
  for (let gy = Math.ceil(y / 10) * 10; gy < y + h; gy += 10) {
    screen.rect(x * TILE, gy * TILE, w * TILE, 1, "k");
    screen.text(String(gy), x * TILE + 2, gy * TILE + 2, "q", { shadow: "0" });
  }
}
saveScreen(values.out, screen, Number(values.scale));
console.log(`${values.out}: ${w} x ${h} tiles, ${screen.w * values.scale} x ${screen.h * values.scale} pixels`);
