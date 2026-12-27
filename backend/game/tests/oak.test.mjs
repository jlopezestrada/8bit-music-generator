// Hollow Oak: everything can be reached, its puzzles work, and its two guardians can be won.
import test from "node:test";
import assert from "node:assert/strict";
import { startSim } from "../tools/sim.mjs";
import { Solver } from "../tools/solver.mjs";
import { checkMap, visitMap } from "../tools/check.mjs";
import { loadMap } from "../../web/game/js/world/map.js";

/** A solver that stays inside of the oak. */
class OakSolver extends Solver {
  start(id, where) {
    return id === "oak" ? super.start(id, where) : false;
  }
}

function solve(state = {}, prepare = () => {}) {
  const solver = new OakSolver({ state: { fork: 1, ...state } });
  solver.start("oak", "start");
  prepare(solver);
  return solver.run();
}

/** Plays in the rooms of the oak, with places counted from the corner of each room. */
class Player {
  constructor(sim) {
    this.sim = sim;
    sim.game.immortal = true;
  }

  static async in(room, x, y, state = {}) {
    // Tick has said it all before.
    const flags = Object.fromEntries(loadMap("oak").objects.filter(({ once }) => once).map(({ once }) => [once, true]));
    const sim = await startSim({ map: "oak", spot: "start", state: { fork: 1, life: 6, flags, ...state } });
    const player = new Player(sim);
    player.enter(room, x, y);
    return player;
  }

  get world() { return this.sim.world; }
  get state() { return this.sim.state; }
  get room() { return this.world.room.id; }

  enter(room, x, y, dir = "up") {
    const { x: left, y: top } = this.world.map.rooms.find(({ id }) => id === room);
    this.world.load("oak", { x: left + x, y: top + y, dir });
    this.sim.wait(3);
  }

  go(x, y) {
    const { room } = this.world;
    assert.ok(this.sim.goTo(room.x + x, room.y + y), `cannot walk to ${x},${y} in ${room.id}`);
    // To its middle, as a person would.
    this.sim.put(room.x + x, room.y + y);
    return this;
  }

  /** Stand on a tile, look somewhere and press a button. */
  use(x, y, dir, button) {
    this.go(x, y);
    this.sim.player.dir = dir;
    this.sim.tap(button, 6);
    return this;
  }

  throwAt(x, y, dir) {
    this.use(x, y, dir, "tool");
    this.sim.wait(70);
    if (this.world.busy) this.sim.talk();
    return this;
  }

  /** Fight everybody. The simple fighter gets stuck behind furniture, so it gets some help in the end. */
  clear() {
    this.sim.fight(60 * 15);
    for (const foe of this.world.foes) foe.defeat({ kind: "fork", x: foe.x, y: foe.y });
    this.sim.wait(20);
    return this;
  }

  /** Walk against something until it is where it should be. */
  push(dir, done, limit = 600) {
    const { input } = this.sim.game;
    input.press(dir);
    for (let i = 0; i < limit && !done(); i++) this.sim.wait(1);
    input.releaseAll();
    this.sim.wait(1);
    return this;
  }

  open(x, y) {
    this.go(x, y);
    this.sim.hold("up", 4).tap("attack", 4);
    this.sim.talk();
    return this;
  }

  /** Walk out of the room, and say where that leads. */
  leave(x, y, dir) {
    this.go(x, y);
    const before = this.room;
    this.push(dir, () => this.room !== before && !this.world.slide, 120);
    this.sim.wait(4);
    if (this.world.busy) this.sim.talk();
    return this.room;
  }

  on(signal) {
    return this.world.logic.isOn(signal);
  }
}

const CYMBAL = { tools: ["cymbal"], tool: "cymbal" };

test("every room and every chest can be reached with the fork alone", () => {
  const solver = solve();
  assert.deepEqual([...solver.problems], []);
  // The chest behind the webs of the nursery is for later: it needs fire.
  assert.deepEqual(solver.missed().map(({ room, what }) => `${room}: ${what}`), ["webs: chest: notes:50"]);
  const found = solver.found.map(({ what }) => what);
  for (const [item, count] of Object.entries({ key: 4, map: 1, compass: 1, cymbal: 1, bosskey: 1, heart_piece: 1, charm_sword: 1, heart_full: 1, voice_bass: 1 })) {
    assert.equal(found.filter((what) => what === item).length, count, item);
  }
  assert.equal(Solver.keysTrap("oak", "start", { fork: 1 }), null);
  assert.deepEqual(solve({ tools: ["lamp"] }).missed(), []);
});

test("nothing of the second half can be reached without the Cymbal", () => {
  const solver = solve({ flags: { "door:oak:parlour-roots": true } }, (one) => {
    const { x, y } = one.places.get("oak").map.objects.find(({ item }) => item === "cymbal");
    one.taken.add(`oak:chest:${x},${y}`);
  });
  const rooms = solver.missed().filter(({ what }) => what === "the whole room").map(({ room }) => room);
  assert.deepEqual(rooms.sort(), ["attic", "burrow", "cross", "ferry", "lanes", "vault"]);
  assert.ok(!solver.found.some(({ what }) => ["heart_piece", "bosskey", "voice_bass"].includes(what)));
});

test("the map has no mistakes", async () => {
  assert.deepEqual(checkMap("oak"), []);
  assert.deepEqual(await visitMap("oak", { ticks: 60, state: { flags: { "met:webster_senior": true, "met:grumbole": true } } }), []);
});

test("gate and pantry: a cleared room opens, and a box holds down the plate", async () => {
  const play = await Player.in("gate", 9, 7);
  assert.ok(play.sim.fight(), "the mumbles are gone");
  assert.equal(play.leave(9, 1, "up"), "hub");
  assert.equal(play.leave(1, 14, "left"), "pantry");
  play.clear();
  play.go(3, 5).sim.wait(10);
  assert.ok(play.on("plate:x"));
  play.go(3, 7).sim.wait(30);
  assert.ok(!play.on("plate:x"), "the plate comes up again");
  play.go(8, 5).push("left", () => play.on("plate:x"));
  assert.ok(play.on("plate:x"), "the box is on the plate");
  assert.equal(play.leave(9, 1, "up"), "webs");
  assert.ok(play.sim.fight(), "the spiders are gone");
  play.sim.wait(20);
  play.open(10, 6);
  assert.equal(play.state.keys.oak, 1);
});

test("shrooms: the crystal swaps the blocks, from both of its sides", async () => {
  const play = await Player.in("shrooms", 3, 4);
  const across = (x) => play.sim.goTo(play.world.room.x + x, play.world.room.y + 4, 400);
  assert.ok(!across(10), "the red blocks are up");
  play.use(6, 5, "right", "attack").sim.wait(20);
  assert.ok(across(10), "they went down");
  assert.ok(!across(16), "and the blue ones came up");
  play.use(8, 5, "left", "attack").sim.wait(20);
  assert.ok(across(16));
  play.clear();
  play.open(16, 8);
  assert.ok(play.state.dungeon.oak.compass);
});

test("plates: two boxes in the water make a way to the key", async () => {
  const play = await Player.in("plates", 2, 4);
  play.clear();
  const two = play.world.find("two");
  play.go(7, 4).push("right", () => play.on("sunk:one"));
  play.go(5, 7).push("up", () => !two.way && two.ty === play.world.room.y + 4);
  play.go(4, 4).push("right", () => play.on("sunk:two"));
  play.sim.wait(20);
  play.open(16, 5);
  assert.equal(play.state.keys.oak, 1);
});

test("Webster Senior can be won, and leaves the Cymbal", async () => {
  const play = await Player.in("parlour", 9, 7);
  assert.ok(play.sim.fight(), "he is free");
  play.sim.talk();
  assert.ok(play.state.flags["boss:webster_senior"]);
  play.sim.wait(30);
  play.open(9, 6);
  assert.ok(play.state.tools.includes("cymbal"));
  assert.equal(play.leave(1, 4, "left"), "roots");
});

test("roots and hub: the Cymbal reaches crystals, fetches the key and opens the face", async () => {
  const play = await Player.in("roots", 16, 4, CYMBAL);
  play.throwAt(14, 2, "left");
  assert.ok(play.on("switch:a"), "the first crystal");
  play.throwAt(12, 5, "down");
  assert.equal(play.state.keys.oak, 1, "the key comes back with it");
  play.throwAt(5, 8, "right");
  assert.ok(play.on("switch:b"));
  assert.equal(play.leave(1, 4, "left"), "hub");
  play.throwAt(5, 6, "up").throwAt(14, 6, "up");
  assert.ok(play.on("switch:left") && play.on("switch:right"));
  play.throwAt(7, 7, "down");
  assert.ok(play.on("switch:heart"));
  play.go(9, 15).go(9, 6);
  // The other way down: over the ledge.
  play.go(1, 7).sim.hold("down", 60);
  assert.ok(play.sim.player.ty >= play.world.room.y + 9, "down the ledge");
  assert.equal(play.leave(9, 1, "up"), "cross");
});

test("gate: the piece of a heart of the first room", async () => {
  const play = await Player.in("gate", 9, 5, CYMBAL);
  play.clear();
  play.throwAt(15, 2, "down");
  assert.equal(play.state.pieces, 1);
});

test("the locked doors take their keys, and the great door the clef key", async () => {
  const play = await Player.in("hub", 16, 14, { ...CYMBAL, keys: { oak: 3 }, dungeon: { oak: { bossKey: true } } });
  assert.equal(play.leave(18, 14, "right"), "shrooms");
  play.enter("plates", 9, 5);
  play.clear();
  assert.equal(play.leave(9, 1, "up"), "parlour");
  play.enter("cross", 15, 5);
  assert.equal(play.leave(18, 4, "right"), "lanes");
  assert.equal(play.state.keys.oak, 0);
  play.enter("cross", 9, 5);
  assert.equal(play.leave(9, 1, "up"), "burrow");
  assert.equal(play.world.all("grumbole").length, 1);
});

test("ferry: the leaf goes when its crystal rings, and the one below makes a way north", async () => {
  const play = await Player.in("ferry", 17, 5, CYMBAL);
  play.clear();
  play.throwAt(16, 6, "left");
  assert.ok(play.on("switch:go"));
  const { sim, world } = play;
  const leaf = world.all("platform")[0];
  const at = (x) => Math.abs(leaf.x - (world.room.x + x) * 16) < 1;
  play.go(16, 5);
  sim.put(world.room.x + 16, world.room.y + 4.6, "left");
  for (let i = 0; i < 1200 && !at(15); i++) sim.wait(1);
  sim.hold("left", 20);
  let thrown = false;
  for (let i = 0; i < 1500 && !at(5); i++) {
    if (!thrown && Math.abs(sim.player.x - (world.room.x + 8.5) * 16) < 3) {
      thrown = true;
      sim.hold("down", 2);
      sim.tap("tool");
    }
    sim.wait(1);
  }
  assert.ok(play.on("switch:up"), "the crystal below the way of the leaf");
  sim.hold("left", 24);
  play.open(2, 8);
  assert.equal(play.state.keys.oak, 1);
  assert.equal(play.leave(9, 1, "up"), "attic");
  for (const x of [11, 5, 14, 8]) {
    play.use(x, 5, "up", "attack").sim.wait(20);
    if (world.busy) sim.talk();
  }
  sim.wait(20);
  play.open(9, 7);
  assert.ok(play.state.charms.includes("sword"));
});

test("lanes and vault: crystals that forget, and a crystal with three sides", async () => {
  const play = await Player.in("lanes", 2, 5, CYMBAL);
  play.throwAt(3, 2, "right");
  assert.ok(play.on("switch:a"));
  play.go(8, 5);
  play.sim.wait(300);
  assert.ok(!play.on("switch:a"), "it forgets");
  play.clear();
  play.throwAt(11, 1, "right");
  play.throwAt(11, 8, "right");
  play.sim.wait(400);
  assert.equal(play.leave(18, 4, "right"), "vault");
  play.throwAt(5, 2, "right");
  play.go(9, 7);
  play.clear();
  play.throwAt(9, 5, "up");
  play.go(13, 6);
  play.clear();
  play.throwAt(13, 2, "left");
  play.open(17, 2);
  assert.ok(play.state.dungeon.oak.bossKey);
});

/** Keep away from Grumbole, throw the Cymbal when he shouts, and hit him while he is dizzy or tired. */
function fightGrumbole(sim, limit = 60 * 240, each = null) {
  const { input } = sim.game;
  for (let i = 0; i < limit; i++) {
    each?.(i);
    const { world, player } = sim;
    if (world.busy) {
      sim.talk();
      continue;
    }
    const boss = world.all("grumbole")[0];
    if (!boss) return i;
    input.releaseAll();
    const dx = boss.x - player.x, dy = boss.y - player.y;
    const facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down";
    if (boss.shouting) {
      // Get in line with him, and throw.
      if (Math.min(Math.abs(dx), Math.abs(dy)) > 12) input.press(Math.abs(dx) < Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down");
      else if (player.dir !== facing) input.press(facing);
      else if (i % 6 === 0) input.press("tool");
    } else if (boss.open) {
      if (Math.abs(dx) > 34 || Math.abs(dy) > 26) {
        if (Math.abs(dx) > 8) input.press(dx < 0 ? "left" : "right");
        if (Math.abs(dy) > 20) input.press(dy < 0 ? "up" : "down");
      } else if (player.dir !== facing) input.press(facing);
      else if (i % 18 === 0) input.press("attack");
    }
    sim.wait(1);
  }
  input.releaseAll();
  return null;
}

test("Grumbole can be won with the Cymbal, and the Voice of the bass is free", async () => {
  const play = await Player.in("burrow", 9, 7, { ...CYMBAL, dungeon: { oak: { bossKey: true } } });
  const { sim, state } = play;
  const life = state.maxLife;
  const phases = new Set();
  const ticks = fightGrumbole(sim, 60 * 240, () => phases.add(sim.world.all("grumbole")[0]?.phase));
  assert.ok(ticks, "he is free");
  assert.ok([1, 2, 3].every((phase) => phases.has(phase)));
  assert.ok(ticks > 60 * 30 && ticks < 60 * 200, `it takes ${Math.round(ticks / 60)} seconds`);
  sim.talk();
  assert.ok(state.flags["boss:grumbole"]);
  assert.ok(state.voices.includes("bass"));
  assert.equal(state.maxLife, life + 2);
  assert.equal(sim.world.all("beam").length, 1);
});
