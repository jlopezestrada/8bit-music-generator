// The player of a song, with its notes and sections. The pages of the songs and of the
// MIDI files share it.

import { $, clock } from "./page.js";
import { Player } from "./player.js";
import { Roll, beatAt } from "./roll.js";
import { Stage } from "./stage.js";

const MAX_WHOLE = 64; // beats of the longest song that is drawn whole
const MAX_GAPLESS = 300; // seconds of the longest loop that is kept in memory

export const INSTRUMENTS = [
  { id: "lead", name: "Lead", color: "--lead", tracks: ["lead"] },
  { id: "harmony", name: "Harmony", color: "--harmony", tracks: ["harmony"] },
  { id: "bass", name: "Bass", color: "--bass", tracks: ["bass"] },
  { id: "pads", name: "Pads", color: "--pads", tracks: ["pad_1", "pad_2", "pad_3"] },
  { id: "drums", name: "Drums", color: "--drums", tracks: ["kick", "snare", "hat"] },
];

export class Screen {
  player = new Player();
  roll = new Roll($("roll"), INSTRUMENTS);
  sections = []; // those of the song, with the beats where they start and end
  focus; // the section to draw while it is edited, instead of the one that plays
  #stage = new Stage(() => this.draw());
  #audio;
  #song;
  #drawnTime;

  constructor() {
    $("play").addEventListener("click", () => this.#toggle());
    $("seek").addEventListener("input", () => this.player.seek(Number($("seek").value)));
    $("loop").addEventListener("change", () => this.player.setLoop($("loop").checked));
    window.addEventListener("resize", () => this.draw());
    const update = () => {
      this.#update();
      requestAnimationFrame(update);
    };
    requestAnimationFrame(update);
  }

  // Gets a song ready to play, from a number of seconds.
  async load(song, audio, position) {
    const loopFrom = song.loop?.[0] ?? 0;
    const gapless = isLoop(song) && (song.seconds <= MAX_GAPLESS || loopFrom > 0);
    await this.player.load(audio, { gapless, loop: $("loop").checked, loopFrom });
    this.#audio = audio;
    this.player.seek(position);
  }

  // Shows a song, with its title and the name for its files. It calls a function when
  // someone opens one of its sections.
  show(song, tracks, { title, file, openSection = () => {} }) {
    let beat = 0;
    this.sections = song.sections.map((section) => {
      const start = beat;
      beat += section.chords.length * section.beats_per_bar;
      return { ...section, start, end: beat };
    });
    this.#song = song;
    this.focus = undefined;
    this.#stage.show({ song, audio: this.#audio, title, file, isLoop: isLoop(song) });
    this.redraw(tracks);
    $("seek").max = this.duration;
    $("player").hidden = false;
    $("sections").replaceChildren(...this.sections.map((section) => {
      const element = document.createElement("div");
      element.textContent = element.title = section.name;
      element.style.flexGrow = section.chords.length;
      element.addEventListener("click", () => {
        this.player.seek(section.start * 60 / song.tempo);
        openSection(section);
      });
      return element;
    }));
  }

  // Draws the notes again after they change.
  redraw(tracks) {
    this.roll.load(this.sections, tracks);
    this.#stage.load(this.sections, tracks);
    this.draw();
  }

  // Takes the ids of the instruments that do not play.
  mute(instruments) {
    this.roll.mute(instruments);
    this.#stage.mute(INSTRUMENTS.filter(({ id }) => instruments.includes(id)).flatMap(({ tracks }) => tracks));
    this.draw();
  }

  // Shows the notes, without an animation.
  showNotes() {
    this.#stage.view = "notes";
  }

  get beat() {
    return Math.min(beatAt(this.player.time, this.#song), this.sections.at(-1).end);
  }

  // The seconds of the song that have played, and all those that it has.
  get position() {
    return beatAt(this.player.time, this.#song) * 60 / this.#song.tempo;
  }

  get duration() {
    return this.#song.loop?.[0] ? this.#song.seconds : this.player.duration;
  }

  async #toggle() {
    if (this.player.playing) this.player.pause();
    else await this.player.play();
  }

  #update() {
    if (!this.sections.length) return;
    const { player } = this;
    $("play").textContent = player.playing ? "Pause" : "Play";
    $("time").value = `${clock(this.position)} / ${clock(this.duration)}`;
    if (document.activeElement !== $("seek") || player.playing) $("seek").value = this.position;
    if (player.time !== this.#drawnTime) this.draw();
  }

  draw() {
    if (!this.sections.length) return;
    this.#drawnTime = this.player.time;
    const playing = this.sections.findIndex((section) => this.beat < section.end);
    const index = playing < 0 ? this.sections.length - 1 : playing; // the last chord can ring on
    [...$("sections").children].forEach((element, i) => element.classList.toggle("current", i === index));
    if (!$("scene").hidden) this.#stage.draw(this.beat);
    else if (this.focus) this.roll.draw(this.beat, this.sections.indexOf(this.focus), false);
    else this.roll.draw(this.beat, index, this.sections.at(-1).end <= MAX_WHOLE);
  }
}

// A song without an ending repeats without a gap.
function isLoop(song) {
  return song.sections.at(-1).name !== "ending";
}
