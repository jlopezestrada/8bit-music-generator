// Whisperwood: everything can be reached with the right tools, the quests can be played to their end,
// and every house can be entered and left.

import test from "node:test";
import assert from "node:assert/strict";
import { startSim } from "../tools/sim.mjs";
import { checkMap } from "../tools/check.mjs";
import { Solver } from "../tools/solver.mjs";
import { newState } from "../../web/game/js/core/state.js";
import { loadMap } from "../../web/game/js/world/map.js";
import { GATES } from "../../web/game/js/maps/world/gates.js";
import { TALKS } from "../../web/game/js/story/talks.js";
import { QUESTS } from "../../web/game/js/story/quests.js";

const Y0 = 52;
const HOUSES = ["wood_shop", "wood_elder", "wood_lab", "wood_cousins", "wood_tea", "wood_falls", "wood_burrow"];
const HERE = ({ x, y }) => x < 80 && y >= Y0 && y < Y0 + 58;
const FORK = { fork: 1 };

/** Start on a tile of the region. Nothing can hurt Chip. */
async function start(x, y, state = {}, map = "world") {
  const sim = await startSim({ map, spot: map === "world" ? { x, y: Y0 + y, dir: "down" } : "start", state: { ...FORK, ...state } });
  sim.game.immortal = true;
  sim.wait(5);
  return sim;
}

/** The steps to a tile of the region, or null. */
function route({ world, player }, x, y) {
  const from = new Map([[`${player.tx},${player.ty}`, null]]);
  const edge = [[player.tx, player.ty]];
  for (const [ex, ey] of edge) {
    if (ex === x && ey === y) {
      const steps = [];
      for (let at = `${x},${y}`; at; at = from.get(at)) steps.unshift(at.split(",").map(Number));
      return steps;
    }
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const nx = ex + dx, ny = ey + dy, at = `${nx},${ny}`;
      if (from.has(at) || !HERE({ x: nx, y: ny }) || world.map.groundTile(nx, ny).fall || world.tileBlocks(nx, ny, player)) continue;
      from.set(at, `${ex},${ey}`);
      edge.push([nx, ny]);
    }
  }
  return null;
}

/** Walk to a tile of the region. Short pieces are much faster than one long way. */
function walk(sim, x, y) {
  const steps = route(sim, x, Y0 + y);
  if (!steps) return false;
  const near = (tx, ty) => Math.abs(tx - sim.player.tx) > 9 || Math.abs(ty - sim.player.ty) > 9;
  for (let i = 5; i < steps.length + 5; i += 5) {
    const last = i >= steps.length - 1;
    const [tx, ty] = steps[Math.min(i, steps.length - 1)];
    if (!sim.goTo(tx, ty, 700, near) && last) return false;
    if (last) return true;
  }
  return true;
}
const go = (sim, x, y) => assert.ok(walk(sim, x, y), `cannot walk to ${x},${y} from ${sim.player.tx},${sim.player.ty - Y0}`);
const find = (sim, who) => sim.world.entities.find((entity) => entity.props.who === who && !entity.dead);

/** Stand next to somebody and talk to them. */
function talkTo(sim, who, answers = []) {
  const npc = find(sim, who) ?? assert.fail(`${who} is not here`);
  const spots = [[0, 1, "up"], [-1, 0, "right"], [1, 0, "left"], [0, -1, "down"]];
  const [dx, dy, dir] = spots.find(([i, j]) => !sim.world.tileBlocks(npc.tx + i, npc.ty + j, sim.player));
  sim.put(npc.tx + dx, npc.ty + dy, dir).wait(2);
  sim.tap("attack");
  return sim.talk(answers);
}

/** What can be taken in the region and its houses with some tools. */
function reach({ tools = [], gear = {}, melodies = [], items = {}, flags = {} }) {
  const solver = new Solver({ state: { ...newState(), fork: 1, tools, gear, melodies, items, flags } });
  // Only this region and its houses count, and that the oak can be entered.
  const { stands, start: enter } = Solver.prototype;
  const others = new Set();
  solver.stands = (place, x, y) => (place.id !== "world" || HERE({ x, y })) && stands.call(solver, place, x, y);
  solver.start = (id, where) => {
    if (id === "world" || id.startsWith("wood_")) return enter.call(solver, id, where);
    others.add(id);
    return false;
  };
  solver.start("world", { x: 78, y: Y0 + 51 });
  solver.run();
  const mine = (one) => (one.map === "world" ? HERE(one) : one.map.startsWith("wood_"));
  return { found: solver.found.filter(mine).map(({ what }) => what), missed: solver.missed().filter(mine).map(({ map, what, x, y }) => `${map} ${x},${y - (map === "world" ? Y0 : 0)} ${what}`), problems: [...solver.problems].filter((text) => /wood/.test(text)), solver, others };
}
const count = (list, what) => list.filter((one) => one === what).length;

test("the maps have no mistakes", () => {
  for (const id of HOUSES) assert.deepEqual(checkMap(id), []);
  const mine = checkMap("world").filter((text) => {
    const [, x, y] = text.match(/\((\d+),(\d+)\)/) ?? [];
    return /wood/.test(text) || (x && HERE({ x: Number(x), y: Number(y) }));
  });
  assert.deepEqual(mine, []);
});

test("the forest is closed, except at its gates", () => {
  const map = loadMap("world");
  const inside = (gate, x, y) => x >= gate.x && y >= gate.y && x < gate.x + gate.w && y < gate.y + gate.h;
  const open = [];
  const look = (x, y) => {
    const ground = map.groundTile(x, y);
    if (!map.overTile(x, y).solid && !ground.fall && !GATES.some((gate) => inside(gate, x, y))) open.push(`${x},${y - Y0}`);
  };
  for (let x = 0; x < 80; x++) [Y0, Y0 + 57].forEach((y) => look(x, y));
  for (let y = Y0; y < Y0 + 58; y++) look(79, y);
  assert.deepEqual(open, []);
  // The canyon: its post, and three rows without a floor
  assert.equal(map.overTile(37, 105).name, "post");
  for (let y = 107; y < 110; y++) for (let x = 36; x < 40; x++) assert.ok(map.groundTile(x, y).fall);
});

test("with the fork alone, the oak and the quests can be reached", () => {
  const { found, problems, solver, others } = reach({});
  assert.deepEqual(problems, []);
  assert.ok(others.has("oak"), "the way to the oak is closed");
  for (const id of HOUSES) assert.ok(solver.places.has(id), `${id} cannot be entered`);
  assert.equal(count(found, "heart_piece"), 2);
  assert.equal(count(found, "cricket"), 3);
  for (const what of ["charm_eye", "record:whisperwood"]) assert.ok(found.includes(what), `${what} is missing`);
  assert.ok(!found.includes("melody_rain"), "the Rain Stone should wait for the Cymbal");
  const place = solver.places.get("world");
  const at = (x, y) => place.reached[(Y0 + y) * 240 + x];
  assert.ok(!at(19, 53), "the webs do not hold");
  assert.ok(!at(33, 5), "the crack does not hold");
  assert.ok(!at(38, 57), "the canyon does not hold");
});

test("with everything, nothing is left", () => {
  const { found, missed } = reach({
    tools: ["cymbal", "drum", "lamp", "hook", "chime", "mirror", "horn"], gear: { flippers: true, gloves: true }, melodies: ["rain"],
    items: { letter: 1 }, flags: { wood_jar_1: true, turn: true, "boss:grumbole": true },
  });
  assert.deepEqual(missed, []);
  assert.equal(count(found, "cricket"), 4);
  assert.ok(found.includes("honey") && found.includes("melody_rain"));
});

test("the main road goes from gate to gate", async () => {
  const sim = await start(78, 51);
  for (const [x, y] of [[67, 45], [67, 41], [63, 30], [77, 26], [63, 30], [55, 33], [45, 33]]) go(sim, x, y);
  assert.ok(sim.state.flags.wood_welcome);
  assert.equal(route(sim, 27, Y0 + 30), null, "there is a way to the oak around the lost glade");
  assert.equal(route(sim, 7, Y0 + 47), null, "there is a way to the pool around the lost glade");
  // The glade that gets lost: a wrong way first, and then where the mushrooms lean
  const lost = sim.world.find("wood_lost");
  assert.equal(lost.way, "n");
  const leave = { n: ["up", 45, 26], w: ["left", 36, 33], s: ["down", 45, 39] };
  const through = (side) => {
    const [button, x, y] = leave[side];
    go(sim, x, y);
    for (let i = 0; i < 120 && !sim.world.scripts.length; i++) sim.hold(button, 1);
    assert.ok(sim.world.scripts.length, `nothing happens in the ${side}`);
    return sim.talk();
  };
  assert.match(through("w").join(" "), /just here/);
  for (const side of ["n", "w", "s"]) {
    assert.equal(lost.way, side);
    through(side);
  }
  assert.equal(lost.way, "w");
  through("w");
  assert.ok(sim.state.flags.wood_path);
  assert.ok(sim.player.tx <= 36 && sim.player.ty > Y0 + 40, "the glade did not let go");
  // The avenue, and the first sight of the oak
  go(sim, 27, 40);
  assert.ok(sim.state.flags.wood_saw_oak);
  go(sim, 27, 23);
  go(sim, 21, 2);
  assert.equal(route(sim, 7, Y0 + 47), null, "there is a way to the pool around the lost glade");
});

test("from the canyon and from the frost, the forest can be crossed", async () => {
  const sim = await start(38, 54);
  go(sim, 78, 51);
  sim.world.load("world", { x: 21, y: Y0 + 1, dir: "down" });
  go(sim, 27, 23);
  go(sim, 40, 20);
  // The bridge back to the east
  sim.put(44, Y0 + 19, "up").wait(2).tap("attack");
  sim.wait(20);
  assert.ok(sim.state.flags.wood_bridge);
  go(sim, 63, 25);
});

test("Truffle is found by listening", async () => {
  const sim = await start(45, 33, { items: { letter: 1 }, flags: { wood_met_button: true } });
  for (const [x, y, button] of [[45, 39, "down"], [45, 26, "up"], [45, 39, "down"]]) {
    go(sim, x, y);
    for (let i = 0; i < 120 && !sim.world.scripts.length; i++) sim.hold(button, 1);
    sim.talk();
  }
  assert.ok(sim.player.tx < 12, "the notes did not lead to the pool");
  const said = talkTo(sim, "wood_truffle", [0]).join(" ");
  assert.match(said, /not lost/);
  assert.match(said, /TRUFFLE!/);
  assert.ok(sim.state.flags.wood_truffle);
  assert.ok(sim.state.records.includes("whisperwood"));
  sim.wait(30);
  assert.match(talkTo(sim, "wood_button").join(" "), /Poppy/);
  assert.equal(sim.state.items.honey, 1);
  assert.equal(sim.state.items.letter ?? 0, 0);
});

test("the choir wakes up", async () => {
  const sim = await start(73, 19);
  talkTo(sim, "wood_thistle", [0]);
  const choir = sim.world.find("wood_choir");
  const singer = (n) => choir.singers[n];
  const tap = (n) => {
    singer(n).interact();
    sim.wait(26);
  };
  const listen = () => { for (let i = 0; i < 900 && choir.state !== "listens"; i++) sim.wait(1); };
  listen();
  tap((choir.tune[0] + 1) % 5); // wrong
  assert.equal(choir.state, "sings");
  for (const length of [3, 4, 5]) {
    listen();
    assert.equal(choir.state, "listens");
    for (let i = 0; i < length; i++) tap(choir.tune[i]);
  }
  sim.talk();
  assert.ok(sim.state.flags.wood_choir);
  assert.equal(sim.state.pieces, 1);
});

test("the lumberjack finds his rhythm, and the tree makes a bridge", async () => {
  const sim = await start(62, 12);
  assert.equal(walk(sim, 50, 12), false, "the island should be out of reach");
  talkTo(sim, "wood_chopin", [0]);
  const chop = sim.world.find("wood_chop");
  assert.ok(chop.active);
  sim.put(62, Y0 + 11, "up");
  for (let i = 0; i < 60 * 40 && !sim.world.scripts.length; i++) {
    if (sim.world.beat.phase < 0.04 && chop.cut < 10) sim.tap("attack", 10);
    else sim.wait(1);
  }
  const said = sim.talk().join(" ");
  assert.match(said, /TIIIIM/);
  assert.ok(sim.state.flags.wood_timber);
  go(sim, 50, 12);
  sim.put(48, Y0 + 12, "left").wait(2).tap("attack");
  sim.talk();
  assert.equal(sim.state.pieces, 1);
});

test("three jars, and the hunter", async () => {
  const sim = await start(16, 39);
  assert.match(talkTo(sim, "wood_hark").join(" "), /Sounds/);
  for (const { x, y } of loadMap("world").objects.filter(({ type }) => type === "wood_jar")) {
    sim.world.load("world", { x, y: y + 1, dir: "up" });
    sim.wait(4);
    const jar = sim.world.all("wood_jar").find((one) => one.tx === x && one.ty === y);
    jar.interact();
    sim.talk();
  }
  const before = sim.state.notes;
  sim.world.load("world", { x: 16, y: Y0 + 39, dir: "up" });
  sim.wait(4);
  talkTo(sim, "wood_hark");
  assert.ok(sim.state.flags.wood_jars);
  assert.equal(sim.state.notes, before + 50);
});

test("the owl gives an eye for three answers", async () => {
  const sim = await start(8, 7);
  talkTo(sim, "wood_owl", [0, 0]);
  assert.ok(!sim.state.flags.wood_owl);
  talkTo(sim, "wood_owl", [0, 1, 0, 2]);
  assert.ok(sim.state.charms.includes("eye"));
});

test("the Cymbal brings the bridge to the Rain Stone", async () => {
  const sim = await start(17, 25, { tools: ["cymbal"], tool: "cymbal" });
  sim.talk();
  sim.world.strike({ x: 9 * 16, y: (Y0 + 26) * 16, w: 16, h: 16 }, { kind: "cymbal", team: "hero", damage: 1, x: 0, y: 0 });
  sim.wait(20);
  assert.ok(sim.state.flags.wood_rain_bridge);
  go(sim, 6, 23);
  sim.put(6, Y0 + 23, "up").wait(2).tap("attack");
  sim.talk();
  assert.ok(sim.state.melodies.includes("rain"));
});

test("the falls and the burrow open their second rooms", async () => {
  let sim = await start(0, 0, {}, "wood_falls");
  for (const crystal of sim.world.all("crystal")) sim.world.strike({ x: crystal.x - 4, y: crystal.y - 4, w: 8, h: 8 }, { kind: "fork", team: "hero", damage: 1, x: 0, y: 0 });
  sim.wait(30);
  assert.ok(sim.goTo(6, 6), "the door behind the falls is shut");
  sim.wait(40);
  sim = await start(0, 0, {}, "wood_burrow");
  assert.ok(sim.fight(60 * 60), "the burrow cannot be cleared");
  sim.wait(30);
  assert.ok(sim.goTo(9, 7), "the pantry is shut");
  // Both blocks to their plates: down, and then to the side
  const push = (button, done) => {
    sim.game.input.press(button);
    for (let i = 0; i < 400 && !done(); i++) sim.wait(1);
    sim.game.input.release(button);
  };
  for (const [x, dir, goal] of [[6, "left", 4], [13, "right", 15]]) {
    const block = sim.world.all("block").find((one) => one.tx === x);
    sim.put(x, 2, "down");
    push("down", () => block.ty >= 6);
    sim.wait(20).put(x + (dir === "left" ? 1 : -1), 6, dir);
    push(dir, () => block.tx === goal);
    sim.wait(20);
    assert.equal(`${block.tx},${block.ty}`, `${goal},6`);
  }
  assert.ok(sim.world.all("chest").length, "the chest of the pantry does not appear");
});

test("every house can be entered and left, and everybody has something to say", async () => {
  for (const id of HOUSES) {
    const sim = await start(0, 0, {}, id);
    sim.wait(20);
    for (const npc of sim.world.all("npc").filter(({ props }) => props.who !== "wood_chanterelle")) {
      sim.world.run((c) => (typeof npc.props.talk === "string" ? TALKS[npc.props.talk](c, npc) : c.say(npc.props.who, "Zzz")));
      assert.ok(sim.talk().length, `${npc.props.who} says nothing`);
    }
    sim.goTo(9, id === "wood_falls" || id === "wood_burrow" ? 18 : 8);
    sim.hold("down", 40).wait(60);
    assert.equal(sim.world.map.id, "world", `${id} has no way out`);
    assert.ok(HERE({ x: sim.player.tx, y: sim.player.ty }));
  }
});

test("the shop opens", async () => {
  const sim = await start(0, 0, { notes: 100 }, "wood_shop");
  sim.put(9, 6, "up").wait(2).tap("attack");
  sim.talk();
  assert.equal(sim.game.scene.name, "shop");
});

test("people say something at every time of the story", async () => {
  const times = [{}, { voices: ["bass"] }, { voices: ["bass", "drums", "harmony"] }, { voices: ["bass", "drums", "harmony"], flags: { turn: true } }, { voices: ["bass", "drums", "harmony"], flags: { turn: true, won: true } }];
  const names = ["wood_dew", "wood_latch", "wood_nap", "wood_shy", "wood_quill", "wood_purl", "wood_umber", "wood_lichen", "wood_morel", "wood_nana", "wood_nomad"];
  const heard = new Set();
  for (const state of times) {
    const sim = await start(67, 40, state);
    for (const name of names) {
      const npc = { told: 0, props: {}, who: name, pose() {}, x: sim.player.x, top: sim.player.y };
      sim.world.run((c) => TALKS[name](c, npc));
      const said = sim.talk();
      assert.ok(said.length, `${name} says nothing`);
      heard.add(said.join(" "));
    }
  }
  assert.ok(heard.size > 40);
  assert.ok(Object.keys(QUESTS).filter((id) => id.startsWith("wood_")).length >= 4);
});
