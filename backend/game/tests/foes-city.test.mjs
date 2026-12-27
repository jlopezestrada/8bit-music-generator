// Tests of the machines of the dungeons, and of the enemies of Cadence and the Silent Opera.

import test from "node:test";
import assert from "node:assert/strict";
import { startSim } from "../tools/sim.mjs";
import { defineRooms } from "../../web/game/js/world/map.js";
import { missingSprites } from "../../web/game/js/gfx/sprite.js";

const SHOTS = process.env.SHOTS; // a folder for pictures of what happens here
const shot = (sim, name, scale = 2) => SHOTS && sim.shot(`${SHOTS}/${name}.png`, scale);

defineRooms({
  id: "machines", name: "Workshop", theme: "mill", music: "mill", dungeon: false,
  rooms: {
    gears: {
      at: [0, 0],
      tiles: `
        ####################
        #..................#
        #.g..h.....s.......#
        #..................#
        #..____............#
        #..____....0.1.2.34#
        #..____............#
        #..____....5.6.7...#
        #..................#
        ####################`,
      legend: {
        g: { type: "gear", size: "small", solid: true }, h: { type: "gear", size: "big", dir: "left", solid: true },
        s: { type: "spin_gear", size: 3 },
        0: { type: "beat_block", colour: "red", on: [0, 1] }, 1: { type: "beat_block", colour: "blue", on: [2, 3] },
        2: { type: "beat_block", colour: "green", on: [0, 2] }, 3: { type: "beat_block", colour: "yellow", on: [1, 3] }, 4: { type: "beat_block", colour: "purple" },
        5: { type: "beat_block", colour: "red", floor: true, on: [0, 1] }, 6: { type: "beat_block", colour: "blue", floor: true, on: [2, 3] }, 7: { type: "beat_block", colour: "yellow", floor: true, on: [0, 1, 2] },
      },
    },
    danger: {
      at: [1, 0],
      tiles: `
        ####################
        #.c..c..r.....b....#
        #..................#
        #.......u..........#
        #..................#
        #..o.........s.....#
        #..................#
        #..................#
        #.f.....p.w........#
        ####################`,
      legend: {
        c: { type: "crusher", beat: [2, 2] }, r: { type: "crusher", dir: "right", length: 3, beat: [2, 2] }, u: { type: "crusher", dir: "down", beat: [2], id: "late" },
        o: { type: "cannon", dir: "right", beat: 2 }, s: { type: "spinner", length: 2, count: 2 },
        f: { type: "fan", dir: "right", length: 12, id: "fan" }, p: { type: "pot" }, w: { type: "block", id: "w" },
        b: { type: "bellows", dir: "down", length: 3 },
      },
    },
    light: {
      at: [0, 1], dark: 0.8,
      tiles: `
        ####################
        #..................#
        #.l......m.....n...#
        #..................#
        #..................#
        #........t.........#
        #.......#x#........#
        #.......#x#........#
        #..q......r........#
        ####################`,
      legend: {
        l: { type: "beam_source", dir: "right" }, m: { type: "mirror", face: "nw", id: "m" }, n: { type: "mirror", face: "ne", push: true }, t: { type: "beam_target", id: "a" },
        x: { type: "ghost_wall" }, q: { type: "bounce_shroom", dir: "right", tiles: 3 }, r: { type: "torch", lit: true },
      },
    },
    song: {
      at: [1, 1],
      tiles: `
        ####################
        #.........w........#
        #..................#
        #...a..b..c..d..e..#
        #..................#
        #..................#
        #......____........#
        #......kkkk........#
        #......____........#
        ####################`,
      legend: {
        w: { type: "echo_statue", id: "s", notes: "up left a right" },
        a: { type: "tone_stone", tone: "a" }, b: { type: "tone_stone", tone: "up" }, c: { type: "tone_stone", tone: "down" }, d: { type: "tone_stone", tone: "left" }, e: { type: "tone_stone", tone: "right" },
        k: { type: "crumble" },
      },
    },
  },
  spots: { start: ["gears", 9, 1, "down"], danger: ["danger", 9, 4, "down"], light: ["light", 4, 4, "down"], song: ["song", 9, 5, "up"] },
});

const KINDS = ["usher", "bowblade", "metronome", "dancer", "silencer"];
defineRooms({
  id: "stage", name: "Stage", theme: "opera", music: "opera", dungeon: false,
  legend: Object.fromEntries(KINDS.map((type) => [type[0], { type }])),
  rooms: Object.fromEntries(KINDS.map((type, i) => [type, {
    at: [i, 0],
    tiles: `
      ####################
      #..................#
      #..................#
      #....I........I....#
      #........${type[0]}.........#
      #..................#
      #....I........I....#
      #..................#
      #..................#
      ####################`,
  }])),
  spots: Object.fromEntries(KINDS.map((type) => [type, [type, 9, 7, "up"]])),
});

/** A game in one of the rooms above. */
async function visit(spot, state = {}) {
  const sim = await startSim({ map: "machines", spot, state: { fork: 1, ...state } });
  sim.life = () => sim.state.life;
  return sim;
}

const at = (sim, type, n = 0) => sim.world.all(type)[n];

test("machines look right", async () => {
  for (const spot of ["start", "danger", "light", "song"]) {
    const sim = await visit(spot);
    sim.game.immortal = true;
    sim.wait(90);
    shot(sim, `room-${spot}`);
  }
  assert.deepEqual(missingSprites(), []);
});

test("a large gear turns who stands on it", async () => {
  const sim = await visit("start");
  sim.put(12, 2, "up");
  const gear = at(sim, "spin_gear");
  const angles = [];
  for (let i = 0; i < 6; i++) {
    angles.push(Math.atan2(sim.player.y - gear.y, sim.player.x - gear.x));
    sim.wait(20);
  }
  assert.ok(new Set(angles.map((angle) => angle.toFixed(1))).size > 3, `turned: ${angles}`);
  assert.notEqual(sim.player.dir, "up");
});

test("blocks of the beat come and go, and never catch the player", async () => {
  const sim = await visit("start");
  const red = at(sim, "beat_block", 0), blue = at(sim, "beat_block", 1);
  let seen = 0;
  sim.wait(240, () => {
    if (red.up !== blue.up) seen++;
  });
  assert.ok(seen > 230, `${seen} ticks of 240 with only one of them`);
  sim.put(blue.tx, blue.ty);
  while (!blue.up && sim.world.age < 900) {
    sim.wait(1);
    if (sim.world.age > 700) break;
  }
  assert.equal(blue.up, false, "it waits until nobody is there");
  sim.goTo(blue.tx, blue.ty + 1);
  sim.wait(240);
  assert.equal(sim.world.blocks(sim.player, sim.player.x, sim.player.y), null);
  // As floors over a pit.
  const floor = sim.world.all("beat_block").find((one) => one.props.floor && one.props.colour === "yellow");
  sim.world.setTile(floor.tx, floor.ty, { ground: "pit" });
  while (!floor.up) sim.wait(1);
  sim.put(floor.tx, floor.ty);
  sim.wait(10);
  assert.equal(sim.player.state, "walk");
  while (floor.up) sim.wait(1);
  sim.wait(4);
  assert.equal(sim.player.state, "fall");
});

test("hammers warn, hurt and block", async () => {
  const sim = await visit("danger");
  const late = sim.world.find("late");
  sim.put(late.tx, late.ty);
  const life = sim.life();
  let warned = 0;
  for (let i = 0; i < 400 && sim.life() === life; i++) {
    sim.wait(1);
    warned = late.warned || late.down ? warned + 1 : 0;
  }
  assert.ok(sim.life() < life);
  assert.ok(warned >= 20, `it warned for ${warned} ticks`);
  const ram = sim.world.all("crusher").find((one) => one.dir === "right");
  sim.player.safe = 0;
  const before = sim.life();
  sim.put(ram.tx + 2, ram.ty);
  sim.wait(240);
  assert.ok(sim.life() < before);
});

test("a fan pushes the player and shots until a block stops it", async () => {
  const sim = await visit("danger");
  sim.put(23, 8);
  sim.wait(60);
  assert.ok(sim.player.tx > 24, `${sim.player.tx}`);
  const block = at(sim, "block");
  sim.put(block.tx + 1, 8);
  const { x } = sim.player;
  sim.wait(60);
  assert.equal(sim.player.x, x, "sheltered");
  // Bellows blow with the beat, down to the south.
  const bellows = at(sim, "bellows");
  sim.put(bellows.tx, bellows.ty + 1);
  sim.wait(200);
  assert.ok(sim.player.ty > bellows.ty + 1);
});

test("a cannon shoots on the beat and a spinner hurts", async () => {
  const sim = await visit("danger");
  const cannon = at(sim, "cannon");
  let shots = 0, last = null;
  sim.game.immortal = true;
  sim.wait(300, () => {
    const newest = sim.world.all("shot").at(-1);
    if (newest && newest !== last) {
      last = newest;
      shots++;
      assert.ok(sim.world.beat.phase < 0.1);
    }
  });
  assert.ok(shots >= 3, `${shots} shots`);
  sim.game.immortal = false;
  const spinner = at(sim, "spinner");
  const life = sim.life();
  sim.put(spinner.tx, spinner.ty + 2);
  for (const shotNow of sim.world.all("shot")) shotNow.remove();
  cannon.remove();
  sim.wait(300);
  assert.ok(sim.life() < life);
});

test("light goes from mirror to mirror", async () => {
  const sim = await visit("light");
  const target = sim.world.find("a"), mirror = sim.world.find("m");
  sim.wait(60);
  assert.equal(target.on, false);
  sim.goTo(mirror.tx, mirror.ty + 1);
  sim.hold("up", 4);
  for (let i = 0; i < 3 && mirror.face !== "sw"; i++) sim.tap("attack", 30);
  assert.equal(mirror.face, "sw");
  sim.goTo(5, 15);
  sim.wait(50);
  assert.equal(target.on, true);
  assert.ok(sim.world.signals.get("light/beam:a"));
  shot(sim, "beam", 3);
  // A block in its way stops it.
  sim.world.spawn("block", target.x, target.y - 16);
  sim.wait(60);
  assert.equal(target.on, false);
  assert.ok(!sim.world.signals.get("light/beam:a"));
});

test("a wall that is not there, a mushroom and a floor that falls", async () => {
  let sim = await visit("light");
  assert.ok(sim.goTo(9, 18), "through the wall");
  assert.ok(sim.goTo(9, 16));
  shot(sim, "ghost", 4);
  assert.ok(sim.state.flags["ghost:machines:9,16"]);
  assert.ok(sim.world.blocks({ mover: "walk", w: 8, h: 8 }, sim.player.x, sim.player.y), "it stops the others");
  const shroom = at(sim, "bounce_shroom");
  sim.goTo(5, 14);
  sim.goTo(1, 18);
  sim.put(shroom.tx - 1, shroom.ty, "right");
  sim.hold("right", 10);
  let high = 0;
  for (let i = 0; i < 26; i++) high = Math.max(high, sim.wait(1).player.z);
  assert.ok(high > 20, `z ${high}`);
  shot(sim, "bounce", 3);
  sim.wait(40);
  assert.equal(sim.player.tx, shroom.tx + 3);
  assert.equal(sim.player.state, "walk");
  sim = await visit("song");
  const slab = at(sim, "crumble", 1);
  sim.put(slab.tx, slab.ty);
  sim.wait(24);
  assert.equal(sim.player.state, "walk");
  sim.wait(20);
  assert.equal(sim.player.state, "fall");
  sim.goTo(23, 15);
  sim.wait(240);
  assert.equal(slab.state, "whole");
});

test("a statue wants to hear its song", async () => {
  const sim = await visit("song", { tools: ["cymbal"], tool: "cymbal" });
  const statue = at(sim, "echo_statue");
  sim.sounds.length = 0;
  sim.wait(260);
  assert.deepEqual(sim.sounds.filter((name) => name.startsWith("play_")).slice(0, 4), ["play_up", "play_left", "play_a", "play_right"]);
  const hit = (tone) => {
    const stone = sim.world.all("tone_stone").find((one) => one.tone === tone);
    sim.goTo(stone.tx, stone.ty + 1);
    sim.hold("up", 6);
    sim.tap("attack", 24);
  };
  hit("up");
  assert.equal(statue.heard, 1);
  hit("down");
  assert.equal(statue.heard, 0);
  assert.ok(sim.sounds.includes("miss"));
  for (const tone of ["up", "left", "a"]) hit(tone);
  shot(sim, "statue", 3);
  hit("right");
  assert.ok(statue.solved);
  assert.ok(sim.world.signals.get("song/song:s"));
});

/** A stage with one enemy, which is returned too. */
async function stage(type, state = {}, props = {}) {
  const sim = await startSim({ map: "stage", spot: type, state: { fork: 1, ...state }, seed: 7 });
  let foe = sim.world.foes[0];
  if (Object.keys(props).length) {
    const { x, y } = foe;
    foe.remove();
    foe = sim.world.spawn(type, x, y, props);
  }
  return { sim, foe, world: sim.world };
}

/** When each one is in the middle of its attack. */
const ATTACKS = {
  usher: (foe) => foe.anim === "ready" && foe.out < -5,
  bowblade: (foe) => Boolean(foe.line),
  metronome: (foe) => foe.anim === "shoot",
  dancer: (foe) => foe.whirls,
  silencer: (foe) => foe.anim === "shh",
};

for (const type of KINDS) {
  test(`${type}: it hurts who stands still, after a warning`, async () => {
    for (const props of [{}, { tough: true }]) {
      const { sim, foe, world } = await stage(type, {}, props);
      const life = sim.state.life;
      let warned = null, waited = 0;
      while (sim.state.life === life && waited++ < 60 * 30) {
        // The petals of the dancer tell where a rose will come from.
        const calls = sim.sounds.length;
        sim.wait(1);
        if (sim.sounds.slice(calls).some((name) => name === "charge_enemy" || name === "teleport")) warned = world.age;
      }
      assert.ok(sim.state.life < life, `${type} hurts in ${waited} ticks`);
      assert.ok(warned !== null && world.age - warned >= 20, `warned ${world.age - warned} ticks before`);
      assert.ok(foe.hp > 0);
    }
  });

  test(`${type}: it can be won, also the tough one`, async () => {
    for (const props of [{}, { tough: true }]) {
      const { sim, foe } = await stage(type, props.tough ? { fork: 2 } : {}, props);
      sim.game.immortal = true;
      if (!props.tough) {
        for (let i = 0; i < 1800 && !ATTACKS[type](foe); i++) sim.wait(1);
        assert.ok(ATTACKS[type](foe), "it attacks");
        sim.wait(4);
        shot(sim, `foe-${type}`, 3);
      }
      const from = sim.world.age;
      assert.ok(sim.fight(60 * 120), `${type} ${JSON.stringify(props)} was won, ${foe.hp} left`);
      if (SHOTS) console.log(type, props, `won in ${Math.round((sim.world.age - from) / 60)} s`);
    }
  });

  test(`${type}: nothing breaks it, and it stays where it belongs`, async () => {
    const { sim, foe, world } = await stage(type, {}, { tough: true });
    sim.game.immortal = true;
    const { bounds } = world;
    for (const kind of ["fork", "spin", "cymbal", "blast", "fire", "sun", "ice", "hook", "throw", "shot", "touch"]) {
      for (let i = 0; i < 4; i++) {
        foe.hp = foe.maxHp;
        foe.onHit({ kind, damage: 1, team: "hero", x: foe.x + 10, y: foe.y + 6, time: 40, source: sim.player });
        sim.wait(45);
        assert.ok(!foe.dead);
        assert.ok(foe.x > bounds.left && foe.x < bounds.right && foe.y > bounds.top && foe.y < bounds.bottom, `${kind} ${foe.x} ${foe.y}`);
        assert.notEqual(world.blocks({ mover: foe.mover, w: foe.w - 2, h: foe.h - 2, overlaps: () => true }, foe.x, foe.y), "tile");
      }
    }
    foe.sleep(60);
    sim.wait(20);
    foe.push(1, 0, 5);
    sim.wait(300);
    sim.player.hidden = true;
    sim.wait(400);
    assert.ok(Math.hypot(foe.x - foe.home.x, foe.y - foe.home.y) < 200);
    assert.deepEqual(missingSprites(), []);
  });
}

test("the shield of an usher stops the fork until the hook takes it", async () => {
  const { sim, foe } = await stage("usher");
  foe.dir = "down";
  const hit = (kind) => foe.onHit({ kind, damage: 1, team: "hero", x: foe.x, y: foe.y + 20 });
  hit("fork");
  assert.equal(foe.hp, 6);
  hit("hook");
  foe.safe = foe.stunned = 0;
  foe.hp = 6;
  hit("fork");
  assert.equal(foe.hp, 5);
  assert.ok(sim.sounds.includes("bounce"));
});

test("the fork sends the notes of a metronome back", async () => {
  const { sim, foe } = await stage("metronome", { fork: 1 });
  sim.game.immortal = true;
  for (let i = 0; i < 60 * 40 && foe.hp === 7; i++) {
    const note = sim.world.all("shot").find((one) => one.props.returnable && one.team === "foe" && one.distance(sim.player) < 26);
    if (note) note.onHit({ kind: "fork", team: "hero", damage: 1, x: sim.player.x, y: sim.player.y });
    sim.wait(1);
  }
  assert.ok(foe.hp < 7);
  assert.ok(foe.pace < 4, "and then it counts faster");
});

test("no tool works close to a silencer", async () => {
  const { sim, foe } = await stage("silencer", { tools: ["cymbal"], tool: "cymbal" });
  sim.game.immortal = true;
  sim.wait(60);
  sim.player.place(foe.x + 20, foe.y + 10, "down");
  sim.wait(3);
  sim.tap("tool", 3);
  assert.equal(sim.world.all("cymbal").length, 0);
  foe.defeat({});
  sim.wait(12);
  sim.tap("tool", 3);
  assert.equal(sim.world.all("cymbal").length, 1);
});
