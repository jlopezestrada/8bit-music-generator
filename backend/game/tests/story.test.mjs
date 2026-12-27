// The main story, played: the prologue with the buttons alone, and every later scene from a state that fits.
import test from "node:test";
import assert from "node:assert/strict";
import { startSim } from "../tools/sim.mjs";
import { newState, VOICES } from "../../web/game/js/core/state.js";
import { Game } from "../../web/game/js/game.js";
import { SilentAudio } from "../../web/game/js/audio/index.js";
import { addObjects, addMap, loadMap, defineRooms, GameMap } from "../../web/game/js/world/map.js";
import { TALKS } from "../../web/game/js/story/talks.js";
import { listQuests } from "../../web/game/js/scenes/menu.js";
import { missingAudio } from "../../web/game/js/core/sound.js";
import { missingKinds } from "../../web/game/js/entity/entity.js";
import { missingSprites } from "../../web/game/js/gfx/sprite.js";
import { Solver } from "../tools/solver.mjs";

/** The flags of somebody who has played until the end of a part. */
const TOWER = { story_intro: true, story_pots: true, story_loft: true, story_roll: true, story_task: true };
const QUIET = { ...TOWER, story_view: true, story_quiet: true, story_tick: true };
const AWAKE = { ...QUIET, story_stopped: true, story_fork: true, awake: true, story_outside: true };

const heard = (sim) => sim.game.audio.audio.music;
const inRoom = (sim, id, x, y) => {
  const room = sim.world.map.rooms.find((one) => one.id === id);
  return [room.x + x, room.y + y];
};
const clean = (texts) => texts.join(" | ").replace(/\s+/g, " ");

/** Hold a button until something is true. */
function holdUntil(sim, button, done, limit = 600) {
  const { input } = sim.game;
  input.press(button);
  for (let i = 0; i < limit && !done(); i++) sim.wait(1);
  input.release(button);
  sim.wait(1);
  assert.ok(done(), `held ${button} at ${sim.world.map.id} ${sim.player.tx},${sim.player.ty}`);
}

/** Go through an opening of a room of the tower to another one. */
function leave(sim, button, id) {
  holdUntil(sim, button, () => sim.world.room?.id === id && !sim.world.slide);
}

/** Read the texts until one has some words, and leave that one open. */
function readTo(sim, words, limit = 6000) {
  const { input } = sim.game;
  for (let i = 0; i < limit; i++) {
    const { dialog } = sim.world;
    if (dialog && dialog.text.replace(/\s+/g, " ").includes(words)) {
      input.releaseAll();
      return;
    }
    if (dialog && i % 3 === 0) input.press("attack");
    else input.release("attack");
    sim.wait(1);
  }
  assert.fail(`nobody said "${words}"`);
}

test("a new game starts in the bell tower", () => {
  assert.deepEqual(newState().where, { map: "bell_tower", spot: "start" });
  const game = new Game({ audio: new SilentAudio() });
  game.newGame(0);
  assert.equal(game.world.map.id, "bell_tower");
  assert.equal(game.world.room.id, "loft");
  assert.equal(game.state.fork, 0);
});

test("the prologue can be played with the buttons, from the bed to the door", async () => {
  const sim = await startSim({ map: "bell_tower" });
  const { game, state } = sim;
  assert.deepEqual([...heard(sim).heard].sort(), [...VOICES].sort(), "all six Voices sound on the last night");

  // Out of bed, with pictures of the land before it
  readTo(sim, "In Arpeggia");
  assert.equal(sim.world.all("story_picture").length, 1);
  readTo(sim, "Everchime");
  assert.equal(sim.world.all("story_picture")[0].picture, "everchime");
  sim.talk();
  assert.ok(state.flags.story_intro);
  assert.equal(sim.world.all("story_picture").length, 0);
  assert.equal(heard(sim).song, "festival");
  // The way up is for later: Granny calls Chip back.
  assert.ok(sim.goTo(...inRoom(sim, "loft", 9, 2)));
  leave(sim, "up", "belfry");
  sim.hold("up", 20);
  assert.match(clean(sim.talk()), /down here/);
  leave(sim, "down", "loft");

  // The pots are in the way: one must be lifted.
  assert.ok(sim.goTo(...inRoom(sim, "loft", 9, 7)));
  sim.talk();
  sim.hold("down", 40);
  assert.equal(sim.world.room.id, "loft", "the pots close the way");
  sim.tap("attack", 30);
  assert.ok(sim.player.held, "a pot over the head");
  sim.hold("up", 12);
  sim.tap("attack", 40);
  assert.equal(sim.player.held, null);
  sim.goTo(...inRoom(sim, "loft", 9, 7));
  leave(sim, "down", "clock");

  // The pendulum: who walks into it is pushed back, and who rolls gets through.
  assert.ok(sim.goTo(...inRoom(sim, "clock", 9, 3)));
  sim.talk();
  const pendulum = sim.world.all("story_pendulum")[0];
  const line = pendulum.y;
  const swing = (test) => { for (let i = 0; i < 400 && !test(); i++) sim.wait(1); };
  swing(() => pendulum.x < pendulum.home - 40 && pendulum.angle < 0);
  for (let i = 0; i < 200 && !pendulum.bumps; i++) {
    // Wait in its way
    if (sim.player.y < line - 10) game.input.press("down");
    else game.input.release("down");
    sim.wait(1);
  }
  game.input.releaseAll();
  assert.equal(pendulum.bumps, 1);
  assert.match(clean(sim.talk()), /Roll/);
  assert.ok(state.life === state.maxLife, "it does not hurt");
  assert.ok(sim.player.y < line - 12, "back where they came from");
  sim.goTo(...inRoom(sim, "clock", 9, 4));
  swing(() => Math.abs(pendulum.x - pendulum.home) < 14);
  game.input.press("down");
  sim.tap("roll", 16);
  game.input.releaseAll();
  sim.hold("down", 6);
  assert.ok(sim.player.y > line + 8, "under the pendulum");
  assert.equal(pendulum.bumps, 1);
  sim.talk();
  sim.goTo(...inRoom(sim, "clock", 9, 8));
  leave(sim, "down", "hall");

  // The door is closed, and Granny has something to say.
  sim.goTo(...inRoom(sim, "hall", 9, 8));
  sim.hold("down", 20);
  assert.match(clean(sim.talk()), /Not without a word/);
  assert.ok(sim.goTo(...inRoom(sim, "hall", 6, 5)));
  sim.hold("up", 2);
  sim.tap("attack", 2);
  assert.match(clean(sim.talk([1])), /soup.*After.*Never!/);
  assert.ok(state.flags.story_task);
  assert.equal(listQuests(sim.world)[0].id, "main");

  // Up again, under the roof
  sim.goTo(...inRoom(sim, "hall", 9, 2));
  leave(sim, "up", "clock");
  for (let i = 0; i < 12 && sim.player.y > line - 14; i++) {
    game.input.press("up");
    sim.tap("roll", 24);
    game.input.releaseAll();
    sim.talk();
  }
  sim.goTo(...inRoom(sim, "clock", 9, 2));
  leave(sim, "up", "loft");
  sim.goTo(...inRoom(sim, "loft", 9, 2));
  leave(sim, "up", "belfry");
  holdUntil(sim, "up", () => sim.world.busy);
  assert.match(clean(sim.talk()), /All six Voices.*warm under that bell/);

  // Only one minute
  assert.ok(sim.goTo(...inRoom(sim, "belfry", 8, 7)));
  sim.hold("up", 3);
  sim.hold("left", 6);
  sim.tap("attack", 2);
  readTo(sim, "did not let it fall");
  while (sim.world.dialog) sim.tap("attack", 4);
  const left = [];
  for (let i = 0; i < 700 && !state.flags.story_quiet && !sim.world.dialog; i++) {
    sim.wait(1);
    const count = heard(sim).heard.size;
    if (left.at(-1) !== count) left.push(count);
  }
  assert.deepEqual(left.filter((count) => count < 6), [5, 4, 3, 2, 1, 0], "one Voice after another");
  assert.equal(heard(sim).song, null, "silence");
  readTo(sim, "Why is it so quiet");
  assert.ok(state.flags.story_quiet);
  assert.match(clean(sim.talk()), /two weeks.*Great Quiet.*Granny!/);
  assert.ok(state.flags.story_tick);
  assert.equal(heard(sim).song, "sad");
  assert.deepEqual(heard(sim).mix, ["hum"], "only the hum is left");
  assert.equal(sim.player.hidden, false);
  assert.equal(sim.world.all("story_hush").length, 1);

  // Down to Granny, past the clock that has stopped
  sim.goTo(...inRoom(sim, "belfry", 9, 8));
  leave(sim, "down", "loft");
  sim.goTo(...inRoom(sim, "loft", 9, 7));
  leave(sim, "down", "clock");
  sim.goTo(...inRoom(sim, "clock", 9, 8));
  assert.ok(state.flags.story_stopped);
  leave(sim, "down", "hall");
  holdUntil(sim, "down", () => sim.world.busy);
  assert.match(clean(sim.talk()), /Tuning Fork.*in Whisp\.\.\..*Whisk\?.*mumble!/);
  assert.equal(state.fork, 1);
  assert.equal(sim.world.foes.length, 1);
  assert.deepEqual(state.where, { map: "bell_tower", spot: "hall" });

  // The first fight, and two more
  assert.ok(sim.fight());
  for (let i = 0; i < 200 && !state.flags.awake; i++) {
    sim.wait(5);
    if (sim.world.busy) sim.talk();
    if (sim.world.foes.length) assert.ok(sim.fight());
  }
  assert.ok(state.life > 0);
  assert.ok(state.flags.awake);
  assert.equal(sim.world.find("viola"), undefined, "she went home");
  assert.equal((state.freed.mumble ?? 0), 3);
  assert.ok(game.ticks > 60 * 60 * 1.5, "a story and not a flash");

  // Out into the village
  sim.goTo(...inRoom(sim, "hall", 9, 8));
  holdUntil(sim, "down", () => sim.world.map.id === "world");
  assert.match(clean(sim.talk()), /With their eyes open.*Whisperwood.*west/);
  assert.ok(state.flags.story_outside);
  assert.equal(sim.world.region.id, "meadow");
  assert.equal(heard(sim).song, "meadows");
  assert.equal(sim.world.all("story_hush").length, 0, "the colours are back");
  assert.equal(sim.world.darkness, 0);
  assert.deepEqual(state.where, { map: "world", spot: "door:bell_tower" });
});

test("a game that was saved in the middle of the prologue goes on", async () => {
  // After the night, but before Tick
  let sim = await startSim({ map: "bell_tower", spot: "bell", state: { flags: { ...TOWER, story_view: true, story_quiet: true } } });
  assert.match(clean(sim.talk()), /Five more minutes/);
  assert.ok(sim.state.flags.story_tick);
  // In the fight
  sim = await startSim({ map: "bell_tower", spot: "hall", state: { fork: 1, flags: { ...QUIET, story_fork: true } } });
  sim.game.immortal = true;
  assert.match(clean(sim.talk()), /mumble/);
  for (let i = 0; i < 100 && !sim.state.flags.awake; i++) {
    sim.fight();
    sim.wait(10);
    if (sim.world.busy) sim.talk();
  }
  assert.ok(sim.state.flags.awake);
});

test("the bell tower is a home afterwards", async () => {
  const sim = await startSim({ map: "bell_tower", spot: "door", state: { fork: 1, life: 1, flags: AWAKE } });
  sim.wait(20);
  assert.equal(heard(sim).song, "house");
  assert.equal(sim.world.all("story_hush").length, 0);
  assert.equal(sim.world.find("viola"), undefined);
  sim.goTo(...inRoom(sim, "hall", 9, 2));
  leave(sim, "up", "clock");
  sim.world.run(TALKS.story_bed);
  sim.talk([0]);
  assert.equal(sim.state.life, sim.state.maxLife);
  sim.world.run((c) => TALKS.story_window(c));
  assert.equal(sim.talk().length, 1);
});

test("Syncope takes some notes on the road, and never more than twenty", async () => {
  for (const [notes, left, words] of [[34, 14, /lighter/], [7, 0, /lighter/], [0, 1, /Nothing\?/]]) {
    const sim = await startSim({ spot: { x: 91, y: 104, dir: "left" }, state: { fork: 1, notes, flags: { ...AWAKE } } });
    holdUntil(sim, "left", () => sim.world.busy);
    assert.match(clean(sim.talk()), words);
    assert.equal(sim.state.notes, left);
    assert.equal(sim.state.flags.story_stolen, Math.min(notes, 20));
    assert.ok(sim.state.flags.story_theft);
    assert.equal(sim.world.find("syncope"), undefined);
    assert.equal(sim.world.songOverride, null);
    // Only once
    sim.put(91, 104);
    sim.hold("left", 60);
    assert.ok(!sim.world.busy);
  }
});

test("Syncope waits before the Hollow Oak, on purpose", async () => {
  for (const answer of [0, 1]) {
    const sim = await startSim({ spot: { x: 27, y: 83, dir: "up" }, state: { fork: 1, flags: { ...AWAKE, story_theft: true, wood_welcome: true, wood_saw_oak: true } } });
    holdUntil(sim, "up", () => sim.world.busy);
    assert.match(clean(sim.talk([answer])), answer ? /resting/ : /spiders/);
    assert.ok(sim.state.flags.story_oak_bird);
    assert.equal(sim.world.find("syncope"), undefined);
    assert.ok(sim.world.all("pickup").length + (sim.state.life > 6 ? 1 : 0) >= 1, "hearts, by accident");
  }
});

test("the first Voice changes the land", async () => {
  const flags = { ...AWAKE, story_theft: true, story_stolen: 20, wood_welcome: true, wood_saw_oak: true, "boss:grumbole": true };
  const sim = await startSim({ spot: "door:oak", state: { fork: 1, notes: 3, voices: ["bass"], tools: ["cymbal"], tool: "cymbal", flags } });
  readTo(sim, "BASS");
  assert.equal(heard(sim).song, "whisperwood");
  assert.ok(heard(sim).heard.has("bass"));
  readTo(sim, "Open the road");
  assert.ok(sim.world.props.some(({ object }) => object.id === "story_barrier"));
  readTo(sim, "show us something");
  assert.ok(!sim.world.props.some(({ object }) => object.id === "story_barrier"), "the barrier is gone");
  readTo(sim, "Papa?");
  assert.equal(sim.world.all("story_picture")[0].picture, "memory");
  assert.match(clean(sim.talk()), /Maestro.*not dancing.*crystal/);
  assert.equal(sim.state.notes, 33, "Syncope gives back more than they took");
  assert.ok(sim.state.flags.story_bass && sim.state.flags.wood_saw_free);
  assert.equal(sim.world.all("story_picture").length, 0);
  assert.equal(sim.world.songOverride, null);
  assert.equal(sim.world.cameraTarget, null);
  sim.wait(30);
  assert.ok(!sim.world.busy);
  assert.deepEqual(sim.state.where, { map: "world", spot: "door:oak" });
});

test("the notebook knows the whole way, and Tick has a hint for each part of it", async () => {
  const sim = await startSim({ map: "bell_tower", spot: "door", state: { fork: 1, flags: { ...AWAKE } } });
  const { state, world } = sim;
  const steps = new Set(), hints = new Set();
  const parts = [
    {}, { flags: ["wood_welcome"] }, { flags: ["wood_saw_oak"] }, { tools: ["cymbal"] }, { voices: ["bass"] }, { flags: ["coast_bridge"] }, { voices: ["drums"] },
    { tools: ["lamp"] }, { voices: ["harmony"] }, { flags: ["turn"] }, { voices: ["pads"] }, { voices: ["echo"] }, { voices: ["lead"] }, { flags: ["won"] },
  ];
  for (const { flags = [], voices = [], tools = [] } of parts) {
    for (const flag of flags) state.flags[flag] = true;
    state.voices.push(...voices);
    state.tools.push(...tools);
    const quest = listQuests(world).find(({ id }) => id === "main");
    if (!state.flags.won && !tools.includes("cymbal")) assert.ok(quest.at.x > 0 && quest.at.y > 0 && quest.at.x < 240, quest.text);
    steps.add(quest.text);
    world.hintsTold = undefined;
    world.run((c) => TALKS.tick_hint(c));
    hints.add(clean(sim.talk()));
  }
  assert.ok(steps.size >= parts.length - 1);
  assert.ok(hints.size >= parts.length - 2);
  assert.ok(listQuests(world).find(({ id }) => id === "main").done);
  // The notebook of the menu asks Tick.
  delete state.flags.won;
  sim.game.openScene("menu", { page: "notebook" });
  sim.wait(20);
  sim.tap("attack", 4);
  assert.equal(sim.game.scene.name, "play");
  assert.match(clean(sim.talk()), /Tick:/);
});

test("the texts of the story are short", () => {
  const long = [];
  const source = Object.entries(TALKS).filter(([name]) => name.startsWith("story_") || name === "tick_hint").map(([, talk]) => talk.toString()).join("\n");
  for (const [, text] of source.matchAll(/c\.(?:say|ask)\((?:"[a-z]+", )?"((?:[^"\\]|\\.)*)"/g)) {
    if (text.replace(/\{[a-z/]\}/g, "").length > 90) long.push(text);
  }
  assert.deepEqual(long, []);
});

test("other files can put objects into any map", () => {
  defineRooms({ id: "story_extra", name: "x", theme: "house", rooms: { a: { at: [0, 0], tiles: "####################\n".repeat(10) }, b: { at: [1, 0], tiles: "####################\n".repeat(10) } }, spots: { here: ["b", 3, 4] } });
  addObjects("story_extra", [{ type: "sign", room: "b", x: 1, y: 2 }, { type: "sign", at: "here", dx: 1 }, { type: "sign", x: 5, y: 6 }]);
  assert.deepEqual(loadMap("story_extra").objects.map(({ x, y }) => [x, y]), [[21, 2], [24, 4], [5, 6]]);
  addObjects("story_extra", [{ type: "sign", at: "nowhere" }]);
  assert.throws(() => loadMap("story_extra"), /no spot called nowhere/);
  assert.ok(addMap && GameMap);
});

test("the solver goes from a new game to the first Voice", () => {
  const solver = new Solver({ state: newState() });
  const { map, spot } = newState().where;
  solver.start(map, spot);
  solver.run();
  assert.ok(solver.state.fork >= 1);
  assert.ok(solver.state.voices.includes("bass"));
  assert.ok(solver.state.tools.includes("cymbal"));
  for (const flag of ["awake", "story_outside", "story_theft", "story_bass"]) assert.ok(solver.state.flags[flag], flag);
  assert.deepEqual(solver.missed().filter(({ map: id }) => id === "bell_tower"), []);
});

test("no name of a sound, a sprite or a thing is wrong", () => {
  const mine = (names) => names.filter((name) => String(name).startsWith("story_"));
  assert.deepEqual(missingAudio(), []);
  assert.deepEqual(mine(missingKinds()), []);
  assert.deepEqual(mine(missingSprites()), []);
});
