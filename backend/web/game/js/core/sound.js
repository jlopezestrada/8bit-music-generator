// How the game talks to its sound (audio/index.js): one short name for each thing to do.
// A name that does not exist must not stop the game, so it is noted, and the tests find it.

import { SONGS, SOUNDS } from "../audio/index.js";

const missing = new Set();

/** Songs and sounds that were asked for and do not exist. */
export function missingAudio() {
  return [...missing];
}

function known(list, name) {
  if (Object.hasOwn(list, name)) return true;
  missing.add(String(name));
  return false;
}

export class Sound {
  /** @param {GameAudio|SilentAudio} audio */
  constructor(audio) {
    this.audio = audio;
    this.latency = 0; // seconds that the sound of this device takes to be heard
    this.last = { count: 0, phase: 0, tempo: 120, playing: false };
  }

  /** Play the song of a place, or none with null. It goes on if it already sounds. */
  music(id, options) {
    if (id === null) return this.stop();
    if (known(SONGS, id)) this.audio.music.play(id, options);
  }

  stop(fade) {
    this.audio.music.stop(fade);
  }

  /** The Voices that can be heard, from VOICES. */
  voices(list) {
    this.audio.music.voices(list);
  }

  /** Play a short tune over the music. Returns its seconds. */
  jingle(id) {
    return known(SONGS, id) ? this.audio.music.jingle(id) : 0;
  }

  /** End the jingle that sounds now. */
  hushJingle(fade) {
    this.audio.music.hushJingle?.(fade);
  }

  /** Make the music sound as if it came from the next room, for menus. */
  muffle(on) {
    this.audio.music.muffle(on);
  }

  duck(level, seconds) {
    this.audio.music.duck(level, seconds);
  }

  /** Prepare songs that will be needed soon. */
  preload(ids) {
    this.audio.music.preload(ids.filter((id) => known(SONGS, id)));
  }

  /** Play an effect. pitch is a factor, so 2 is an octave higher. */
  sfx(name, { pitch = 1, ...options } = {}) {
    if (known(SOUNDS, name)) this.audio.sfx.play(name, { ...options, pitch: 12 * Math.log2(pitch) });
  }

  volume(music, effects) {
    this.audio.setVolumes({ music, effects });
  }

  /** The beat that the player hears now: { count, phase, tempo, playing }. */
  beat() {
    const { count, phase, tempo, playing } = this.audio.beat();
    if (!this.latency) return { count, phase, tempo, playing };
    const now = Math.max(0, count + phase - (this.latency * tempo) / 60);
    return { count: Math.floor(now), phase: now % 1, tempo, playing };
  }

  update() { this.audio.update(); }
  tick() { this.audio.tick(); }
}
