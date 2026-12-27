// Prints what can be reached in the game, step by step. See solver.mjs.
//
//   node game/tools/solve.mjs [map] [--spot start] [--have fork,cymbal,hook] [--missed]
//
// --have is what the player has at the start: items of data/items.js and flags.

import { newState } from "../../web/game/js/core/state.js";
import { ITEMS } from "../../web/game/js/data/items.js";
import { give } from "../../web/game/js/world/progress.js";
import { Solver } from "./solver.mjs";

const args = process.argv.slice(2);
const option = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const map = args[0] && !args[0].startsWith("--") ? args[0] : null;

const state = newState();
const fake = { state, map: null, player: { heal() {} }, game: { event() {} }, audio: { voices() {} } };
for (const name of option("--have", map ? "fork" : "").split(",").filter(Boolean)) {
  if (ITEMS[name.split(":")[0]]) give(fake, name);
  else state.flags[name] = true;
}

const solver = new Solver({ state: structuredClone(state) });
// Without a map, it starts where a new game does.
const first = map ? { map, spot: "start" } : state.where;
solver.start(first.map, option("--spot", first.spot));
solver.run();
let step = 0;
for (const { step: now, map: place, room, x, y, what, from } of solver.found) {
  if (now !== step) console.log(`\nStep ${step = now}`);
  console.log(`  ${what}  (${from}, ${place}${room ? ` ${room}` : ""} ${Math.round(x)},${Math.round(y)})`);
}
console.log(`\nMaps: ${[...solver.places.keys()].join(", ")}`);
console.log(`Voices: ${solver.state.voices.join(", ") || "none"}. Tools: ${solver.state.tools.join(", ") || "none"}. Heart pieces: ${solver.found.filter(({ what }) => what === "heart_piece").length}. Crickets: ${solver.found.filter(({ what }) => what === "cricket").length}.`);
const missed = solver.missed();
if (missed.length) console.log(`\nNot reached:\n${missed.map(({ map: place, room, x, y, what }) => `  ${what}  (${place}${room ? ` ${room}` : ""} ${Math.round(x)},${Math.round(y)})`).join("\n")}`);
if (map) {
  const trap = Solver.keysTrap(map, option("--spot", "start"), state);
  if (trap) solver.problems.add(`Keys: ${trap}`);
}
if (solver.problems.size) {
  console.log(`\nProblems:\n${[...solver.problems].map((text) => `  ${text}`).join("\n")}`);
  process.exitCode = 1;
}
