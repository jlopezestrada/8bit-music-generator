// The world: nine regions on one map of 240 x 160 tiles.

import { defineLand } from "../../world/builder.js";
import { GATES } from "./gates.js";
import { frost } from "./frost.js";
import { highland } from "./highland.js";
import { cinder } from "./cinder.js";
import { wood } from "./wood.js";
import { city } from "./city.js";
import { mire } from "./mire.js";
import { dune } from "./dune.js";
import { meadow } from "./meadow.js";
import { coast } from "./coast.js";

export const REGIONS = [
  frost, highland, cinder,
  wood, city, mire,
  dune, meadow, coast,
];

defineLand({
  id: "world",
  name: "Arpeggia",
  w: 240,
  h: 160,
  theme: "meadow",
  music: "meadows",
  duskMusic: "dusk",
  gates: GATES,
  regions: REGIONS,
});
