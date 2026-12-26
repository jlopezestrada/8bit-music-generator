// Tests of the sound of the game. Run from the backend folder: node --test "game/tests/*.test.mjs"

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";

import { GameAudio, limiterCurve, SilentAudio, SONGS, SOUNDS, VOICES } from "../../web/game/js/audio/index.js";
import { Music, Renderer } from "../../web/game/js/audio/music.js";
import { tuning } from "../../web/game/js/audio/sfx.js";
import {
  hasPart, mixSteps, noteFrequency, PARTS, RATE, renderPart, renderSound, renderSteps, songLength, trackNotes,
} from "../../web/game/js/audio/synth.js";

const BACKEND = join(dirname(fileURLToPath(import.meta.url)), "../..");

const peakOf = (wave) => wave.reduce((peak, value) => Math.max(peak, Math.abs(value)), 0);
const rms = (wave, from = 0, to = wave.length) => {
  let sum = 0;
  for (let i = from; i < to; i++) sum += wave[i] ** 2;
  return Math.sqrt(sum / (to - from));
};

/** Strength of one frequency in a piece of a wave. */
function strength(wave, hz, from, to, rate = RATE) {
  let real = 0;
  let imaginary = 0;
  for (let i = from; i < to; i++) {
    const fade = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i - from)) / (to - from));
    real += fade * wave[i] * Math.cos((2 * Math.PI * hz * i) / rate);
    imaginary += fade * wave[i] * Math.sin((2 * Math.PI * hz * i) / rate);
  }
  return Math.hypot(real, imaginary) / (to - from);
}

/** How many semitones a piece of a wave is away from a note, from -3 to 3. */
function mistake(wave, note, from, to) {
  const moves = [0, -3, -2, -1, 1, 2, 3];
  const found = moves.map((move) => strength(wave, noteFrequency(note + move), from, to));
  return moves[found.indexOf(Math.max(...found))];
}

/** A filter of two poles and two zeros. */
function filter(wave, [b0, b1, b2, a1, a2]) {
  const out = new Float64Array(wave.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < wave.length; i++) {
    const x = wave[i];
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    out[i] = y;
  }
  return out;
}

/** How loud a wave is, in LUFS: the measure of broadcasters, ITU-R BS.1770. */
function loudness(wave, rate = RATE) {
  let k = Math.tan((Math.PI * 1681.9745) / rate);
  let q = 0.7071752;
  const high = 10 ** (3.999844 / 20);
  const band = high ** 0.4996668;
  let a0 = 1 + k / q + k * k;
  const shelf = filter(wave, [
    (high + (band * k) / q + k * k) / a0, (2 * (k * k - high)) / a0, (high - (band * k) / q + k * k) / a0,
    (2 * (k * k - 1)) / a0, (1 - k / q + k * k) / a0,
  ]);
  k = Math.tan((Math.PI * 38.135471) / rate);
  q = 0.5003270;
  a0 = 1 + k / q + k * k;
  const heard = filter(shelf, [1, -2, 1, (2 * (k * k - 1)) / a0, (1 - k / q + k * k) / a0]);
  const level = (power) => -0.691 + 10 * Math.log10(power);
  const block = Math.round(0.4 * rate);
  let powers = [];
  for (let i = 0; i + block <= heard.length; i += block >> 2) powers.push(rms(heard, i, i + block) ** 2);
  const mean = (list) => list.reduce((sum, power) => sum + power, 0) / list.length;
  powers = powers.filter((power) => level(power) > -70);
  const gate = level(mean(powers)) - 10;
  return level(mean(powers.filter((power) => level(power) > gate)));
}

const rendered = new Map();
/** All parts of a song, rendered once for all tests. */
function partsOf(id) {
  if (!rendered.has(id)) {
    rendered.set(id, Object.fromEntries(PARTS.filter((part) => hasPart(SONGS[id], part)).map((part) => [part, renderPart(SONGS[id], part)])));
  }
  return rendered.get(id);
}

const mixOf = (id, parts) => {
  const waves = partsOf(id);
  const out = new Float32Array(songLength(SONGS[id]));
  for (const part of parts) waves[part]?.forEach((value, i) => (out[i] += value));
  return out;
};

const LOOPS = Object.keys(SONGS).filter((id) => SONGS[id].loop);

describe("songs", () => {
  test("every part has the exact length, no broken numbers and a peak below 1", () => {
    for (const [id, song] of Object.entries(SONGS)) {
      const beats = song.bars * 4 + song.tail;
      for (const [part, wave] of Object.entries(partsOf(id))) {
        assert.equal(wave.length, Math.round((beats * 60 * RATE) / song.tempo), `${id} ${part}`);
        const peak = peakOf(wave); // NaN if any value is
        assert.ok(peak > 0.05 && peak < 0.8, `${id} ${part} peaks at ${peak}`);
      }
    }
  });

  test("loops do not click", () => {
    for (const id of LOOPS) {
      for (const [part, wave] of Object.entries(partsOf(id))) {
        if (part === "drums") continue; // each hit is a jump
        // The largest step between samples near the seam is like those elsewhere.
        let usual = 0;
        for (let i = 1; i < wave.length; i++) usual = Math.max(usual, Math.abs(wave[i] - wave[i - 1]));
        const seam = Math.abs(wave[0] - wave.at(-1));
        assert.ok(seam <= usual && seam < 0.06, `${id} ${part} jumps by ${seam}`);
      }
    }
  });

  test("the echo and the pads of the end of a loop go on at its start", () => {
    const { echo, pads } = partsOf("meadows");
    const delay = Math.round((SONGS.meadows.sound.echo / 4) * (60 / SONGS.meadows.tempo) * RATE);
    assert.ok(rms(pads, 0, 500) > 0.005);
    const last = trackNotes(SONGS.meadows, "lead").at(-1);
    if (last.start + last.length + delay > echo.length) assert.ok(rms(echo, 0, 500) > 0.001);
  });

  test("a jingle ends in silence", () => {
    for (const id of Object.keys(SONGS).filter((name) => !SONGS[name].loop)) {
      const wave = mixOf(id, VOICES);
      assert.ok(peakOf(wave.subarray(-200)) < 0.02, id);
    }
  });

  test("the parts play the notes at their pitch", () => {
    for (const [part, track] of [["lead", "lead"], ["bass", "bass"], ["harmony", "harmony"]]) {
      const wave = partsOf("title")[part];
      for (const { note, start, length } of trackNotes(SONGS.title, track).slice(0, 24)) {
        assert.equal(mistake(wave, note, start + 600, start + length - 600), 0, `${part} note ${note}`);
      }
    }
    assert.ok(Math.abs(noteFrequency(57) - 440) < 1e-9);
  });

  test("the hum sings the melody, at its pitch or an octave below", () => {
    const { hum } = partsOf("meadows");
    const notes = trackNotes(SONGS.meadows, "lead").filter(({ beats }) => beats >= 1).slice(0, 24);
    for (const { note, start, length } of notes) {
      assert.equal(mistake(hum, note, start + 4000, start + length - 1500), 0, `note ${note}`);
      assert.equal(mistake(hum, note - 12, start + 4000, start + length - 1500), 0, `note ${note}`);
    }
  });

  test("no song is much louder than the others", () => {
    const full = LOOPS.map((id) => [id, loudness(mixOf(id, VOICES))]);
    const early = LOOPS.map((id) => [id, loudness(mixOf(id, ["hum", "bass", "drums", "harmony"]))]);
    const alone = LOOPS.map((id) => [id, loudness(partsOf(id).hum)]);
    for (const [name, list, range] of [["full", full, 3], ["early", early, 3.5], ["hum", alone, 3]]) {
      const levels = list.map(([, level]) => level);
      const spread = Math.max(...levels) - Math.min(...levels);
      assert.ok(spread < range, `${name} mixes differ by ${spread.toFixed(1)} dB: ${JSON.stringify(list)}`);
    }
  });

  test("each voice can be heard in the mix, and the melody leads", () => {
    for (const id of LOOPS) {
      const level = Object.fromEntries(Object.entries(partsOf(id)).map(([part, wave]) => [part, loudness(wave)]));
      for (const part of ["harmony", "bass", "pads", "echo"]) {
        assert.ok(level[part] < level.lead + 0.5, `${id} ${part} covers the lead`);
        assert.ok(level[part] > level.lead - 11, `${id} ${part} is lost`);
      }
    }
  });

  test("the limiter never lets a mix reach 1", () => {
    const curve = limiterCurve();
    assert.ok(peakOf(curve) < 1);
    const middle = (curve.length - 1) / 2;
    assert.equal(curve[middle], 0);
    // Below 0.7 it changes nothing. The curve goes from -4 to 4.
    assert.ok(Math.abs(curve[middle + 512] - 0.5) < 1e-6);
  });

  test("a song of a minute takes less than 300 ms for each part", () => {
    for (const part of PARTS) {
      const start = performance.now();
      renderPart(SONGS.title, part);
      const milliseconds = performance.now() - start;
      assert.ok(milliseconds < 600, `${part} took ${milliseconds}`); // twice, for busy machines
    }
  });

  test("small steps and mixes give the same wave", () => {
    const steps = renderSteps(SONGS.meadows, "lead");
    let count = 0;
    let result;
    while (!(result = steps.next()).done) count++;
    assert.ok(count > 2);
    assert.deepEqual(result.value, partsOf("meadows").lead);

    const mix = mixSteps(SONGS.j_item, ["lead", "bass"]);
    while (!(result = mix.next()).done);
    const { lead, bass } = partsOf("j_item");
    assert.ok(result.value.every((value, i) => Math.abs(value - lead[i] - bass[i]) < 1e-6));
  });
});

describe("sound effects", () => {
  test("every sound renders at the usual rate, clean and not too long", () => {
    for (const [name, sound] of Object.entries(SOUNDS)) {
      const wave = renderSound(sound, RATE);
      const seconds = wave.length / RATE;
      assert.ok(Math.abs(peakOf(wave) - 0.7) < 1e-3, name);
      assert.ok(seconds > 0.04 && seconds < 3, `${name} lasts ${seconds}`);
      assert.ok(Math.abs(wave[0]) < 0.06 && peakOf(wave.subarray(-50)) < 0.02, `${name} clicks`);
      assert.ok(sound.volume * 0.7 < 100, `${name} is over the limit`);
    }
  });

  test("steps are very quiet and short", () => {
    for (const name of Object.keys(SOUNDS).filter((key) => key.startsWith("step_"))) {
      const wave = renderSound(SOUNDS[name], RATE);
      assert.ok(wave.length < 0.12 * RATE, name);
      assert.ok(peakOf(wave) * SOUNDS[name].volume < 0.2 * 100, name);
    }
  });

  test("a rendered effect is the same as the one of app.effects", (t) => {
    const names = ["note1", "shoot", "hit", "boom", "bell", "error", "cricket", "break"];
    const code = `
import json, sys
import numpy as np
from app.effects import render_effect
from game.sounds import unpack
for channels in json.load(sys.stdin):
    print(json.dumps(np.round(render_effect(unpack(channels))[:, 0].astype(float), 5).tolist()))
`;
    const input = JSON.stringify(names.map((name) => SOUNDS[name].channels));
    const python = spawnSync("python3", ["-c", code], { cwd: BACKEND, input, encoding: "utf8", maxBuffer: 1e9 });
    if (python.error || /No module named 'numpy'/.test(python.stderr)) return t.skip("there is no Python with numpy");
    assert.equal(python.status, 0, python.stderr);
    python.stdout.trim().split("\n").forEach((line, i) => {
      const expected = JSON.parse(line);
      const wave = renderSound(SOUNDS[names[i]], 44100);
      assert.equal(wave.length, expected.length, names[i]);
      const difference = Math.sqrt(expected.reduce((sum, value, at) => sum + (value - wave[at]) ** 2, 0) / expected.length);
      assert.ok(difference < 0.02 * rms(Float32Array.from(expected)), `${names[i]} differs by ${difference}`);
    });
  });

  test("tuned sounds move to the key of the song by the shortest way", () => {
    const sound = { tune: "key" };
    assert.equal(tuning(sound, { key: 0, mode: "major" }), 0);
    assert.equal(tuning(sound, { key: 2, mode: "major" }), 2);
    assert.equal(tuning(sound, { key: 11, mode: "minor" }), -1);
    assert.equal(tuning({ tune: "scale" }, { key: 9, mode: "minor" }), 0); // A minor has the notes of C major
    assert.equal(tuning({}, { key: 5, mode: "major" }), 0);
    assert.equal(tuning(sound, null), 0);
  });
});

// A pretend audio context, to test what the player does without a browser.

class FakeParam {
  constructor(value) {
    this.value = value;
    this.goal = value;
  }

  setValueAtTime(value) {
    this.value = value;
  }

  linearRampToValueAtTime(value) {
    this.goal = value;
  }

  exponentialRampToValueAtTime(value) {
    this.goal = value;
  }

  setTargetAtTime(value) {
    this.goal = value;
  }

  cancelScheduledValues() {}
}

class FakeContext {
  constructor() {
    this.sampleRate = RATE;
    this.currentTime = 0;
    this.state = "running";
    this.sources = [];
    this.destination = this._node();
  }

  _node(extra = {}) {
    return { connect: (other) => other, disconnect() {}, ...extra };
  }

  createGain() {
    return this._node({ gain: new FakeParam(1) });
  }

  createBiquadFilter() {
    return this._node({ Q: new FakeParam(1), frequency: new FakeParam(350) });
  }

  createConvolver() {
    return this._node();
  }

  createWaveShaper() {
    return this._node();
  }

  createBuffer(channels, length, sampleRate) {
    return {
      length, sampleRate, duration: length / sampleRate, data: new Float32Array(length),
      getChannelData() { return this.data; },
      copyToChannel(samples) { this.data = samples; },
    };
  }

  createBufferSource() {
    const source = this._node({
      playbackRate: new FakeParam(1),
      start(when, offset = 0) { Object.assign(source, { when, offset }); },
      stop(when) { source.stopped = when; },
    });
    this.sources.push(source);
    return source;
  }
}

/** Renders nothing, at once or when the test says so. */
class FakeRenderer {
  constructor() {
    this.rate = RATE;
    this.asked = [];
    this.waiting = [];
    this.wait = false;
  }

  request(key, { song }) {
    this.asked.push(key);
    const samples = new Float32Array(song ? songLength(song) : 100);
    return new Promise((resolve) => {
      if (this.wait) this.waiting.push({ key, go: () => resolve(samples) });
      else resolve(samples);
    });
  }

  rank() {}
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function player() {
  const renderer = new FakeRenderer();
  const context = new FakeContext();
  const music = new Music(renderer);
  return { renderer, context, music, attach: () => music.attach(context, context.destination) };
}

describe("music player", () => {
  test("a song asked for before the browser allows sound starts then", async () => {
    const { music, context, attach } = player();
    music.voices(["bass"]);
    music.play("meadows");
    await settle();
    assert.equal(context.sources.length, 0);
    assert.equal(music.beat().playing, false);
    attach();
    assert.deepEqual([...music.deck.parts.keys()], ["hum", "bass"]);
    assert.equal(music.beat().playing, true);
  });

  test("a part that is ready later joins in time", async () => {
    const { music, context, renderer, attach } = player();
    attach();
    renderer.wait = true;
    music.play("title");
    for (const { key, go } of renderer.waiting) if (/lead|drums/.test(key)) go();
    await settle();
    assert.deepEqual([...music.deck.parts.keys()], ["lead", "drums"]);
    const [first] = context.sources;
    context.currentTime = 100.123;
    for (const { go } of renderer.waiting) go();
    await settle();
    assert.equal(music.deck.parts.size, 6);
    const length = songLength(SONGS.title) / RATE;
    for (const { when, offset } of context.sources) {
      const behind = (when - offset - first.when) / length;
      assert.ok(Math.abs(behind - Math.round(behind)) * length * RATE < 0.01, "not a whole number of loops apart");
    }
  });

  test("the hum gives way to the lead, and not before the lead is there", async () => {
    const { music, renderer, attach } = player();
    attach();
    music.voices([]);
    music.play("oak");
    await settle();
    const gain = (part) => music.deck.parts.get(part)?.fader.goal;
    assert.equal(gain("hum"), 1);
    assert.equal(gain("lead"), undefined);
    renderer.wait = true;
    music.voices(["lead", "bass"]);
    await settle();
    assert.equal(gain("hum"), 1);
    renderer.waiting.forEach(({ go }) => go());
    await settle();
    assert.deepEqual([gain("hum"), gain("lead"), gain("bass")], [0, 1, 1]);
    music.voices([]);
    assert.deepEqual([gain("hum"), gain("lead"), gain("bass")], [1, 0, 0]);
  });

  test("the beat counts at the tempo of the song, corrected with the delay of the speakers", async () => {
    const { music, context, attach } = player();
    attach();
    music.play("boss");
    await settle();
    const { start } = music.deck;
    context.currentTime = start + 10;
    assert.equal(music.beat().count, 26); // 160 beats per minute
    assert.ok(Math.abs(music.beat().phase - 2 / 3) < 0.05);
    context.outputLatency = 0.25;
    context.currentTime = start + 20;
    const { count, phase, tempo } = music.beat();
    assert.ok(Math.abs(count + phase - (19.75 * 160) / 60) < 0.02);
    assert.equal(tempo, 160);
  });

  test("only the last songs stay in memory", async () => {
    const { music, renderer, attach } = player();
    attach();
    for (const id of ["title", "village", "house", "shop", "meadows", "cave"]) {
      music.play(id);
      await settle();
    }
    assert.deepEqual([...music.library.keys()], ["house", "shop", "meadows", "cave"]);
    const before = renderer.asked.length;
    music.play("house");
    await settle();
    assert.equal(renderer.asked.length, before);
  });

  test("a song can go on from where it stopped", async () => {
    const { music, context, attach } = player();
    attach();
    music.play("meadows");
    await settle();
    context.currentTime = 30;
    music.play("house");
    await settle();
    context.currentTime = 40;
    music.play("meadows", { resume: true });
    await settle();
    const { when, offset } = context.sources.at(-1);
    assert.ok(when > 40 && Math.abs(offset - 29.95) < 0.1, `it starts at ${offset}`);
    music.stop(0.5);
    assert.equal(music.song, null);
    assert.ok(context.sources.every(({ stopped }) => stopped));
  });

  test("a jingle has the lead and the voices that sound", async () => {
    const { music, renderer, attach } = player();
    attach();
    music.voices(["drums"]);
    music.play("oak");
    const seconds = music.jingle("j_item");
    assert.ok(seconds > 2 && seconds < 5);
    await settle();
    assert.ok(renderer.asked.includes("j_item lead,drums"));
    assert.ok(music.hush.goal < 0.1);
  });

  test("the renderer works without a worker, the most urgent job first", async () => {
    const renderer = new Renderer(8000, null);
    const done = [];
    const ask = (key, urgency) => renderer
      .request(key, { song: SONGS.j_secret, parts: ["lead"] }, urgency)
      .then((wave) => done.push([key, wave.length]));
    const jobs = [ask("first", 5), ask("late", 5), ask("soon", 1)];
    assert.equal(ask("late", 5) instanceof Promise, true);
    await Promise.all(jobs);
    assert.deepEqual(done.map(([key]) => key).filter((key, i, all) => all.indexOf(key) === i), ["first", "soon", "late"]);
    assert.ok(done.every(([, length]) => length === songLength(SONGS.j_secret, 8000)));
  });
});

describe("the whole audio", () => {
  const methods = (thing) => {
    const names = new Set();
    for (let at = thing; at && at !== Object.prototype; at = Object.getPrototypeOf(at)) {
      Object.getOwnPropertyNames(at).filter((name) => !name.startsWith("_") && typeof Object.getOwnPropertyDescriptor(at, name).value === "function").forEach((name) => names.add(name));
    }
    return [...names];
  };

  test("the silent one has the same methods", () => {
    const [real, silent] = [new GameAudio(), new SilentAudio()];
    for (const name of ["unlock", "suspend", "resume", "update", "tick", "beat", "setVolumes"]) {
      assert.ok(methods(real).includes(name) && methods(silent).includes(name), name);
    }
    for (const name of ["play", "stop", "voices", "jingle", "duck", "muffle", "beat", "preload"]) {
      assert.ok(methods(real.music).includes(name) && methods(silent.music).includes(name), `music.${name}`);
    }
    for (const name of ["play", "stop", "preload"]) {
      assert.ok(methods(real.sfx).includes(name) && methods(silent.sfx).includes(name), `sfx.${name}`);
    }
  });

  test("everything can be called before the sound is on", () => {
    const audio = new GameAudio();
    audio.unlock(); // there is no AudioContext here
    audio.music.voices([]);
    audio.music.duck(0.5, 1);
    audio.music.muffle(true);
    audio.sfx.play("hit").stop();
    audio.setVolumes({ music: 0.3 });
    audio.suspend();
    audio.resume();
    audio.update();
    assert.equal(audio.beat().playing, false);
    assert.equal(audio.levels.music, 0.3);
  });

  test("the silent beat counts ticks at the tempo of the song", () => {
    const audio = new SilentAudio();
    audio.music.play("meadows");
    for (let i = 0; i < 600; i++) audio.tick();
    const { count, phase, tempo, playing } = audio.beat();
    assert.deepEqual([count, tempo, playing], [18, 108, true]); // 10 seconds at 108
    assert.ok(phase >= 0 && phase < 1);
    audio.music.play("meadows");
    assert.equal(audio.beat().count, 18);
    audio.music.play("boss");
    assert.equal(audio.beat().count, 0);
    assert.throws(() => audio.music.play("nothing"));
    assert.throws(() => audio.sfx.play("nothing"));
    audio.sfx.play("hit");
    assert.deepEqual(audio.sfx.played, ["hit"]);
  });
});
