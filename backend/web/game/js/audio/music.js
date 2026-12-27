// The music player. Every song has parts that play together: a hum, or the lead in its place, and
// the voices that the player has won back. Each part is a loop of its own, so that voices can
// come and go while the song goes on.

import { SONGS } from "../data/songs.js";
import { finish, hasPart, mixSteps, PARTS, RATE, renderSound } from "./synth.js";

export { SONGS };

/** The six voices of the game, in no order. Without "lead", a hum sings the melody. */
export const VOICES = PARTS.filter((part) => part !== "hum");

const KEPT_SONGS = 4; // songs in memory
const AHEAD = 0.05; // seconds between a decision and its sound
const VOICE_FADE = 1;
const JOIN_FADE = 0.25; // for parts that are ready later than the first ones
const HEADROOM = 0.62; // all parts together stay below the limiter
const MUFFLED_HZ = 520;
const JINGLE_DUCK = 0.05;
const PANS = { harmony: -0.25, echo: 0.4 };
const REVERB_SECONDS = 1.5;
const WORKER_PATIENCE = 5000; // milliseconds to wait for the worker to start
const SLICE = 5; // milliseconds of work at a time without a worker

/**
 * Renders waves in a worker, one at a time and the most urgent first. If the browser cannot
 * start one, it renders them on the main thread, in slices that are too short to notice.
 */
export class Renderer {
  constructor(rate = RATE, WorkerClass = globalThis.Worker) {
    this.rate = rate;
    this.WorkerClass = WorkerClass;
    this.queue = [];
    this.current = null;
    this.worker = null;
    this.state = "new"; // new, starting, worker or main
    this.count = 0;
  }

  /**
   * Ask for a wave. Asking again for one that is still waiting gives the same promise.
   * @param {string} key name of the wave
   * @param {object} job { song, parts } or { sound }
   * @param {number} urgency jobs with a lower number go first
   * @returns {Promise<Float32Array>}
   */
  request(key, job, urgency = 0) {
    const waiting = [this.current, ...this.queue].find((other) => other?.key === key);
    if (waiting) {
      waiting.urgency = Math.min(waiting.urgency, urgency);
      this._sort();
      return waiting.promise;
    }
    const entry = { key, job: { ...job, id: ++this.count, rate: this.rate }, urgency };
    entry.promise = new Promise((resolve) => (entry.resolve = resolve));
    this.queue.push(entry);
    this._sort();
    if (this.state === "new") this._start();
    this._next();
    return entry.promise;
  }

  /** Change how urgent the waiting jobs are, with a function from key and urgency to urgency. */
  rank(change) {
    for (const entry of this.queue) entry.urgency = change(entry.key, entry.urgency);
    this._sort();
  }

  _sort() {
    this.queue.sort((a, b) => a.urgency - b.urgency || a.job.id - b.job.id);
  }

  _start() {
    this.state = "starting";
    try {
      this.worker = this.WorkerClass
        ? new Worker(new URL("./worker.js", import.meta.url), { type: "module" })
        : null;
    } catch {
      this.worker = null;
    }
    if (!this.worker) return this._giveUp();
    this.worker.onmessage = ({ data }) => {
      if (data.ready) {
        this.state = "worker";
        clearTimeout(this.timer);
        this._next();
      } else {
        this._finish(data.id, data.samples);
      }
    };
    this.worker.onerror = (event) => {
      event.preventDefault?.();
      this._giveUp();
    };
    this.timer = setTimeout(() => this.state === "starting" && this._giveUp(), WORKER_PATIENCE);
  }

  /** Go on without a worker. */
  _giveUp() {
    clearTimeout(this.timer);
    this.worker?.terminate();
    this.worker = null;
    this.state = "main";
    if (this.current) this.queue.unshift(this.current);
    this.current = null;
    this._next();
  }

  _next() {
    if (this.current || !this.queue.length || this.state === "starting") return;
    this.current = this.queue.shift();
    const { job } = this.current;
    if (this.state === "worker") return this.worker.postMessage(job);

    const steps = job.sound ? null : mixSteps(job.song, job.parts, job.rate);
    const work = () => {
      if (!steps) return this._finish(job.id, renderSound(job.sound, job.rate));
      const end = performance.now() + SLICE;
      do {
        const { done, value } = steps.next();
        if (done) return this._finish(job.id, value);
      } while (performance.now() < end);
      setTimeout(work, 4);
    };
    setTimeout(work, 0);
  }

  _finish(id, samples) {
    const entry = this.current;
    if (entry?.job.id !== id) return;
    this.current = null;
    entry.resolve(samples);
    this._next();
  }
}

/** A volume that moves in a straight line, and can change its mind on the way. */
export class Fader {
  constructor(context, value = 1) {
    this.context = context;
    this.node = context.createGain();
    this.node.gain.value = value;
    this.line = { from: value, to: value, start: 0, end: 0 };
  }

  get goal() {
    return this.line.to;
  }

  valueAt(time) {
    const { from, to, start, end } = this.line;
    if (time >= end) return to;
    return time <= start ? from : from + ((to - from) * (time - start)) / (end - start);
  }

  /** Move to a value in some seconds, after a delay. */
  to(value, seconds = 0, delay = 0) {
    const now = this.context.currentTime;
    const start = now + delay;
    const from = this.valueAt(now);
    const end = start + Math.max(seconds, 0.008); // never a jump, which clicks
    const { gain } = this.node;
    gain.cancelScheduledValues(0);
    gain.setValueAtTime(from, now);
    if (delay) gain.setValueAtTime(from, start);
    gain.linearRampToValueAtTime(value, end);
    this.line = { from, to: value, start, end };
  }
}

/** The room of the reverb: noise that fades and gets darker, a little different in each ear. */
function makeRoom(context) {
  const { sampleRate } = context;
  const length = Math.round(REVERB_SECONDS * sampleRate);
  const room = context.createBuffer(2, length, sampleRate);
  let random = 1;
  for (let channel = 0; channel < 2; channel++) {
    const wave = room.getChannelData(channel);
    let soft = 0;
    for (let i = 0; i < length; i++) {
      random = (Math.imul(random, 1103515245) + 12345) >>> 0;
      const time = i / length;
      const white = random / 2 ** 31 - 1;
      soft += (white - soft) * (0.5 - 0.42 * time);
      wave[i] = soft * (1 - time) ** 3 * Math.min(1, i / (0.004 * sampleRate));
    }
  }
  return room;
}

/** A song that is playing, or about to. */
class Deck {
  constructor(id, fade, position) {
    this.id = id;
    this.song = SONGS[id];
    this.fade = fade;
    this.position = position; // seconds into the song where it starts
    this.start = null; // time of its first beat
    this.earliest = 0;
    this.parts = new Map(); // { source, fader }
  }

  get seconds() {
    return (this.song.bars * 4 * 60) / this.song.tempo;
  }
}

export class Music {
  /** @param {Renderer} renderer */
  constructor(renderer = new Renderer()) {
    this.renderer = renderer;
    this.context = null;
    this.heard = new Set(VOICES);
    this.library = new Map(); // waves by song and part, the last used song at the end
    this.jingles = new Map();
    this.places = new Map(); // seconds into each song where it stopped
    this.deck = null;
    this.clock = { tempo: 120, since: performance.now() };
  }

  /** Name of the song that plays, or null. */
  get song() {
    return this.deck?.id ?? null;
  }

  /** The parts that should sound now. */
  get mix() {
    const melody = this.heard.has("lead") ? "lead" : "hum";
    return [melody, ...["drums", "bass", "harmony", "pads", "echo"].filter((part) => this.heard.has(part))];
  }

  /**
   * Connect to an audio context, once the browser allows sound. Songs that were asked for before
   * start then.
   */
  attach(context, output) {
    this.context = context;
    this.level = new Fader(context); // for duck
    this.hush = new Fader(context); // for jingles
    this.filter = context.createBiquadFilter();
    this.filter.type = "lowpass";
    this.filter.Q.value = 0.4;
    this.filter.frequency.value = this._openHz();
    this.trim = context.createGain();
    this.trim.gain.value = HEADROOM;
    this.level.node.connect(this.hush.node).connect(this.filter).connect(this.trim).connect(output);

    this.room = context.createConvolver();
    this.room.buffer = makeRoom(context);
    this.room.connect(this.level.node);
    this.bell = context.createGain(); // jingles do not pass through the filter
    this.bell.gain.value = HEADROOM * 1.1;
    this.bell.connect(output);

    if (this.muffled) this.muffle(true, 0);
    if (this.deck) this._assemble(this.deck);
  }

  /**
   * Change the song. The one that plays fades out. Asking for the song that already plays does
   * nothing.
   * @param {string} id one of SONGS
   * @param {object} options fade: seconds, for the old song to go and the new one to come.
   *   restart: true to play it from the start even if it plays now.
   *   resume: true to go on from where this song stopped the last time, which is good for a
   *   place that the player left for a moment.
   */
  play(id, { fade = 0.6, restart = false, resume = false } = {}) {
    if (!SONGS[id]) throw new Error(`There is no song ${id}`);
    if (this.deck?.id === id && !restart) return;
    const before = this.deck;
    this.stop(fade);
    this.deck = new Deck(id, fade, (resume && this.places.get(id)) || 0);
    // The new song comes in when the old one is almost gone, as their keys can clash.
    if (before && before.start !== null) this.deck.earliest = this.context.currentTime + 0.7 * fade;
    this.clock = { tempo: this.deck.song.tempo, since: performance.now() };
    this._load(id, 0);
    this._assemble(this.deck);
  }

  /** Fade the music out. */
  stop(fade = 0.6) {
    const { deck } = this;
    this.deck = null;
    if (!deck || deck.start === null) return;
    const now = this.context.currentTime;
    this.places.set(deck.id, Math.max(0, now - deck.start) % deck.seconds);
    const seconds = Math.max(fade, 0.02);
    deck.fader.to(0, seconds);
    for (const { source } of deck.parts.values()) source.stop(now + seconds + 0.05);
    deck.stopped = true;
    // A source tells when it ends, also while timers sleep because the page is hidden.
    const [any] = deck.parts.values();
    if (any) any.source.onended = () => deck.fader.node.disconnect();
  }

  /**
   * Choose which voices sound, from VOICES. They come and go in a second, in every song from now
   * on. An empty list leaves only the hum.
   */
  voices(list, fade = VOICE_FADE) {
    this.heard = new Set(list.filter((voice) => VOICES.includes(voice)));
    this.jingles.clear();
    if (!this.deck) return;
    this.deck.join = fade;
    this._load(this.deck.id, 0);
    this._assemble(this.deck);
  }

  /** Render songs before they are needed. The last KEPT_SONGS of them stay in memory. */
  preload(ids) {
    for (const id of ids) {
      if (!SONGS[id].loop) this._jingle(id, 3);
      else if (id !== this.song) this._load(id, 2);
    }
  }

  /** End the jingle that sounds now, if there is one. */
  hushJingle(fade = 0.15) {
    if (!this.ringing || !this.context) return;
    this.ringing.fader.to(0, fade);
    this.ringing.source.stop(this.context.currentTime + fade + 0.05);
    this.hush.to(1, 0.3);
  }

  /**
   * Play a jingle over the music, which goes almost silent and comes back.
   * @returns {number} its length in seconds
   */
  jingle(id) {
    const song = SONGS[id];
    const seconds = ((song.bars * 4 + 1) * 60) / song.tempo;
    this._jingle(id, -1).then((buffer) => {
      if (!this.context || !buffer) return;
      const { context } = this;
      if (this.ringing) {
        this.ringing.fader.to(0, 0.05);
        this.ringing.source.stop(context.currentTime + 0.1);
      }
      const fader = new Fader(context);
      const source = context.createBufferSource();
      source.buffer = this._buffer(buffer);
      source.connect(fader.node).connect(this.bell);
      source.start(context.currentTime + AHEAD);
      const ringing = { source, fader };
      this.ringing = ringing;
      this.hush.to(JINGLE_DUCK, 0.06);
      source.onended = () => {
        fader.node.disconnect();
        if (this.ringing !== ringing) return;
        this.ringing = null;
      };
      this._after(seconds, () => this.ringing === ringing || !this.ringing, () => this.hush.to(1, 0.8));
    });
    return seconds;
  }

  /** Lower the music to a share of its volume for some seconds, or until duck(1). */
  duck(level, seconds = Infinity) {
    this.ducked = (this.ducked || 0) + 1;
    if (!this.context) return;
    const turn = this.ducked;
    this.level.to(level, 0.12);
    if (seconds !== Infinity) this._after(seconds, () => this.ducked === turn, () => this.level.to(1, 0.4));
  }

  /** Make the music sound as if it came through a door, for menus and under water. */
  muffle(on, seconds = 0.25) {
    this.muffled = on;
    if (!this.context) return;
    const { frequency } = this.filter;
    const now = this.context.currentTime;
    const from = Math.max(20, frequency.value);
    frequency.cancelScheduledValues(0);
    frequency.setValueAtTime(from, now);
    frequency.exponentialRampToValueAtTime(on ? MUFFLED_HZ : this._openHz(), now + Math.max(seconds, 0.01));
  }

  /**
   * The beat that the player hears right now. Before the sound starts, or if there is none, the
   * beats go on at the tempo of the song, so that the world never stops dancing.
   * @returns {{ count: number, phase: number, tempo: number, playing: boolean }} count: whole beats
   *   since the song started, that goes on when it repeats. phase: from 0 to 1 within the beat.
   */
  beat() {
    const { deck } = this;
    const playing = Boolean(deck && deck.start !== null && this.context.state === "running");
    const tempo = playing ? deck.song.tempo : this.clock.tempo;
    const seconds = playing
      ? this._heardTime() - deck.start
      : (performance.now() - this.clock.since) / 1000;
    const beats = Math.max(0, (seconds * tempo) / 60);
    const count = Math.floor(beats);
    return { count, phase: beats - count, tempo, playing };
  }

  // The time of the context moves in jumps of some milliseconds, so this follows it smoothly.
  _heardTime() {
    const { context } = this;
    const real = performance.now() / 1000;
    const raw = context.currentTime - Math.min(0.4, context.outputLatency || context.baseLatency || 0);
    const { watch } = this;
    const guess = watch ? watch.time + (real - watch.real) : raw;
    const time = watch && Math.abs(raw - guess) < 0.06 ? Math.max(watch.time, guess + (raw - guess) * 0.05) : raw;
    this.watch = { time, real };
    return time;
  }

  _openHz() {
    return this.context.sampleRate / 2 - 100;
  }

  /** Do something later, if it still makes sense. */
  _after(seconds, valid, act) {
    setTimeout(() => valid() && act(), seconds * 1000);
  }

  /** Ask for the parts of a song that sound now and are not in memory. */
  _load(id, urgency) {
    const song = SONGS[id];
    const waves = this.library.get(id) || new Map();
    this.library.delete(id);
    this.library.set(id, waves);
    for (const old of [...this.library.keys()]) {
      if (this.library.size > KEPT_SONGS && old !== this.song) this.library.delete(old);
    }
    // Waves that nobody waits for any more go last.
    if (urgency === 0) this.renderer.rank((key, now) => (now < 0 || key.startsWith(`${id} `) ? now : Math.max(now, 2)));

    this.mix.forEach((part, place) => {
      if (waves.has(part) || !hasPart(song, part)) return;
      const first = part === "hum" || part === "lead" || part === "drums";
      this.renderer
        .request(`${id} ${part}`, { song, parts: [part] }, urgency + (first ? 0 : 0.5) + place / 100)
        .then((samples) => {
          if (!this.library.has(id)) return;
          this.library.get(id).set(part, { samples });
          if (this.deck?.id === id) this._assemble(this.deck);
        });
    });
  }

  _jingle(id, urgency) {
    if (!this.jingles.has(id)) {
      const song = SONGS[id];
      const parts = ["lead", ...this.mix.filter((part) => part !== "lead" && part !== "hum" && hasPart(song, part))];
      const wave = this.renderer
        .request(`${id} ${parts}`, { song, parts }, urgency)
        .then((samples) => ({ samples }));
      this.jingles.set(id, wave);
    }
    return this.jingles.get(id);
  }

  /** Turn a wave into a buffer the first time that it plays. */
  _buffer(wave) {
    if (!wave.buffer) {
      wave.buffer = this.context.createBuffer(1, wave.samples.length, this.renderer.rate);
      wave.buffer.copyToChannel(wave.samples, 0);
      wave.samples = null;
    }
    return wave.buffer;
  }

  /** Start the parts of a song that are ready and should sound. */
  _assemble(deck) {
    if (!this.context || deck.stopped) return;
    const { context } = this;
    const { sampleRate } = context;
    const waves = this.library.get(deck.id);
    const wanted = this.mix.filter((part) => hasPart(deck.song, part));

    if (deck.start === null) {
      const needed = wanted.filter((part) => part === "hum" || part === "lead" || part === "drums");
      if (!needed.every((part) => waves.has(part))) return;
      const when = Math.ceil(Math.max(context.currentTime + AHEAD, deck.earliest) * sampleRate) / sampleRate;
      deck.start = when - Math.round(deck.position * sampleRate) / sampleRate;
      deck.opens = when;
      deck.fader = new Fader(context, 0);
      deck.fader.to(1, deck.position ? deck.fade : 0.02, when - context.currentTime);
      deck.fader.node.connect(this.level.node);
      const send = context.createGain();
      send.gain.value = deck.song.sound.space / 10;
      deck.fader.node.connect(send).connect(this.room);
      deck.fresh = true;
    }

    for (const part of wanted) {
      if (deck.parts.has(part) || !waves.has(part)) continue;
      const buffer = this._buffer(waves.get(part));
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const fader = new Fader(context, deck.fresh ? 1 : 0);
      if (!deck.fresh) fader.to(1, deck.join ?? JOIN_FADE);

      // All parts follow the same clock, down to the sample, whenever they start.
      const when = Math.max(deck.opens, Math.ceil((context.currentTime + AHEAD) * sampleRate) / sampleRate);
      const samples = Math.round((when - deck.start) * sampleRate) % Math.round(buffer.duration * sampleRate);
      source.start(when, samples / sampleRate);
      source.connect(fader.node);
      this._pan(fader.node, PANS[part]).connect(deck.fader.node);
      deck.parts.set(part, { source, fader });
    }
    deck.fresh = false;

    // What should not sound any more fades out, but the melody waits for the one that replaces it.
    const [melody] = this.mix;
    for (const [part, { fader }] of deck.parts) {
      const last = (part === "hum" || part === "lead") && !deck.parts.has(melody);
      const goal = wanted.includes(part) || last ? 1 : 0;
      if (fader.goal !== goal) fader.to(goal, deck.join ?? VOICE_FADE);
    }
  }

  _pan(node, pan) {
    if (!pan || !this.context.createStereoPanner) return node;
    const panner = this.context.createStereoPanner();
    panner.pan.value = pan;
    const makeUp = this.context.createGain(); // a panner lowers a mono sound by 3 dB
    makeUp.gain.value = Math.SQRT2;
    return node.connect(panner).connect(makeUp);
  }
}
