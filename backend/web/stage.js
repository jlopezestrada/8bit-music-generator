// The animated scenes of the player, and the videos of them.

import { $, download } from "./page.js";
import { beatAt } from "./roll.js";
import { drawScene, prepareScene } from "./scenes.js";
import { makeVideo } from "./video.js";

const NOTES = "notes"; // the view without a scene
const VIEWS = { [NOTES]: "Notes", run: "Run", space: "Space", city: "City" };
const PIXEL = 3; // screen pixels of each one of the drawing, for a wide window
const PANEL = `
  <p>The video has one of the animations with the whole song. It is made on this device, in less time than the song takes to play on most computers.</p>
  <div class="fields">
    <label>Animation <select id="video-scene"></select></label>
    <label>Shape <select id="video-shape"><option value="wide">Wide, for a computer</option><option value="tall">Tall, for a phone</option></select></label>
    <label id="video-times-field">Plays <select id="video-times"><option value="1">Once</option><option value="2" selected>2 times</option><option value="4">4 times</option></select></label>
  </div>
  <div><button id="make-video" type="button" class="action"><b>Make the video</b> <small>MP4</small></button><button id="stop-video" type="button" class="action" hidden>Stop</button></div>
`;

export class Stage {
  #sections = [];
  #tracks = [];
  #muted = [];
  #song; // what the scenes draw
  #info; // the song on screen, as Screen has it: { song, audio, title, file }
  #view = NOTES;
  #onChange;

  // Takes a function to call when the view changes.
  constructor(onChange) {
    this.#onChange = onChange;
    $("views").append(...Object.entries(VIEWS).map(([value, textContent]) => {
      const button = Object.assign(document.createElement("button"), { type: "button", className: "action", value, textContent });
      button.addEventListener("click", () => { this.view = value; });
      return button;
    }));
    const whole = Object.assign(document.createElement("button"), { id: "whole-screen", type: "button", className: "action", textContent: "Full screen" });
    whole.addEventListener("click", () => $("scene").requestFullscreen().catch(() => {}));
    $("views").append(whole);
    document.addEventListener("fullscreenchange", () => onChange());

    $("video").innerHTML = PANEL;
    $("video-scene").append(...Object.entries(VIEWS).filter(([value]) => value !== NOTES).map(([value, name]) => new Option(name, value)));
    const open = document.querySelector("#downloads [value=video]");
    open.addEventListener("click", () => {
      $("video").hidden = !$("video").hidden;
      open.setAttribute("aria-expanded", !$("video").hidden);
      if (!$("video").hidden) $("video").scrollIntoView({ block: "nearest" });
    });
    $("make-video").addEventListener("click", () => this.#makeVideo());
    this.view = NOTES;
  }

  get view() {
    return this.#view;
  }

  set view(view) {
    this.#view = view;
    const isScene = view !== NOTES;
    for (const button of $("views").querySelectorAll("[value]")) button.setAttribute("aria-pressed", button.value === view);
    $("scene").hidden = !isScene;
    $("roll").hidden = isScene || !this.#info;
    $("whole-screen").hidden = !isScene || !document.fullscreenEnabled;
    if (isScene) $("video-scene").value = view;
    this.#onChange();
  }

  show(info) {
    this.#info = info;
    $("views").hidden = false;
    $("roll").hidden = this.#view !== NOTES;
    $("video-times-field").hidden = !this.#canRepeat;
  }

  load(sections, tracks) {
    this.#sections = sections;
    this.#tracks = tracks;
    this.#song = undefined;
  }

  // Takes the tracks that do not play, which are not in the animations.
  mute(tracks) {
    this.#muted = tracks;
    this.#song = undefined;
  }

  draw(beat) {
    const canvas = $("scene");
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width) return;
    const pixel = Math.max(2, Math.round(Math.max(width / 1000, height / 560) * PIXEL));
    [canvas.width, canvas.height] = [Math.ceil(width / pixel), Math.ceil(height / pixel)];
    drawScene(canvas, this.#view, this.#getSong(), beat);
  }

  // A loop with an intro would play it again.
  get #canRepeat() {
    return this.#info.isLoop && !this.#info.song.loop?.[0];
  }

  #getSong() {
    const tracks = this.#tracks.filter((track) => !this.#muted.includes(track));
    return this.#song ??= prepareScene(this.#sections, tracks, this.#info.song.style);
  }

  async #makeVideo() {
    const { song, audio, title, file, isLoop } = this.#info;
    const [scene, shape] = [$("video-scene").value, $("video-shape").value];
    const text = $("make-video").querySelector("small");
    const stop = new AbortController();
    const abort = () => stop.abort(new Error("The video was stopped."));
    $("stop-video").hidden = false;
    $("stop-video").addEventListener("click", abort);
    await download($("make-video"), `${file}-${scene}${shape === "tall" ? "-tall" : ""}.mp4`, () => makeVideo({
      audio, scene, title, shape, isLoop,
      song: this.#getSong(),
      beatAt: (time) => beatAt(time, song),
      times: this.#canRepeat ? Number($("video-times").value) : 1,
      signal: stop.signal,
      onProgress: (part) => { text.textContent = `${Math.round(part * 100)}%`; },
    }));
    $("stop-video").removeEventListener("click", abort);
    $("stop-video").hidden = true;
  }
}
