// Plays the game without a browser, for tests, tools and pictures.
//
//   const sim = await startSim({ map: "oak", spot: "start", state: { fork: 1 } });
//   sim.hold("right", 30);          // walk to the right for half a second
//   sim.tap("attack");              // press a button once
//   sim.wait(60);
//   sim.talk();                     // read all the texts until the cutscene ends
//   sim.shot("/tmp/oak.png", 3);    // what the player sees, three times as large
import { Screen } from "../../web/game/js/gfx/screen.js";
import { newState } from "../../web/game/js/core/state.js";
import { Game } from "../../web/game/js/game.js";
import { SilentAudio } from "../../web/game/js/audio/index.js";
import { saveScreen } from "./png.mjs";

export class Sim {
  constructor(game) {
    this.game = game;
    this.screen = new Screen();
    this.sounds = [];
    const sfx = game.audio.sfx.bind(game.audio);
    game.audio.sfx = (name, options) => {
      this.sounds.push(name);
      return sfx(name, options);
    };
  }

  get world() { return this.game.world; }
  get player() { return this.game.world.player; }
  get state() { return this.game.state; }

  /** Let some ticks pass. Everything is drawn once in a while, to find errors there too. */
  wait(ticks = 1, each = null) {
    for (let i = 0; i < ticks; i++) {
      this.game.audio.tick();
      this.game.tick();
      if (this.game.ticks % 20 === 0) this.game.draw(this.screen);
      each?.();
    }
    return this;
  }

  /** Hold one or more buttons for some ticks. */
  hold(buttons, ticks = 1) {
    for (const button of [buttons].flat()) this.game.input.press(button);
    this.wait(ticks);
    for (const button of [buttons].flat()) this.game.input.release(button);
    return this.wait(1);
  }

  tap(button, after = 1) {
    this.hold(button, 1);
    return this.wait(after);
  }

  /** Press the attack button until no cutscene or text is left. choose is the list of answers to give. */
  talk(choose = [], limit = 60 * 120) {
    const answers = [...choose];
    const said = [];
    let last = null;
    for (let i = 0; i < limit && (this.world?.busy || i < 2); i++) {
      const { dialog } = this.world;
      if (dialog && dialog !== last) {
        last = dialog;
        said.push(`${dialog.name ? `${dialog.name}: ` : ""}${dialog.text}${dialog.options ? ` [${dialog.options.join(" / ")}]` : ""}`);
        if (dialog.options && answers.length) dialog.choice = answers.shift();
      }
      if (dialog && i % 3 === 0) this.game.input.press("attack");
      else this.game.input.release("attack");
      this.wait(1);
      if (!this.world || this.game.scene.name !== "play") break;
    }
    this.game.input.releaseAll();
    this.wait(1);
    return said;
  }

  /** Put the player on a tile. */
  put(x, y, dir) {
    this.player.place((x + 0.5) * 16, (y + 0.5) * 16, dir);
    return this;
  }

  /**
   * Walk to a tile of the map around walls. Returns whether it got there. avoid is a
   * function (x, y) for tiles to stay away from.
   */
  goTo(x, y, limit = 60 * 40, avoid = null) {
    const { world } = this;
    let field = null, age = 0, map = null, stuck = 0, last = "";
    for (let i = 0; i < limit; i++) {
      const { player } = world;
      if (player.tx === x && player.ty === y) return true;
      // Looking for the way is slow on the world map, so it is only done again now and then, or when stuck.
      const now = `${Math.round(player.x)},${Math.round(player.y)}`;
      stuck = now === last ? stuck + 1 : 0;
      last = now;
      if (!field || map !== world.map || ++age > 150 || stuck > 8) {
        map = world.map;
        field = flood(world, x, y, avoid, player);
        age = stuck = 0;
      }
      const at = player.ty * map.w + player.tx;
      let best = field.get(at) ?? Infinity, step = null;
      for (const [dx, dy, button] of [[0, -1, "up"], [0, 1, "down"], [-1, 0, "left"], [1, 0, "right"]]) {
        const value = field.get(at + dy * map.w + dx);
        if (value !== undefined && value < best) [best, step] = [value, [dx, dy, button]];
      }
      if (!step) {
        if (!age) return false;
        field = null; // something has pushed the player out of the way
        continue;
      }
      // Stay in the middle of the tiles, so that corners do not get in the way.
      const cx = (player.tx + 0.5) * 16, cy = (player.ty + 0.5) * 16;
      const { input } = this.game;
      input.releaseAll();
      if (step[0] && Math.abs(player.y - cy) > 2) input.press(player.y > cy ? "up" : "down");
      else if (step[1] && Math.abs(player.x - cx) > 2) input.press(player.x > cx ? "left" : "right");
      else input.press(step[2]);
      this.wait(1);
      input.releaseAll();
      if (world.busy) this.talk();
    }
    return false;
  }

  /**
   * Fight until no enemy of the room is left, or a guardian is free. It goes up to the
   * closest one and swings, without any cleverness, so use it with sim.game.immortal = true to
   * find out whether something can be won at all. Returns whether it won.
   */
  fight(limit = 60 * 90) {
    const { world } = this;
    const { input } = this.game;
    for (let i = 0; i < limit; i++) {
      if (world.busy) {
        this.talk();
        continue;
      }
      const { player } = world;
      const foe = world.foes.filter((one) => !one.stats.immune.includes("all")).sort((a, b) => a.distance(player) - b.distance(player))[0];
      if (!foe) return true;
      input.releaseAll();
      const dx = foe.x - player.x, dy = foe.y - player.y;
      const wide = (foe.w + player.w) / 2 + 8, tall = (foe.h + player.h) / 2 + 8;
      const facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down";
      if (Math.abs(dx) < wide + 6 && Math.abs(dy) < tall + 6) {
        if (player.dir !== facing) input.press(facing);
        if (i % 18 === 0) input.press("attack");
      } else {
        const way = world.pathTo(player, foe) ?? { x: Math.sign(dx), y: Math.sign(dy) };
        if (Math.abs(way.x) > 0.3) input.press(way.x < 0 ? "left" : "right");
        if (Math.abs(way.y) > 0.3) input.press(way.y < 0 ? "up" : "down");
      }
      this.wait(1);
      input.release("attack");
    }
    input.releaseAll();
    return false;
  }

  draw() {
    this.game.draw(this.screen);
    return this.screen;
  }

  shot(path, scale = 3) {
    saveScreen(path, this.draw(), scale);
    return this;
  }
}

function flood(world, x, y, avoid, player) {
  const goal = player.ty * world.map.w + player.tx;
  const { map } = world;
  const field = new Map([[y * map.w + x, 0]]);
  let edge = [[x, y]];
  for (let d = 1; edge.length && d < 600 && !field.has(goal); d++) {
    const next = [];
    for (const [ex, ey] of edge) {
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const nx = ex + dx, ny = ey + dy, at = ny * map.w + nx;
        if (field.has(at) || !map.inside(nx, ny) || avoid?.(nx, ny)) continue;
        const ground = map.groundTile(nx, ny);
        if (ground.fall || ground.burn || world.tileBlocks(nx, ny, world.player)) continue;
        if (world.solids.some((thing) => thing.solid && thing.touches({ x: nx * 16 + 2, y: ny * 16 + 2, w: 12, h: 12 }))) continue;
        field.set(at, d);
        next.push([nx, ny]);
      }
    }
    edge = next;
  }
  return field;
}

/**
 * Start a game at a place. state holds changes to a new saved game. Give seed for a run
 * that always goes the same way.
 */
export async function startSim({ map = "world", spot = "start", state = {}, seed = 1, scene = null } = {}) {
  const game = new Game({ audio: new SilentAudio(), storage: null });
  game.seed = seed;
  const sim = new Sim(game);
  if (scene) {
    game.openScene(scene);
    return sim;
  }
  game.state = { ...newState(), ...state, where: typeof spot === "string" ? { map, spot } : { map, ...spot } };
  game.openScene("play");
  game.world.rng.state = seed;
  sim.wait(2);
  return sim;
}
