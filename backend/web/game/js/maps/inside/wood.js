// Houses, the shop and the caves of Whisperwood. The houses are mushrooms, so they are round.

import { defineRooms } from "../../world/map.js";
import "../../sprites/region-wood.js";
import "../../entity/things-wood.js";

/** The way out in the south wall, two tiles wide. */
const out = (id) => ({ type: "warp", to: "world", spot: `door:${id}`, w: 2 });
const decor = (sprite, x, y, more = {}) => ({ type: "decor", sprite, x, y, ...more });
/** Something flat on the floor, such as a rug. */
const flat = (sprite, x, y, more = {}) => decor(sprite, x, y, { layer: "floor", solid: false, ...more });
/** Something on the wall. */
const wall = (sprite, x, y, more = {}) => decor(sprite, x, y, { solid: false, ...more });
/** A mushroom that shines, instead of a lamp. */
const lamp = (x, y) => decor("wood_lamp", x, y, { frame: "night", w: 8, h: 8, light: { r: 46, strength: 0.7 } });
const pot = (x, y, more = {}) => ({ type: "pot", x, y, ...more });
const mood = { type: "wood_mood", x: 9, y: 5 };

const ROUND = `
  ####################
  ####################
  #####..........#####
  ####............####
  ###..............###
  ###..............###
  ###..............###
  ####............####
  #####..........#####
  #########o.#########`;

/** A house of one round room. */
function house(id, name, theme, objects, more = {}) {
  defineRooms({
    id, name, theme, music: theme === "shop" ? "shop" : "house",
    legend: { o: out(id) },
    rooms: { room: { at: [0, 0], tiles: ROUND, objects: [mood, ...objects], ...more } },
    spots: { start: ["room", 9.5, 8, "up"] },
  });
}

house("wood_shop", "Chanterelle's", "shop", [
  ...["h_l", "h", "h", "h", "h_r"].map((frame, i) => decor("counter", 7 + i, 5, { frame, w: 16, h: 14 })),
  { type: "npc", who: "wood_chanterelle", talk: "wood_shop", x: 9, y: 4, dir: "down", reach: 2, still: true },
  decor("bookshelf", 5, 2, { frame: "a", text: "Jars. Dried caps, pickled caps, caps in honey. One jar is labelled: do not know." }),
  decor("bookshelf", 6, 2, { frame: "c", text: "Tea for sleeping. Tea for waking up. Somebody has mixed them up. That explains a lot." }),
  decor("wood_singer_4", 8, 2, { frame: "sleep", w: 12, text: "It is not for sale. It is the cashier." }),
  wall("painting_b", 10, 1), decor("bookshelf", 13, 2, { frame: "b", text: "A sign: Whoever breaks it has to eat it." }),
  decor("wood_jar", 7.2, 5, { solid: false, dy: -8, sort: 12, text: "It glows. The label says 3 a.m." }),
  decor("wood_leaner", 15, 4, { frame: "left", w: 14, h: 8, text: "It leans over, to see what you are buying." }),
  lamp(4, 4), lamp(14, 7), flat("rug_green", 9.5, 7), decor("barrels", 5, 7, { w: 26, h: 10, text: "Mushroom juice. It says shake well. It shakes by itself." }),
  pot(15, 6), pot(15, 5, { item: "notes:5", id: "pot" }),
]);

house("wood_elder", "The Morels' house", "house", [
  decor("bed_red", 5, 3, { h: 22, text: "His half of the bed is worn out. Her half is made." }),
  decor("stove", 8, 2, { anim: "lit", light: { r: 46, strength: 0.7 }, text: "The soup is winking. No. Bubbles." }),
  decor("cauldron", 10, 2, { text: "The other soup. For guests that she does not like. It is empty: she likes everybody." }),
  decor("bookshelf", 12, 2, { frame: "b", text: "The Oak: {y}It is hollow because it is an instrument. Nobody hollowed it. It was hungry for sound.{/}" }),
  decor("bookshelf", 13, 2, { frame: "a", text: "A diary: 58th festival. Slept through the end again. She did not wake me. She never does." }),
  wall("painting_c", 7, 1, { text: "A crane with a white stick, and beside him somebody very small. They hold hands." }),
  { type: "npc", who: "wood_nana", talk: "wood_nana", x: 9, y: 4, dir: "down" },
  decor("table_round", 13, 5, { frame: "cloth", w: 22, text: "Two spoons, one bowl. After sixty years one is enough." }),
  decor("chair", 11.6, 5, { frame: "right", w: 10, solid: false }), decor("chair", 14.4, 5, { frame: "left", w: 10, solid: false }),
  flat("rug", 7.5, 6), lamp(4, 6), decor("plant", 15, 6), pot(5, 7, { drop: "heart" }), pot(6, 8),
]);

house("wood_lab", "Thistle's herbarium", "house", [
  { type: "npc", who: "wood_lichen", talk: "wood_lichen", x: 13, y: 5, dir: "down" },
  wall("painting_a", 9, 1, { text: ["A chart of the {y}Murmur{/}: one glade, drawn four times. There are arrows on it.", "North. West. South. West. Below it somebody wrote: they lean, I only walk."] }),
  decor("bookshelf", 6, 2, { frame: "b", text: "Mushrooms, volume 1: Those You Can Eat. It has been read a lot." }),
  decor("bookshelf", 7, 2, { frame: "a", text: "Mushrooms, volume 2: Those You Can Eat Once. It is still like new." }),
  decor("bookshelf", 12, 2, { frame: "c", text: "Sporelings: they sleep in the grass. Hit them {y}before{/} they puff, or hold your nose." }),
  ...[[4, 5], [5, 5], [6, 5], [4, 6], [5, 6], [6, 6]].map(([x, y]) => flat("wood_bed", x, y)),
  decor("wood_singer_3", 5, 5, { frame: "sleep", w: 12, text: "Seedling 12. It snores in F." }),
  decor("wood_leaner", 15, 7, { frame: "up", w: 14, h: 8, text: "It leans north-west. Through a wall. That must be true love." }),
  { type: "sprout", x: 6, y: 6, item: "notes:20", flag: "wood_lab_sprout" },
  decor("table_round", 10, 5, { w: 20, text: "A magnifying glass, a mushroom, and a note: it looked back." }), decor("wood_jar", 9.8, 5, { solid: false, dy: -9, sort: 6 }),
  decor("cauldron", 4, 4, { text: "Rain water. She waters them with a spoon, and says good night to each." }),
  lamp(14, 3), lamp(8, 8), pot(11, 8),
]);

house("wood_cousins", "Button and Truffle's house", "house", [
  decor("bed", 5, 3, { h: 22, text: "Button's bed. Under it live three monsters, and he has named them all." }),
  decor("bed_red", 7, 3, { h: 22, text: "Truffle's bed. She sleeps upside down, so that dreams do not find her head." }),
  wall("painting_b", 9, 1, { text: "A drawing of a rabbit in a yellow coat. It says: cusin Poppy, hero, age 7." }),
  decor("piano", 12.5, 2, { w: 30, text: "Somebody has glued mushrooms on the keys, so that it is softer." }),
  flat("rug_blue", 9.5, 5), decor("wood_chop", 13, 5, { frame: "empty", w: 14, text: "A stump with four cushions. The honey stood here. There are paw prints around it." }),
  decor("wood_singer_4", 14, 7, { frame: "awake", w: 12, text: "It watches the house while they are out. It takes this very seriously." }),
  { type: "chest", x: 4, y: 6, item: "notes:20", flag: "wood_piggy", when: "wood_truffle" },
  decor("wood_jar", 4, 6, { when: "!wood_truffle", text: "A money box: FOR A BOAT TO SAVE TRUFFLE. There are two buttons in it. You add a crumb." }),
  lamp(10, 2), lamp(15, 4), pot(6, 8), pot(13, 8, { drop: "heart" }),
]);

house("wood_tea", "The Quiet Cup", "house", [
  ...["h_l", "h", "h_r"].map((frame, i) => decor("counter", 8 + i, 4, { frame, w: 16, h: 14 })),
  { type: "npc", who: "wood_umber", sprite: "villager_e", talk: "wood_umber", x: 9, y: 3, dir: "down", reach: 2, still: true },
  decor("stove", 6, 2, { anim: "lit", light: { r: 46, strength: 0.7 }, text: "Eleven kettles, and one sock. It is drying." }),
  decor("bookshelf", 12, 2, { frame: "c", text: "Tea leaves, by mood. Cheerful, brave, Tuesday." }),
  decor("table_round", 5, 6, { frame: "cloth", w: 22, text: "The tea is so strong that the spoon stands." }),
  decor("chair", 6.4, 6, { frame: "left", w: 10, solid: false }),
  { type: "npc", who: "villager_c", talk: "wood_guest", x: 4, y: 5, dir: "right" },
  decor("table_round", 14, 6, { frame: "cloth", w: 22, text: "A game of cards. Everybody has fallen asleep with good cards. How sad." }),
  { type: "npc", who: "villager_b", x: 15, y: 5, dir: "left", when: "!voice:bass", talk: ["Zzz... my turn... zzz..."] },
  { type: "npc", who: "villager_b", x: 15, y: 5, dir: "left", when: "voice:bass", talk: ["I won! I was asleep for the whole game, and I {y}won{/}!", "In the {y}Highlands{/} the mills stand still, they say. Nobody there can make a scone."] },
  decor("chair", 12.6, 6, { frame: "right", w: 10, solid: false }),
  wall("painting_c", 7, 1, { text: "A sunset. Below it: closed for sunset." }),
  { type: "decor", sprite: "wood_wool_sun", x: 11, y: 1, solid: false, when: "turn", light: { r: 60, strength: 0.8 }, text: "A sun of yellow wool. It has eleven rays, and one is a mitten." },
  flat("rug", 9.5, 7), lamp(13, 3), lamp(6, 8), pot(14, 8), pot(4, 4),
]);

// Behind the waterfall: three crystals that do not stay on for long.
defineRooms({
  id: "wood_falls", name: "Behind the falls", theme: "cave", music: "cave",
  rooms: {
    drops: {
      at: [0, 1], dark: 0.35,
      tiles: `
        ####################
        ##....##....##....##
        #..a..............c#
        #..--..~~~~~~..--..#
        #..--.~~~~~~~~.--..#
        #.....~~~--~~~.....#
        #..I..~~~--~~~..I..#
        #......~~--~~......#
        ##p......--......p##
        #########o.#########`,
      legend: {
        o: { type: "warp", to: "world", spot: "door:wood_falls", w: 2 },
        a: { type: "crystal", id: "a", time: 680 }, c: { type: "crystal", id: "c", time: 680 },
        p: { type: "pot" },
      },
      objects: [
        { type: "crystal", id: "b", x: 10, y: 5, time: 680 },
        { type: "sign", x: 13, y: 8, text: ["Three lights, one after the other, and quick on your feet.", "(In small letters: frogs may jump.)"] },
        lamp(1, 6), lamp(18, 6),
      ],
      exits: { n: "shut" },
      logic: [{ when: ["switch:a", "switch:b", "switch:c"], do: [{ open: "n" }, { sound: "secret" }] }],
    },
    hall: {
      at: [0, 0], dark: 0.35, weather: "spores",
      tiles: `
        ####################
        ######........######
        ###....~~~~~~....###
        ##....~~~~~~~~....##
        ##.."".~~~~~~."*..##
        ##.."""..--..""*..##
        ##...".......".*..##
        ###..............###
        #####..........#####
        ####################`,
      objects: [
        { type: "cricket", x: 5, y: 5, n: 6 },
        { type: "chest", x: 14, y: 2, item: "notes:50", flag: "wood_falls_chest" },
        decor("critter_frog", 9, 5, { solid: true, h: 6, w: 10, text: ["A frog with a very small hat. It looks at you. It looks at the water.", "It nods, once. You have the feeling that you have passed."] }),
        decor("wood_leaner", 4, 2, { frame: "right", w: 14, h: 8, light: { r: 60, strength: 0.8 } }),
        decor("wood_leaner", 15.5, 3, { frame: "left", w: 14, h: 8, light: { r: 60, strength: 0.8 } }),
        lamp(9, 1), lamp(5, 8), lamp(14, 8),
        { type: "wood_mist", x: 9, y: 4, reach: 30 },
      ],
      exits: { s: "open" },
    },
  },
  spots: { start: ["drops", 9.5, 8, "up"] },
});

// The burrow by the camp: a fight, a push, and a back room for later.
defineRooms({
  id: "wood_burrow", name: "The old burrow", theme: "cave", music: "cave",
  rooms: {
    nest: {
      at: [0, 1], dark: 0.3,
      tiles: `
        ####################
        ###...#......#...###
        ##................##
        ##..M..........M..##
        #......I....I......#
        #..................#
        ##...M........M...##
        ##................##
        ####............####
        #########o.#########`,
      legend: { o: { type: "warp", to: "world", spot: "door:wood_burrow", w: 2 } },
      objects: [
        { type: "thornback", x: 5, y: 2 }, { type: "thornback", x: 14, y: 2 }, { type: "sporeling", x: 9, y: 4 }, { type: "webster", x: 15, y: 5 },
        lamp(3, 7), lamp(16, 7), pot(4, 7), pot(15, 7, { drop: "heart" }),
      ],
      exits: { n: "shut" },
      logic: [{ when: "clear", do: [{ open: "n" }, { sound: "secret" }] }],
    },
    pantry: {
      at: [0, 0], dark: 0.45,
      tiles: `
        ####################
        ###.....#####....###
        ##.................#
        ##....x......x.....#
        ##..I..........I....
        ##.................#
        ##..k....II....l..##
        ##................##
        ###..............###
        ####################`,
      legend: {
        x: { type: "block" }, k: { type: "plate", id: "k" }, l: { type: "plate", id: "l" },
      },
      objects: [
        { type: "chest", id: "prize", x: 9, y: 2, item: "potion_red", hidden: true },
        { type: "sign", x: 14, y: 1, text: "Winter store. Heavy things go on the heavy places. Then the good things come out." },
        lamp(3, 2), pot(4, 1, { item: "notes:20", id: "nuts" }), pot(5, 1), pot(6, 1), decor("barrels", 10, 8, { w: 26, h: 10, text: "Acorns. You are strong. You are very strong. You take none. Well. One." }),
      ],
      exits: { s: "open", e: "crack" },
      logic: [{ when: ["plate:k", "plate:l"], do: { show: "prize" } }],
    },
    back: {
      at: [1, 0], dark: 0.75,
      tiles: `
        ####################
        ####....####....####
        ###..............###
        ##....WWWWWW......##
        ......W....W......##
        ......W....W......##
        ##....WWWWWW......##
        ###..............###
        ####............####
        ####################`,
      objects: [
        { type: "chest", x: 8, y: 4, item: "notes:50", flag: "wood_burrow_deep", big: true },
        { type: "webster", x: 14, y: 3 }, { type: "webster", x: 5, y: 7 }, { type: "webster", x: 14, y: 7 },
        pot(16, 2, { item: "drums:5", id: "fuse" }), decor("crooked_grave", 4, 2, { text: "Here rests the acorn that got away. It did not get far." }),
      ],
      exits: { w: "crack" },
    },
  },
  spots: { start: ["nest", 9.5, 8, "up"] },
});
