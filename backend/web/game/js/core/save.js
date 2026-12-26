// Saves games and settings in the browser. If it does not allow it, they last until the page closes.

import { readState } from "./state.js";

const KEY = "chiptail";
export const SLOTS = 3;

const DEFAULT_SETTINGS = {
  music: 0.8, sound: 0.8, language: null, shake: true, flashes: true, scanlines: false, beat: true, hints: true,
  speed: 1, // of the texts
  latency: 0, // milliseconds to correct the beat by, for slow speakers
};

export class SaveStore {
  constructor(storage = null) {
    this.storage = storage; // like localStorage
    this.memory = new Map();
  }

  #read(key) {
    try {
      const text = this.storage?.getItem(`${KEY}:${key}`);
      if (text) return JSON.parse(text);
    } catch {
      // Not allowed, or not readable: use what is in memory.
    }
    const text = this.memory.get(key);
    return text ? JSON.parse(text) : null;
  }

  #write(key, value) {
    const text = JSON.stringify(value);
    this.memory.set(key, text);
    try {
      this.storage?.setItem(`${KEY}:${key}`, text);
      return Boolean(this.storage);
    } catch {
      return false;
    }
  }

  load(slot) {
    return readState(this.#read(`slot${slot}`));
  }

  save(slot, state) {
    return this.#write(`slot${slot}`, state);
  }

  erase(slot) {
    this.memory.delete(`slot${slot}`);
    try {
      this.storage?.removeItem(`${KEY}:slot${slot}`);
    } catch {
      // Nothing was saved then.
    }
  }

  settings() {
    return { ...DEFAULT_SETTINGS, ...this.#read("settings") };
  }

  saveSettings(settings) {
    this.#write("settings", settings);
  }

  /** Things that belong to the player and not to one game, such as records of minigames. */
  extras() {
    return this.#read("extras") ?? {};
  }

  saveExtras(extras) {
    this.#write("extras", extras);
  }

  /** A saved game as text, to take it to another browser, and back. */
  exportCode(slot) {
    const state = this.load(slot);
    return state ? btoa(unescape(encodeURIComponent(JSON.stringify(state)))) : "";
  }

  importCode(slot, code) {
    try {
      const state = readState(JSON.parse(decodeURIComponent(escape(atob(code.trim())))));
      if (!state) return false;
      this.save(slot, state);
      return true;
    } catch {
      return false;
    }
  }
}
