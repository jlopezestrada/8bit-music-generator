import { startClips } from "./clips.js";
import { makeEffect, makeEffects } from "./generator.js";

startClips({
  group: "effects",
  names: { powerup: "Power-up", click: "Menu click" },
  make: makeEffect,
  makeAll: makeEffects,
});
