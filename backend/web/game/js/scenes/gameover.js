// When all the hearts are gone.

import { VIEW_W } from "../core/const.js";
import { Scene, addScene } from "./scene.js";

class GameOverScene extends Scene {
  enter() {
    this.transparent = true;
    this.age = 0;
  }

  tick(input) {
    this.age++;
    if (this.age < 40 || !input.pressed.attack) return;
    const { state } = this.game;
    state.life = Math.max(6, Math.floor(state.maxLife / 2));
    this.game.save();
    this.game.continueGame(this.game.slot);
  }

  draw(screen) {
    screen.shade(0, 0, VIEW_W, 180, 3);
    screen.text("Everything goes quiet...", VIEW_W / 2, 80, "7", { align: "center" });
  }
}
addScene("gameover", GameOverScene);
