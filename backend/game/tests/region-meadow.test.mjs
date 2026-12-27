// Plays Prelude Meadows: what can be reached and when, the roads, every quest and every house.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { startSim } from "../tools/sim.mjs";
import { Solver } from "../tools/solver.mjs";
import { checkMap } from "../tools/check.mjs";
import { newState } from "../../web/game/js/core/state.js";
import { loadMap, mapIds } from "../../web/game/js/world/map.js";
import { V } from "../../web/game/js/world/tiles.js";
import { ITEMS } from "../../web/game/js/data/items.js";
import { give } from "../../web/game/js/world/progress.js";
import { Scene, addScene, sceneClass } from "../../web/game/js/scenes/scene.js";
import { TALKS } from "../../web/game/js/story/talks.js";
import { QUESTS } from "../../web/game/js/story/quests.js";

const HOUSES = ["meadow_viola", "meadow_mayor", "meadow_shop", "meadow_farm", "meadow_cottage", "meadow_house", "meadow_barn", "meadow_burrow", "meadow_falls", "meadow_mill"];
const LATER = ["cymbal", "drum", "lamp", "hook", "chime", "mirror", "horn", "flippers", "gloves", "melody_rain"];

// The shop is another part of the game. Without it, a shop that closes at once will do.
try {
  sceneClass("shop");
} catch {
  addScene("shop", class extends Scene { enter() { this.close(); } });
}

/** A saved game with some items and flags. */
function stateWith(...names) {
  const state = newState();
  const world = { state, map: null, player: { heal() {} }, game: { event() {} }, audio: { voices() {} } };
  for (const name of ["fork", "awake", ...names]) {
    if (ITEMS[name.split(":")[0]]) give(world, name);
    else state.flags[name] = true;
  }
  return state;
}

/** What can be reached in the region and its houses: "heart_piece 66,51" in tiles of the region or of the house. */
function reach(...names) {
  const solver = new Solver({ state: stateWith(...names) });
  // Other regions are not needed here, so they are walls, and their doors stay shut.
  const open = solver.open.bind(solver);
  solver.open = (id) => (id === "world" || id.startsWith("meadow_") ? open(id) : null);
  solver.start("world", "start");
  const { map } = solver.places.get("world");
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) if (x < 80 || x >= 160 || y < 96) map.overs[y * map.w + x] = V.wall;
  solver.run();
  const mine = ({ map, x, y }) => (map === "world" ? x >= 80 && x < 160 && y >= 96 : map.startsWith("meadow_"));
  const text = ({ map, x, y, what }) => (map === "world" ? `${what} ${x - 80},${y - 96}` : `${what} ${map}`);
  return { found: solver.found.filter(mine).map(text), missed: solver.missed().filter(mine).map(text), place: solver.places.get("world") };
}

async function visit(x, y, state = stateWith()) {
  const sim = await startSim({ map: "world", spot: { x: 80 + x, y: 96 + y, dir: "down" }, state });
  sim.game.immortal = true;
  return sim;
}

/** Walk along the shortest way over free tiles. It looks for the way only once, so it is faster than sim.goTo. */
function walk(sim, gx, gy) {
  const { world } = sim;
  const { map } = world;
  const goal = (96 + gy) * map.w + 80 + gx;
  const free = (at) => {
    const x = at % map.w, y = Math.floor(at / map.w);
    const ground = map.groundTile(x, y);
    return x >= 80 && x < 160 && y >= 96 && !ground.fall && !ground.burn && !world.tileBlocks(x, y, world.player);
  };
  // People and things in the way, as the map has them.
  const taken = new Set(map.objects.filter(({ type }) => !["glint", "trigger", "doorway", "prop", "item", "meadow_animal", "meadow_poppy"].includes(type)).map((o) => Math.round(o.y) * map.w + Math.round(o.x)));
  const from = new Map([[world.player.ty * map.w + world.player.tx, null]]);
  const queue = [...from.keys()];
  for (let i = 0; i < queue.length && !from.has(goal); i++) {
    for (const step of [-map.w, map.w, -1, 1]) {
      const next = queue[i] + step;
      if (from.has(next) || taken.has(next) || !free(next)) continue;
      from.set(next, queue[i]);
      queue.push(next);
    }
  }
  if (!from.has(goal)) return false;
  const way = [];
  for (let at = goal; at !== null; at = from.get(at)) way.unshift(at);
  const { input } = sim.game;
  for (const at of way) {
    const x = (at % map.w + 0.5) * 16, y = (Math.floor(at / map.w) + 0.5) * 16;
    for (let i = 0; i < 90; i++) {
      const { player } = world;
      if (world.busy) sim.talk();
      if (Math.abs(player.x - x) < 2.5 && Math.abs(player.y - y) < 2.5) break;
      input.releaseAll();
      if (Math.abs(player.x - x) >= 2) input.press(player.x < x ? "right" : "left");
      if (Math.abs(player.y - y) >= 2) input.press(player.y < y ? "down" : "up");
      sim.wait(1);
    }
  }
  input.releaseAll();
  return Math.abs(world.player.tx - 80 - gx) + Math.abs(world.player.ty - 96 - gy) <= 1;
}

/** Stand on a tile, look at something and use it. Returns what was said. */
function use(sim, x, y, dir, answers = []) {
  // Far things only appear when the view gets there.
  if (Math.abs(sim.player.tx - 80 - x) + Math.abs(sim.player.ty - 96 - y) > 8) sim.world.load("world", { x: 80 + x, y: 96 + y, dir });
  sim.player.place((80 + x + 0.5) * 16, (96 + y + 0.5) * 16, dir);
  sim.wait(3);
  sim.tap("attack");
  return sim.talk(answers).join("\n");
}

function inside(sim, map, x, y, dir) {
  sim.world.load(map, { x, y, dir });
  sim.wait(2);
  return (answers) => { sim.tap("attack"); return sim.talk(answers).join("\n"); };
}

test("the maps have no mistakes", () => {
  for (const id of HOUSES) assert.deepEqual(checkMap(id), []);
  const mine = checkMap("world").filter((line) => {
    const [, x, y] = line.match(/\((\d+),(\d+)\)/) ?? [];
    return x >= 80 && x < 160 && y >= 96;
  });
  assert.deepEqual(mine.filter((line) => !/bell_tower|race_track/.test(line)), []);
});

test("all the texts fit", () => {
  const long = [];
  const look = (value) => {
    if (typeof value === "string" && value.length > 90) long.push(value);
    else if (Array.isArray(value)) value.forEach(look);
  };
  for (const id of HOUSES) for (const object of loadMap(id).objects) look(object.text);
  for (const object of loadMap("world").objects) if (object.x >= 80 && object.x < 160 && object.y >= 96) look(object.text);
  const story = readFileSync(new URL("../../web/game/js/story/meadow.js", import.meta.url), "utf8");
  for (const [, text] of story.matchAll(/"([^"\n]*)"/g)) look(text.replace(/\{\/?\w*\}/g, ""));
  assert.deepEqual(long, []);
  for (const id of ["meadow_clappers", "meadow_hero", "meadow_scarecrow", "meadow_bees"]) assert.ok(QUESTS[id].steps.length >= 2);
});

test("the start of the game gives what it should, and hides the rest", () => {
  const { found, missed, place } = reach();
  for (const what of ["heart_piece 57,15", "charm_leaf 13,28", "letter 35,50", "cricket 25,10", "cricket meadow_falls", "charm_heart meadow_viola", "potion_red meadow_burrow"]) assert.ok(found.includes(what), `${what} is missing`);
  for (const what of ["heart_piece 66,51", "cricket 54,47", "cricket 58,54", "notes:50 19,5", "notes:50 33,4"]) assert.ok(missed.some((one) => one.endsWith(what.split(" ")[1])), `${what} should need a tool`);
  const at = (x, y) => place.reached[(96 + y) * place.map.w + 80 + x];
  assert.ok(at(0, 7), "the way to the wood is open");
  assert.ok(at(0, 45), "the lonely corner can be visited");
  assert.ok(!at(39, 1), "the geese guard the capital");
  assert.ok(!at(76, 31), "the river is in the way");
});

test("each tool opens its places, and with all of them nothing is left", () => {
  const cymbal = reach("cymbal", "voice_bass");
  const at = ({ place }, x, y) => place.reached[(96 + y) * place.map.w + 80 + x];
  assert.ok(at(cymbal, 76, 31), "the crystal lowers the bridge");
  assert.ok(at(cymbal, 39, 1), "the capital is open");
  for (const what of ["melody_home 50,7", "record:village 65,28", "notes:50 meadow_falls"]) assert.ok(cymbal.found.includes(what), what);
  assert.ok(reach("melody_rain").found.includes("heart_piece 66,51"));
  assert.ok(reach("flippers").found.includes("cricket 54,47"));
  assert.ok(reach("drum").found.includes("cricket 58,54"));
  const everything = reach("voice_bass", ...LATER);
  // Even then, the region can only be left at its gates.
  const gate = (x, y) => (x === 0 && ((y >= 6 && y <= 9) || (y >= 44 && y <= 47))) || (x === 79 && y >= 30 && y <= 33) || (y === 0 && x >= 38 && x <= 41);
  const leaks = [];
  for (let y = 0; y < 64; y++) for (let x = 0; x < 80; x++) if ((x === 0 || x === 79 || y === 0) && at(everything, x, y) && !gate(x, y)) leaks.push([x, y]);
  assert.deepEqual(leaks, []);
  assert.deepEqual(everything.missed, []);
  assert.equal(everything.found.filter((what) => what.startsWith("heart_piece")).length, 2);
  assert.equal(everything.found.filter((what) => what.startsWith("cricket")).length, 4);
});

test("the main road can be walked from gate to gate", async () => {
  const sim = await visit(3, 7);
  assert.ok(walk(sim, 39, 15), "from the wood to the crossing");
  assert.ok(walk(sim, 39, 5), "to the geese");
  assert.ok(!walk(sim, 39, 1), "but not past them");
  assert.ok(walk(sim, 40, 32), "to the square");
  assert.ok(walk(sim, 66, 32), "to the river");
  assert.ok(!walk(sim, 76, 31));
});

test("the cymbal lowers the bridge to the coast", async () => {
  const sim = await visit(66, 28, stateWith("cymbal"));
  sim.put(147, 125, "right");
  sim.player.dir = "right";
  sim.tap("tool", 90);
  assert.ok(sim.state.flags.coast_bridge);
  sim.wait(60);
  assert.ok(walk(sim, 77, 31), "and it can be crossed");
});

test("Granny Viola gets her clappers back", async () => {
  const sim = await visit(46, 8);
  assert.match(use(sim, 46, 8, "up"), /clapper/);
  use(sim, 31, 35, "down");
  use(sim, 12, 38, "up");
  for (const name of ["clapper_do", "clapper_mi", "clapper_sol"]) assert.ok(sim.state.flags[name], name);
  assert.match(inside(sim, "meadow_viola", 8, 6, "up")(), /Do, Mi and Sol/);
  assert.ok(sim.state.charms.includes("heart"));
});

test("Poppy teaches three lessons and gives a letter", async () => {
  const sim = await visit(33, 52);
  const poppy = () => sim.world.all("meadow_poppy")[0];
  sim.player.place(poppy().x, poppy().y + 14, "up");
  sim.tap("attack");
  sim.talk([0]);
  assert.equal(sim.state.flags.poppy_lesson, 1);
  sim.put(113, 147, "left");
  for (let i = 0; i < 8 && sim.state.flags.poppy_lesson === 1; i++) sim.tap("attack", 30);
  sim.talk();
  assert.equal(sim.state.flags.poppy_lesson, 2);
  sim.put(113, 147, "up");
  for (let i = 0; i < 3 && sim.state.flags.poppy_lesson === 2; i++) { sim.hold("attack", 70); sim.wait(50); }
  sim.talk();
  assert.equal(sim.state.flags.poppy_lesson, 3);
  sim.put(113, 147, "left");
  for (let i = 0; i < 20 && sim.state.flags.poppy_lesson === 3; i++) sim.tap("attack", 27);
  sim.talk();
  assert.equal(sim.state.items.letter, 1);
  assert.ok(sim.state.flags.poppy_trained);
});

test("the bees and the toadstools know their tunes", async () => {
  const sim = await visit(58, 22);
  const ring = (x, y) => { sim.put(80 + x, 96 + y + 1, "up"); sim.wait(2); sim.tap("attack", 40); sim.talk(); };
  ring(62, 18);
  assert.ok(!sim.state.flags.bees_hum);
  for (const [x, y] of [[58, 20], [60, 15], [62, 18], [55, 18]]) ring(x, y);
  assert.ok(sim.state.flags.bees_hum);
  assert.match(use(sim, 57, 16, "up"), /four hives/);
  assert.equal(sim.state.pieces, 1);
  sim.world.load("world", { x: 87, y: 110, dir: "up" });
  for (const [x, y] of [[7, 13], [7, 13], [4, 17], [10, 17]]) ring(x, y);
  assert.ok(sim.state.flags.ring_open);
  const before = sim.state.notes;
  use(sim, 7, 17, "up");
  assert.equal(sim.state.notes, before + 50);
});

test("the king of straw goes home", async () => {
  const sim = await visit(13, 29);
  assert.match(use(sim, 13, 29, "up", [0]), /blue|pond/i);
  assert.ok(sim.state.flags.scarecrow_asked);
  sim.world.load("world", { x: 142, y: 154, dir: "up" });
  sim.wait(2);
  assert.match(use(sim, 62, 58, "up"), /do not want us/);
  for (const foe of sim.world.foes) foe.dead = true;
  sim.wait(2);
  use(sim, 62, 58, "up", [0]);
  assert.ok(sim.state.flags.scarecrow_found);
  sim.world.load("world", { x: 93, y: 125, dir: "up" });
  sim.wait(2);
  use(sim, 13, 29, "up");
  assert.ok(sim.state.charms.includes("leaf"));
  assert.ok(sim.world.find("meadow_scarecrow"), "it stands in its field again");
});

test("the first Voice wakes the village", async () => {
  const sim = await visit(34, 33, stateWith("voice_bass"));
  assert.match(use(sim, 34, 32, "up"), /thank you/i);
  assert.equal(sim.state.notes, 50);
  sim.world.load("world", { x: 145, y: 125, dir: "up" });
  sim.wait(2);
  use(sim, 65, 29, "up");
  assert.ok(sim.state.records.includes("village"));
  sim.world.load("world", { x: 130, y: 104, dir: "up" });
  sim.wait(2);
  use(sim, 50, 8, "up");
  assert.ok(sim.state.melodies.includes("home"));
});

test("the sheep falls asleep, and Fiddle sells a rumour", async () => {
  const sim = await visit(21, 40);
  for (let i = 0; i < 5; i++) use(sim, 21, 40, "up");
  assert.equal(sim.state.notes, 20);
  const talk = inside(sim, "meadow_shop", 9, 5, "up");
  assert.match(talk([1]), /Red, red, gold and blue/);
  assert.equal(sim.state.notes, 15);
  talk([0]);
  sim.wait(30);
  for (let i = 0; i < 6 && sim.game.scene.name === "shop"; i++) sim.tap("roll", 20);
  assert.equal(sim.game.scene.name, "play", "the shop can be left");
});

test("the bales of the barn fit on their plates", async () => {
  const sim = await visit(6, 38);
  sim.world.load("meadow_barn", { x: 5, y: 4, dir: "left" });
  sim.wait(2);
  sim.hold("left", 90);
  sim.put(1, 3, "down");
  sim.hold("down", 180);
  sim.put(13, 5, "up");
  sim.hold("up", 120);
  sim.put(12, 1, "right");
  sim.hold("right", 150);
  sim.wait(20);
  assert.ok(sim.world.all("chest").some((chest) => chest.id === "barn_chest"), "the chest appears");
});

test("the burrow can be won with a fork and a stone", async () => {
  const sim = await visit(54, 57);
  sim.world.load("meadow_burrow", "start");
  sim.game.immortal = true;
  sim.wait(2);
  assert.ok(sim.fight(60 * 40), "the hall can be cleared");
  sim.wait(60);
  sim.talk();
  assert.ok(sim.goTo(9, 8), "the way into the den opens");
  const block = () => sim.world.all("block")[0];
  sim.put(9, 8, "up");
  sim.hold("up", 150);
  sim.wait(20);
  sim.put(10, 5, "left");
  sim.hold("left", 160);
  assert.equal(block().tx, 4);
  sim.put(14, 5, "down");
  sim.wait(20);
  assert.ok(sim.world.all("chest").some((chest) => chest.id === "den_chest"), "the chest appears");
});

test("every house can be entered and left, and everybody in it talks", async () => {
  const sim = await visit(40, 36);
  sim.game.immortal = true;
  for (const id of HOUSES) {
    const map = loadMap(id);
    sim.state.flags.awake = true;
    sim.world.load("world", `door:${id}`);
    sim.wait(5);
    sim.hold("up", 30);
    sim.wait(60);
    assert.equal(sim.world.map.id, id, `the way into ${id}`);
    for (const npc of sim.world.all("townie")) {
      const { talk } = npc.props;
      assert.ok(TALKS[talk], talk);
      for (const more of [[], ["voice_bass"], ["voice_bass", "turn"], ["voice_bass", "won"]]) {
        Object.assign(sim.state, structuredClone(stateWith(...more)));
        sim.world.run((c) => TALKS[talk](c, npc));
        assert.ok(sim.talk([1]).length > 0, talk);
      }
    }
    sim.world.load(id, "start");
    const { x, y } = map.spots.start;
    sim.put(Math.floor(x), y);
    sim.hold("down", 40);
    sim.wait(60);
    assert.equal(sim.world.map.id, "world", `the way out of ${id}`);
    assert.ok(Math.abs(sim.player.tx - loadMap("world").spots[`door:${id}`].x) <= 2);
  }
  assert.ok(HOUSES.every((id) => mapIds().includes(id)));
});
