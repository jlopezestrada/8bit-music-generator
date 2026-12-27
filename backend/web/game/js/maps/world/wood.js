// Whisperwood: a deep, old forest with a shy village, a glade that gets lost, and the Hollow Oak.
//
//   north-west  the Owl Court on its rock, the way down from Frostfell, the Rain Stone in its pond
//   west        the Hollow Oak in its clearing, and the long avenue that leads up to it
//   centre      the lost glade, and Mirror Mere with its waterfall and its island
//   east        the lumberjack, the mushroom choir, the road to the capital, Hush Hollow
//   south       the hunter's camp, the canyon to the dunes, the fallen giants, the way in

import { check } from "../../world/progress.js";

const Y0 = 52; // this region starts at this row of the world

/** For ways that only the solver has to know: things of our own take the player there. */
const solverOnly = (world) => {
  void world.entities.length;
  return false;
};

/** Before and after the turn of the story, other animals walk around. */
const EARLY = (world) => !check(world, "turn") || check(world, "won");

export const wood = {
  id: "wood",
  name: "Whisperwood",
  x: 0, y: Y0, w: 80, h: 58,
  theme: "wood",
  music: "whisperwood",
  weather: "spores",
  paint(b) {
    b.fill(0, 0, 80, 58, "tree");
    for (const [x, y, rx, ry] of [[22, 5, 9, 6], [6, 1, 9, 3], [33, 4, 5, 4], [75, 5, 6, 6], [18, 47, 4, 6], [34, 38, 3, 4], [57, 43, 5, 3], [30, 55, 12, 3]]) b.blob(x, y, rx, ry, "pine", 0.6);

    const p = new Wood(b);
    p.lake();
    p.oak();
    p.owlCourt();
    p.rainPond();
    p.frostWay();
    p.fenceRoad();
    p.lumberjack();
    p.choir();
    p.village();
    p.entrance();
    p.fallenGiants();
    p.canyon();
    p.avenue();
    p.thorns();
    p.lostGlade();
    p.camp();
    p.pool();
    p.drawRoads();
    p.giants();
    p.growth();
    b.seal("tree", { sides: "nsew", depth: 1 });
    p.gates();
    p.foes();
  },
};

class Wood {
  constructor(b) {
    this.b = b;
    this.roads = []; // drawn when everything else is there, so that nothing cuts them
  }

  /** A clearing. */
  glade(x, y, rx, ry, rough = 0.35) {
    this.b.blob(x, y, rx, ry, "grass", rough);
    return this;
  }

  /** A way through the trees: grass at its sides, and a road in its middle. */
  way(points, { wide = 4, road = 2, tile = "path", winding = 0.25 } = {}) {
    this.b.path(points, "grass", wide, winding);
    this.roads.push([points, tile, road, winding]);
    return this;
  }

  /** Draw the roads, but only where there is still grass. */
  drawRoads() {
    const { b } = this;
    const grass = (x, y) => b.get(x, y).ground === "grass" && ["none", "flower", "tallgrass"].includes(b.get(x, y).over);
    const brush = { set: (x, y, tile) => { if (x >= 0 && y >= 0 && x < b.w && y < b.h && grass(x, y)) b.set(x, y, tile); } };
    for (const [points, tile, width, winding] of this.roads) b.path.call(brush, points, tile, width, winding);
  }

  /** Things of one kind that grow close together. */
  patch(tile, x, y, rx, ry, chance = 0.75) {
    const { b } = this;
    for (let j = Math.floor(y - ry); j <= y + ry; j++) {
      for (let i = Math.floor(x - rx); i <= x + rx; i++) {
        if (((i - x) / rx) ** 2 + ((j - y) / ry) ** 2 > 1.05 || b.get(i, j).over !== "none" || b.get(i, j).ground !== "grass") continue;
        b.scatter(i, j, 1, 1, tile, chance, { on: "grass", salt: 41 });
      }
    }
    return this;
  }

  each(list, draw) {
    for (const one of list) draw(...one);
    return this;
  }

  lake() {
    const { b } = this;
    this.glade(47, 14, 13, 8.5, 0.2);
    b.fill(36, 2, 24, 4, "cliff");
    b.blob(46, 12, 10.5, 6.6, "water", 0.2);
    b.fill(36, 2, 24, 4, "cliff");
    // Stones below the cliff, on which one gets to the waterfall
    b.fill(45, 6, 13, 1, "shallow").fill(48, 7, 3, 1, "shallow").fill(55, 7, 4, 1, "shallow");
    b.set(46, 5, { ground: "shallow", over: "none" });
    b.object("decor", 46, 6, { sprite: "wood_falls", solid: false, h: 14, w: 10, sort: 5 });
    b.object("warp", 46, 5, { to: "wood_falls" }).spot("door:wood_falls", 46, 6);
    // The island
    b.blob(48, 12, 2.7, 1.6, "grass", 0.5);
    b.object("chest", 47, 12, { item: "heart_piece", flag: "wood_island", big: true });
    this.each([[49, 11], [48, 13]], (x, y) => b.set(x, y, "flower"));
    b.set(49, 13, "bush");
    // The tall tree of the lumberjack, on the east shore
    b.fill(55, 11, 4, 4, "grass");
    b.prop("wood_timber", 55, 12, { id: "wood_timber", when: "!wood_timber" });
    b.change("wood_timber", 51, 12, 4, 1, "bridge_h");
    b.object("decor", 54, 12, { sprite: "wood_timber_down", when: "wood_timber", solid: false, layer: "floor", dy: 2 });
    // The shore in the south, with a bridge that somebody pulled up
    b.fill(37, 18, 21, 3, "grass");
    b.blob(48, 18, 2.6, 4, "water", 0.1);
    b.fill(46, 22, 5, 2, "tree");
    this.way([[58, 23], [55, 20], [51, 20]], { winding: 0 }).way([[45, 20], [40, 20], [36, 23]], { winding: 0 });
    b.change("wood_bridge", 46, 19, 5, 2, "bridge_h");
    b.object("lever", 44, 18, { flag: "wood_bridge" });
    b.object("sign", 53, 18, { text: ["{y}Bridge{/}: up.", "The lever is on the other shore. We are sorry. Mostly the frogs did it."] });
    this.each([[39, 9], [41, 15], [44, 8], [43, 16], [53, 9], [52, 16], [38, 13]], (x, y) => b.set(x, y, "lily"));
    this.each([[36, 11], [37, 16], [55, 16], [56, 9], [38, 17], [54, 17], [44, 20], [52, 20]], (x, y) => b.get(x, y).ground !== "path" && b.isFree(x, y) && b.set(x, y, "reeds"));
    b.object("npc", 57, 9, { who: "wood_dew", sprite: "kid_a", talk: "wood_dew", dir: "left" });
    b.object("pot", 39, 18, { item: "notes:20", id: "wood_shore" });
    b.object("wood_mist", 42, 13, {}).object("wood_mist", 50, 9, {});
  }

  oak() {
    const { b } = this;
    this.glade(27, 25, 13, 5.4, 0.18);
    this.glade(27, 21, 10, 3, 0.1);
    b.building("hollow_oak", 21, 19, { to: "oak" });
    b.object("shrine", 33, 26, { bell: "wood_oak", name: "Hollow Oak" });
    b.blob(27, 25, 4.2, 2.6, "floor2", 0.25);
    b.fill(26, 22, 3, 2, "floor2");
    this.each([[24, 23], [30, 23]], (x, y) => b.object("decor", x, y, { sprite: "dungeon_statue", light: { r: 20, strength: 0.6 } }));
    this.each([[18, 22], [36, 22], [16, 27], [38, 27]], (x, y) => b.prop("giant_mushroom", x, y));
    this.each([[20, 27], [21, 28], [34, 29], [35, 23], [19, 23], [33, 22]], (x, y) => b.set(x, y, "mushroom"));
    b.object("sign", 23, 26, { text: "The Hollow Oak. It hums so low that only feet can hear it. Today they hear nothing." });
    b.object("wood_ray", 22, 27, { wide: 30, tall: 110 }).object("wood_ray", 34, 28, { wide: 20, tall: 100 });
    b.object("trigger", 26, 24, { w: 3, run: "wood_oak_after", once: "wood_saw_free", if: "boss:grumbole" });
  }

  avenue() {
    const { b } = this;
    b.fill(24, 28, 7, 20, "grass");
    this.glade(27, 47, 5, 3.4, 0.2);
    this.roads.push([[[27, 27], [27, 46]], "floor2", 3, 0]);
    // Lights and tall trees on both sides, like a guard of honour
    for (let y = 31; y <= 45; y += 3) {
      const side = (y - 31) / 3;
      for (const x of [24, 30]) {
        if (y === 43 || (x === 24 && y === 37)) continue;
        if (side % 2) b.set(x, y, "stump");
        else b.prop("wood_lamp", x, y);
      }
    }
    this.each([[25, 33], [29, 35], [25, 40], [29, 41], [25, 45]], (x, y) => b.set(x, y, "flower"));
    b.prop("wood_arch", 25, 46);
    this.each([[24, 29, 26], [30, 36, 20], [24, 42, 24]], (x, y, wide) => b.object("wood_ray", x, y, { wide, tall: 104 }));
    b.object("trigger", 24, 41, { w: 7, run: "wood_first_sight", once: "wood_saw_oak" });
    // Out of the lost glade
    this.way([[37, 43], [33, 44], [28, 43]], { wide: 3, road: 2, winding: 0.2 });
    b.spot("wood_murmur_out", 35, 43, "left");
    b.object("wood_mistway", 38, 42, { h: 3, goal: { x: 40, y: Y0 + 33, dir: "right" } });
    b.fill(38, 42, 1, 3, "grass");
    b.object("warp", 37, 43, { to: "world", spot: "wood_lost_west", when: solverOnly });
  }

  /** The short way from the canyon to the avenue, for later. */
  thorns() {
    const { b } = this;
    // Thorns close the short way to the avenue. A small fire opens it.
    b.fill(31, 45, 12, 2, "tree");
    b.fill(28, 48, 6, 3, "grass");
    this.roads.push([[[28, 49], [36, 50]], "path", 2, 0]);
    b.fill(31, 47, 2, 1, "tree").fill(31, 51, 2, 1, "tree").fill(31, 48, 2, 3, "thorns");
  }

  /** The glade whose paths come back to themselves. */
  lostGlade() {
    const { b } = this;
    this.glade(45, 33, 7.6, 5.4, 0.12);
    b.fill(44, 24, 3, 5, "grass").fill(44, 37, 3, 5, "grass").fill(33, 32, 6, 3, "grass").fill(51, 32, 5, 3, "grass");
    b.blob(45, 33, 2.4, 1.5, "path", 0.3);
    this.way([[45, 25], [45, 41]], { wide: 1, road: 1, winding: 0 });
    this.way([[34, 33], [56, 33]], { wide: 1, road: 1, winding: 0 });
    this.each([[40, 31], [50, 31], [40, 36], [50, 36]], (x, y) => b.object("wood_leaner", x, y));
    this.each([[42, 28], [48, 28], [42, 38], [48, 38], [38, 31], [38, 35], [52, 31], [52, 35]], (x, y) => b.set(x, y, "bush"));
    b.object("wood_lost", 45, 33, {
      id: "wood_lost",
      exits: { n: [44, Y0 + 24, 3, 1], s: [44, Y0 + 41, 3, 1], w: [34, Y0 + 32, 1, 3] },
      arrive: { n: [45, Y0 + 38, "up"], s: [45, Y0 + 27, "down"], w: [51, Y0 + 33, "left"] },
      lean: ["n", "w", "s", "w"],
      song: ["s", "n", "s"],
      out: { x: 35, y: Y0 + 43, dir: "left" },
      pool: { x: 7, y: Y0 + 46, dir: "down" },
    });
    b.spot("wood_lost_west", 40, 33, "right");
    b.object("warp", 34, 33, { to: "world", spot: "wood_murmur_out", when: solverOnly });
    b.object("warp", 45, 41, { to: "world", spot: "wood_pool", when: solverOnly });
    b.object("sign", 55, 31, { text: ["{y}The Murmur{/}. The path is lost here, and so were we.", "The mushrooms are not. Mushrooms never are."] });
    this.each([[42, 31], [49, 35], [45, 27], [36, 33], [53, 33]], (x, y, i) => b.object("wood_mist", x, y, { reach: 60 }));
  }

  /** A quiet pool that only those who listen find. */
  pool() {
    const { b } = this;
    this.glade(6, 49, 4.4, 5, 0.2);
    b.blob(6, 51, 2.7, 1.8, "water", 0.2);
    this.each([[5, 51]], (x, y) => b.set(x, y, "lily"));
    b.spot("wood_pool", 7, 46, "down");
    b.fill(6, 42, 3, 3, "grass");
    b.object("wood_mistway", 6, 42, { w: 3, goal: { x: 45, y: Y0 + 33, dir: "down" } });
    b.object("warp", 7, 43, { to: "world", spot: "wood_lost_west", when: solverOnly });
    b.object("npc", 4, 48, { who: "wood_truffle", talk: "wood_truffle_lost", when: "!wood_truffle", dir: "down", awake: true, sets: ["wood_truffle"], needs: ["wood_met_button"] });
    b.object("cricket", 9, 50, { n: 5 });
    b.object("chest", 3, 46, { item: "notes:20" });
    b.object("wood_mist", 6, 50, { reach: 24 }).object("wood_ray", 6, 52, { wide: 34, tall: 100 });
    this.each([[3, 52], [9, 47], [4, 53], [9, 52]], (x, y) => b.set(x, y, "mushroom"));
    this.patch("flower", 6, 48, 4, 3, 0.35);
    b.fill(10, 42, 2, 14, "tree");
  }

  owlCourt() {
    const { b } = this;
    b.plateau(2, 1, 13, 12, { stairs: [[8, 11, 2]] });
    b.blob(8, 6, 4.4, 2.9, "floor2", 0.2);
    b.object("npc", 8, 4, { who: "wood_owl", sprite: "statue_owl", anim: "idle", still: true, talk: "wood_owl", awake: true, gives: ["charm_eye"], sets: ["wood_owl"] });
    this.each([[4, 4], [12, 4], [4, 8], [12, 8]], (x, y, i) => b.prop(x === y ? "menhir_a" : "menhir_b", x, y));
    this.each([[6, 3], [10, 3]], (x, y) => b.object("torch", x, y, { lit: true, sprite: "brazier" }));
    this.each([[3, 6], [13, 6], [5, 9], [11, 9]], (x, y) => b.set(x, y, "stump"));
    b.object("pot", 13, 9, {}).object("pot", 13, 10, { item: "drums:5", id: "wood_owl_pot" });
    this.each([[3, 10], [4, 9], [12, 3], [7, 9]], (x, y) => b.isFree(x, y) && b.set(x, y, "flower"));
    b.object("wood_ray", 8, 8, { wide: 36, tall: 104 });
    this.way([[9, 13], [11, 15], [16, 18], [18, 24]], { winding: 0.2 });
  }

  /** A stone in a pond. The Cymbal gets to the crystal that brings the bridge. */
  rainPond() {
    const { b } = this;
    this.glade(9, 24, 8.2, 6, 0.2);
    b.blob(8, 24, 6.4, 4.4, "water", 0.12);
    b.blob(6, 23, 2.6, 1.9, "grass", 0.1);
    b.object("songstone", 6, 22, { melody: "rain", text: ["The stone is wet, though it is not raining. Notes run down it like drops."] });
    b.fill(9, 26, 1, 1, "grass").object("crystal", 9, 26, { id: "wood_rain", flag: "wood_rain_bridge" });
    b.change("wood_rain_bridge", 9, 23, 6, 1, "bridge_h");
    b.object("sprout", 5, 24, { item: "notes:20" });
    this.each([[4, 22], [8, 22], [4, 24]], (x, y) => b.set(x, y, "flower"));
    this.each([[11, 21], [3, 26], [6, 27], [11, 27]], (x, y) => b.set(x, y, "lily"));
    this.each([[14, 20], [15, 28], [2, 19], [15, 21]], (x, y) => b.isFree(x, y) && b.set(x, y, "reeds"));
    this.way([[20, 25], [16, 24]], { winding: 0 });
    b.object("sign", 16, 22, { text: "The Rain Stone. Closed when wet. It is always wet." });
    b.object("trigger", 16, 23, { h: 3, run: "wood_rain_hint", once: "wood_rain_hint", if: ["tool:cymbal", "!wood_rain_bridge"] });
    b.object("wood_mist", 8, 25, {});
  }

  /** From the ledge of Frostfell down into the trees. */
  frostWay() {
    const { b } = this;
    this.way([[21, 0], [21, 5], [18, 9], [17, 14], [16, 18]], { wide: 4, road: 2, winding: 0.2 });
    for (let y = 0; y < 5; y++) for (let x = 17; x < 27; x++) if ((x * 7 + y * 5) % 9 > y * 1.7 && b.isFree(x, y)) b.set(x, y, "snow");
    b.object("sign", 19, 6, { text: ["{y}Frostfell{/}, up there. This ledge is only good for coming down.", "Up is for later, and for people with coats."] });
    // Rain makes a bridge of leaves over a crack
    b.fill(23, 5, 11, 3, "grass");
    b.blob(33, 5, 3, 2.4, "grass", 0.1);
    b.fill(27, 3, 3, 5, "pit");
    b.fill(27, 2, 3, 1, "pine").fill(27, 8, 3, 1, "pine");
    b.object("sprout", 26, 6, { flag: "wood_sprout", tiles: [[1, 1, { ground: "bridge_h", over: "none" }], [2, 1, { ground: "bridge_h", over: "none" }], [3, 1, { ground: "bridge_h", over: "none" }]] });
    b.fill(25, 5, 2, 3, "grass").set(26, 5, "bush");
    b.object("cricket", 34, 5, { n: 8 });
    b.object("chest", 32, 4, { item: "notes:50" });
    this.patch("tallgrass", 34, 5, 2, 2, 0.8);
  }

  fenceRoad() {
    const { b } = this;
    this.way([[79, 26], [72, 25], [65, 25], [58, 22]], { wide: 4, road: 2, winding: 0.2 });
    b.fill(73, 24, 7, 4, "grass");
    b.object("npc", 75, 24, { who: "wood_latch", talk: "wood_latch", dir: "left" });
    b.prop("signpost", 63, 23);
    b.object("sign", 64, 27, { text: ["North: {y}Chopin{/}, wood. North-east: the {y}choir{/}, asleep.", "South: {y}Hush Hollow{/}. West: Mirror Mere. East: the capital, closed."] });
    b.set(59, 25, "rock");
    b.object("chest", 57, 25, { item: "notes:50" });
    b.fill(57, 25, 2, 1, "grass");
    b.object("wood_ray", 70, 27, { wide: 24 });
    b.object("npc", 69, 26, { who: "wood_nap", sprite: "villager_g", talk: "wood_nap", dir: "down" });
  }

  lumberjack() {
    const { b } = this;
    this.glade(67, 9, 9, 5.6, 0.25);
    this.way([[62, 24], [61, 18], [63, 12]], { wide: 4, winding: 0.2 });
    b.fill(56, 10, 7, 4, "grass");
    b.blob(63, 10, 3, 1.8, "path", 0.3);
    b.object("wood_chop", 62, 10, { id: "wood_chop" });
    b.object("npc", 64, 9, { who: "wood_chopin", talk: "wood_chopin", dir: "left", sets: ["wood_timber"] });
    b.prop("fallen_log", 68, 5).prop("fallen_log", 71, 7).prop("cart", 66, 12);
    b.object("torch", 67, 9, { sprite: "campfire", lit: true });
    b.object("decor", 69, 9, { sprite: "wood_chop", frame: "empty" });
    this.each([[60, 6], [63, 5], [66, 4], [74, 10], [70, 12], [73, 12], [60, 13], [75, 8], [65, 7], [71, 10], [58, 13]], (x, y) => b.isFree(x, y) && b.set(x, y, "stump"));
    this.each([[74, 5], [75, 5], [74, 6]], (x, y) => b.set(x, y, "crate"));
    b.fill(75, 6, 2, 1, "grass").object("chest", 76, 6, { item: "potion_red" });
    b.object("wood_jar", 58, 11, { n: 2 });
    b.fill(58, 11, 1, 1, "grass");
  }

  choir() {
    const { b } = this;
    this.glade(73, 17, 5.8, 4.2, 0.15);
    this.way([[72, 24], [73, 19]], { wide: 3, road: 2, winding: 0.1 });
    b.object("wood_choir", 73, 18, { id: "wood_choir" });
    this.each([[70, 18, 0], [71, 16, 1], [73, 15, 2], [75, 16, 3], [77, 18, 4]], (x, y, n) => b.object("wood_singer", x, y, { n }));
    b.object("npc", 71, 20, { who: "wood_thistle", talk: "wood_thistle", dir: "up", gives: ["heart_piece"], sets: ["wood_choir"] });
    this.each([[68, 19], [78, 19], [69, 14]], (x, y) => b.isFree(x, y) && b.set(x, y, "mushroom"));
    b.object("wood_ray", 73, 19, { wide: 40, tall: 90 });
  }

  village() {
    const { b } = this;
    this.glade(67, 36, 11.6, 6.8, 0.12);
    // Streets around the bell
    b.blob(67, 37, 4.4, 2.6, "path", 0.15);
    this.way([[63, 25], [63, 34], [66, 37]], { wide: 4, winding: 0.1 }).way([[56, 33], [57, 35], [66, 36]], { wide: 3, winding: 0.1 });
    for (const points of [[[68, 33], [68, 36]], [[75, 34], [70, 36]], [[59, 40], [65, 38]], [[75, 40], [69, 38]], [[67, 39], [67, 45]]]) this.way(points, { wide: 2, winding: 0 });
    b.building("hut_mushroom", 57, 31, { to: "wood_shop" });
    b.building("hut_mushroom", 66, 31, { to: "wood_elder" });
    b.building("hut_mushroom", 73, 32, { to: "wood_lab" });
    b.building("hut_mushroom", 57, 38, { to: "wood_cousins" });
    b.building("hut_mushroom", 73, 38, { to: "wood_tea" });
    b.object("shrine", 67, 36, { bell: "wood", name: "Hush Hollow" });
    this.each([[62, 38], [71, 35], [64, 41], [69, 42], [62, 30], [65, 28]], (x, y) => b.prop("wood_lamp", x, y));
    b.prop("bench", 70, 33).prop("stall_a", 63, 41).prop("well", 71, 41);
    b.object("npc", 71, 34, { who: "wood_morel", talk: "wood_morel", dir: "down" });
    b.object("npc", 62, 40, { who: "wood_button", talk: "wood_button", when: "!wood_truffle", dir: "left", awake: true, sets: ["wood_met_button"] });
    b.object("npc", 60, 41, { who: "wood_button", talk: "wood_cousins", when: "wood_truffle", dir: "down", walks: 1, id: "wood_button", sets: ["wood_met_button"], gives: ["record:whisperwood"], needs: ["wood_truffle"] });
    b.object("npc", 63, 40, { who: "wood_truffle", talk: "wood_cousins", when: "wood_truffle", dir: "down", walks: 1, id: "wood_truffle", needs: ["item:letter", "wood_truffle"], gives: ["honey"] });
    b.object("npc", 71, 38, { who: "wood_purl", talk: "wood_purl", dir: "left" });
    b.object("npc", 60, 34, { who: "wood_quill", talk: "wood_quill", dir: "down", walks: 2 });
    b.object("npc", 66, 42, { who: "wood_shy", talk: "wood_shy", dir: "down" });
    b.object("sign", 65, 43, { text: ["{y}Hush Hollow{/}. Twelve houses, if you count the small ones.", "Please do not stare. Waving is fine."] });
    b.object("sign", 62, 34, { text: "{y}Chanterelle's{/}. Knock softly. Pay loudly." });
    this.each([[56, 41], [57, 41], [77, 34], [78, 41], [72, 41], [56, 35]], (x, y) => b.isFree(x, y) && b.set(x, y, "bush"));
    b.object("pot", 78, 35, {}).object("pot", 73, 42, { item: "notes:20", id: "wood_well" }).object("pot", 62, 32, {});
    this.each([[67, 37], [60, 33], [72, 39]], (x, y) => b.object("wood_mood", x, y));
    b.fill(71, 41, 3, 2, "grass").object("wood_ray", 64, 38, { wide: 26 }).object("wood_ray", 71, 40, { wide: 30 });
  }

  entrance() {
    const { b } = this;
    this.glade(69, 51, 9, 4.4, 0.2);
    this.way([[79, 51], [72, 51], [67, 50], [67, 43]], { wide: 5, road: 3, winding: 0.15 });
    b.prop("wood_arch", 65, 46);
    b.object("sign", 73, 49, { text: ["{y}Whisperwood{/}. Please whisper.", "(Somebody has added: who would you wake?)"] });
    b.blob(62, 53, 2.8, 1.7, "water", 0.2);
    b.set(61, 53, "lily");
    this.each([[65, 54], [59, 51], [64, 55]], (x, y) => b.isFree(x, y) && b.set(x, y, "reeds"));
    b.fill(70, 54, 7, 2, "grass").set(70, 55, "bush").set(70, 54, "bush").set(71, 54, "bush");
    b.object("chest", 75, 55, { item: "notes:20" });
    b.object("wood_ray", 75, 53, { wide: 30, tall: 110 }).object("wood_ray", 65, 50, { wide: 22 });
    b.object("trigger", 72, 50, { h: 3, run: "wood_welcome", once: "wood_welcome" });
    b.object("wood_mist", 69, 53, {});
  }

  /** Trees that fell long ago, and make a small maze. */
  fallenGiants() {
    const { b } = this;
    this.glade(52, 49.5, 9, 4.6, 0.25);
    this.way([[66, 51], [60, 50], [54, 48], [47, 51], [40, 50]], { wide: 3, road: 2, winding: 0.2 });
    this.each([[55, 46], [49, 49], [55, 51], [44, 47], [50, 53]], (x, y) => b.prop("fallen_log", x, y));
    this.each([[48, 46], [59, 48], [54, 53], [48, 53], [43, 52]], (x, y) => b.isFree(x, y) && b.set(x, y, "stump"));
    this.each([[53, 49], [54, 49], [59, 52]], (x, y) => b.set(x, y, "mushroom"));
    b.fill(49, 45, 5, 2, "grass").set(49, 46, "bush").set(50, 46, "bush").set(51, 47, "bush").set(53, 46, "bush").set(54, 46, "bush");
    b.object("chest", 52, 45, { item: "potion_red" });
    b.object("wood_jar", 48, 52, { n: 1 });
    this.patch("tallgrass", 56, 53, 3, 1.6).patch("tallgrass", 45, 50, 2, 2);
    b.object("wood_mist", 52, 50, {});
  }

  /** Where the forest breaks off. The dunes are on the other side. */
  canyon() {
    const { b } = this;
    this.glade(38, 50, 6.4, 5.4, 0.15);
    b.fill(34, 53, 9, 2, "grass");
    for (let y = 48; y < 55; y++) for (let x = 32; x < 45; x++) if (b.get(x, y).ground === "grass" && (x * 5 + y * 11) % 13 < (y - 47) * 1.5) b.set(x, y, "sand");
    b.fill(33, 55, 10, 3, "pit").set(33, 55, "sand").set(42, 55, "sand").set(33, 55, "deadtree").set(42, 55, "deadtree");
    this.each([[34, 53], [42, 52], [33, 50]], (x, y) => b.set(x, y, "deadtree"));
    b.object("sign", 40, 52, { text: ["{y}The Golden Dunes{/}: straight on, but not on foot.", "A post stands on the other side. A long string and good nerves would do it."] });
    b.object("npc", 41, 50, { who: "nomad", talk: "wood_nomad", dir: "down", when: "turn" });
    // A cracked rock, for the drum
    b.fill(44, 54, 4, 2, "grass").set(44, 54, "boulder").fill(43, 54, 1, 1, "sand");
    b.object("chest", 46, 55, { item: "notes:50" });
  }

  camp() {
    const { b } = this;
    this.glade(13, 37, 7.4, 4.8, 0.2);
    this.way([[27, 37], [20, 38], [14, 38]], { wide: 3, road: 2, winding: 0.2 });
    b.fill(2, 30, 7, 5, "cliff");
    b.fill(4, 35, 5, 3, "grass");
    b.building("cave_mouth", 5, 34, { to: "wood_burrow" });
    b.prop("tent_a", 11, 34);
    b.object("torch", 14, 38, { sprite: "campfire", lit: true });
    b.object("npc", 16, 37, { who: "wood_hark", talk: "wood_hark", dir: "left", needs: ["wood_jar_1", "wood_jar_2", "wood_jar_3"], sets: ["wood_jars"] });
    this.each([[12, 38], [14, 40]], (x, y) => b.object("decor", x, y, { sprite: "wood_chop", frame: "empty" }));
    b.fill(17, 34, 2, 3, "grass").object("pot", 17, 34, {}).object("pot", 18, 35, {}).object("pot", 18, 36, { item: "notes:20", id: "wood_camp" });
    // A hollow full of webs in the south, with something in it for whoever brings a light
    this.way([[13, 40], [14, 45], [16, 50]], { wide: 3, road: 1, winding: 0.3 });
    this.glade(16, 50, 5.6, 4.2, 0.2);
    b.fill(11, 45, 1, 3, "tree");
    b.fill(18, 52, 4, 3, "grass").fill(17, 54, 5, 1, "grass");
    b.fill(17, 52, 1, 3, "web").fill(18, 51, 4, 1, "web");
    b.object("chest", 20, 53, { item: "notes:50" });
    b.object("wood_jar", 12, 51, { n: 3 });
    b.object("cricket", 14, 53, { n: 7 });
    this.patch("tallgrass", 13.5, 53, 3, 1.6, 1).patch("tallgrass", 16, 47, 2, 2, 0.8);
    this.each([[19, 48], [12, 49]], (x, y) => b.isFree(x, y) && b.set(x, y, "web"));
    b.object("wood_mist", 15, 50, {});
  }

  /** Old trees that stand over the others. */
  giants() {
    const { b } = this;
    b.prop("wood_giant_b", 50, 43).prop("wood_giant_b", 64, 20).prop("wood_giant_a", 74, 47);
    // Large mushrooms look out from between the trees
    this.each([[35, 38], [20, 43], [56, 28], [12, 31], [59, 44], [38, 23], [19, 12], [63, 3], [76, 45], [24, 53], [10, 43], [49, 25]], (x, y) => {
      if (/tree|pine/.test(b.get(x, y).over) && /tree|pine/.test(b.get(x + 1, y).over)) b.prop("giant_mushroom", x, y);
    });
  }

  /** Small plants, where nothing else is. */
  growth() {
    const { b } = this;
    // The edge of the forest is not a wall: bushes and mushrooms stand before it.
    const edge = [];
    for (let y = 1; y < 57; y++) {
      for (let x = 1; x < 79; x++) {
        if (b.get(x, y).ground !== "grass" || b.get(x, y).over !== "none") continue;
        const trees = [[0, -1], [0, 1], [-1, 0], [1, 0]].filter(([dx, dy]) => /tree|pine/.test(b.get(x + dx, y + dy).over)).length;
        if (trees >= 2) edge.push([x, y]);
      }
    }
    for (const [x, y] of edge) b.scatter(x, y, 1, 1, "bush", 0.16, { on: "grass", salt: 3 }).scatter(x, y, 1, 1, "mushroom", 0.1, { on: "grass", salt: 9 });
    b.scatter(0, 0, 80, 58, "flower", 0.035, { on: "grass", salt: 23 });
    b.scatter(0, 0, 80, 58, "tallgrass", 0.03, { on: "grass", salt: 29 });
    this.patch("tallgrass", 40, 24, 2.4, 1.8).patch("tallgrass", 15, 30, 2, 1.4).patch("tallgrass", 58, 20, 2, 1.6);
  }

  /** The openings to the other regions. */
  gates() {
    const { b } = this;
    for (const id of ["meadow-wood", "city-wood", "frost-wood"]) {
      const { x, y, w, h } = b.gate(id);
      b.clear(x, y, w, h);
    }
    const { x, w } = b.gate("wood-dune");
    b.fill(x, 53, w, 2, "sand").fill(x - 2, 55, w + 4, 3, "pit").set(x + 1, 53, "post");
    b.fill(x - 3, 54, 1, 3, "deadtree").fill(x + w + 2, 55, 1, 3, "deadtree");
  }

  foes() {
    const { b } = this;
    const early = { when: EARLY }, tough = { when: "turn", tough: true };
    b.foes("sporeling", 60, 48, 6, 3, 2).foes("sporeling", 72, 52, 5, 2, 1);
    b.foes("thornback", 47, 47, 13, 7, 4, early).foes("thornback", 35, 48, 8, 5, 2, early);
    b.foes("sporeling", 18, 24, 8, 5, 2).foes("owlet", 37, 20, 5, 3, 1);
    b.foes("owlet", 25, 32, 5, 8, 2);
    b.foes("webster", 12, 47, 8, 4, 3).foes("thornback", 21, 37, 3, 3, 1, early).foes("thornback", 12, 43, 4, 3, 1, early);
    b.foes("owlet", 16, 8, 5, 8, 2).foes("sporeling", 38, 18, 6, 3, 2);
    b.foes("thornback", 10, 14, 7, 5, 1, early).foes("sporeling", 37, 14, 3, 4, 2);
    b.foes("thornback", 58, 16, 5, 5, 2, early).foes("sporeling", 52, 18, 6, 3, 1);
    b.foes("owlet", 71, 9, 5, 4, 1).foes("webster", 58, 15, 4, 5, 1);
    b.foes("thornback", 47, 47, 13, 7, 4, tough).foes("webster", 35, 48, 8, 5, 2, tough);
    b.foes("thornback", 58, 16, 5, 5, 3, tough).foes("owlet", 37, 19, 6, 5, 2, tough).foes("thornback", 25, 31, 5, 8, 2, tough);
  }
}
