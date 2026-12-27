// The jukebox: every song that was found, with the notes of its six Voices on the way to the
// needle. Each Voice can be turned off to hear the others. All of it was composed by the generator
// in backend/app, and the notes on the screen are the ones that sound.
//
// Open it with {}. Songs are unlocked by the records of the game that is being played, or
// by the best saved game if there is none. { all: true } unlocks everything, and { back: true }
// lets the roll button go back, as it always does.

import { VIEW_W, VIEW_H } from "../core/const.js";
import { VOICES as ORDER } from "../core/state.js";
import { SLOTS } from "../core/save.js";
import { tr } from "../core/i18n.js";
import { hash2 } from "../core/rng.js";
import { textWidth } from "../gfx/font.js";
import { SONGS } from "../data/songs.js";
import { drawHints, fit, keyName, drawKey } from "../sprites/screens-play.js";
import { Scene, addScene } from "./scene.js";

const LIST = Object.keys(SONGS).filter((id) => !id.startsWith("j_")); // without the short jingles
const FREE = "title"; // this one is always there
const STEPS = 16; // in a bar
const KEYS = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];

/** The six rows: the voice, its name, its colours from dark to light, and the tracks that it plays. */
const ROWS = [
  { voice: "lead", name: "Lead", tones: "mnop", tracks: ["lead"] },
  { voice: "echo", name: "Echo", tones: "JKLM", tracks: ["lead"] },
  { voice: "harmony", name: "Harmony", tones: "stuv", tracks: ["harmony"] },
  { voice: "pads", name: "Choir", tones: "xyzA", tracks: ["pad_1", "pad_2", "pad_3"] },
  { voice: "bass", name: "Bass", tones: "CDEF", tracks: ["bass"] },
  { voice: "drums", name: "Drums", tones: "hijk", tracks: ["hat", "snare", "kick"] },
];
if (ROWS.length !== ORDER.length) throw new Error("The jukebox does not show every Voice");

const LANE = { x: 162, w: 154, y: 52, h: 19 }; // the first row of notes
const NEEDLE = LANE.x + 38; // where notes sound
const STEP_W = 3; // pixels of a sixteenth note
const LIST_Y = 62, LIST_ROWS = 10;
const SECTION_COLOURS = ["K", "O", "E", "z", "n", "t"];

/** The ids of the songs that a saved game may play. */
export function unlockedSongs(state) {
  if (state?.flags?.won) return LIST;
  return LIST.filter((id) => id === FREE || state?.records?.includes(id));
}

/** The saved game that has found the most songs. */
function bestState(game) {
  let best = null;
  for (let slot = 0; slot < SLOTS; slot++) {
    const state = game.store.load(slot);
    if (state && unlockedSongs(state).length > (best ? unlockedSongs(best).length : 0)) best = state;
  }
  return best;
}

/**
 * The notes of a song for the screen: for each row, a list of notes for each bar, as { start, length,
 * height, part }. start counts in sixteenths from the start of the bar, and height goes from 0 to 1.
 */
function readSong(song) {
  return ROWS.map(({ voice, tracks }) => {
    const bars = Array.from({ length: song.bars }, () => []);
    const all = tracks.flatMap((name) => song.tracks[name]?.bars ?? []).flatMap((bar) => bar.filter((value, i) => i % 2 === 0 && value));
    const low = Math.min(...all), high = Math.max(...all);
    tracks.forEach((name, part) => {
      const track = song.tracks[name];
      if (!track) return;
      track.order.forEach((number, bar) => {
        let start = 0;
        const notes = track.bars[number];
        for (let i = 0; i < notes.length; i += 2) {
          const [note, length] = [notes[i], notes[i + 1]];
          if (note) {
            const height = voice === "drums" ? 1 - part / 2 : high > low ? (note - low) / (high - low) : 0.5;
            const delays = voice === "echo" ? [song.sound.echo, song.sound.echo * 2] : [0];
            for (const [far, delay] of delays.entries()) bars[bar].push({ start: start + delay, length, height, part: voice === "echo" ? far : part, loud: note });
          }
          start += length;
        }
      });
    });
    return bars;
  });
}

class JukeboxScene extends Scene {
  enter() {
    const { game } = this;
    this.world = this.data.world ?? game.world;
    const state = this.data.all ? { flags: { won: true } } : this.world ? game.state : bestState(game);
    this.songs = unlockedSongs(state);
    const { music } = game.audio.audio;
    this.before = { song: music.song, voices: [...music.heard] };
    this.on = new Set(ORDER); // records remember every Voice, also those that are not free yet
    this.focus = "songs"; // or "voices"
    this.at = Math.max(0, this.songs.indexOf(this.before.song));
    this.row = 0;
    this.top = 0;
    this.age = 0;
    this.angle = 0; // of the record, in turns
    this.notes = new Map();
    game.audio.muffle(false);
    game.audio.voices([...this.on]);
    this.play(this.at);
  }

  leave() {
    const { audio } = this.game;
    if (this.world) {
      audio.voices(this.game.state.voices);
      this.world.refreshMusic();
    } else {
      audio.voices(this.before.voices);
      if (this.before.song) audio.music(this.before.song);
      else audio.stop();
    }
  }

  play(index) {
    this.at = (index + this.songs.length) % this.songs.length;
    this.id = this.songs[this.at];
    this.song = SONGS[this.id];
    if (!this.notes.has(this.id)) this.notes.set(this.id, readSong(this.song));
    this.rows = this.notes.get(this.id);
    this.started = this.age;
    this.game.audio.music(this.id, { restart: true });
    this.top = Math.max(Math.min(this.top, this.at), this.at - LIST_ROWS + 1);
  }

  #setVoices(voices) {
    this.on = new Set(voices);
    this.game.audio.voices([...this.on]);
  }

  tick(input) {
    this.age++;
    const { game, songs } = this;
    this.angle = (this.angle + 1 / 108) % 1; // 33 turns in a minute, more or less
    if (input.pressed.roll || input.pressed.menu) {
      this.sound("menu_back");
      return this.close();
    }
    if (input.pressed.left || input.pressed.right) {
      this.focus = this.focus === "songs" ? "voices" : "songs";
      this.sound("menu_move", { volume: 0.6 });
    }
    if (input.pressed.prev) return this.play(this.at - 1);
    if (input.pressed.next) return this.play(this.at + 1);
    const step = (input.repeats("down") ? 1 : 0) - (input.repeats("up") ? 1 : 0);
    if (this.focus === "songs") {
      if (step && songs.length > 1) {
        this.at = (this.at + step + songs.length) % songs.length;
        this.top = Math.max(Math.min(this.top, this.at), this.at - LIST_ROWS + 1);
        this.sound("menu_move", { volume: 0.6 });
      }
      if (input.pressed.attack) this.play(this.at);
      if (input.pressed.tool) this.#setVoices(this.on.size < ORDER.length ? ORDER : []);
      return;
    }
    if (step) {
      this.row = (this.row + step + ROWS.length) % ROWS.length;
      this.sound("menu_move", { volume: 0.6 });
    }
    const { voice } = ROWS[this.row];
    if (input.pressed.attack) this.#setVoices(this.on.has(voice) ? [...this.on].filter((other) => other !== voice) : [...this.on, voice]);
    // Alone, and then all together again.
    if (input.pressed.tool) this.#setVoices(this.on.size === 1 && this.on.has(voice) ? ORDER : [voice]);
    if (input.pressed.attack || input.pressed.tool) game.audio.sfx("switch", { volume: 0.5 });
  }

  /** Sixteenths since the song began, with decimals. */
  get now() {
    const { count, phase } = this.game.audio.beat();
    return (count + phase) * 4;
  }

  // Drawing

  draw(screen) {
    screen.clear("0");
    const now = this.now, beat = now / 4, pulse = Math.max(0, 1 - (beat % 1) * 2.2);
    this.#drawBack(screen, now);
    this.#drawHead(screen, now, pulse);
    this.#drawList(screen);
    ROWS.forEach((row, i) => this.#drawRow(screen, row, i, now, pulse));
    this.#drawNeedle(screen, pulse);
    this.#drawFoot(screen);
  }

  /** A night sky whose stars blink with the beat. */
  #drawBack(screen, now) {
    screen.rect(0, 0, VIEW_W, 48, "I");
    for (let i = 0; i < 46; i++) {
      const x = Math.floor(hash2(i, 1, 40) * VIEW_W), y = Math.floor(hash2(i, 2, 40) * 47);
      if (x > 70 && y > 3 && y < 29) continue; // the texts go here
      const on = Math.floor(now / 4 + hash2(i, 3, 40) * 8) % 8 === 0;
      screen.px(x, y, on ? "7" : i % 3 ? "J" : "K");
    }
    screen.rect(0, 48, VIEW_W, 1, "K");
    screen.rect(0, 49, VIEW_W, VIEW_H - 49, "1");
  }

  #drawHead(screen, now, pulse) {
    const { song, age, angle } = this, x = 74;
    // The record grows out of the corner.
    const drop = Math.max(0, 14 - (age - this.started)) * 3;
    screen.disc(29, 29 - drop, 30, "0");
    screen.sprite("record_big", `turn${Math.floor(angle * 16) % 4}`, 29, 29 - drop);
    screen.sprite("record_label", undefined, 29, 40 - drop, { angle });
    screen.sprite("record_arm", undefined, 63, 7, { angle: age - this.started < 24 ? -0.05 * (1 - (age - this.started) / 24) : 0 });

    screen.text(fit(tr(song.title), 200), x, 6, "p", { shadow: "0" });
    const words = [tr(song.style), `${KEYS[song.key % 12]} ${tr(song.mode)}`, tr("{tempo} beats a minute", { tempo: song.tempo }), tr("{bars} bars", { bars: song.bars })];
    let left = x;
    words.forEach((word, i) => {
      if (i) screen.disc(left + 1, 22, 1, "L");
      left += i ? 6 : 0;
      screen.text(word, left, 18, "M");
      left += textWidth(word) + 4;
    });

    // The sections of the song, with the place that sounds now.
    const bar = Math.floor(now / STEPS) % song.bars, width = 238;
    let first = 0;
    const names = [...new Set(song.sections.map(([name]) => name))];
    for (const [name, bars] of song.sections) {
      const at = x + Math.round((first / song.bars) * width), w = Math.round(((first + bars) / song.bars) * width) - Math.round((first / song.bars) * width);
      const here = bar >= first && bar < first + bars, colour = SECTION_COLOURS[names.indexOf(name) % SECTION_COLOURS.length];
      screen.rect(at, 32, w - 1, 11, colour);
      if (!here) screen.shade(at, 32, w - 1, 11, 1);
      else screen.rect(at, 32, w - 1, 1, "7");
      if (w > textWidth(name) + 4) screen.text(tr(name), at + 3, 34, here ? "7" : "5");
      first += bars;
    }
    const share = (now % (song.bars * STEPS)) / (song.bars * STEPS);
    screen.rect(x + Math.round(share * (width - 1)), 30, 1, 15, "7");
    screen.disc(x + Math.round(share * (width - 1)), 45, pulse > 0.5 ? 2 : 1, "p");

    // The chord that sounds.
    const chord = (song.chords.split(" ")[bar] ?? "").replace(/[ADG]#/, (name) => ({ "A#": "Bb", "D#": "Eb", "G#": "Ab" })[name]);
    screen.panel(284, 3, 30, 16, { fill: pulse > 0.4 ? "J" : "I", border: "L", inner: null });
    screen.text(chord, 299, 7, "7", { align: "center" });
  }

  #drawList(screen) {
    const { songs, focus, age } = this;
    for (let i = 0; i < LIST_ROWS; i++) {
      const id = songs[this.top + i], y = LIST_Y + i * 11;
      if (!id) break;
      const chosen = this.top + i === this.at, plays = id === this.id;
      if (chosen) screen.rect(2, y - 2, 98, 11, focus === "songs" ? "J" : "2");
      if (plays) {
        // Three little bars dance next to the song that plays.
        for (let k = 0; k < 3; k++) {
          const tall = 2 + Math.floor(Math.abs(Math.sin(age * 0.13 + k * 1.7)) * 5);
          screen.rect(4 + k * 3, y + 7 - tall, 2, tall, "p");
        }
      }
      screen.text(fit(tr(SONGS[id].title), 84), 15, y, plays ? "p" : chosen ? "7" : "5");
    }
    screen.text(`${songs.length}/${LIST.length}`, 100, 51, "K", { align: "right" });
    if (this.top > 0) screen.text("↑", 62, 51, "L");
    if (this.top + LIST_ROWS < songs.length) screen.text("↓", 94, 171, "L");
    screen.rect(102, 50, 1, VIEW_H - 50, "2");
  }

  #drawRow(screen, { voice, name, tones }, index, now, pulse) {
    const { on, focus, rows, song } = this;
    const y = LANE.y + index * LANE.h, h = LANE.h - 1, sings = on.has(voice), hums = voice === "lead" && !sings;
    const chosen = focus === "voices" && index === this.row;
    const [deep, dark, mid, light] = tones;
    if (chosen) {
      screen.rect(104, y, 57, h, "2");
      screen.rect(104, y, 2, h, "p");
    }
    screen.rect(LANE.x, y, LANE.w, h, "0");
    const none = !rows[index].some((bar) => bar.length);

    // Lines for the beats, and brighter ones for the bars.
    const from = Math.floor(now - (NEEDLE - LANE.x) / STEP_W), until = Math.ceil(now + (LANE.x + LANE.w - NEEDLE) / STEP_W);
    screen.setClip(LANE.x, y, LANE.w, h);
    for (let step = Math.ceil(from / 4) * 4; step <= until; step += 4) {
      if (step >= 0) screen.rect(NEEDLE + (step - now) * STEP_W, y, 1, h, step % STEPS === 0 ? "3" : "1");
    }

    let hit = 0, ball = null; // how strongly a note sounds now, and where the light on the needle is
    for (let bar = Math.floor(from / STEPS) - 2; bar <= Math.floor(until / STEPS); bar++) {
      if (bar < 0) continue;
      for (const { start, length, height, part, loud } of rows[index][bar % song.bars]) {
        const begins = bar * STEPS + start, since = now - begins;
        const x = NEEDLE - since * STEP_W, sounds = since >= 0 && since < length;
        if (x > LANE.x + LANE.w || x + length * STEP_W < LANE.x) continue;
        if (voice === "drums") {
          this.#drawHit(screen, x, y + 4 + part * 5, since, part, loud, sings, tones);
          if (since >= 0 && since < 2) hit = Math.max(hit, 1 - since / 2);
          continue;
        }
        const top = Math.round(y + h - 4 - height * (h - 6)), w = Math.max(2, length * STEP_W - 1), tall = voice === "echo" ? 2 : 3;
        if (!sings && !hums) {
          screen.rect(x, top, w, tall, "2");
          continue;
        }
        const colour = hums ? (sounds ? "6" : "3") : sounds ? "7" : since > 0 ? deep : part === 1 && voice === "echo" ? dark : mid;
        screen.rect(x, top, w, tall, colour);
        if (!sounds && since < 0 && !hums) screen.rect(x, top, w, 1, light);
        if (sounds) {
          hit = Math.max(hit, 1 - since / 4);
          ball = { y: top + 1, since };
          screen.rect(x, top - 1, w, 1, hums ? "4" : light);
          screen.rect(x, top + tall, w, 1, hums ? "4" : dark);
        }
        // Sparks fly off when a note begins.
        if (since >= 0 && since < 3.2 && !hums) {
          for (let k = 0; k < 5; k++) {
            const turn = (k / 5) * Math.PI * 2 + begins, far = since * 3.4;
            screen.px(NEEDLE + Math.cos(turn) * far, top + 1 + Math.sin(turn) * far * 0.8, since < 1.4 ? "7" : light);
          }
        }
      }
    }
    if (ball && sings) screen.disc(NEEDLE, ball.y, ball.since < 1 ? 3 : 2, ball.since < 1 ? "7" : light);
    if (none) screen.text(tr("It rests in this song"), LANE.x + LANE.w / 2, y + 5, "3", { align: "center" });
    screen.resetClip();

    const hop = sings && !none ? Math.round(Math.max(hit, pulse * 0.4) * 4) : 0;
    screen.sprite(`voicelet_${voice}`, sings ? (hit > 0.5 ? "idle1" : "idle0") : "off", 113, y + 15 - hop);
    if (sings) screen.rect(109, y + 16, 8, 1, "0");
    screen.text(hums ? tr("Hum") : tr(name), 121, y + 5, sings ? light : hums ? "5" : "4");
  }

  /** A drum: a round one for the bass drum, a bright one for the snare, and small ones for the hat. */
  #drawHit(screen, x, y, since, part, loud, sings, tones) {
    const fresh = since >= 0 && since < 2 ? 1 - since / 2 : 0;
    const colours = [["3", "o", "q"], [tones[1], "k", "7"], [tones[0], "O", "P"]][part];
    const colour = !sings ? "2" : fresh > 0 ? "7" : since > 0 ? colours[0] : colours[1];
    if (part === 0) screen.rect(x, y - 1, loud > 2 ? 3 : 1, 3, colour);
    else screen.disc(x + 1, y, part === 2 ? 2 : 1, colour);
    if (fresh > 0 && sings) screen.circle(x + 1, y, 2 + (1 - fresh) * 6, colours[2]);
  }

  #drawNeedle(screen, pulse) {
    const bottom = LANE.y + ROWS.length * LANE.h;
    const table = pulse > 0.5 ? "7" : "5";
    for (let y = LANE.y; y < bottom - 1; y += 2) screen.px(NEEDLE, y, table);
    for (let i = 0; i < 3; i++) screen.rect(NEEDLE - 2 + i, LANE.y - 3 + i, 5 - i * 2, 1, "p");
  }

  #drawFoot(screen) {
    const { game, songs, focus } = this;
    const y = 168;
    if (focus === "songs") {
      drawHints(screen, game, 314, y, [["attack", "Play"], ["tool", this.on.size < ORDER.length ? "All" : "None"], ["roll", "Back"]], { ink: "5" });
    } else {
      const { voice } = ROWS[this.row];
      const alone = this.on.size === 1 && this.on.has(voice);
      drawHints(screen, game, 314, y, [["attack", this.on.has(voice) ? "Off" : "On"], ["tool", alone ? "All" : "Alone"], ["roll", "Back"]], { ink: "5" });
    }
    const prev = keyName(game, "prev"), next = keyName(game, "next");
    if (!prev || !next || songs.length < 2) return;
    drawKey(screen, 106, y - 2, prev);
    drawKey(screen, 106 + textWidth(prev) + 8, y - 2, next);
    screen.text(tr("Song"), 106 + textWidth(prev) + textWidth(next) + 18, y, "5");
  }
}
addScene("jukebox", JukeboxScene);
