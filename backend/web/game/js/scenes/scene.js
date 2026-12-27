// What all the scenes have in common, and the list of them.

const scenes = new Map();

export function addScene(name, Scene) {
  if (scenes.has(name)) throw new Error(`There are two scenes called ${name}`);
  scenes.set(name, Scene);
}

export function sceneClass(name) {
  const Scene = scenes.get(name);
  if (!Scene) throw new Error(`There is no scene called ${name}`);
  return Scene;
}

export class Scene {
  constructor(game, data) {
    this.game = game;
    this.data = data;
    this.transparent = false; // whether the scene below is drawn too
  }

  enter() {}
  leave() {}

  /** Called when the scene that was on top closes. */
  resume() {}

  tick(input) {}
  draw(screen) {}

  close(result) {
    this.game.closeScene(result);
  }

  sound(name, options) {
    this.game.audio.sfx(name, options);
  }
}
