// Small pictures that the engine itself needs.

import { defineSprite } from "../gfx/sprite.js";

defineSprite("chimney_smoke", {
  size: [12, 12],
  anchor: [6, 6],
  frames: {
    a: (p) => p.ball(5, 7, 2, 2, "56"),
    b: (p) => p.ball(6, 6, 3, 3, "56"),
    c: (p) => p.ball(6, 6, 4, 3, "56").ball(8, 4, 2, 2, "56"),
    d: (p) => p.ball(6, 5, 3, 2, "5").px(9, 3, "5").px(3, 7, "5"),
    e: (p) => p.px(5, 5, "5").px(8, 4, "5").px(6, 3, "5"),
  },
  anims: { idle: { frames: ["a", "b", "c", "d", "e"], rate: 22 } },
});

defineSprite("rock_heavy", {
  size: [16, 16],
  frames: {
    idle: (p) => p.ball(8, 9, 6.5, 6, "123456").line(5, 7, 7, 9, "2").line(7, 9, 6, 11, "2").px(10, 5, "7").px(11, 6, "6").outline("0"),
  },
});
