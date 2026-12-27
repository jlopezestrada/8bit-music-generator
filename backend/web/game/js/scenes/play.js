// The adventure itself: the world, with the strip of hearts and the texts on top.

import { World } from "../world/world.js";
import { TOOLS } from "../core/state.js";
import { Scene, addScene } from "./scene.js";
import { drawHud } from "./hud.js";

class PlayScene extends Scene {
  enter() {
    const { game } = this;
    this.world = game.world = new World(game);
    game.audio.voices(game.state.voices);
    const { map, spot, x, y, dir } = game.state.where;
    try {
      this.world.load(map, spot ?? { x, y, dir });
    } catch (error) {
      // A saved game of another version can be in a place that has changed.
      console.warn(error.message);
      this.world.load("world", "start");
    }
    this.world.fade = 1;
    this.world.fadeTarget = 0;
    this.stopListening = [game.on("gameover", () => game.openScene("gameover"))];
  }

  leave() {
    for (const stop of this.stopListening) stop();
    this.game.audio.muffle(false);
    this.game.world = null;
  }

  resume() {
    this.game.audio.muffle(false);
  }

  tick(input) {
    const { world, game } = this;
    if (!world.busy && world.player.state !== "dead") {
      if (input.pressed.menu) return this.#open("menu");
      if (input.pressed.map) return this.#open("menu", { page: "map" });
      if (input.pressed.prev) this.#nextTool(-1);
      if (input.pressed.next) this.#nextTool(1);
    }
    world.tick();
    if (game.scene === this) world.audio.update?.();
  }

  #open(name, data) {
    this.game.audio.muffle(true);
    this.game.openScene(name, data);
  }

  #nextTool(step) {
    const { state } = this.game;
    const mine = TOOLS.filter((tool) => state.tools.includes(tool));
    if (mine.length < 2) return;
    state.tool = mine[(mine.indexOf(state.tool) + step + mine.length) % mine.length];
    this.sound("menu_move");
  }

  draw(screen) {
    screen.clear("0");
    this.world.draw(screen);
    drawHud(screen, this.world);
    this.world.dialog?.draw(screen);
  }
}
addScene("play", PlayScene);
