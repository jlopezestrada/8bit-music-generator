// Plays the menu, the shop, the melodies and the jukebox.

import test from "node:test";
import assert from "node:assert/strict";
import { startSim } from "../tools/sim.mjs";
import { missingSprites } from "../../web/game/js/gfx/sprite.js";
import { missingAudio } from "../../web/game/js/core/sound.js";
import { newState, VOICES } from "../../web/game/js/core/state.js";
import { CHARMS } from "../../web/game/js/data/items.js";
import { SONGS } from "../../web/game/js/data/songs.js";
import { QUESTS } from "../../web/game/js/story/quests.js";
import { MELODIES } from "../../web/game/js/world/melodies.js";
import * as atlas from "../../web/game/js/world/atlas.js";
import { listQuests } from "../../web/game/js/scenes/menu.js";
import { unlockedSongs } from "../../web/game/js/scenes/jukebox.js";
import { nextThing, fit } from "../../web/game/js/sprites/screens-play.js";
import { textWidth } from "../../web/game/js/gfx/font.js";

const PAGES = ["bag", "map", "book", "charm", "note", "gear"];
const RICH = () => ({
  fork: 1, tools: ["cymbal", "drum", "hook"], tool: "cymbal", drums: 4, notes: 150, pieces: 2, scarf: 1, gear: { gloves: true },
  items: { potion_red: 1, letter: 1 }, charms: ["heart", "note", "boot"], charmSlots: 2, melodies: ["home", "rain", "sleep"], voices: ["bass"],
});

/** What the player sees, as a text that changes when the picture does. */
const picture = (sim) => Buffer.from(sim.draw().pixels).toString("latin1");

test.after(() => {
  assert.deepEqual(missingSprites(), []);
  assert.deepEqual(missingAudio(), []);
});

test("the menu opens, turns its pages both ways, and closes", async () => {
  const sim = await startSim({ map: "test", state: RICH() });
  sim.tap("menu", 12);
  assert.equal(sim.game.scene.name, "menu");
  const seen = new Set();
  for (const page of PAGES) {
    assert.equal(sim.game.scene.pageName, page);
    seen.add(picture(sim));
    sim.tap("next", 16);
  }
  assert.equal(seen.size, PAGES.length);
  assert.equal(sim.game.scene.pageName, "bag");
  sim.tap("prev", 16);
  assert.equal(sim.game.scene.pageName, "gear");
  const ticks = sim.state.ticks;
  sim.wait(30);
  assert.equal(sim.state.ticks, ticks, "the world waits");
  sim.tap("menu", 3);
  assert.equal(sim.game.scene.name, "play");
  sim.tap("map", 12);
  assert.equal(sim.game.scene.pageName, "map");
  sim.tap("map", 3);
  assert.equal(sim.game.scene.name, "play");
});

test("an empty menu works too", async () => {
  const sim = await startSim({ map: "test" });
  sim.tap("menu", 12);
  for (const page of PAGES) {
    assert.equal(sim.game.scene.pageName, page);
    for (const button of ["up", "down", "attack", "tool"]) sim.tap(button, 2);
    if (sim.game.scene.name === "options") sim.game.closeScene(null);
    if (sim.game.scene.name === "play") { // Tick had a hint
      sim.talk();
      sim.tap("menu", 12);
    }
    if (page === "gear") break;
    sim.game.scene.show(PAGES.indexOf(page) + 1);
    sim.wait(16);
  }
});

test("the bag puts a tool on the button", async () => {
  const sim = await startSim({ map: "test", state: RICH() });
  sim.tap("menu", 12);
  sim.tap("right", 2);
  sim.tap("attack", 2);
  assert.equal(sim.state.tool, "drum");
  sim.tap("right", 2);
  sim.tap("tool", 2);
  assert.equal(sim.state.tool, "hook");
  sim.tap("left", 2);
  sim.tap("left", 2);
  assert.equal(sim.game.scene.pageName, "bag");
  sim.tap("left", 16);
  assert.equal(sim.game.scene.pageName, "gear", "the page turns at its edge");
});

test("charms go on and off, and need a free thread", async () => {
  const sim = await startSim({ map: "test", state: RICH() });
  sim.game.openScene("menu", { page: "charms" });
  const page = sim.wait(12).game.scene.page, ids = Object.keys(CHARMS);
  const choose = (id) => { page.at = ids.indexOf(id); sim.tap("attack", 2); };
  choose("heart");
  choose("note");
  assert.deepEqual(sim.state.worn, ["heart", "note"]);
  choose("boot");
  assert.deepEqual(sim.state.worn, ["heart", "note"]);
  assert.ok(sim.sounds.includes("error"));
  choose("heart");
  choose("boot");
  choose("skull"); // not found yet
  assert.deepEqual(sim.state.worn, ["note", "boot"]);
  assert.ok(sim.sounds.includes("swap"));
});

test("the notebook has the story first and finished quests last", async () => {
  const sim = await startSim({ map: "test", state: { ...RICH(), flags: { a_done: true, step2: true } } });
  const before = Object.keys(QUESTS).map((id) => [id, QUESTS[id]]);
  for (const id of Object.keys(QUESTS)) delete QUESTS[id];
  try {
    Object.assign(QUESTS, {
      a: { name: "Done", region: "Here", start: null, done: "a_done", steps: [[null, "All done."]] },
      b: { name: "Open", region: "Here", start: null, done: "never", steps: [[null, "One."], ["step2", "Two."], ["step3", "Three."]] },
      c: { name: "Unknown", region: "Here", start: "never", done: "never", steps: [] },
      d: { name: "Story", region: "Everywhere", start: null, done: "won", main: true, at: { x: 100, y: 100 }, steps: [[null, "Go on. Press {attack}."]] },
    });
    for (let i = 0; i < 14; i++) QUESTS[`more${i}`] = { name: `One more of many things to do, number ${i}`, start: null, done: "never", steps: [[null, "Do it."]] };
    const quests = listQuests(sim.world);
    assert.equal(quests[0].id, "d");
    assert.equal(quests.at(-1).id, "a");
    assert.ok(!quests.some(({ id }) => id === "c"));
    assert.equal(quests.find(({ id }) => id === "b").text, "Two.");
    sim.game.openScene("menu", { page: "notebook" });
    sim.wait(12);
    for (let i = 0; i < 20; i++) sim.tap("down", 1).draw();
    assert.equal(sim.game.scene.page.quests[sim.game.scene.page.at].id, "a");
    sim.tap("map", 16);
    assert.ok(sim.game.scene.page.markers.some(({ kind }) => kind === "map_goal"));
  } finally {
    for (const id of Object.keys(QUESTS)) delete QUESTS[id];
    for (const [id, quest] of before) QUESTS[id] = quest;
  }
});

test("the map of the world shows only what was seen", async () => {
  const sim = await startSim({ state: RICH() });
  sim.talk();
  sim.wait(20);
  assert.ok(Object.keys(sim.state.visited.squares).length >= 1);
  const small = atlas.mapView(sim.state).image.data.slice();
  const world = atlas.worldPicture();
  assert.equal(world.w, 240);
  assert.equal(world.h, 160);
  assert.ok(!world.data.includes(0), "every tile has a colour");
  for (let x = 0; x < 24; x++) for (let y = 0; y < 16; y++) sim.state.visited.squares[`${x},${y}`] = 1;
  const { image, clouds } = atlas.mapView(sim.state);
  assert.equal(clouds.length, 0);
  assert.deepEqual(image.data, world.data);
  assert.notDeepEqual(small, world.data);
  sim.tap("map", 14);
  const { page } = sim.game.scene;
  assert.equal(page.markers[0].kind, "map_chip");
  assert.equal(page.markers[0].x, sim.player.tx);
  sim.tap("attack", 3);
  assert.equal(page.zoom, 2);
  sim.hold(["right", "down"], 30);
  sim.tap("roll", 3);
  assert.equal(sim.game.scene.name, "menu", "the first step back is out of the zoom");
  assert.equal(page.zoom, 1);
});

test("every dungeon has a map with its rooms, chests and guardian", async () => {
  const sim = await startSim({ map: "test", state: { ...RICH(), dungeon: { test: { map: true, compass: true } } } });
  const { world } = sim;
  assert.equal(atlas.closedChests(world).length, 1);
  sim.state.flags["chest:test:7,8"] = true;
  assert.equal(atlas.closedChests(world).length, 0);
  assert.deepEqual(atlas.knownExits(world.map, world.room, sim.state).map(({ side, open }) => [side, open]), [["e", false], ["s", false]]);
  const { options } = world.map;
  world.map.options = { ...options, dungeon: true };
  sim.tap("map", 12);
  const all = picture(sim);
  assert.ok(sim.game.scene.page.dungeon);
  sim.state.dungeon.test = {};
  assert.notEqual(picture(sim), all);
  sim.tap("menu", 2);

  for (const { id } of atlas.listDungeons()) {
    world.load(id, "start");
    sim.state.dungeon[id] = { map: true, compass: true };
    sim.game.openScene("menu", { page: "map" });
    sim.wait(12).draw();
    assert.ok(atlas.guardianRoom(world.map), `${id} has a guardian`);
    sim.game.closeScene();
  }
});

test("the system page saves, and leaves after asking", async () => {
  const sim = await startSim({ map: "test", state: RICH() });
  sim.game.openScene("menu", { page: "system" });
  sim.wait(12);
  sim.tap("attack", 4);
  assert.equal(sim.game.store.load(0).notes, 150);
  sim.tap("up", 2);
  sim.tap("attack", 2);
  sim.tap("attack", 2); // no, keep playing
  assert.equal(sim.game.scene.name, "menu");
  sim.tap("attack", 2);
  sim.tap("roll", 2);
  assert.equal(sim.game.scene.name, "menu");
  sim.tap("attack", 2);
  sim.tap("down", 2);
  sim.tap("attack", 2);
  assert.equal(sim.game.scene.name, "title");
});

const keysOf = (id) => MELODIES[id].keys;

test("a melody forgives wrong notes, and then takes Chip to a bell", async () => {
  const sim = await startSim({ map: "test", state: { ...RICH(), bells: ["test"] } });
  sim.game.openScene("menu", { page: "songs" });
  sim.wait(12);
  sim.tap("attack", 2);
  assert.equal(sim.game.scene.name, "melody");
  assert.equal(sim.player.posed, "play");
  sim.tap("up", 2);
  sim.tap("up", 2);
  assert.equal(sim.game.scene.mode, "wrong");
  sim.wait(50);
  assert.equal(sim.game.scene.mode, "play");
  for (const key of keysOf("home")) sim.tap(key, 3);
  assert.equal(sim.game.scene.mode, "won");
  assert.ok(sim.game.audio.audio.music.jingles.includes("j_learn"));
  sim.wait(110);
  assert.equal(sim.game.scene.mode, "bells");
  sim.wait(10).draw();
  sim.tap("left", 2);
  sim.tap("attack", 1);
  assert.equal(sim.game.scene.name, "play", "the menu closes too");
  sim.wait(90);
  const [bell] = atlas.rungBells(sim.state);
  assert.deepEqual([sim.world.map.id, sim.player.tx, sim.player.ty], [bell.map, bell.x, bell.y]);
});

test("every bell of the world has a free place in front of it", async () => {
  const sim = await startSim({ map: "test" });
  for (const bell of atlas.listBells()) {
    sim.world.load(bell.map, bell);
    sim.wait(2);
    const { player, world } = sim;
    assert.ok(!world.tileBlocks(player.tx, player.ty, player), `${bell.bell} is in the open`);
    assert.ok(!world.solids.some((thing) => thing.solid && thing.overlaps(player)), `nothing stands at ${bell.bell}`);
  }
});

test("playing freely finds the melodies that Chip knows, and only those", async () => {
  const sim = await startSim({ map: "test", state: RICH() });
  let result;
  sim.world.run(function* (c) { result = yield* c.scene("melody", { id: null }); });
  sim.wait(4);
  for (const key of keysOf("dusk")) sim.tap(key, 2);
  assert.equal(sim.game.scene.mode, "play", "Dusk and Dawn is not known yet");
  for (const key of ["up", "down", ...keysOf("sleep")]) sim.tap(key, 2);
  assert.equal(sim.game.scene.mode, "won");
  sim.wait(120);
  assert.equal(result.id, "sleep");
  assert.equal(sim.game.scene.name, "play");
  assert.equal(sim.player.posed, null);

  sim.world.run(function* (c) { result = yield* c.scene("melody", { keys: ["up", "down"], name: "A riddle", still: true }); });
  sim.wait(4);
  sim.tap("up", 2);
  sim.tap("down", 120);
  assert.deepEqual(result.keys, ["up", "down"]);
  sim.world.run(function* (c) { result = yield* c.scene("melody", { id: "rain" }); });
  sim.wait(4);
  sim.tap("roll", 6);
  assert.equal(result, null);
});

test("the Rain Song makes rain under the open sky", async () => {
  const sim = await startSim({ state: { ...RICH(), flags: { awake: true } } });
  sim.talk();
  sim.game.openScene("melody", { id: "rain" });
  for (const key of keysOf("rain")) sim.tap(key, 2);
  sim.wait(120);
  assert.equal(sim.world.weather.override, "rain");
});

test("the shop sells, counts its stock, and asks before dear things", async () => {
  const sim = await startSim({ map: "test", state: { ...RICH(), life: 2 } });
  let bought = null;
  sim.world.run(function* (c) {
    bought = yield* c.scene("shop", {
      who: "fiddle", title: "Fiddle's",
      items: [
        { item: "potion_red", price: 10, stock: 2, flag: "bought_tonic" }, { item: "drums:10", price: 5 }, { item: "life", price: 5 },
        { item: "charm_spiral", price: 101 }, { item: "honey", price: 900 }, { item: "pearl", price: 1, when: "voice:lead" },
      ],
    });
  });
  sim.wait(12);
  const shop = sim.game.scene;
  assert.equal(shop.goods.length, 5);
  sim.tap("attack", 3);
  assert.equal(sim.state.items.potion_red, 2);
  assert.ok(!sim.state.flags.bought_tonic);
  sim.tap("attack", 3);
  assert.ok(sim.state.flags.bought_tonic);
  assert.ok(shop.soldOut(shop.goods[0]));
  sim.tap("attack", 3);
  assert.equal(sim.state.notes, 130);
  sim.tap("right", 2);
  sim.tap("attack", 3);
  assert.equal(sim.state.drums, 10);
  sim.tap("attack", 3); // no room for more
  assert.equal(sim.state.notes, 125);
  sim.tap("right", 2);
  sim.tap("attack", 3);
  assert.equal(sim.state.life, 4);
  sim.tap("right", 2);
  sim.tap("attack", 3);
  assert.ok(shop.asking);
  sim.tap("down", 2);
  sim.tap("attack", 3);
  assert.equal(sim.state.notes, 120, "not today");
  sim.tap("attack", 3);
  sim.tap("attack", 60);
  assert.equal(sim.state.notes, 19);
  assert.ok(sim.state.charms.includes("spiral"));
  assert.ok(shop.soldOut(shop.goods[3]));
  sim.tap("down", 2);
  sim.tap("attack", 30);
  assert.equal(shop.speech.mood, "sad");
  assert.equal(sim.state.notes, 19);
  sim.draw();
  sim.tap("roll", 3);
  assert.deepEqual(bought, ["potion_red", "potion_red", "drums:10", "life", "charm_spiral"]);
});

test("the shopkeepers find words for everything", async () => {
  const sim = await startSim({ map: "test" });
  for (const who of ["fiddle", "anvil", "morwenna", "brine", "qanun", "villager_c", "guard"]) {
    sim.game.openScene("shop", { who, items: [{ item: "heart_piece", price: 10 }] });
    const { lines } = sim.wait(5).game.scene;
    for (const line of Object.values(lines).flat()) assert.ok(line.length <= 90, line);
    sim.draw();
    sim.game.closeScene();
  }
  sim.game.openScene("shop", { who: "fiddle", items: [] });
  sim.wait(20);
  sim.tap("attack", 2);
  sim.tap("roll", 2);
  assert.equal(sim.game.scene.name, "play");
});

test("the jukebox plays what was found, and gives the music back", async () => {
  const sim = await startSim({ map: "test", state: { ...RICH(), records: ["village", "mire"] } });
  const { music } = sim.game.audio.audio, before = music.song;
  sim.game.openScene("jukebox", { back: true });
  sim.wait(30);
  const box = sim.game.scene;
  assert.deepEqual(box.songs, ["title", "village", "mire"]);
  assert.equal(music.heard.size, VOICES.length);
  sim.tap("next", 40);
  assert.equal(music.song, "village");
  sim.tap("right", 2);
  sim.tap("attack", 30);
  assert.ok(!music.heard.has("lead"));
  sim.tap("down", 2);
  sim.tap("tool", 30);
  assert.deepEqual([...music.heard], ["echo"]);
  sim.tap("tool", 2);
  assert.equal(music.heard.size, VOICES.length);
  sim.tap("roll", 3);
  assert.equal(sim.game.scene.name, "play");
  assert.equal(music.song, before);
  assert.deepEqual([...music.heard], ["bass"]);
});

test("the jukebox can show every song of the game", async () => {
  assert.equal(unlockedSongs({ flags: { won: true } }).length, Object.keys(SONGS).filter((id) => !id.startsWith("j_")).length);
  assert.deepEqual(unlockedSongs(null), ["title"]);
  const sim = await startSim({ scene: "title" });
  sim.game.store.save(1, { ...newState(), records: ["city"] });
  sim.game.openScene("jukebox", { back: true });
  assert.deepEqual(sim.game.scene.songs, ["title", "city"]);
  sim.game.closeScene();
  sim.game.openScene("jukebox", { all: true });
  const box = sim.game.scene;
  for (const [i, id] of box.songs.entries()) {
    box.play(i);
    sim.game.audio.audio.music.ticks = (SONGS[id].bars * 4 * 3600) / SONGS[id].tempo - 40; // near its end, where it starts again
    sim.wait(2).draw();
    const lead = box.rows[0].flat(), track = SONGS[id].tracks.lead;
    const count = track.order.reduce((sum, bar) => sum + track.bars[bar].filter((note, k) => k % 2 === 0 && note).length, 0);
    assert.equal(lead.length, count);
  }
  sim.tap("roll", 2);
  assert.equal(sim.game.scene.name, "title");
});

test("helpers: the closest thing in a direction, and texts that fit", () => {
  const grid = [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 0, y: 20 }, { x: 20, y: 22 }];
  assert.equal(nextThing(grid, 0, "right"), 1);
  assert.equal(nextThing(grid, 0, "down"), 2);
  assert.equal(nextThing(grid, 0, "left"), -1);
  assert.equal(nextThing([], 0, "left"), -1);
  assert.ok(textWidth(fit("A very long name that never ends", 60)) <= 60);
  assert.equal(fit("Short", 60), "Short");
});
