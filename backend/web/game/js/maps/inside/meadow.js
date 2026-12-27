// The houses, the shop and the caves of Prelude Meadows.

import { defineRooms } from "../../world/map.js";
import "../../entity/things-meadow.js";

/** The way out in the south wall, two tiles wide. */
const out = (id) => ({ type: "warp", to: "world", spot: `door:${id}`, w: 2 });
const decor = (sprite, x, y, more = {}) => ({ type: "decor", sprite, x, y, ...more });
/** Something flat on the floor, such as a rug. */
const flat = (sprite, x, y, more = {}) => decor(sprite, x, y, { layer: "floor", solid: false, ...more });
/** Something on the wall. */
const wall = (sprite, x, y, more = {}) => decor(sprite, x, y, { solid: false, ...more });

const SMALL = `
  ####################
  ####################
  ###..............###
  ###..............###
  ###..............###
  ###..............###
  ###..............###
  ###..............###
  ###..............###
  #########o.#########`;

const LARGE = `
  ####################
  #..................#
  #..................#
  #..................#
  #..................#
  #..................#
  #..................#
  #..................#
  #..................#
  #########o.#########`;

defineRooms({
  id: "meadow_viola", name: "Granny Viola's house", theme: "house", music: "house",
  legend: { o: out("meadow_viola") },
  rooms: {
    room: {
      at: [0, 0],
      tiles: SMALL,
      objects: [
        decor("bed", 4, 4, { h: 22, text: "Granny's bed. It is made so well that it looks offended." }),
        decor("bookshelf", 6, 3, { frame: "a", text: "Bells of the North. Bells of the South. Bells, a Love Story." }),
        decor("bookshelf", 7, 3, { frame: "b", text: "A book lies open: A bell never lies. It can only be hit at the wrong time." }),
        wall("painting_a", 9, 2, { text: "Young Viola on a tower, with a hammer larger than herself." }),
        decor("stove", 10, 3, { anim: "lit", light: { r: 40, strength: 0.6 }, text: "Soup. It has been simmering since the Quiet came. It is very thick now." }),
        decor("piano", 13.5, 3, { w: 30, text: "You press a key. Nothing. You say plonk to yourself." }),
        decor("plant", 16, 3), decor("plant", 3, 7),
        flat("rug", 9.5, 6),
        decor("table_round", 13, 6, { frame: "cloth", w: 22, text: "Two cups. She always puts out the second one for you." }),
        decor("chair", 11.6, 6, { frame: "right", w: 10, solid: false }), decor("chair", 14.6, 6, { frame: "left", w: 10, solid: false }),
        decor("meadow_yarn", 5, 7, { w: 12, h: 8, text: "A very long scarf. It has your name in it, over and over." }),
        { type: "pot", x: 16, y: 8, drop: "heart" }, { type: "pot", x: 15, y: 8, drop: "note1" },
        {
          type: "townie", who: "viola", talk: "meadow_viola", x: 8, y: 5, wakes: "awake", dances: false,
          needs: ["clapper_do", "clapper_mi", "clapper_sol"], gives: ["charm_heart"], sets: ["viola_paid"],
        },
      ],
    },
  },
  spots: { start: ["room", 9.5, 8, "up"] },
});

defineRooms({
  id: "meadow_mayor", name: "The mayor's house", theme: "house", music: "house",
  legend: { o: out("meadow_mayor") },
  rooms: {
    hall: {
      at: [0, 0],
      tiles: LARGE,
      objects: [
        wall("painting_a", 3, 1, { text: "The first mayor, who found this valley by falling into it." }),
        wall("painting_b", 6, 1, { text: "Maestro Fermata, on his visit twenty years ago. He is almost smiling." }),
        wall("painting_c", 13, 1, { text: "The Grand Song over Cadence. The painter has written: Worth the neck ache." }),
        decor("bookshelf", 1, 2, { frame: "a", text: "Speeches, volume 1 to 40. The dust on them is from this century." }),
        decor("bookshelf", 2, 2, { frame: "c" }), decor("bookshelf", 17, 2, { frame: "b" }),
        decor("bookshelf", 18, 2, { frame: "a", text: "Complaints. One from the capital: your frog is louder than our tower." }),
        decor("organ", 9.5, 2, { w: 46, h: 14, text: "The village organ. The mayor only knows one song, and it has his name in it." }),
        flat("rug_blue", 9.5, 5), flat("rug_blue", 7.5, 5), flat("rug_blue", 11.5, 5),
        decor("counter", 4, 5, { frame: "h_l", w: 16 }), decor("counter", 5, 5, { frame: "h", w: 16, text: "A speech: Dear citizens. Do not panic. Page 2: Please panic quietly." }), decor("counter", 6, 5, { frame: "h_r", w: 16 }),
        decor("chair", 5, 4, { frame: "down", solid: false }),
        decor("statue_owl", 1, 7, { text: "An owl of stone. It has the best opinions in the house." }), decor("statue_owl", 18, 7),
        decor("plant", 1, 4), decor("plant", 18, 4), decor("plant", 8, 8), decor("plant", 11, 8),
        decor("table_round", 15, 6, { frame: "cloth", w: 22, text: "Biscuits in the shape of notes. Somebody has eaten all the high ones." }),
        { type: "chest", x: 17, y: 4, item: "notes:20" },
        { type: "townie", who: "villager_a", talk: "meadow_clerk", x: 5, y: 4, wakes: "awake", dances: false, reach: 2 },
        { type: "townie", who: "kid_a", talk: "meadow_mayor_kid", x: 13, y: 7, sleeps: true, strolls: 2 },
      ],
    },
  },
  spots: { start: ["hall", 9.5, 8, "up"] },
});

defineRooms({
  id: "meadow_shop", name: "Fiddle's odds and ends", theme: "shop", music: "shop",
  legend: { o: out("meadow_shop") },
  rooms: {
    shop: {
      at: [0, 0],
      tiles: `
        ####################
        ####################
        ###VV..........VV###
        ###..............###
        ###..............###
        ###..............###
        ###..............###
        ###..............###
        ###..............###
        #########o.#########`,
      objects: [
        ...[6, 7, 8, 9, 10, 11, 12, 13].map((x, i) => decor("counter", x, 4, { frame: i === 0 ? "h_l" : i === 7 ? "h_r" : "h", w: 16 })),
        { type: "townie", who: "fiddle", talk: "meadow_fiddle", x: 9, y: 3, reach: 2, wakes: "awake", dances: false },
        wall("painting_b", 6, 2, { text: "Not for sale. Well. Everything is for sale. But it would hurt." }),
        decor("harp_big", 11, 3, { w: 20, text: "A harp without strings. Half price, says the label. Then: a quarter. Then: please." }),
        decor("urn", 13, 3), decor("bookshelf", 5, 3, { frame: "c" }),
        flat("rug_green", 9.5, 6),
        { type: "pot", x: 3, y: 4, drop: "note1" }, { type: "pot", x: 3, y: 5, drop: "note1" }, { type: "pot", x: 4, y: 4, drop: "heart" },
        decor("gear_big", 16, 4, { w: 24, h: 14, text: "A gear from the great mill in the Highlands. It fell off a cart. The cart was slow." }),
        decor("cage", 16, 7, { frame: "open", text: "An empty cage. Genuine invisible parrot, 80 notes." }),
        decor("meadow_gramophone", 3, 8, { text: "It plays any record. Fiddle has one record, and it is a plate." }),
        { type: "townie", who: "villager_c", talk: "meadow_customer", x: 13, y: 7, strolls: 1 },
      ],
    },
  },
  spots: { start: ["shop", 9.5, 8, "up"] },
});

defineRooms({
  id: "meadow_farm", name: "The farmhouse", theme: "house", music: "house",
  legend: { o: out("meadow_farm") },
  rooms: {
    room: {
      at: [0, 0],
      tiles: SMALL,
      objects: [
        decor("stove", 4, 3, { anim: "lit", light: { r: 40, strength: 0.6 } }), decor("counter", 5, 3, { frame: "h_l", w: 16 }), decor("counter", 6, 3, { frame: "h_r", w: 16, text: "Turnip soup, turnip bread, turnip cake. The turnips had a very good year." }),
        wall("painting_c", 8, 2, { text: "The farm at sunrise. The rooster is painted out. He knows why." }),
        decor("bed_red", 14, 4, { h: 22 }), decor("bed", 16, 4, { h: 22 }),
        flat("rug_green", 9.5, 5),
        decor("table_round", 6, 6, { w: 22 }), decor("chair", 4.6, 6, { frame: "right", w: 10, solid: false }), decor("chair", 7.4, 6, { frame: "left", w: 10, solid: false }),
        decor("meadow_basket", 11, 3, { w: 12, h: 8 }), decor("meadow_basket", 12, 3, { w: 12, h: 8 }),
        decor("ladder", 3, 5, { solid: false, text: "It leads to the attic. The attic is full of last year's scarecrows. No, thank you." }),
        { type: "pot", x: 3, y: 8, drop: "note1" }, { type: "pot", x: 4, y: 8, drop: "note5" }, { type: "pot", x: 16, y: 8, drop: "heart" },
        { type: "townie", who: "villager_e", talk: "meadow_farmer_wife", x: 9, y: 4 },
        { type: "townie", who: "kid_b", talk: "meadow_farm_kid", x: 13, y: 7, strolls: 2 },
      ],
    },
  },
  spots: { start: ["room", 9.5, 8, "up"] },
});

defineRooms({
  id: "meadow_cottage", name: "Poppy's house", theme: "house", music: "house",
  legend: { o: out("meadow_cottage") },
  rooms: {
    room: {
      at: [0, 0],
      tiles: SMALL,
      objects: [
        decor("bed_red", 15, 4, { h: 22, text: "Poppy's bed. There is a wooden sword under the pillow, and a real one in a drawing." }),
        wall("painting_a", 13, 2, { text: "HERO, by Poppy. A rabbit with a spoon stands on a dragon. The dragon says sorry." }),
        wall("painting_b", 11, 2, { text: "HERO 2, by Poppy. A squirrel holds the spoon while the rabbit does the work." }),
        wall("painting_c", 5, 2, { text: "Family portrait: one hedgehog, one rabbit, many plasters." }),
        decor("stove", 7, 3, { anim: "unlit" }), decor("counter", 8, 3, { frame: "h", w: 16, text: "Every spoon is missing." }),
        decor("bookshelf", 3, 3, { frame: "b", text: "Letters, tied with yarn. They all smell of honey." }),
        flat("rug", 9.5, 6), decor("table_round", 5, 6, { w: 22 }), decor("chair", 6.4, 6, { frame: "left", w: 10, solid: false }),
        decor("harp_big", 16, 7, { w: 20 }), decor("plant", 3, 8),
        { type: "pot", x: 11, y: 3, drop: "note1" }, { type: "pot", x: 12, y: 8, drop: "heart" },
        { type: "townie", who: "villager_f", talk: "meadow_uncle", x: 8, y: 5 },
      ],
    },
  },
  spots: { start: ["room", 9.5, 8, "up"] },
});

defineRooms({
  id: "meadow_house", name: "The house of nine mice", theme: "house", music: "house",
  legend: { o: out("meadow_house") },
  rooms: {
    room: {
      at: [0, 0],
      tiles: SMALL,
      objects: [
        ...[4, 6, 8, 11, 13, 15].map((x, i) => decor(i % 2 ? "bed_red" : "bed", x, 4, { h: 22, text: i % 2 ? "Somebody small snores in three four time." : "Somebody small snores one beat later." })),
        flat("rug_blue", 9.5, 7), flat("rug_blue", 7.5, 7), flat("rug_blue", 11.5, 7),
        decor("piano", 3.6, 7, { w: 30, text: "Nine pairs of tiny marks on the keys. They play it by running." }),
        wall("painting_c", 9.5, 2, { text: "Nine mice and a cheese. The cheese is the best painted." }),
        decor("plant", 16, 8),
        { type: "townie", who: "villager_a", talk: "meadow_mother", x: 14, y: 7 },
      ],
    },
  },
  spots: { start: ["room", 9.5, 8, "up"] },
});

defineRooms({
  id: "meadow_barn", name: "The barn", theme: "house", music: "house",
  legend: {
    o: out("meadow_barn"), h: { type: "decor", sprite: "meadow_bale", w: 16, h: 14 }, b: { type: "block", sprite: "meadow_bale" },
    a: { type: "plate", id: "a", heavy: true }, c: { type: "plate", id: "b", heavy: true }, p: { type: "pot", drop: "note1" },
  },
  rooms: {
    barn: {
      at: [0, 0],
      tiles: `
        ####################
        #hh.............ahh#
        #h......h.........h#
        #.......h..........#
        #..b....h....b.....#
        #.......hhh....hhhh#
        #......h...........#
        #.....h....b.......#
        #c....h...........p#
        #########o.#########`,
      objects: [
        { type: "chest", x: 4, y: 2, item: "notes:20" },
        { type: "chest", x: 16, y: 7, item: "notes:50", id: "barn_chest", hidden: true },
        { type: "sign", x: 12, y: 7, text: "Bales on the plates, please. The floor squeaks if they are not. The hens hate it." },
        { type: "meadow_animal", x: 14, y: 6, sprite: "meadow_hen", roam: 2, shy: 24 }, { type: "meadow_animal", x: 5, y: 6, sprite: "meadow_hen", roam: 1, shy: 24 },
        decor("ladder", 10, 1, { solid: false }),
      ],
      logic: [{ when: ["plate:a", "plate:b"], do: [{ show: "barn_chest" }, { sound: "secret" }] }],
    },
  },
  spots: { start: ["barn", 9.5, 8, "up"] },
});

defineRooms({
  id: "meadow_burrow", name: "The old burrow", theme: "cave", music: "cave", dark: 0.35,
  legend: {
    o: out("meadow_burrow"), m: { type: "mumble" }, f: { type: "muffle" }, p: { type: "pot" }, t: { type: "torch", lit: true }, s: { type: "restling" },
  },
  rooms: {
    hall: {
      at: [0, 1],
      tiles: `
        ####################
        #t................t#
        #...m....m.....m...#
        #......,,,,,,......#
        #......,~~~~,......#
        #..p...,~~~~,...p..#
        #......,,,,,,......#
        #M................M#
        #MM....p......p...M#
        #########o.#########`,
      exits: { n: "shut", e: "crack" },
      logic: [{ when: "clear", do: { open: "n" } }],
    },
    den: {
      at: [0, 0],
      tiles: `
        ####################
        #M......~~~~......M#
        #..t....-~~-....t..#
        #.......----.......#
        #..####..I...####..#
        #..#x.........y.#..#
        #..##..........##..#
        #......p.b..p......#
        #...,..........,...#
        ####################`,
      legend: { x: { type: "plate", id: "x" }, y: { type: "plate", id: "y" }, b: { type: "block" } },
      exits: { s: "open" },
      objects: [
        { type: "chest", x: 15, y: 8, item: "potion_red", id: "den_chest", hidden: true },
        { type: "sign", x: 6, y: 3, text: "Dear guest: both plates, please, and at once. If you are alone, bring a stone." },
      ],
      logic: [{ when: ["plate:x", "plate:y"], do: [{ show: "den_chest" }, { sound: "secret" }] }],
    },
    pantry: {
      at: [1, 1],
      tiles: `
        ####################
        #pp..............pp#
        #p......s..s......p#
        #..................#
        #........M.........#
        #..................#
        #........M.........#
        #p......s..s......p#
        #pp..............pp#
        ####################`,
      exits: { w: "crack" },
      objects: [{ type: "chest", x: 17, y: 4, item: "notes:50" }, { type: "chest", x: 17, y: 5, item: "drums:5" }],
    },
  },
  spots: { start: ["hall", 9.5, 8, "up"] },
});

defineRooms({
  id: "meadow_falls", name: "Behind the Silver Fall", theme: "cave", music: "cave", dark: 0.3,
  legend: { o: { type: "warp", to: "world", spot: "door:meadow_falls", w: 2 } },
  rooms: {
    grotto: {
      at: [0, 0],
      tiles: `
        ####################
        #M....~~~~~~~~~~..M#
        #.....~~~~~~~~~~...#
        #.....~~~~~~..~~...#
        #..M..~~~~~~..~~...#
        #.....~~~~~~~~~~..##
        #......--~~~~--...##
        #M..........M......#
        ##................##
        #########o.#########`,
      objects: [
        { type: "cricket", x: 2, y: 2, n: 2 },
        { type: "crystal", x: 13, y: 4, id: "falls", flag: "falls_bridge" }, { type: "chest", x: 12, y: 3, item: "notes:50" },
        decor("meadow_fall", 9.4, 1, { solid: false, sort: -20 }),
        { type: "sign", x: 5, y: 7, text: "Somebody has scratched into the stone: My arm is too short for the light on the water." },
        { type: "torch", x: 1, y: 6, lit: true }, { type: "torch", x: 18, y: 7, lit: true },
        { type: "pot", x: 17, y: 7, drop: "heart" },
      ],
    },
  },
  changes: [{ when: "falls_bridge", room: "grotto", x: 12, y: 5, w: 2, h: 2, tile: { ground: "shallow" }, sound: "water_level" }],
  spots: { start: ["grotto", 9.5, 8, "up"] },
});

defineRooms({
  id: "meadow_mill", name: "The mill without wings", theme: "house", music: "cave", dark: 0.25,
  legend: { o: out("meadow_mill"), s: { type: "restling" }, p: { type: "pot", drop: "note1" } },
  rooms: {
    ground: {
      at: [0, 1],
      tiles: `
        ####################
        ####::........:::###
        ###:::::....::::p###
        ###::::......::::###
        ###::..........::###
        ###:............:###
        ###.............p###
        ###:............p###
        ####::.........:####
        #########o.#########`,
      exits: { n: { kind: "open", at: 11 } },
      objects: [
        decor("gear_big", 5, 5, { w: 26, h: 14, text: "It has not turned for years. You give it a push. It gives you a splinter." }),
        decor("gear_small", 7, 6, { w: 12, h: 10 }), decor("campfire", 13, 4, { anim: "lit", light: { r: 60, strength: 0.9 } }),
        { type: "townie", who: "nomad", talk: "meadow_nomad", x: 14, y: 5, wakes: "awake", dances: false, dir: "left" },
        flat("rug", 12, 7),
      ],
    },
    loft: {
      at: [0, 0],
      tiles: `
        ####################
        #####..........#####
        ####............####
        ####..s......s..####
        ####............####
        ####............####
        ####p..........p####
        ####pp........pp####
        #####..........#####
        ####################`,
      exits: { s: { kind: "open", at: 11 } },
      objects: [
        { type: "chest", x: 9, y: 2, item: "notes:50", id: "loft_chest", hidden: true },
        decor("bookshelf", 5, 2, { frame: "c", text: ["The miller's book. The wind comes from the west, and it hums a tune.", "Last page: One day the sand will want the rest of us too."] }),
        decor("harp_big", 14, 2, { w: 20, text: "Strings of dried grass. When the wind blows, it plays the desert." }),
        decor("bed", 5, 5, { h: 22, text: "Sand between the sheets. Quite a lot of it." }),
      ],
      logic: [{ when: "clear", do: [{ show: "loft_chest" }, { sound: "secret" }] }],
    },
  },
  spots: { start: ["ground", 9.5, 8, "up"] },
});
