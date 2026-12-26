// Connects the game to the browser: the canvas, the keyboard, gamepads and touch, sound and storage.

import { VIEW_W, VIEW_H, FPS } from "./core/const.js";
import { Screen } from "./gfx/screen.js";
import { GameAudio } from "./audio/index.js";
import { Game } from "./game.js";
import { connectKeyboard, connectTouch, readGamepad, buttonName } from "./controls.js";

const canvas = document.getElementById("screen");
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const context = canvas.getContext("2d", { alpha: false });
const image = context.createImageData(VIEW_W, VIEW_H);
const pixels = new Uint32Array(image.data.buffer);
const screen = new Screen();

let storage = null;
try {
  storage = window.localStorage;
} catch {
  // Not allowed here: games last until the page closes.
}

const audio = new GameAudio();
const game = new Game({ audio, storage, buttonName });
game.now = () => Date.now();
game.saveSettings = function saveSettings() {
  Game.prototype.saveSettings.call(this);
  document.body.classList.toggle("scanlines", this.settings.scanlines);
};
document.body.classList.toggle("scanlines", game.settings.scanlines);

connectKeyboard(game.input);
connectTouch(game.input, document.getElementById("touch"));
for (const event of ["keydown", "pointerdown", "touchend"]) addEventListener(event, () => audio.unlock(), { passive: true });

/** Make the picture as large as it fits, with whole pixels when there is room for them. */
function resize() {
  const stage = document.getElementById("stage");
  const ratio = window.devicePixelRatio || 1;
  const room = Math.min((stage.clientWidth * ratio) / VIEW_W, (stage.clientHeight * ratio) / VIEW_H);
  const scale = room >= 2 ? Math.floor(room) : room;
  canvas.style.width = `${(VIEW_W * scale) / ratio}px`;
  canvas.style.height = `${(VIEW_H * scale) / ratio}px`;
}
addEventListener("resize", resize);
resize();

const STEP = 1000 / FPS;
let last = performance.now(), debt = 0;

function frame(now) {
  requestAnimationFrame(frame);
  debt = Math.min(debt + now - last, STEP * 5); // after a pause, do not try to catch up
  last = now;
  readGamepad(game.input);
  // Screens of 60 Hz are never exactly that: a bit of slack keeps one step per frame.
  let steps = 0;
  while (debt >= STEP - 1.5 && steps < 5) {
    game.tick();
    debt = Math.max(0, debt - STEP);
    steps++;
  }
  if (!steps) return;
  game.draw(screen);
  screen.present(pixels);
  context.putImageData(image, 0, 0);
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    game.input.releaseAll();
    audio.suspend();
    if (game.scene?.name === "play" && !game.world.busy) game.input.press("menu");
  } else {
    audio.resume();
    last = performance.now();
  }
});

window.chiptail = game; // for tests, and for the curious
game.openScene("title");
document.getElementById("loading")?.remove();
requestAnimationFrame(frame);
