// Sound effects. They are made of numbers in data/sounds.js and become waves the first time that
// they are needed.

import { SOUNDS } from "../data/sounds.js";
import { RATE, renderSound } from "./synth.js";

export { SOUNDS };

const COPIES = 3; // of the same sound at once
const APART = 0.03; // seconds before the same sound can start again

/**
 * Semitones that move a sound from C to the key of a song, never by more than half an octave.
 * Sounds with "tune": "key" have roots, fourths and fifths, which fit major and minor. Those with
 * "scale" have the five notes of a major scale, that also fit the minor key three semitones below.
 */
export function tuning(sound, song) {
  if (!sound.tune || !song) return 0;
  const root = sound.tune === "scale" && song.mode === "minor" ? song.key + 3 : song.key;
  return ((root + 6) % 12) - 6;
}

export class Sfx {
  /**
   * @param {Renderer} renderer of music.js, to prepare sounds before they are needed
   * @param {function(): object | null} currentSong gives the song that sounds, to play in its key
   */
  constructor(renderer = null, currentSong = () => null) {
    this.renderer = renderer;
    this.currentSong = currentSong;
    this.context = null;
    this.waves = new Map(); // Float32Array, or AudioBuffer once it has played
    this.playing = new Map(); // copies of each sound, the oldest first
  }

  attach(context, output) {
    this.context = context;
    this.output = output;
  }

  /** Render all sounds little by little, so that none has to wait when it is needed. */
  preload(names = Object.keys(SOUNDS)) {
    if (!this.renderer) return;
    for (const name of names) {
      if (this.waves.has(name)) continue;
      this.renderer
        .request(`sound ${name}`, { sound: SOUNDS[name] }, 3)
        .then((samples) => this.waves.has(name) || this.waves.set(name, samples));
    }
  }

  /**
   * Play a sound.
   * @param {string} name one of SOUNDS
   * @param {object} options volume: from 0 to 1. pitch: semitones up or down. pan: from -1 for the
   *   left to 1 for the right. delay: seconds.
   * @returns {{ stop: function }} to end a long sound early, such as "charge"
   */
  play(name, { volume = 1, pitch = 0, pan = 0, delay = 0 } = {}) {
    const sound = SOUNDS[name];
    if (!sound) console.warn(`There is no sound ${name}`);
    const { context } = this;
    if (!sound || !context || context.state !== "running" || volume <= 0) return { stop() {} };

    const now = context.currentTime + delay;
    const copies = this.playing.get(name) || [];
    this.playing.set(name, copies);
    if (copies.some((copy) => Math.abs(copy.start - now) < APART)) return { stop() {} };
    if (copies.length >= COPIES) copies[0].stop();

    const source = context.createBufferSource();
    source.buffer = this._buffer(name);
    const change = pitch + tuning(sound, this.currentSong()) + ((Math.random() * 2 - 1) * (sound.vary || 0)) / 100;
    source.playbackRate.value = 2 ** (change / 12);
    const gain = context.createGain();
    gain.gain.value = volume * (sound.volume / 100);
    let last = source.connect(gain);
    if (pan && context.createStereoPanner) {
      const panner = context.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan)) * 0.7; // never in one ear only
      gain.gain.value *= Math.SQRT2; // a panner lowers a mono sound by 3 dB
      last = last.connect(panner);
    }
    last.connect(this.output);
    source.start(now);

    const forget = () => {
      const place = copies.indexOf(copy);
      if (place >= 0) copies.splice(place, 1);
    };
    const copy = {
      start: now,
      stop() {
        const time = context.currentTime;
        gain.gain.cancelScheduledValues(0);
        gain.gain.setTargetAtTime(0, time, 0.008);
        source.stop(time + 0.05);
        forget();
      },
    };
    copies.push(copy);
    source.onended = () => {
      forget();
      last.disconnect();
    };
    return copy;
  }

  /** End every copy of a sound. */
  stop(name) {
    for (const copy of [...(this.playing.get(name) || [])]) copy.stop();
  }

  _buffer(name) {
    const wave = this.waves.get(name);
    if (wave && !(wave instanceof Float32Array)) return wave;
    const rate = this.renderer?.rate || RATE;
    const samples = wave || renderSound(SOUNDS[name], rate);
    const buffer = this.context.createBuffer(1, samples.length, rate);
    buffer.copyToChannel(samples, 0);
    this.waves.set(name, buffer);
    return buffer;
  }
}
