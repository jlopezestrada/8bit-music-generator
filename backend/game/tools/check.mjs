// Looks for mistakes in the maps: things that do not exist, ways that lead nowhere, people inside
// walls, pictures that nobody has drawn...
//
//   node game/tools/check.mjs [map ...]     every map by default
//
// checkMap(id) gives the list of mistakes, for tests.

import { pathToFileURL } from "node:url";
import { startSim } from "./sim.mjs";
import { mapIds, loadMap, hasMap } from "../../web/game/js/world/map.js";
import { GROUNDS, OVERS, THEMES } from "../../web/game/js/world/tiles.js";
import { PROPS } from "../../web/game/js/world/props.js";
import { hasKind, missingKinds } from "../../web/game/js/entity/entity.js";
import { ITEMS } from "../../web/game/js/data/items.js";
import { PEOPLE } from "../../web/game/js/data/people.js";
import { TALKS } from "../../web/game/js/story/talks.js";
import { missingSprites } from "../../web/game/js/gfx/sprite.js";
import { missingAudio } from "../../web/game/js/core/sound.js";
import { SONGS } from "../../web/game/js/data/songs.js";
import { textWidth } from "../../web/game/js/gfx/font.js";

const FLOATING = new Set(["prop", "door", "warp", "doorway", "trigger", "platform", "falling", "decor", "sign", "torch", "jet", "gear", "ghost_wall", "story_gear"]);

export function checkMap(id) {
  const errors = [];
  const map = loadMap(id);
  const say = (object, text) => errors.push(`${id}${object?.room ? `, room ${object.room}` : ""}${object ? ` (${Math.round(object.x - (roomOf(object)?.x ?? 0))},${Math.round(object.y - (roomOf(object)?.y ?? 0))})` : ""}: ${text}`);
  const roomOf = (object) => map.rooms.find((room) => room.id === object.room);
  if (!THEMES[map.baseTheme]) say(null, `there is no theme called ${map.baseTheme}`);

  const blocked = new Uint8Array(map.w * map.h);
  for (const object of map.objects) {
    if (object.type !== "prop") continue;
    const prop = PROPS[object.prop];
    if (!prop) {
      say(object, `there is no prop called ${object.prop}`);
      continue;
    }
    for (let y = 0; y < prop.h; y++) for (let x = 0; x < prop.w; x++) if ((prop.solid?.[y]?.[x] ?? "#") === "#" && map.inside(object.x + x, object.y + y)) blocked[(object.y + y) * map.w + object.x + x] = 1;
  }
  const isWall = (x, y) => {
    x = Math.round(x);
    y = Math.round(y);
    return !map.inside(x, y) || blocked[y * map.w + x] || OVERS[map.over(x, y)].solid || GROUNDS[map.ground(x, y)].solid;
  };

  const seen = new Map();
  for (const object of map.objects) {
    const { type, item, talk, who, to, spot, run } = object;
    if (type === "prop") continue;
    if (!hasKind(type)) say(object, `there is no kind of thing called ${type}`);
    if (!map.inside(Math.round(object.x), Math.round(object.y))) say(object, `the ${type} is outside of the map`);
    for (const one of [item, ...(object.gives ?? []), ...(object.reward ?? [])].flat()) if (one && !ITEMS[one.split(":")[0]]) say(object, `there is no item called ${one}`);
    if (who && !PEOPLE[who]) say(object, `there is nobody called ${who} in data/people.js`);
    if (typeof talk === "string" && /^[\w:.-]+$/.test(talk) && !TALKS[talk]) say(object, `there is no conversation called ${talk}`);
    if (typeof run === "string" && !TALKS[run]) say(object, `there is no conversation called ${run}`);
    if (to) {
      if (!hasMap(to)) say(object, `it leads to the map ${to}, which does not exist`);
      else if (typeof (spot ?? "start") === "string" && !loadMap(to).spots[spot ?? "start"]) say(object, `it leads to the spot ${spot ?? "start"} of ${to}, which does not exist`);
    }
    if (!FLOATING.has(type) && isWall(object.x, object.y)) say(object, `the ${type}${who ? ` ${who}` : ""} is inside of something solid`);
    if (!FLOATING.has(type) && !object.when && !object.hidden) {
      const at = `${Math.round(object.x)},${Math.round(object.y)}`;
      if (seen.has(at)) say(object, `${type} and ${seen.get(at)} are on the same tile`);
      else seen.set(at, type);
    }
  }
  for (const [name, { x, y }] of Object.entries(map.spots)) if (isWall(x, y)) errors.push(`${id}: the spot ${name} (${x},${y}) is inside of something solid`);
  for (const room of map.rooms) {
    for (const rule of room.logic ?? []) {
      for (const signal of [rule.when].flat()) {
        const [kind, name] = signal.replace(/^!/, "").split(":");
        if (signal.includes("?") || kind === "clear" || kind === "map" || !["plate", "switch", "torch", "block", "open", "pot", "sunk"].includes(kind)) continue;
        if (!map.objects.some((object) => object.room === room.id && (object.id === name || object.signal === signal.replace(/^!/, "")))) errors.push(`${id}, room ${room.id}: its logic waits for ${signal}, and nothing there has that id`);
      }
    }
  }
  for (const song of [map.options.music, map.options.duskMusic, ...map.rooms.map((room) => room.music), ...map.regions.flatMap((region) => [region.music, region.duskMusic])]) {
    if (song && !(song in SONGS)) errors.push(`${id}: there is no song called ${song}`);
  }
  return errors;
}

/** Stand in every room, or in many places of a large map, and let some time pass. Returns errors and slow draws. */
export async function visitMap(id, { ticks = 90, state = {} } = {}) {
  const errors = [];
  const map = loadMap(id);
  const places = map.rooms.length
    ? map.rooms.map((room) => ({ name: `room ${room.id}`, x: room.x, y: room.y, w: room.w, h: room.h }))
    : grid(map);
  const sim = await startSim({ map: id, spot: Object.values(map.spots)[0] ?? { x: 1, y: 1 }, state: { life: 40, maxLife: 40, fork: 1, ...state } });
  sim.game.immortal = true;
  for (const place of places) {
    const spot = freeTile(map, place);
    if (!spot) continue;
    try {
      sim.world.scripts = [];
      sim.world.dialog = null;
      sim.world.load(id, spot);
      sim.wait(ticks);
      sim.draw();
    } catch (error) {
      errors.push(`${id}, ${place.name}: ${error.stack.split("\n").slice(0, 3).join(" | ")}`);
    }
  }
  return errors;
}

function grid(map) {
  const places = [];
  for (let y = 0; y < map.h; y += 10) for (let x = 0; x < map.w; x += 20) places.push({ name: `around ${x},${y}`, x, y, w: Math.min(20, map.w - x), h: Math.min(10, map.h - y) });
  return places;
}

function freeTile(map, { x, y, w, h }) {
  const cx = x + w / 2, cy = y + h / 2;
  let best = null, closest = Infinity;
  for (let ty = y; ty < y + h; ty++) {
    for (let tx = x; tx < x + w; tx++) {
      const ground = GROUNDS[map.ground(tx, ty)], over = OVERS[map.over(tx, ty)];
      const d = Math.hypot(tx - cx, ty - cy);
      if (over.solid || ground.solid || ground.deep || ground.fall || d >= closest) continue;
      closest = d;
      best = { x: tx, y: ty, dir: "down" };
    }
  }
  return best;
}

/** Texts of the maps that do not fit in a box of the dialogues. */
export function checkText(text) {
  return textWidth(text) > 284 * 4 ? `This text needs more than one box: ${text}` : null;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ids = process.argv.slice(2);
  let count = 0;
  for (const id of ids.length ? ids : mapIds()) {
    const errors = [...checkMap(id), ...(await visitMap(id))];
    count += errors.length;
    console.log(errors.length ? errors.join("\n") : `${id}: fine`);
  }
  if (missingKinds().length) console.log(`Kinds of thing that do not exist: ${missingKinds().join(", ")}`);
  if (missingSprites().length) console.log(`Pictures that do not exist: ${missingSprites().join(", ")}`);
  if (missingAudio().length) console.log(`Sounds that do not exist: ${missingAudio().join(", ")}`);
  process.exitCode = count ? 1 : 0;
}

