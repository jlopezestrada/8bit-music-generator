// What the player has and has done: conditions, things to receive, and money.

import { clamp } from "../core/const.js";
import { MAX_NOTES, TOOLS } from "../core/state.js";
import { ITEMS } from "../data/items.js";

/**
 * Whether a condition is true. Maps, quests and dialogues use them:
 *   "met_viola"       a flag is set ("!met_viola": it is not)
 *   "voice:bass"      a Voice is free. "voices:3": at least three are
 *   "tool:hook", "gear:lamp", "item:letter", "charm:moon", "melody:rain"
 *   "sky:night", "fork:2" (at least that level), "notes:50", "crickets:10"
 *   "signal:map:rain" a signal of the whole map is on
 *   ["a", "!b"]       all of them
 *   (world) => ...    anything else
 */
export function check(world, when) {
  if (when === undefined || when === null) return true;
  if (typeof when === "function") return Boolean(when(world));
  if (Array.isArray(when)) return when.every((one) => check(world, one));
  if (when.startsWith("!")) return !check(world, when.slice(1));
  const { state } = world;
  const colon = when.indexOf(":");
  const kind = colon > 0 ? when.slice(0, colon) : "flag", name = when.slice(colon + 1);
  switch (kind) {
    case "voice": return state.voices.includes(name);
    case "voices": return state.voices.length >= Number(name);
    case "tool": return state.tools.includes(name);
    case "gear": return Boolean(state.gear[name]);
    case "item": return (state.items[name] ?? 0) > 0;
    case "charm": return state.charms.includes(name);
    case "melody": return state.melodies.includes(name);
    case "sky": return state.sky === name;
    case "fork": return state.fork >= Number(name);
    case "notes": return state.notes >= Number(name);
    case "crickets": return (state.items.cricket ?? 0) >= Number(name);
    case "signal": return Boolean(world.signals?.get(name));
    default: return Boolean(state.flags[when]); // flags can have colons too, such as door:oak:a-b
  }
}

export function setFlag(world, name, value = true) {
  world.state.flags[name] = value;
  world.game.event("flag", { name, value });
}

/**
 * Give something to the player, without any show. See ITEMS in data/items.js.
 * Some have an amount, such as "notes:50", or belong to a dungeon, such as "key".
 */
export function give(world, id, count = 1) {
  const { state } = world;
  const [name, amount] = id.split(":");
  const item = ITEMS[name];
  if (!item) throw new Error(`There is no item called ${name}`);
  const n = amount ? Number(amount) || 1 : count;
  const dungeon = world.map?.options.dungeonId ?? world.map?.id;
  switch (item.kind) {
    case "notes": addNotes(world, n); break;
    case "drums": state.drums = Math.min(state.maxDrums, state.drums + n); break;
    case "tool":
      if (!state.tools.includes(name)) state.tools = TOOLS.filter((tool) => state.tools.includes(tool) || tool === name);
      if (name === "drum") state.drums = state.maxDrums;
      state.tool ??= name;
      if (item.equip !== false) state.tool = name;
      break;
    case "gear": state.gear[name] = true; break;
    case "key": state.keys[dungeon] = (state.keys[dungeon] ?? 0) + n; break;
    case "bosskey": (state.dungeon[dungeon] ??= {}).bossKey = true; break;
    case "map": (state.dungeon[dungeon] ??= {}).map = true; break;
    case "compass": (state.dungeon[dungeon] ??= {}).compass = true; break;
    case "piece":
      state.pieces += n;
      state.stats.pieces = (state.stats.pieces ?? 0) + n;
      while (state.pieces >= 4) {
        state.pieces -= 4;
        addHeart(world);
      }
      break;
    case "heart": addHeart(world); break;
    case "voice": if (!state.voices.includes(item.voice)) state.voices.push(item.voice); world.audio.voices(state.voices); break;
    case "melody": if (!state.melodies.includes(item.melody)) state.melodies.push(item.melody); break;
    case "charm": if (!state.charms.includes(item.charm)) state.charms.push(item.charm); break;
    case "slot": state.charmSlots = Math.min(4, state.charmSlots + 1); break;
    case "record": if (!state.records.includes(amount ?? item.record)) state.records.push(amount ?? item.record); break;
    case "fork": state.fork = Math.max(state.fork, item.level); break;
    case "scarf": state.scarf = Math.max(state.scarf, item.level); break;
    case "bag": state.maxDrums += 10; state.drums = state.maxDrums; break;
    case "life": world.player.heal(n * 2); break;
    default: state.items[name] = (state.items[name] ?? 0) + n;
  }
  world.game.event("give", { id: name, count: n });
}

/** Take things away. Returns false, and takes nothing, if there are not enough. */
export function take(world, id, count = 1) {
  const { items } = world.state;
  if ((items[id] ?? 0) < count) return false;
  items[id] -= count;
  if (!items[id]) delete items[id];
  return true;
}

export function addNotes(world, count) {
  const { state } = world;
  state.notes = clamp(state.notes + count, 0, MAX_NOTES);
  if (count > 0) state.stats.earned = (state.stats.earned ?? 0) + count;
}

/** Spend notes. Returns false, and spends nothing, if there are not enough. */
export function pay(world, price) {
  if (world.state.notes < price) return false;
  addNotes(world, -price);
  return true;
}

function addHeart(world) {
  const { state } = world;
  state.maxLife = Math.min(40, state.maxLife + 2);
  state.life = state.maxLife;
}

const SQUARE = 10; // tiles of each square of the world map

/** Mark the square of the world where the player is as seen. */
export function explore(world) {
  const seen = (world.state.visited.squares ??= {});
  const at = `${Math.floor(world.player.tx / SQUARE)},${Math.floor(world.player.ty / SQUARE)}`;
  if (world.map.id === "world" && !seen[at]) seen[at] = 1;
}

export { SQUARE };
