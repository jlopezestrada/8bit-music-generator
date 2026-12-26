import { startClips } from "./clips.js";
import { makeEffect, makeEffects } from "./generator.js";

startClips({
  group: "effects",
  make: makeEffect,
  makeAll: makeEffects,
});
