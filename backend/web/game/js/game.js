// The game: its scenes, the saved game that is being played, and its settings.
// It needs no browser: main.js connects it to one, and tests run it without one.

import { FPS } from "./core/const.js";
import { Input } from "./core/input.js";
import { SaveStore } from "./core/save.js";
import { newState } from "./core/state.js";
import { setLanguage } from "./core/i18n.js";
import { Sound } from "./core/sound.js";
import { sceneClass } from "./scenes/scene.js";
import "./scenes/index.js";
import "./entity/index.js";
import "./maps/index.js";
import "./story/index.js";
import "./sprites/index.js";

export class Game {
  /**
   * @param {object} options audio (GameAudio or SilentAudio), storage (like localStorage),
   *   and buttonName, a function that says how a button is called on this device.
   */
  constructor({ audio, storage = null, buttonName = null }) {
    this.audio = new Sound(audio);
    this.store = new SaveStore(storage);
    this.settings = this.store.settings();
    this.input = new Input();
    this.buttonName = buttonName;
    this.scenes = [];
    this.state = newState();
    this.slot = 0;
    this.ticks = 0;
    this.listeners = new Map();
    this.world = null; // while a game is being played
    this.applySettings();
  }

  applySettings() {
    setLanguage(this.settings.language ?? "en");
    this.audio.volume(this.settings.music, this.settings.sound);
    this.audio.latency = this.settings.latency / 1000;
  }

  saveSettings() {
    this.applySettings();
    this.store.saveSettings(this.settings);
  }

  // Scenes. Only the one on top is active. Those below are drawn if it is transparent.

  get scene() {
    return this.scenes.at(-1);
  }

  openScene(name, data = {}) {
    const Scene = sceneClass(name);
    const scene = new Scene(this, data);
    scene.name = name;
    this.scenes.push(scene);
    this.input.flush();
    scene.enter();
    return scene;
  }

  /** Close the scene on top. result goes to the "done" function that it was opened with. */
  closeScene(result) {
    const scene = this.scenes.pop();
    scene?.leave();
    this.input.flush();
    scene?.data.done?.(result);
    this.scene?.resume();
    return scene;
  }

  /** Close everything and open a scene. */
  switchScene(name, data) {
    while (this.scenes.length) this.scenes.pop().leave();
    return this.openScene(name, data);
  }

  tick() {
    this.ticks++;
    this.input.tick();
    this.scene?.tick(this.input);
  }

  draw(screen) {
    let first = this.scenes.length - 1;
    while (first > 0 && this.scenes[first].transparent) first--;
    screen.tick = this.ticks;
    screen.fade = 0;
    screen.wave = 0;
    screen.tint = [1, 1, 1];
    screen.lit = false;
    screen.unlit = 0;
    for (const scene of this.scenes.slice(Math.max(0, first))) scene.draw(screen);
  }

  // Saved games

  newGame(slot, options) {
    this.slot = slot;
    this.state = newState(options);
    this.store.save(slot, this.state);
    this.switchScene("play", { fresh: true });
  }

  continueGame(slot) {
    const state = this.store.load(slot);
    if (!state) return false;
    this.slot = slot;
    this.state = state;
    this.switchScene("play");
    return true;
  }

  save() {
    this.state.savedAt = this.now?.() ?? null;
    return this.store.save(this.slot, this.state);
  }

  // Events, for what reacts to things that happen in the world

  /** Listen to an event of event(). Returns a function that stops listening. */
  on(name, listener) {
    if (!this.listeners.has(name)) this.listeners.set(name, new Set());
    this.listeners.get(name).add(listener);
    return () => this.listeners.get(name).delete(listener);
  }

  /**
   * Tell the others what has happened: "save", "gameover", "flag" { name, value },
   * "give" { id, count }, "voice" { voice }, "sky" { sky }, "freed" { enemy, hit }, "intime" { combo }, "hurt" { harm }, "tile".
   */
  event(name, data = {}) {
    if (name === "save") this.save();
    for (const listener of this.listeners.get(name) ?? []) listener(data);
  }

  get playTime() {
    return Math.floor(this.state.ticks / FPS);
  }
}
