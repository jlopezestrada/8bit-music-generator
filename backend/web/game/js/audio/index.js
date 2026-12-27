// The sound of the game: music and effects with a volume each, behind one limiter.
//
//   const audio = new GameAudio();
//   window.addEventListener("keydown", () => audio.unlock()); // and pointerdown
//   audio.music.play("meadows");
//   audio.music.voices(["bass", "drums"]);
//   audio.sfx.play("swing", { pan: -0.3 });
//   const { count, phase } = audio.beat();
//
// Tests use SilentAudio, which has the same methods and needs no browser.

import { Music, Renderer, SONGS, VOICES } from "./music.js";
import { Sfx, SOUNDS } from "./sfx.js";
import { RATE } from "./synth.js";

export { SONGS, SOUNDS, VOICES };

const LIMIT_FROM = 0.7; // louder than this, the limiter bends the wave more and more
const LIMIT_RANGE = 4; // the loudest wave that it can take

/** Volume of a slider from 0 to 1. The ear hears small changes better when it is quiet. */
const loudness = (volume) => Math.max(0, Math.min(1, volume)) ** 1.6;

/** The curve of a limiter: a straight line that bends softly and never reaches 1. */
export function limiterCurve(size = 8193) {
  return Float32Array.from({ length: size }, (_, i) => {
    const value = ((2 * i) / (size - 1) - 1) * LIMIT_RANGE;
    const over = Math.abs(value) - LIMIT_FROM;
    const room = 0.98 - LIMIT_FROM;
    return over <= 0 ? value : Math.sign(value) * (LIMIT_FROM + room * Math.tanh(over / room));
  });
}

export class GameAudio {
  constructor({ music = 0.8, effects = 0.8, renderer = new Renderer(RATE) } = {}) {
    this.context = null;
    this.asleep = false;
    this.levels = { music, effects };
    this.music = new Music(renderer);
    this.sfx = new Sfx(renderer, () => SONGS[this.music.song]);
  }

  /**
   * Turn the sound on. Browsers only allow it in answer to a key, a click or a touch, so call this
   * for each of them: it does nothing if the sound is already on.
   */
  unlock() {
    if (!this.context) this._open();
    if (this.context && !this.asleep && this.context.state !== "running") this.context.resume().catch(() => {});
  }

  _open() {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Context) return;
    try {
      // With the rate of the waves, the browser converts them once and well.
      this.context = new Context({ latencyHint: "interactive", sampleRate: RATE });
    } catch {
      this.context = new Context();
    }
    this.connect(this.context, this.context.destination);
    this.sfx.preload();
  }

  /** Build everything on a context. The browser tests use it with a recorder as the output. */
  connect(context, output) {
    this.context = context;
    this.musicGain = context.createGain();
    this.effectsGain = context.createGain();
    const into = context.createGain();
    into.gain.value = 1 / LIMIT_RANGE;
    const limiter = context.createWaveShaper();
    limiter.curve = limiterCurve();
    this.musicGain.connect(into);
    this.effectsGain.connect(into);
    into.connect(limiter).connect(output);
    this.setVolumes(this.levels);
    this.music.attach(context, this.musicGain);
    this.sfx.attach(context, this.effectsGain);
  }

  /** Change the volume of the music, the effects or both, from 0 to 1. */
  setVolumes({ music = this.levels.music, effects = this.levels.effects }) {
    this.levels = { music, effects };
    if (!this.context) return;
    const now = this.context.currentTime;
    this.musicGain.gain.setTargetAtTime(loudness(music), now, 0.02);
    this.effectsGain.gain.setTargetAtTime(loudness(effects), now, 0.02);
  }

  /** Stop time for the sound, when the page is hidden. */
  suspend() {
    this.asleep = true;
    this.context?.suspend().catch(() => {});
  }

  resume() {
    this.asleep = false;
    this.context?.resume().catch(() => {});
  }

  /** The beat that the player hears now: { count, phase, tempo, playing }. */
  beat() {
    return this.music.beat();
  }

  /** Call once per frame. A phone call can stop the sound of a phone, and this brings it back. */
  update() {
    if (this.context?.state === "interrupted" && !this.asleep) this.context.resume().catch(() => {});
  }

  /** Call once per step of the game. Only SilentAudio needs it. */
  tick() {}
}

// The same without sound, for tests. Wrong names throw here, so that a test finds them.

function known(list, name, kind) {
  if (!Object.hasOwn(list, name)) throw new Error(`There is no ${kind} ${name}`);
  return list[name];
}

class SilentMusic {
  constructor() {
    this.song = null;
    this.heard = new Set(VOICES);
    this.tempo = 120;
    this.ticks = 0;
    this.jingles = []; // all that have played
  }

  get mix() {
    return [this.heard.has("lead") ? "lead" : "hum", ...VOICES.filter((voice) => voice !== "lead" && this.heard.has(voice))];
  }

  play(id, { restart = false } = {}) {
    const { tempo } = known(SONGS, id, "song");
    if (this.song === id && !restart) return;
    Object.assign(this, { song: id, tempo, ticks: 0 });
  }

  stop() {
    this.song = null;
  }

  voices(list) {
    this.heard = new Set(list.filter((voice) => VOICES.includes(voice)));
  }

  jingle(id) {
    const { bars, tempo } = known(SONGS, id, "jingle");
    this.jingles.push(id);
    return ((bars * 4 + 1) * 60) / tempo;
  }

  preload(ids) {
    for (const id of ids) known(SONGS, id, "song");
  }

  duck() {}

  muffle(on) {
    this.muffled = on;
  }

  beat() {
    const beats = (this.ticks * this.tempo) / 3600;
    const count = Math.floor(beats);
    return { count, phase: beats - count, tempo: this.tempo, playing: this.song !== null };
  }
}

class SilentSfx {
  constructor() {
    this.played = []; // the names of the last sounds
  }

  play(name) {
    known(SOUNDS, name, "sound");
    this.played.push(name);
    if (this.played.length > 500) this.played.shift();
    return { stop() {} };
  }

  stop(name) {
    known(SOUNDS, name, "sound");
  }

  preload() {}
}

export class SilentAudio {
  constructor({ music = 0.8, effects = 0.8 } = {}) {
    this.levels = { music, effects };
    this.music = new SilentMusic();
    this.sfx = new SilentSfx();
  }

  unlock() {}

  setVolumes({ music = this.levels.music, effects = this.levels.effects }) {
    this.levels = { music, effects };
  }

  suspend() {}

  resume() {}

  beat() {
    return this.music.beat();
  }

  update() {}

  /** One step of the game, a sixtieth of a second. */
  tick() {
    this.music.ticks++;
  }
}
