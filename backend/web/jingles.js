import { startClips } from "./clips.js";
import { makeJingle, makeJingles } from "./generator.js";

startClips({
  group: "jingles",
  names: { levelup: "Level up", item: "Item found", rest: "Good night", gameover: "Game over" },
  make: makeJingle,
  makeAll: makeJingles,
});
