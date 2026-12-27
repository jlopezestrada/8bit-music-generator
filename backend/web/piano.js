// A piano on the screen, which also plays with the letters of the computer.

import { rowOf } from "./roll.js";

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FIRST = 60; // C4, as in MIDI
const LAST = 84; // C6
const MIDI_START = 12; // C0
const VOLUME = 0.09;

// The letters are in two rows, as the white and the black keys.
const LETTERS = "AWSEDFTGYHUJKOLP";

export class Piano {
  #keys = new Map(); // the element of each pitch
  #playing = new Map(); // the sound of each pitch that is down
  #pointed; // the pitch under the finger or the mouse
  #context;
  #onStart;
  #onEnd;

  // Takes the element to fill, and the functions to call with each pitch that starts and ends.
  constructor(element, context, onStart, onEnd) {
    this.#context = context;
    this.#onStart = onStart;
    this.#onEnd = onEnd;
    for (let pitch = FIRST; pitch <= LAST; pitch++) {
      const name = NAMES[pitch % 12];
      const key = Object.assign(document.createElement("button"), { type: "button", className: name.endsWith("#") ? "black" : "white" });
      const letter = LETTERS[pitch - FIRST];
      key.append(Object.assign(document.createElement("small"), { textContent: letter ?? "" }));
      key.setAttribute("aria-label", name + (Math.floor(pitch / 12) - 1));
      key.tabIndex = -1;
      key.dataset.pitch = pitch;
      element.append(key);
      this.#keys.set(pitch, key);
    }
    element.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      event.target.releasePointerCapture?.(event.pointerId); // so that a finger can slide to other keys
      this.#point(event);
    });
    element.addEventListener("pointermove", (event) => { if (event.buttons) this.#point(event); });
    element.addEventListener("pointerleave", () => this.#release());
    window.addEventListener("pointerup", () => this.#release());
    window.addEventListener("pointercancel", () => this.#release());
    window.addEventListener("keydown", (event) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.target.matches("select, input[type=number]")) return;
      const place = LETTERS.indexOf(event.code.replace("Key", ""));
      if (event.code.startsWith("Key") && place >= 0) this.start(FIRST + place);
    });
    window.addEventListener("keyup", (event) => {
      const place = LETTERS.indexOf(event.code.replace("Key", ""));
      if (event.code.startsWith("Key") && place >= 0) this.end(FIRST + place);
    });
    window.addEventListener("blur", () => { for (const pitch of [...this.#playing.keys()]) this.end(pitch); });
  }

  start(pitch) {
    if (this.#playing.has(pitch)) return;
    this.#context.resume();
    const wave = new OscillatorNode(this.#context, { type: "square", frequency: 440 * 2 ** ((pitch - MIDI_START - rowOf("A4")) / 12) });
    const volume = new GainNode(this.#context, { gain: VOLUME });
    wave.connect(volume).connect(this.#context.destination);
    wave.start();
    this.#playing.set(pitch, { wave, volume });
    this.#keys.get(pitch).classList.add("down");
    this.#onStart(pitch);
  }

  end(pitch) {
    const sound = this.#playing.get(pitch);
    if (!sound) return;
    const now = this.#context.currentTime;
    sound.volume.gain.setTargetAtTime(0, now, 0.015);
    sound.wave.stop(now + 0.1);
    this.#playing.delete(pitch);
    this.#keys.get(pitch).classList.remove("down");
    this.#onEnd(pitch);
  }

  #point(event) {
    const key = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-pitch]");
    const pitch = key && Number(key.dataset.pitch);
    if (pitch === this.#pointed) return;
    this.#release();
    if (!pitch) return;
    this.#pointed = pitch;
    this.start(pitch);
  }

  #release() {
    if (this.#pointed) this.end(this.#pointed);
    this.#pointed = undefined;
  }
}
