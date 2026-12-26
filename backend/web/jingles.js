import { startClips } from "./clips.js";
import { makeJingle, makeJingles } from "./generator.js";

startClips({
  group: "jingles",
  make: makeJingle,
  makeAll: makeJingles,
});
