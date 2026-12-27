// The screens around the adventure: title, options, the strip at the top, game over and credits.

import test from "node:test";
import assert from "node:assert/strict";
import { Sim, startSim } from "../tools/sim.mjs";
import { Game } from "../../web/game/js/game.js";
import { SilentAudio } from "../../web/game/js/audio/index.js";
import { newState, TOOLS, VOICES } from "../../web/game/js/core/state.js";
import { missingAudio } from "../../web/game/js/core/sound.js";
import { percent, piecesFound, questsDone } from "../../web/game/js/core/percent.js";
import { plain, textWidth } from "../../web/game/js/gfx/font.js";
import { missingSprites } from "../../web/game/js/gfx/sprite.js";
import { averageOffset } from "../../web/game/js/scenes/options.js";
import { SECTIONS } from "../../web/game/js/scenes/credits.js";

function front(scene, { saves = [], data } = {}) {
  const game = new Game({ audio: new SilentAudio() });
  saves.forEach((save, i) => save && game.store.save(i, { ...newState(), ...save }));
  const sim = new Sim(game);
  game.openScene(scene, data);
  return sim;
}

const heard = (sim) => sim.game.audio.audio.music;
const top = (sim) => sim.game.scene.name;
/** Press buttons one after another, drawing after each one. */
const press = (sim, buttons) => {
  for (const button of buttons.split(" ")) {
    sim.tap(button);
    sim.draw();
  }
  return sim;
};

test("percent goes from 0 to 100", () => {
  const state = newState();
  assert.equal(percent(state), 0);
  state.voices.push("bass");
  state.maxLife = 8; // the heart of the guardian is not made of pieces
  assert.equal(piecesFound(state), 0);
  const early = percent(state);
  assert.ok(early >= 4 && early < 10);
  Object.assign(state, {
    voices: [...VOICES], tools: [...TOOLS], maxLife: 6 + 12 + 14 + 2, charms: Array(16).fill("x"), melodies: ["home", "rain", "dusk", "sleep"], records: Array(11).fill("x"),
  });
  for (let i = 1; i <= 30; i++) state.flags[`cricket:${i}`] = true;
  state.flags.won = true;
  state.stats.pieces = 28;
  assert.equal(piecesFound(state), 28);
  const { done, all } = questsDone(state);
  assert.ok(percent(state) >= 93);
  if (done === all) assert.equal(percent(state), 100);
});

test("a new game asks for a difficulty and a name", () => {
  const sim = front("title");
  sim.wait(30);
  assert.equal(heard(sim).song, "title");
  assert.deepEqual([...heard(sim).heard], VOICES, "before the first game, all the music is there");
  press(sim, "right"); // the logo is there at once
  sim.wait(20);
  press(sim, "attack attack down"); // the menu, the first place, "Fortissimo"
  press(sim, "attack roll roll roll roll"); // no letter is left
  press(sim, "down attack"); // from "Done" around to the first row: a capital letter
  const page = sim.game.scene.page;
  assert.match(page.name, /^[A-Z]$/);
  assert.ok(page.small, "small letters come after the first one");
  press(sim, "right attack down attack menu");
  const { name } = page;
  assert.equal(name.length, 3);
  sim.wait(80);
  assert.equal(top(sim), "play");
  assert.equal(sim.state.name, name);
  assert.equal(sim.state.difficulty, "hard");
  assert.equal(sim.game.store.load(0).name, name);
});

test("roll goes back from every page of the title", () => {
  const sim = front("title");
  sim.wait(120);
  press(sim, "attack attack attack roll roll roll roll roll roll roll");
  assert.equal(sim.game.scene.page, null);
  sim.wait(60).draw();
  assert.equal(top(sim), "title");
});

test("the title shows the saved games, copies, erases and continues them", () => {
  const sim = front("title", {
    saves: [
      { name: "Ñandú", voices: ["bass", "drums"], maxLife: 40, life: 33, ticks: 60 * 3600 * 31, difficulty: "easy", savedAt: 5 },
      null, { name: "Pip", savedAt: 9 },
    ],
  });
  const { store } = sim.game;
  assert.deepEqual([...heard(sim).heard], ["bass", "drums"], "the music is that of the best game");
  sim.wait(120);
  press(sim, "attack");
  const page = () => sim.game.scene.page;
  sim.wait(40);
  assert.equal(page().row, 2, "it starts on the last game");
  press(sim, "down down right attack"); // around, to the first game, and copy it
  assert.equal(page().copyFrom, 0);
  press(sim, "attack");
  assert.equal(store.load(1).name, "Ñandú");
  press(sim, "up right attack down attack right attack"); // copy the first over the last: "Yes"
  assert.equal(store.load(2).name, "Ñandú");
  press(sim, "left attack attack"); // erase, "No"
  assert.ok(store.load(2));
  press(sim, "left attack left attack"); // erase, "Yes"
  assert.equal(store.load(2), null);
  press(sim, "up up attack");
  sim.wait(80);
  assert.equal(top(sim), "play");
  assert.equal(sim.state.life, 33);
  assert.equal(sim.game.slot, 0);
});

test("the options change and stay", () => {
  const sim = front("title");
  sim.wait(120);
  press(sim, "attack up attack");
  assert.equal(top(sim), "options");
  const { settings, store } = sim.game;
  press(sim, "left left down right");
  assert.equal(settings.music, 0.6);
  assert.equal(settings.sound, 0.9);
  assert.equal(sim.game.audio.audio.levels.music, 0.6);
  press(sim, "down right down right down attack down attack down attack down attack");
  assert.deepEqual([settings.speed, settings.beat, settings.shake, settings.flashes, settings.scanlines], [1.8, false, false, false, true]);
  assert.equal(store.settings().scanlines, true);
  press(sim, "roll");
  assert.equal(top(sim), "title");
});

test("the beat can be tuned", () => {
  assert.equal(averageOffset([50, 50, 60, 40, 400, -200, 50, 50]), 50);
  const sim = front("title");
  sim.game.openScene("options");
  sim.game.openScene("calibrate");
  sim.wait(40).draw();
  let last = -1;
  // Press 6 ticks after each beat
  for (let i = 0; i < 1200 && !sim.game.scene.result; i++) {
    const { count, phase, tempo } = sim.game.audio.audio.beat();
    if (count !== last && phase * (3600 / tempo) >= 5) {
      last = count;
      sim.hold("attack", 1);
    } else sim.wait(1);
  }
  sim.draw();
  const { latency } = sim.game.settings;
  assert.ok(latency > 80 && latency < 125, `${latency}`);
  press(sim, "attack");
  assert.equal(top(sim), "options");
  assert.equal(sim.game.audio.latency, latency / 1000);
});

test("saved games travel as codes", async () => {
  const sim = front("options", { saves: [{ name: "Pip", notes: 77 }] });
  const { game } = sim;
  const settle = async () => {
    for (let i = 0; i < 5; i++) await null;
    sim.wait(2).draw();
  };
  press(sim, "up up up attack"); // "Save as a code"
  press(sim, "attack"); // without a box to show it, it says so
  await settle();
  let code = null;
  game.prompt = ({ value }) => { code = value; return value; };
  press(sim, "attack");
  await settle();
  assert.ok(code.length > 100);
  press(sim, "roll down attack down"); // "Load a code", into the second place
  game.prompt = async () => "nonsense";
  press(sim, "attack");
  await settle();
  assert.equal(game.store.load(1), null);
  game.prompt = async () => code;
  press(sim, "attack");
  await settle();
  assert.equal(game.store.load(1).notes, 77);
  press(sim, "up attack"); // over the first one it asks again
  assert.ok(game.scene.page.sure);
  press(sim, "roll roll");
});

test("the strip counts, glows and shows the life of a guardian", async () => {
  const sim = await startSim({ map: "test", state: { fork: 1, tools: ["drum"], tool: "drum", drums: 0, notes: 5, maxLife: 40, life: 3, keys: { test: 1 }, dungeon: { test: { bossKey: true } } } });
  const { world, state, screen } = sim;
  const strip = () => screen.pixels.slice(0, 320 * 20);
  sim.wait(80).draw();
  const before = strip();
  state.notes = 305;
  sim.wait(1).draw();
  const during = strip();
  sim.wait(200).draw();
  assert.notDeepEqual(during, before);
  sim.player.combo = 3;
  sim.game.event("intime", { combo: 3 });
  world.showBanner("A Place With Quite A Long Name");
  for (let i = 0; i < 210; i += 9) sim.wait(9).draw();
  sim.game.event("save");
  sim.wait(20).draw();
  world.boss = { name: "Grumbole", hp: 30, maxHp: 30, open: true, stats: { parts: [0.66, 0.33] } };
  sim.wait(120).draw();
  const bar = () => screen.pixels.slice(320 * 169 + 54, 320 * 169 + 266).join();
  const full = bar();
  world.boss.hp = 12;
  sim.wait(12).draw();
  const hurt = bar();
  sim.wait(200).draw();
  assert.notEqual(full, hurt);
  assert.notEqual(hurt, bar(), "the white shadow follows");
  world.boss = null;
  sim.wait(40).draw();
  sim.game.settings.beat = false;
  sim.draw();
});

test("losing is quick, and leads back to the game or to the title", async () => {
  for (const [buttons, scene] of [["attack", "play"], ["right attack", "title"]]) {
    const sim = await startSim({ map: "test", state: { maxLife: 14, life: 1, fork: 1, flags: { "met:mumble": true } } });
    sim.player.safe = 0;
    sim.player.hurt(4, { x: 0, y: 0 });
    sim.wait(90).draw();
    assert.equal(top(sim), "gameover");
    assert.equal(heard(sim).song, "gameover");
    press(sim, "attack"); // too soon
    assert.equal(sim.game.scene.leaving, 0);
    sim.wait(40);
    press(sim, buttons);
    sim.wait(60).draw();
    assert.equal(top(sim), scene);
    assert.equal(sim.game.store.load(0).life, 7);
  }
});

test("the credits go by, end, and return", () => {
  for (const { title, lines = [] } of SECTIONS) {
    for (const text of [title, ...lines.flat()].filter(Boolean)) assert.ok(textWidth(plain(text)) < 200, text);
  }
  assert.ok(SECTIONS.some(({ title, lines }) => title === "Game wished for by" && lines[0] === "José Ángel"));
  let result = null;
  const state = { ...newState({ name: "Pip" }), voices: [...VOICES], flags: { won: true }, ticks: 99999 };
  const sim = front("credits", { data: { state, done: (value) => { result = value; } } });
  assert.equal(heard(sim).song, "credits");
  sim.wait(600);
  sim.hold("attack", 900);
  assert.ok(sim.game.scene.end > 0, "holding the button makes it faster");
  sim.wait(200).draw();
  press(sim, "attack");
  sim.wait(60);
  assert.equal(result.percent, percent(state));
  // And from the title, with a jump to the end
  const other = front("title");
  other.wait(120);
  press(other, "attack up right right attack");
  assert.equal(top(other), "credits");
  other.wait(30);
  press(other, "roll");
  other.wait(80);
  press(other, "roll");
  other.wait(60).draw();
  assert.equal(top(other), "title");
  assert.equal(heard(other).song, "title");
});

test("nothing is missing", () => {
  assert.deepEqual(missingAudio().filter((name) => name !== "null"), []);
  assert.deepEqual(missingSprites().filter((name) => /^(screen|hud|voicelet|chip|tick|music)/.test(name)), []);
});
