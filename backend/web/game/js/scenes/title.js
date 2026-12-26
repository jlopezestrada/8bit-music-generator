// The first screen.

import { VIEW_W } from "../core/const.js";
import { Scene, addScene } from "./scene.js";

class TitleScene extends Scene {
  enter() {
    this.game.audio.music("title");
  }

  tick(input) {
    if (!input.pressed.attack && !input.pressed.menu) return;
    if (!this.game.continueGame(0)) this.game.newGame(0);
  }

  draw(screen) {
    screen.clear("1");
    screen.text("Chiptail\nand the Great Quiet", VIEW_W / 2, 60, "p", { align: "center" });
  }
}
addScene("title", TitleScene);
