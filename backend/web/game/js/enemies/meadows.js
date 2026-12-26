// The enemies of Prelude Meadows.

import { register } from "../entity/entity.js";
import { Enemy } from "../entity/enemy.js";
import { defineSprite } from "../gfx/sprite.js";

defineSprite("mumble", {
  size: [16, 16],
  frames: {
    idle0: (p) => p.ball(8, 10, 6, 5, "stuv").px(6, 9, "7").px(10, 9, "7").px(6, 10, "0").px(10, 10, "0").outline("0"),
    idle1: (p) => p.ball(8, 11, 6.5, 4, "stuv").px(6, 10, "7").px(10, 10, "7").px(6, 11, "0").px(10, 11, "0").outline("0"),
    jump: (p) => p.ball(8, 8, 5, 6, "stuv").px(6, 7, "7").px(10, 7, "7").px(6, 8, "0").px(10, 8, "0").outline("0"),
  },
  anims: { idle: { frames: ["idle0", "idle1"], rate: 16 } },
});

/** A slime that hops on the beat, towards the player when they are close. */
class Mumble extends Enemy {
  static stats = { hp: 2, damage: 1, speed: 0.6, w: 12, h: 9, sprite: "mumble", critter: "critter_frog" };

  *brain() {
    while (true) {
      yield* this.untilBeat(2);
      const { rng } = this.world;
      let goal;
      if (this.near(90)) {
        const way = this.world.pathTo(this, this.target) ?? { x: 0, y: 0 };
        goal = { x: this.x + way.x * 26, y: this.y + way.y * 26 };
      } else {
        goal = { x: this.home.x + rng.range(-24, 24), y: this.home.y + rng.range(-20, 20) };
      }
      yield* this.leap(goal.x, goal.y, 22, 2.4);
    }
  }
}
register("mumble", Mumble);
