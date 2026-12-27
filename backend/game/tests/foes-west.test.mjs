// Tests of the enemies of Prelude Meadows and Whisperwood. Run from the backend folder:
// node --test game/tests/foes-west.test.mjs
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { missingSprites } from "../../web/game/js/gfx/sprite.js";
import { missingKinds } from "../../web/game/js/entity/entity.js";
import { defineRooms } from "../../web/game/js/world/map.js";
import { startSim } from "../tools/sim.mjs";

const KINDS = ["mumble", "mumble_big", "hushbee", "restling", "muffle", "thornback", "sporeling", "webster", "owlet"];
const HITS = ["fork", "spin", "cymbal", "blast", "fire", "sun", "ice", "hook", "throw", "shot", "tone"];
const ANNOUNCE = ["ready", "swell"]; // the poses that come before an attack

const open = `
  ####################
  ${"#..................#\n".repeat(8)}
  ####################`;
defineRooms({
  id: "test_west", name: "West", theme: "wood", music: "whisperwood",
  legend: { b: { type: "mumble_big" }, c: { type: "chest", item: "key", id: "c", hidden: true } },
  rooms: {
    a: { at: [0, 0], tiles: open },
    b: {
      at: [1, 0],
      tiles: `
        ####################
        #..................#
        #........c.........#
        #..................#
        #........b.........#
        #..................#
        #..................#
        #..................#
        #..................#
        ####################`,
      logic: [{ when: "clear", do: { show: "c" } }],
    },
    c: {
      at: [0, 1],
      tiles: `
        ####################
        #....####..........#
        #....#.....~~~.....#
        #..........~~~..B..#
        #...___............#
        #...___....####....#
        #...........#......#
        #..I...B....#...T..#
        #..................#
        ####################`,
    },
  },
  spots: { start: ["a", 9, 5, "up"], b: ["b", 9, 7, "up"], c: ["c", 9, 4, "up"] },
});

/** A game with one enemy, dx and dy pixels away from the player. */
async function meet(kind, { dx = 0, dy = -44, props = {}, state = {}, spot = "start", seed = 1 } = {}) {
  const sim = await startSim({ map: "test_west", spot, state: { fork: 1, ...state }, seed });
  const { player } = sim;
  const foe = sim.world.spawn(kind, player.x + dx, player.y + dy, props);
  return { sim, foe };
}
const strike = (foe, kind, { x = foe.x, y = foe.y + 14, damage = 1 } = {}) => foe.onHit({ kind, damage, team: "hero", x, y });
const until = (sim, done, limit = 900) => {
  for (let i = 0; i < limit; i++) {
    if (done()) return true;
    sim.wait(1);
  }
  return false;
};

describe("every enemy of the west", () => {
  for (const kind of KINDS) {
    test(`${kind} can be freed, and its tough kind too`, async () => {
      const life = [];
      for (const tough of [false, true]) {
        const { sim, foe } = await meet(kind, { props: { tough } });
        life.push(foe.maxHp);
        sim.game.immortal = true;
        assert.ok(sim.fight(60 * 40), `${kind} is still there`);
        assert.ok(sim.state.freed[kind] >= 1);
      }
      assert.equal(life[1], Math.round(life[0] * 2.5));
    });

    test(`${kind} hurts who stands still, after a warning`, async () => {
      for (const tough of [false, true]) {
        const { sim, foe } = await meet(kind, { props: { tough } });
        let warned = null, before = null;
        const hurt = until(sim, () => {
          const warning = ANNOUNCE.includes(foe.anim) || foe.mark > 0.55;
          if (warning && !foe.warned) [before, warned] = [warned, sim.game.ticks];
          foe.warned = warning;
          return sim.state.life < sim.state.maxLife;
        }, 1200);
        assert.ok(hurt, `${kind} never hurts`);
        // What hurts just as it ducks again comes from the jump before.
        if (sim.game.ticks - warned < 5) warned = before;
        assert.ok(warned !== null && sim.game.ticks - warned >= 20, `${kind} hurts ${sim.game.ticks - warned} ticks after its warning`);
      }
    });

    test(`${kind} takes every kind of hit at any moment`, async () => {
      for (const [i, hit] of HITS.entries()) {
        const { sim, foe } = await meet(kind, { props: { tough: true, stats: { hp: 40 } }, seed: i + 1 });
        sim.game.immortal = true;
        for (let round = 0; round < 5; round++) {
          sim.wait(37 + i * 5 + round * 11);
          strike(foe, hit, { x: foe.x + (round % 2 ? 12 : -12) });
          if (round === 2) foe.sleep(40);
          if (round === 3) foe.freeze(30);
          if (round === 4) foe.stunned = 30;
        }
        sim.wait(140);
        assert.ok(!foe.dead && Number.isFinite(foe.x + foe.y + foe.z));
      }
    });

    test(`${kind} stays in its room and out of the walls`, async () => {
      const { sim, foe } = await meet(kind, { spot: "c", dy: 40, props: { tough: true } });
      sim.game.immortal = true;
      const moves = ["left", "down", "right", "up"];
      let far = 0;
      for (let i = 0; i < 24; i++) {
        sim.hold(moves[(i * 7) % 4], 50);
        for (const one of sim.world.foes) {
          assert.equal(sim.world.blocks(one, one.x, one.y), null, `${kind} is in a wall`);
          const { left, right, top, bottom } = sim.world.bounds;
          assert.ok(one.x > left && one.x < right && one.y > top && one.y < bottom);
        }
        far = Math.max(far, Math.hypot(foe.x - foe.home.x, foe.y - foe.home.y));
      }
      assert.ok(far > 8 || foe.dead, `${kind} does not move`);
    });

    test(`${kind} plays on without music, and sleeps where nobody looks`, async () => {
      const { sim, foe } = await meet(kind, { dy: -44 });
      sim.world.audio.music.song = null;
      sim.game.immortal = true;
      assert.ok(until(sim, () => ANNOUNCE.includes(foe.anim) || foe.mark > 0.55, 1500), `${kind} waits for a beat for ever`);
      const away = sim.world.spawn(kind, sim.player.x + 700, sim.player.y);
      sim.wait(200);
      assert.equal(away.x, away.home.x);
      assert.equal(away.script, null);
    });
  }

  test("the hook brings all of them close", async () => {
    for (const kind of KINDS) {
      const { sim, foe } = await meet(kind, { dy: -60, state: { tools: ["hook"], tool: "hook" }, props: { stats: { hp: 20 } } });
      sim.game.immortal = true;
      for (let i = 0; i < 4; i++) sim.tap("tool", 60);
      assert.ok(Number.isFinite(foe.x));
      assert.equal(sim.world.blocks(foe, foe.x, foe.y), null, kind);
    }
  });

  test("none of them follows the player through the whole world", async () => {
    for (const kind of KINDS) {
      const sim = await startSim({ map: "world", spot: "start", state: { fork: 1 } });
      const { world, player } = sim;
      sim.game.immortal = true;
      for (const one of world.foes) one.remove();
      const foe = world.spawn(kind, player.x, player.y - 30, { tough: true });
      let far = 0;
      for (let i = 0; i < 20; i++) {
        sim.hold(["right", "right", "up", "down"][i % 4], 40);
        far = Math.max(far, Math.hypot(foe.x - foe.home.x, foe.y - foe.home.y));
      }
      assert.ok(far < 260, `${kind} went ${Math.round(far)} pixels away`);
    }
  });
});

describe("what each of them is about", () => {
  test("a big mumble comes apart, and the room is clear after both halves", async () => {
    const sim = await startSim({ map: "test_west", spot: "b", state: { fork: 1 } });
    sim.game.immortal = true;
    const [big] = sim.world.all("mumble_big");
    big.hp = 1;
    strike(big, "fork");
    sim.wait(5);
    assert.equal(sim.world.all("mumble").length, 2);
    assert.equal(sim.world.find("c"), undefined);
    assert.ok(sim.fight());
    sim.wait(30);
    assert.ok(sim.world.find("c"), "the chest does not appear");
  });

  test("mumbles hop together, and a tough one splashes", async () => {
    const { sim, foe } = await meet("mumble", { dx: -40, props: { tough: true } });
    const other = sim.world.spawn("mumble", foe.x + 80, foe.y);
    sim.game.immortal = true;
    let together = 0, drops = 0;
    until(sim, () => {
      if (foe.anim === "jump" && other.anim === "jump") together++;
      drops = Math.max(drops, sim.world.all("shot").length);
      return false;
    }, 400);
    assert.ok(together > 60, `${together} ticks in the air together`);
    assert.ok(drops >= 4);
  });

  test("a hushbee that stings a wall sees stars", async () => {
    const { sim, foe } = await meet("hushbee", { dy: 30 });
    sim.game.immortal = true;
    sim.put(9, 1);
    assert.ok(until(sim, () => foe.stunned > 0, 1500));
    assert.ok(until(sim, () => foe.z > 8, 300), "it does not take off again");
  });

  test("the circle of a restling is safe outside, and a cymbal breaks it off", async () => {
    const { sim, foe } = await meet("restling", { dy: -30 });
    assert.ok(until(sim, () => sim.world.all("restling_ring").length === 1));
    sim.put(9, 8);
    sim.wait(90);
    assert.equal(sim.state.life, sim.state.maxLife);
    sim.put(9, 4);
    assert.ok(until(sim, () => sim.world.all("restling_ring").length === 1, 600));
    strike(foe, "cymbal", { damage: 0.5 });
    sim.wait(12);
    assert.equal(sim.world.all("restling_ring").length, 0);
  });

  test("a muffle stops blows from the front only, and the hook bares it", async () => {
    const { sim, foe } = await meet("muffle", { dy: -60 });
    sim.wait(2);
    foe.dir = "down";
    strike(foe, "fork", { y: foe.y + 14 });
    assert.equal(foe.hp, 3);
    strike(foe, "fork", { y: foe.y - 14 });
    assert.equal(foe.hp, 2);
    foe.safe = 0;
    strike(foe, "hook", { damage: 0.5 });
    assert.ok(foe.bare);
    foe.safe = 0;
    strike(foe, "fork");
    assert.ok(foe.hp < 1);
  });

  test("a thornback rolls into the wall, and lies on its back", async () => {
    const { sim, foe } = await meet("thornback", { dy: -50 });
    assert.ok(until(sim, () => foe.anim === "roll"));
    const { hp } = foe;
    strike(foe, "fork");
    assert.equal(foe.hp, hp, "the fork goes through its thorns");
    sim.game.immortal = true;
    assert.ok(until(sim, () => foe.upset, 200));
    strike(foe, "fork");
    assert.ok(foe.hp < hp);
  });

  test("a sporeling sleeps until somebody comes close, and its cloud can be blown away", async () => {
    const { sim, foe } = await meet("sporeling", { dy: -64 });
    sim.wait(200);
    assert.equal(foe.anim, "sleep");
    sim.game.immortal = true;
    sim.put(9, 3);
    assert.ok(until(sim, () => sim.world.all("spore_cloud").length === 1, 400));
    sim.wait(10);
    const [cloud] = sim.world.all("spore_cloud");
    strike(cloud, "cymbal");
    sim.wait(20);
    assert.ok(cloud.dead);
    const other = sim.world.spawn("sporeling", 60, 60);
    strike(other, "fork");
    assert.ok(other.dead, "a blow in its sleep counts double");
  });

  test("a webster drops where the player was, and noise brings it down", async () => {
    const { sim, foe } = await meet("webster", { dx: 30 });
    sim.game.immortal = true;
    assert.ok(until(sim, () => foe.mark > 0.6));
    assert.equal(strike(foe, "fork"), false, "the fork reaches the sky");
    const { x, y } = foe;
    assert.ok(Math.hypot(x - sim.player.x, y - sim.player.y) < 6);
    sim.put(3, 7);
    assert.ok(until(sim, () => foe.z === 0, 200));
    assert.ok(Math.hypot(x - foe.x, y - foe.y) < 2);
    assert.ok(until(sim, () => foe.hanging && foe.z > 40, 900));
    strike(foe, "cymbal", { damage: 0.5 });
    sim.wait(60);
    assert.equal(foe.z, 0);
  });

  test("an owlet flutters aside once, and dozes after its swoop", async () => {
    const { sim, foe } = await meet("owlet", { dy: -40 });
    sim.game.immortal = true;
    sim.wait(4);
    const { hp } = foe;
    assert.ok(strike(foe, "fork"));
    assert.equal(foe.hp, hp);
    sim.wait(16);
    strike(foe, "fork");
    assert.ok(foe.hp < hp);
    assert.ok(until(sim, () => foe.anim === "tired", 600));
  });
});

test("nothing is missing", () => {
  assert.deepEqual(missingSprites().filter((name) => /mumble|hushbee|restling|muffle|thornback|spor|webster|web_|owl/.test(name)), []);
  assert.deepEqual(missingKinds().filter((name) => KINDS.includes(name)), []);
});
