// Prelude Meadows, where the story starts: the village in the middle, farms in the west, the hill of the
// song stone and the bees in the north, the river in the east, and an old mill that dreams of the desert.
//
// The region is 80 x 64 tiles. Everything here counts from its left top corner.

import { TALKS } from "../../story/talks.js";

const TAU = Math.PI * 2;

/** What happens when one of Granny Viola's clappers is found. */
const clapper = (c) => TALKS.meadow_clapper(c);

export const meadow = {
  id: "meadow",
  name: "Prelude Meadows",
  x: 80, y: 96, w: 80, h: 64,
  theme: "meadow",
  music: "meadows",
  paint(b) {
    b.seal("tree", { depth: 3 });
    woods(b);
    river(b);
    roads(b);
    northRoad(b);
    hill(b);
    bees(b);
    west(b);
    farm(b);
    village(b);
    playground(b);
    race(b);
    east(b);
    southEast(b);
    southWest(b);
    greens(b);
    foes(b);
  },
};

/** Things in a circle, such as a ring of flowers. */
function ring(b, cx, cy, rx, ry, tile, count) {
  for (let i = 0; i < count; i++) b.set(cx + Math.cos((i / count) * TAU) * rx, cy + Math.sin((i / count) * TAU) * ry, tile);
}

/** The large shapes: where the land is closed, and the clearings between. */
function woods(b) {
  const trees = [
    // The edge of Whisperwood
    [4, 1, 10, 4.4], [15, 1, 8, 3.6], [2, 13, 4, 3], [0, 19, 4, 4],
    // Between the north road and the wild meadow
    [30, 1, 5, 2.2], [48, 1, 9, 3], [59, 2, 5, 4],
    // Around the farms
    [0, 32, 2.6, 10], [22, 43.5, 7, 1.6], [2, 41.5, 3.4, 1.6], [12, 43, 4, 1.4], [27, 18.5, 3, 2],
    // South
    [27, 49, 3, 4], [24, 62, 9, 2.4], [50, 60, 4, 4], [47, 54, 2, 3], [56, 63.4, 10, 1.4], [58, 25, 3, 1.6],
    // The far bank of the river
    [79, 16, 3.6, 9], [79, 44, 3.6, 7], [79, 58, 4, 6],
  ];
  for (const [x, y, rx, ry] of trees) b.blob(x, y, rx, ry, "tree", 0.35);
  // Whisperwood sends some of its darker trees ahead.
  for (const [x, y] of [[10, 4], [13, 3], [5, 3], [1, 11], [3, 17], [18, 3], [8, 2]]) b.set(x, y, "pine");
}

function river(b) {
  // Cliffs in the north, where the water falls
  b.fill(61, 0, 19, 5, "cliff").fill(73, 5, 7, 1, "cliff");
  b.path([[71, 5], [71, 12], [68, 20], [69, 27], [69, 36], [71, 44], [67, 53], [69, 60], [69, 63]], "water", 3);
  b.blob(66, 52, 5, 4.4, "water", 0.2).blob(71, 8, 2.6, 2.4, "water", 0.1);
  // Shallow stones lead behind the fall, and no further
  b.fill(67, 5, 5, 1, "shallow").set(72, 5, "water").set(69, 6, "shallow").set(68, 6, "shallow");
  b.set(71, 4, "path");
  b.object("doorway", 71, 4, { to: "meadow_falls", spot: "start" }).spot("door:meadow_falls", 71, 5, "down");
  b.object("decor", 71, 5, { sprite: "meadow_fall", layer: "sky", solid: false, dy: 4 });
  // Reeds and lilies where it is slow
  for (const [x, y] of [[67, 21], [66, 19], [70, 23], [67, 38], [71, 41], [64, 49], [70, 56], [67, 59], [69, 49]]) b.set(x, y, "reeds");
  for (const [x, y] of [[68, 22], [69, 39], [64, 51], [68, 55], [63, 53], [70, 47]]) b.set(x, y, "lily");
}

function roads(b) {
  // From the wood to the north road, from the capital to the square, and on to the coast
  b.path([[-1, 7], [7, 7]], "path", 4);
  b.path([[7, 8], [19, 11], [30, 15], [39, 15]], "path", 3, 0.3);
  b.path([[39, 0], [39, 8]], "path", 4);
  b.path([[39, 6], [39, 32]], "path", 3);
  b.path([[48, 33], [57, 31], [66, 32]], "path", 3, 0.2);
  b.fill(71, 30, 9, 4, "path").fill(65, 31, 3, 2, "path");
  // The farms, and the way round through the south
  b.path([[13, 10], [13, 18], [12, 24], [12, 34], [22, 34], [33, 34]], "path", 2, 0.25);
  b.path([[12, 34], [7, 38], [7, 44], [4, 46]], "path", 2, 0.2);
  b.fill(0, 44, 5, 4, "path");
  b.path([[4, 46], [14, 48], [21, 52], [28, 56]], "path", 2, 0.3);
  b.path([[40, 38], [40, 43], [41, 51], [41, 54]], "path", 2, 0.2);
  // The hill, the bees and the fall
  b.path([[41, 17], [50, 16], [58, 17], [62, 12], [66, 8]], "path", 2, 0.3);
  b.path([[60, 17], [64, 22], [63, 31]], "path", 2, 0.3);
  // Over the pond to the wild south-east
  b.path([[45, 36], [50, 42], [50, 52], [54, 57], [59, 58]], "path", 2, 0.1);
}

/** An avenue to the capital, closed by two geese. */
function northRoad(b) {
  for (let y = 5; y < 24; y += 4) {
    if (y !== 13 && y !== 17) b.set(36, y, "tree");
    if (y !== 13 && y !== 17) b.set(42, y, "tree");
    b.set(36, y + 1, "flower").set(42, y + 1, "flower");
  }
  for (const [x, y] of [[36, 3], [43, 3], [36, 11], [42, 19], [36, 19]]) b.prop("lamp_post", x, y);
  b.fill(35, 0, 3, 3, "tree").fill(42, 0, 3, 3, "tree");
  b.prop("meadow_barrier", 38, 2, { when: "!voice:bass" });
  b.object("townie", 39, 3, { who: "guard", talk: "meadow_guard_a", when: "!voice:bass", wakes: "awake", dances: false });
  b.object("townie", 40, 3, { who: "guard", talk: "meadow_guard_b", when: "!voice:bass", wakes: "awake", dances: false });
  b.object("townie", 37, 4, { who: "guard", talk: "meadow_guard_a", when: "voice:bass" });
  b.object("townie", 42, 4, { who: "guard", talk: "meadow_guard_b", when: "voice:bass" });
  b.object("sign", 42, 8, { text: "NORTH: Cadence, the capital. Please wipe your feet and tune your voice." });
  b.object("sign", 37, 17, { text: ["WEST: Whisperwood. SOUTH: Prelude. NORTH: Cadence.", "Somebody has scratched under it: And up the hill, a stone that says nothing."] });
  b.object("trigger", 38, 16, { w: 3, h: 2, run: "meadow_hill_hums", if: "voice:bass", once: "hill_heard" });
  // Rows of flowers on both sides of the crossing
  for (const y of [21, 23]) b.fill(33, y, 3, 1, "flower").fill(43, y, 3, 1, "flower");
}

/** Homecoming hill, which looks down on the crossing. */
function hill(b) {
  b.plateau(44, 4, 13, 10, { stairs: [[49, 12, 2]] });
  b.set(45, 12, "ledge").set(45, 13, "ledge").set(46, 12, "ledge").set(46, 13, "ledge");
  for (const [x, y] of [[46, 5], [55, 5], [54, 10], [55, 9]]) b.set(x, y, "tree");
  ring(b, 50, 8, 3.4, 2.4, "flower", 18);
  b.fill(49, 10, 2, 2, "path");
  b.object("songstone", 50, 7, { melody: "home", when: "voice:bass", text: ["The stone hums, deep and slow.", "It is the song that brings bell ringers home."] });
  b.object("decor", 50, 7, { sprite: "song_stone", frame: "idle", when: "!voice:bass", text: ["A song stone. Its carved notes are cold.", "It needs a low voice, one that the ground can feel."], w: 16, h: 10 });
  b.prop("bench", 52, 10);
  b.object("glint", 46, 7, { flag: "clapper_mi", run: clapper, sets: ["clapper_mi"] });
  b.object("sign", 47, 10, { text: "HOMECOMING HILL. From here you can see the towers of Cadence, and your own bed." });
}

/** The bees that forgot their hum. */
function bees(b) {
  b.prop("meadow_sunflowers", 57, 13).prop("meadow_sunflowers", 63, 20).prop("meadow_sunflowers", 65, 15);
  b.object("meadow_ringer", 58, 20, { tune: "bees", note: "a", sprite: "meadow_hive_a", pitch: 0.5, bees: 4, w: 22 });
  b.object("meadow_ringer", 62, 18, { tune: "bees", note: "c", sprite: "meadow_hive_c", pitch: 1, bees: 3 });
  b.object("meadow_ringer", 55, 18, { tune: "bees", note: "d", sprite: "meadow_hive_d", pitch: 1.33, bees: 2, sets: ["bees_hum"] });
  b.object("meadow_ringer", 60, 15, { tune: "bees", note: "b", sprite: "meadow_hive_b", pitch: 0.75, bees: 3, w: 18 });
  b.object("townie", 57, 15, { who: "villager_f", talk: "meadow_beekeeper", needs: ["bees_hum"], gives: ["heart_piece"], sets: ["bees_paid"] });
  b.prop("cart", 53, 14);
  for (const [x, y, w, h] of [[56, 21, 7, 2], [53, 19, 4, 3], [62, 9, 4, 3], [57, 9, 3, 3]]) b.scatter(x, y, w, h, "flower", 0.7, { on: "grass", salt: 8 });
  for (const [x, y] of [[59, 10], [62, 21], [66, 12]]) b.object("meadow_animal", x, y, { sprite: "meadow_butterfly", way: "fly", roam: 3 });
  b.object("sign", 65, 9, { text: "Silver Fall. Do not stand behind it. (It is very nice behind it.)" });
}

/** The edge of the wood: a fairy ring, thorns, and a wild meadow. */
function west(b) {
  b.object("sign", 6, 5, { text: "WEST: Whisperwood. Please whisper. The trees are asleep, and they snore." });
  b.prop("giant_mushroom", 2, 4).prop("giant_mushroom", 1, 11).prop("fallen_log", 29, 9);
  // The ring of flowers, with toadstools that ring
  b.blob(7, 16, 5, 3.6, "none", 0.1);
  ring(b, 7, 16, 4, 2.6, "flower", 26);
  b.object("meadow_ringer", 7, 13, { tune: "ring", note: "red", sprite: "meadow_toad_red", pitch: 0.75, sets: ["ring_open"] });
  b.object("meadow_ringer", 4, 17, { tune: "ring", note: "gold", sprite: "meadow_toad_gold", pitch: 1 });
  b.object("meadow_ringer", 10, 17, { tune: "ring", note: "blue", sprite: "meadow_toad_blue", pitch: 0.5 });
  b.object("chest", 7, 16, { item: "notes:50", id: "ring_chest", when: "ring_open" });
  b.object("meadow_animal", 7, 18, { sprite: "meadow_butterfly_blue", way: "fly", roam: 3 });
  // A nook behind thorns, for the lamp
  b.fill(18, 5, 4, 3, "none").set(17, 5, "tree").set(22, 5, "tree").set(17, 6, "tree").set(22, 6, "tree").set(17, 7, "tree").set(22, 7, "tree");
  b.fill(17, 4, 6, 1, "tree").fill(18, 8, 4, 1, "tree").set(19, 8, "thorns").set(20, 8, "thorns").set(19, 7, "none").set(18, 9, "none").set(21, 9, "none");
  b.object("chest", 19, 5, { item: "notes:50" }).set(21, 5, "flower").set(18, 6, "flower");
  // The wild meadow: a pond, tall grass, and something under a rock
  b.blob(29, 6, 3.4, 2, "water", 0.2).set(28, 6, "lily").set(30, 7, "lily").set(26, 7, "reeds").set(32, 5, "reeds");
  b.blob(24, 5, 1.6, 1.6, "tallgrass", 0.3).blob(33, 9, 2, 1.6, "tallgrass", 0.3).blob(26, 10, 2.6, 1.2, "tallgrass", 0.3);
  b.object("rock", 33, 4, { under: "rock_chest" }).object("chest", 33, 4, { item: "notes:50", id: "rock_chest", hidden: true });
  b.object("cricket", 25, 10, { n: 1 });
  b.set(23, 9, "bush").set(24, 8, "stump").set(31, 10, "bush").set(34, 7, "tree").set(27, 3, "tree").set(34, 12, "tree");
  // Between the road and the farms
  b.blob(20, 16, 2, 1.4, "tallgrass", 0.4).blob(31, 19, 2.6, 1.6, "tallgrass", 0.3);
  b.object("glint", 24, 17, { item: "notes:20" }).set(23, 17, "bush").set(25, 17, "bush").set(24, 16, "bush").set(24, 18, "bush");
  b.set(16, 17, "tree").set(18, 14, "tree").set(23, 20, "tree").set(29, 18, "tree").set(33, 18, "tree").set(16, 7, "tree").set(9, 11, "stump");
}

function farm(b) {
  // The mill that everybody sees, though its door is on the other side
  b.prop("meadow_windmill", 19, 20);
  b.object("sign", 22, 22, { text: "The miller is out. Back when the wind has a rhythm again." });
  b.building("house_c", 4, 21, { to: "meadow_farm" });
  b.path([[7, 24], [12, 24]], "path", 2);
  b.prop("mailbox", 10, 23).prop("cart", 14, 21);
  // Wheat, with lanes to get lost in
  b.fill(2, 26, 9, 7, "soil");
  for (const y of [27, 29, 31]) b.prop("meadow_wheat", 2, y).prop("meadow_wheat", y === 29 ? 7 : 6, y);
  b.object("item", 2, 30, { item: "notes:20" });
  // The field that has lost its scarecrow
  b.fill(15, 25, 11, 8, "soil");
  b.prop("meadow_sunflowers", 15, 25).prop("meadow_sunflowers", 22, 25);
  b.prop("meadow_cabbages", 15, 27).prop("meadow_cabbages", 21, 27).prop("meadow_pumpkins", 15, 31).prop("meadow_pumpkins", 21, 31);
  b.object("decor", 20, 29, { sprite: "meadow_pole", when: "!scarecrow_done", id: "meadow_pole", text: "An empty pole. The crows are very pleased with it." });
  b.object("decor", 20, 29, { sprite: "scarecrow", when: "scarecrow_done", id: "meadow_scarecrow", text: "It is back at work. It looks as if it had never been a king." });
  for (const [x, y] of [[17, 29], [22, 29], [24, 28], [18, 30], [21, 26]]) b.object("meadow_animal", x, y, { sprite: "meadow_crow", roam: 1, shy: 34, gone: true, when: "!scarecrow_done" });
  b.object("townie", 13, 28, { who: "villager_e", talk: "meadow_farmer", wakes: "awake", dances: false, dir: "right", needs: ["scarecrow_found"], gives: ["charm_leaf"], sets: ["scarecrow_done"] });
  // The barn, the hens and the pasture
  b.building("barn", 2, 35, { to: "meadow_barn" });
  b.prop("haystack", 0, 39).prop("haystack", 7, 34);
  b.fill(9, 36, 1, 1, "fence").fill(10, 36, 5, 1, "fence").fill(15, 36, 1, 5, "fence").fill(9, 41, 7, 1, "fence").set(9, 40, "fence").set(9, 37, "fence");
  b.object("decor", 12, 37, { sprite: "meadow_nest", solid: false, layer: "floor" });
  b.object("glint", 12, 37, { flag: "clapper_do", run: clapper, sets: ["clapper_do"] });
  for (const [x, y] of [[12, 38], [11, 39], [13, 39], [10, 38]]) b.object("meadow_animal", x, y, { sprite: "meadow_hen", roam: 1.4, shy: 26 });
  b.frame(17, 36, 9, 6, "fence").set(21, 36, "none").set(22, 36, "none");
  b.object("townie", 21, 39, { who: "villager_g", talk: "meadow_sheep", dances: false, sleeps: true });
  b.set(18, 40, "flower").set(24, 38, "flower").set(19, 37, "tallgrass").set(24, 40, "tallgrass").set(23, 40, "tallgrass");
  b.object("pot", 13, 23, { drop: "heart" }).object("pot", 11, 21, {});
}

function village(b) {
  b.blob(40, 34.6, 9.4, 4.4, "plaza", 0.06);
  b.path([[32, 31], [38, 33]], "path", 2).path([[30, 42], [34, 43], [40, 43]], "path", 2).path([[30, 42], [33, 36]], "path", 2);
  b.path([[44, 31], [44, 33]], "plaza", 1).path([[52, 32], [52, 33]], "path", 2).path([[48, 43], [50, 43]], "path", 2);
  b.building("mayor_house", 29, 27, { to: "meadow_mayor" });
  b.building("belltower", 43, 29, { to: "bell_tower", spot: "door" });
  b.building("shop_fiddle", 49, 28, { to: "meadow_shop", open: "awake", text: "Shut. A paper says: Gone looking for the festival." });
  b.building("viola_house", 27, 38, { to: "meadow_viola" });
  b.building("house_b", 33, 39, { to: "meadow_cottage" });
  b.building("house_a", 45, 39, { to: "meadow_house" });
  // The square
  b.spot("start", 40, 36);
  b.prop("statue_note", 39, 34);
  b.prop("flowerbed", 36, 34).prop("flowerbed", 42, 34).prop("bench", 36, 37).prop("bench", 43, 37);
  b.prop("lamp_post", 36, 31).prop("lamp_post", 45, 38).prop("lamp_post", 32, 33).prop("lamp_post", 42, 31).prop("meadow_laundry", 52, 39);
  b.prop("well", 32, 35).prop("mailbox", 32, 41).prop("mailbox", 50, 41);
  b.object("glint", 31, 36, { flag: "clapper_sol", run: clapper, sets: ["clapper_sol"] });
  b.object("shrine", 47, 34, { bell: "meadow", name: "Prelude" });
  b.object("sign", 41, 31, { text: ["PRELUDE. Home of the second oldest bell in Arpeggia.", "Population: 34, and one tortoise."] });
  // Gardens
  b.fill(27, 32, 1, 1, "hedge").fill(27, 30, 2, 1, "hedge").fill(36, 28, 1, 2, "hedge").fill(47, 27, 1, 3, "hedge").fill(54, 27, 1, 4, "hedge");
  b.fill(41, 26, 6, 1, "hedge").fill(28, 25, 1, 5, "hedge").fill(37, 40, 2, 1, "hedge").fill(37, 41, 1, 2, "flower").fill(51, 39, 1, 3, "flower");
  b.fill(41, 27, 2, 2, "flower").fill(46, 28, 1, 2, "flower").fill(27, 42, 2, 1, "flower").fill(32, 38, 1, 2, "flower");
  b.set(26, 37, "tree").set(26, 40, "tree").set(31, 24, "tree").set(48, 25, "tree").set(53, 25, "tree").set(43, 41, "tree").set(55, 37, "tree");
  // The people in it
  b.object("townie", 34, 31, { who: "basso", talk: "meadow_basso", needs: ["voice:bass"], gives: ["notes:50"], sets: ["basso_paid"], strolls: 1 });
  b.object("townie", 43, 36, { who: "villager_b", talk: "meadow_duck", strolls: 2 });
  b.object("townie", 37, 36, { who: "villager_d", talk: "meadow_dog", sleeps: true });
  b.object("townie", 51, 36, { who: "villager_c", talk: "meadow_cat", strolls: 2 });
  b.object("townie", 34, 35, { who: "villager_a", talk: "meadow_mouse" });
  for (const [x, y] of [[37, 38], [44, 38], [30, 34], [51, 34]]) b.object("pot", x, y, { drop: x % 2 ? "note5" : "heart" });
}

/** The pond, the playground, and the yard where heroes are made. */
function playground(b) {
  b.blob(51, 47, 6.4, 3, "water", 0.12);
  b.fill(50, 43, 2, 1, "path").fill(50, 44, 2, 7, "bridge_v").fill(50, 51, 2, 1, "path");
  b.fill(54, 46, 2, 2, "grass").set(55, 46, "bush");
  b.object("cricket", 54, 47, { n: 4 });
  for (const [x, y] of [[47, 46], [48, 48], [53, 45]]) b.object("meadow_animal", x, y, { sprite: "meadow_duck", way: "swim", roam: 2 });
  b.set(46, 48, "reeds").set(45, 46, "reeds").set(56, 48, "reeds").set(48, 45, "lily").set(53, 49, "lily").set(47, 49, "lily");
  b.prop("bench", 47, 43);
  b.object("townie", 52, 43, { who: "villager_b", talk: "meadow_pond", dir: "down" });
  // Swings and a slide
  b.object("meadow_toy", 32, 46, { sprite: "meadow_swing", text: "The swings hang still. They have lost their push." });
  b.object("meadow_toy", 35, 46, { sprite: "meadow_slide", w: 30, text: "You are a hero. Heroes slide only when nobody looks." });
  b.object("meadow_toy", 38, 46, { sprite: "meadow_seesaw", w: 38 });
  b.fill(43, 46, 2, 3, "sand").object("item", 43, 48, { item: "notes:5" });
  b.object("townie", 39, 48, { who: "kid_a", talk: "meadow_kid_a", strolls: 3 });
  b.object("townie", 44, 45, { who: "kid_b", talk: "meadow_kid_b", strolls: 2 });
  // The yard
  b.fill(31, 49, 6, 4, "path").frame(30, 48, 8, 6, "fence").set(37, 50, "none").set(37, 51, "none").set(33, 48, "none").set(34, 48, "none");
  b.object("meadow_dummy", 32, 51, {}).object("meadow_dummy", 34, 51, {}).object("meadow_dummy", 33, 50, {});
  b.object("meadow_poppy", 35, 50, { who: "poppy", talk: "meadow_poppy", wakes: "awake", needs: ["awake"], gives: ["letter"], sets: ["poppy_trained"], leash: 17 });
  b.object("sign", 38, 52, { text: "POPPY'S HERO SCHOOL. Lessons one to three. Bring your own weapon. Spoons are fine." });
}

/** The beetle race track. */
function race(b) {
  b.blob(38, 58, 9.6, 3.4, "sand", 0.02).blob(38, 58, 5.6, 1.1, "grass", 0);
  b.fill(34, 58, 9, 1, "hedge").set(33, 58, "flower").set(43, 58, "flower");
  b.fill(40, 53, 3, 3, "path");
  b.prop("meadow_banner", 38, 53);
  for (const [x, y] of [[29, 54], [47, 54], [29, 61], [47, 61]]) b.object("decor", x, y, { sprite: x < 40 ? "meadow_flag" : "meadow_flag_blue", w: 6, h: 6 });
  b.object("npc", 44, 54, { who: "villager_h", talk: "race_track", dir: "down" });
  b.prop("bench", 31, 54).prop("bench", 34, 54);
  b.object("townie", 33, 55, { who: "kid_b", talk: "meadow_fan", dir: "down" });
  b.object("sign", 45, 55, { text: "BEETLE RACES. No pushing, no flying, no beetles called Ringo." });
  b.object("pot", 29, 57, { drop: "note5" }).object("pot", 47, 58, { drop: "note5" });
}

/** The market road, the orchard and the bridge. */
function east(b) {
  b.prop("stall_a", 56, 28).prop("stall_b", 60, 28).prop("barrels", 59, 27);
  b.object("townie", 58, 30, { who: "villager_c", talk: "meadow_market", dir: "down", strolls: 1 });
  // Apple trees in rows
  for (let y = 35; y < 43; y += 3) for (let x = 56; x < 67; x += 3) b.set(x, y, "tree");
  for (const [x, y] of [[58, 37], [61, 40], [64, 36]]) b.object("decor", x, y, { sprite: "meadow_basket", w: 12, h: 8, text: "Apples. They are waiting for the baker, and the baker is waiting for a song." });
  b.object("townie", 60, 37, { who: "villager_d", talk: "meadow_picker", dir: "up" });
  b.object("chest", 64, 43, { item: "notes:20" });
  // The tortoise who has not noticed
  b.object("townie", 65, 28, { who: "villager_h", talk: "meadow_tortoise", wakes: "awake", needs: ["voice:bass"], gives: ["record:village"], sets: ["tortoise_told"] });
  b.object("decor", 66, 28, { sprite: "meadow_gramophone", w: 14, h: 8, text: "The record goes round and round, and nothing comes out." });
  b.object("sign", 65, 30, { text: ["EAST: Tidewater Coast. The bridge is up.", "To lower it, tap the crystal. It is on the other side. We know."] });
  b.change("coast_bridge", 68, 31, 3, 2, "bridge_h", { sound: "secret" });
  b.object("meadow_drawbridge", 71, 31.5, { flag: "coast_bridge" });
  b.object("crystal", 71, 29, { id: "coast_bridge", flag: "coast_bridge" });
  b.object("sign", 75, 34, { text: "WEST: Prelude. EAST: Tidewater Coast. DOWN: fish." });
  // Along the far bank
  b.object("chest", 75, 10, { item: "notes:50" }).set(74, 9, "bush").set(76, 11, "bush").set(74, 12, "bush");
  b.object("chest", 74, 57, { item: "potion_red" }).set(73, 58, "bush").set(75, 58, "bush").set(76, 56, "tree");
  b.prop("bench", 73, 26);
}

/** The wild corner behind the pond: a burrow, a king of straw, and an island. */
function southEast(b) {
  b.plateau(52, 51, 8, 5, {});
  b.blob(55, 57, 3, 1, "none", 0);
  b.building("cave_mouth", 54, 55, { to: "meadow_burrow" });
  b.fill(53, 52, 6, 2, "tree");
  b.set(58, 55, "boulder").set(58, 54, "path").object("cricket", 58, 54, { n: 3 });
  b.path([[51, 53], [51, 57], [59, 58]], "path", 2, 0.1);
  // The court of the king
  b.blob(62, 58, 4.6, 3.4, "none", 0.1);
  ring(b, 62, 58, 3.6, 2.4, "flower", 18);
  b.object("meadow_king", 62, 57, { talk: "meadow_king", id: "meadow_king", when: "!scarecrow_found", sets: ["scarecrow_found"] });
  b.object("muffle", 60, 57).object("muffle", 64, 57).object("muffle", 62, 59);
  b.prop("fallen_log", 61, 44);
  // An island in the river, for a sprout that wants rain
  b.fill(65, 51, 3, 2, "grass").set(65, 52, "flower");
  b.object("chest", 66, 51, { item: "heart_piece" });
  b.fill(59, 50, 2, 4, "none");
  b.object("sprout", 60, 52, { tiles: [[1, 0, { ground: "bridge_h", over: "none" }], [2, 0, { ground: "bridge_h", over: "none" }], [3, 0, { ground: "bridge_h", over: "none" }], [4, 0, { ground: "bridge_h", over: "none" }]] });
  b.object("sign", 59, 48, { text: "Here the river is deep, and the island is close. It is only missing a way." });
}

/** The lonely corner: sand in the grass, and a mill without wings. */
function southWest(b) {
  for (const [x, y, rx, ry] of [[2, 49, 5, 2.4], [8, 53, 4, 2], [17, 57, 5, 2.4], [4, 58, 4, 3], [12, 46, 2.4, 1]]) b.blob(x, y, rx, ry, "sand", 0.35);
  b.fill(0, 44, 5, 4, "path");
  // The sand came over the border, but nobody else does.
  for (let y = 48; y < 64; y++) b.set(0, y, y % 3 ? "tree" : "palm").set(1, y, y % 4 === 1 ? "none" : "tree");
  b.building("meadow_mill_old", 12, 52, { to: "meadow_mill" });
  b.path([[13, 54], [15, 50]], "path", 2);
  b.object("decor", 17, 55, { sprite: "meadow_sail", w: 40, h: 10 }).object("decor", 9, 56, { sprite: "meadow_sail", w: 40, h: 10, flipX: true });
  b.prop("ruin_arch", 5, 50).prop("ruin_wall", 1, 51).prop("ruin_wall", 20, 57).prop("bones", 5, 59);
  for (const [x, y] of [[3, 54], [10, 50], [22, 55], [18, 60], [9, 60], [2, 61], [24, 50], [17, 45]]) b.set(x, y, "deadtree");
  for (const [x, y] of [[1, 49], [6, 56], [15, 59]]) b.set(x, y, "cactus");
  b.object("sign", 5, 43, { text: ["WEST: Golden Dunes. The fence opens from the other side.", "Sand gets everywhere. It has got here already."] });
  b.object("chest", 3, 58, { item: "notes:20" });
  b.object("sign", 16, 53, { text: "OLD MILL. The wind from the desert took the wings. We never asked for them back." });
}

/** Grass, flowers and bushes over what is left. */
function greens(b) {
  // Avenues of single trees, so that no meadow is bare
  for (const [x, y] of [[8, 11], [22, 13], [27, 13], [32, 12], [47, 19], [51, 21], [55, 23], [46, 22], [66, 24], [25, 22], [27, 22], [62, 25], [30, 21], [73, 14], [74, 20], [73, 37], [74, 42], [73, 48], [72, 52], [54, 40], [44, 52], [47, 57], [28, 53], [61, 46], [64, 45], [57, 46], [25, 53], [10, 44], [16, 49]]) if (b.isFree(x, y) && b.get(x, y).ground === "grass") b.set(x, y, "tree");
  for (const [x, y, rx, ry] of [[46, 20, 2, 1.4], [52, 23, 3, 1.4], [73, 18, 1.4, 3], [74, 39, 1.4, 3], [73, 52, 1.4, 3], [22, 47, 3, 1.6], [58, 45, 2, 1.2], [57, 57, 2, 1], [65, 57, 1.4, 2], [26, 58, 2, 2], [35, 8, 1.4, 3]]) {
    for (let y0 = Math.floor(y - ry); y0 <= y + ry; y0++) for (let x0 = Math.floor(x - rx); x0 <= x + rx; x0++) if (((x0 - x) / rx) ** 2 + ((y0 - y) / ry) ** 2 <= 1 && b.isFree(x0, y0) && b.get(x0, y0).ground === "grass" && b.get(x0, y0).over === "none") b.set(x0, y0, "tallgrass");
  }
  b.scatter(0, 0, 80, 64, "flower", 0.05, { on: "grass", salt: 3 });
  b.scatter(0, 0, 80, 24, "tallgrass", 0.05, { on: "grass", salt: 2 });
  b.scatter(44, 44, 36, 20, "tallgrass", 0.07, { on: "grass", salt: 2 });
  b.scatter(0, 0, 80, 64, "bush", 0.012, { on: "grass", salt: 6 });
  // Nothing grows inside of the fairy ring, nor in front of the doors.
  b.clear(5, 15, 5, 3);
}

function foes(b) {
  b.foes("mumble", 23, 2, 11, 9, 4).foes("mumble", 45, 18, 9, 5, 2).foes("mumble", 20, 13, 14, 7, 3);
  b.foes("hushbee", 56, 9, 9, 3, 2).foes("hushbee", 64, 21, 4, 6, 2).foes("hushbee", 57, 34, 9, 8, 3);
  b.foes("restling", 1, 52, 9, 8, 2).foes("restling", 15, 55, 9, 5, 3);
  b.foes("muffle", 17, 44, 9, 6, 2).foes("mumble", 53, 57, 6, 4, 2).foes("mumble", 56, 44, 6, 6, 2);
  b.foes("restling", 73, 14, 4, 12, 2).foes("mumble", 72, 36, 4, 20, 3);
  // After the turn, stronger ones walk the roads.
  const tough = { when: "turn", tough: true };
  b.foes("muffle", 24, 11, 12, 6, 2, tough).foes("hushbee", 44, 15, 12, 7, 2, tough).foes("restling", 4, 45, 16, 6, 3, tough).foes("muffle", 56, 33, 10, 9, 2, tough);
}
