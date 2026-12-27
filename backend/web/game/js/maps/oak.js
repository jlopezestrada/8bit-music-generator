// Hollow Oak, the first dungeon. It teaches how the game thinks: clear a room, push a block,
// use a crystal, find keys, and from its middle on, throw the Cymbal.
//
//   burrow                          the guardian
//   attic   ferry   cross   lanes   vault
//           webs    hub     roots   parlour
//           pantry  hub     shrooms plates
//                   gate
//
// The way through: gate, hub, pantry, webs (key), hub, shrooms, plates (key), parlour (Cymbal),
// roots (key), hub, cross, ferry (key), lanes, vault (clef key), cross, burrow.

import { defineRooms } from "../world/map.js";
import { teaTime, bedTime } from "../bosses/oak.js";

const DOWN = { ground: "floor2" };
const PLANKS = { ground: "bridge_h" };
const BRIDGE = { ground: "bridge_v" };
const PIT = { ground: "pit" };

/** Something that Tick says once, when Chip walks over a place. */
function hint(x, y, w, h, once, lines, more = {}) {
  return { type: "trigger", x, y, w, h, once: `oak_${once}`, run: function* (c) { for (const line of lines) yield* c.say("tick", line); }, ...more };
}

defineRooms({
  id: "oak",
  name: "Hollow Oak",
  theme: "oak",
  music: "oak",
  dungeon: true,
  dark: 0.34, // the light of lamps, and never so dark that something hides in it
  darkTint: [0.55, 0.34, 0.3],
  legend: {
    p: { type: "pot" },
    t: { type: "torch", lit: true },
    m: { type: "mumble" },
    w: { type: "webster" },
    o: { type: "sporeling" },
    h: { type: "thornback" },
    u: { type: "owlet" },
    a: { type: "decor", sprite: "oak_acorns", text: "Acorns. Each one has a small note on it: \"Mine.\"" },
    l: { type: "decor", sprite: "oak_lamp", light: { r: 54, strength: 0.9 } },
    e: { type: "decor", sprite: "oak_egg", text: "It wobbles. Somebody inside is humming out of tune." },
    q: { type: "decor", sprite: "statue_owl", text: "A wooden owl. It has heard everything, and will tell nobody." },
    r: { type: "colour_block", colour: "red", signal: "switch:x" },
    b: { type: "colour_block", colour: "blue", signal: "switch:x" },
    x: { type: "crystal", id: "x", toggle: true },
  },
  rooms: {
    // The first one says hello, and shows a piece of a heart that has to wait.
    gate: {
      at: [1, 4],
      name: "The Doormat",
      dark: 0.2,
      tiles: `
        ####################
        #.l....,$$,....M..M#
        #......,$$,........#
        #.*..m.,$$,..____..#
        #......,$$,..__1__.#
        #M.....,$$,.._____.#
        #MM....,$$,.m.___.*#
        #.M.s..,$$,......l.#
        #...*..,$$,...*..M.#
        #########..#########`,
      legend: {
        1: { type: "item", item: "heart_piece" },
        s: { type: "sign", text: ["HOLLOW OAK. Please wipe your paws.", "Below, with a claw: \"And be QUIET. Some of us sleep here. -G.\""] },
      },
      objects: [
        { type: "warp", x: 9, y: 9, w: 2, to: "world", spot: "door:oak" },
        hint(8, 6, 4, 2, "hello", ["It is warm in here. And something large is snoring, badly out of time.", "The door is shut. Shoo those mumbles out, and I bet that it opens."], { if: "!clear:oak:gate" }),
        hint(11, 3, 2, 3, "piece", ["A piece of a heart! And a hole around it. How rude.", "Remember it. We may find something with a longer reach than your arms."], { if: "!tool:cymbal" }),
      ],
      exits: { n: "shut" },
      logic: [{ when: "clear", do: [{ open: "n" }, { sound: "secret" }] }],
    },

    // The heart of the tree. Its upper half can only be left by jumping down, until the bridge grows.
    hub: {
      at: [1, 2],
      size: [1, 2],
      name: "Heartwood Hall",
      tiles: `
        ####################
        #*.l#1#..$$..#2#l.*#
        #...___..$$..___...#
        #...___..$$..___...#
        ....___..$$..___....
        ....___..$$..___....
        #........$$........#
        #..M.....$$.....M..#
        #LL###________###LL#
        #..###________###..#
        #...##_3____4_##...#
        #...##________##...#
        #.*..#________#..*.#
        #........$$........#
        .....,,,,$$,,,,.....
        .....,,,,$$,,,,.....
        #........$$........#
        #.l..5...$$...6..l.#
        #MM....m.$$.m.....M#
        #########..#########`,
      legend: {
        1: { type: "crystal", id: "left" },
        2: { type: "crystal", id: "right" },
        3: { type: "crystal", id: "heart" },
        4: { type: "pickup", kind: "note20" },
        5: { type: "sign", text: ["WEST: the pantry. UP: the bedroom. EAST: mushrooms, do not lick.", "If the bridge is gone, ring the crystal in the hole. (We lost the long stick.)"] },
        6: { type: "decor", sprite: "oak_strings", w: 26, text: function* (c) { c.sound("play_down", { pitch: 0.5 }); yield* c.say("Roots, tight like the strings of a bass. BOMMM. Something far above grumbles."); } },
      },
      objects: [
        hint(6, 6, 8, 1, "eyes", ["That door looks like a face with its mouth shut.", "It has crystals for eyes. A knock on each of them might open it."], { if: "tool:cymbal" }),
        hint(1, 6, 3, 1, "ledge", ["We are up in the gallery! Look at all those things that we cannot reach yet.", "Hop down from the edge over there. Going down is always easy."], { if: "!tool:cymbal" }),
      ],
      exits: { n: "shut", w: { kind: "shut", at: 4 }, e: { kind: "shut", at: 4 }, w2: { kind: "open", at: 14 }, e2: { kind: "key", at: 14 }, s: "shut" },
      logic: [
        { when: "switch:heart", do: [{ tiles: [[9, 8, 2, 5, BRIDGE]] }, { sound: "secret" }, { shake: 10 }] },
        { when: ["switch:left", "switch:right"], do: [{ open: "n" }, { sound: "secret" }] },
      ],
    },

    // Plates and blocks. A plate that is left alone comes up again.
    pantry: {
      at: [0, 3],
      name: "The Winter Pantry",
      tiles: `
        ####################
        #VVVVV........VVVVV#
        #a....aa....aa..a.a#
        #..,,,,,...........#
        #.,,,,,,,.....N.p...
        #.Sx,,,1,...........
        #.,,,,,,,.....N.p..#
        #...,,.......m.....#
        #ppp..m...s....2.aa#
        ####################`,
      legend: {
        x: { type: "plate", id: "x", ground: "floor2" },
        1: { type: "block", id: "crate", sprite: "oak_crate", ground: "floor2" },
        2: { type: "chest", item: "map" },
        s: { type: "sign", text: ["WINTER STOCK. 4000 acorns, 40 cookbooks, all of them about acorns.", "Somebody crossed out the 4000: 3999. 3998. 3997. It goes on for a while."] },
      },
      objects: [
        hint(2, 4, 3, 3, "plate", ["The door only stays open while something stands on that plate.", "I am too light. You are too busy. That box looks bored, though."], { if: "!door:oak:pantry-webs" }),
      ],
      exits: { e: "open", n: "shut" },
      logic: [{ when: "plate:x", do: { open: "n" }, else: { shut: "n" }, keep: false }],
    },

    // A nursery of spiders. What is behind the webs is for somebody with fire.
    webs: {
      at: [0, 2],
      name: "The Nursery",
      dark: 0.45,
      tiles: `
        ####################
        #.2.W.e....W.e...WW#
        #...W..........e..W#
        #WWWW....,,........#
        #e....w.,,,,..w.....
        #.......,,1,........
        #W....e..,,........#
        #WW...........e...W#
        #WWW.e...w......eWW#
        #########..#########`,
      legend: {
        1: { type: "chest", item: "key", id: "key", hidden: true, ground: "floor2" },
        2: { type: "chest", item: "notes:50" },
      },
      objects: [
        hint(8, 6, 4, 2, "webs", ["Cobwebs. Your fork just gets sticky in there.", "Fire would do it. We have no fire. We have me, and I do not burn."]),
      ],
      exits: { s: "open", e: "shut" },
      logic: [{ when: "clear", do: [{ show: "key" }, { open: "e" }, { sound: "secret" }] }],
    },

    // One crystal, two kinds of block: when some go down, the others come up.
    shrooms: {
      at: [2, 3],
      name: "The Sleepy Gallery",
      tiles: `
        ####################
        #M..*..r.M..*.b.lMM#
        #MM....r....o.b...M#
        #...,..r......b....#
        ..,,,..r,,,,,.b.,,..
        ..,,,..x,,,,,.b.,,..
        #...,..r......b....#
        #.*....r..o...b.1..#
        #MMl...rM...*Mb..*M#
        ####################`,
      legend: {
        1: { type: "chest", item: "compass", id: "compass", hidden: true },
      },
      objects: [
        hint(4, 3, 3, 4, "crystal", ["A crystal! Give it a good whack with the fork.", "Red down, blue up. Then the other way around. Like a very slow organ."]),
      ],
      exits: { w: "key", e: "open" },
      logic: [{ when: "clear", do: [{ show: "compass" }, { sound: "secret" }] }],
    },

    // Blocks fill holes and water, so two of them make a way across.
    plates: {
      at: [3, 3],
      name: "The Leaky Root",
      tiles: `
        ####################
        #MM.........~~..*.M#
        #.....h.....~~.....#
        #...*.......~~q...q#
        .,,,,,,,1,,,~~,,3,.#
        .,,,,,,,,,,,~~,,,,.#
        #....2......~~.....#
        #.*.......h.~~..*..#
        #MM...*.....~~.MMMM#
        ####################`,
      legend: {
        1: { type: "oak_box", id: "one", when: "!oak_steps", ground: "floor2" },
        2: { type: "oak_box", id: "two", when: "!oak_steps", sets: ["oak_steps"] },
        3: { type: "chest", item: "key", ground: "floor2" },
      },
      objects: [
        hint(9, 1, 3, 3, "water", ["You cannot swim. I have seen you in a bath.", "But a box does not mind to get wet. Two boxes make two steps."]),
      ],
      exits: { w: "open", n: "key" },
      // The steps stay, also when the player comes back much later.
      logic: [
        { when: ["sunk:one", "sunk:two"], do: [{ flag: "oak_steps" }, { sound: "secret" }] },
        { when: "?oak_steps", do: { tiles: [[12, 4, 2, 1, DOWN]] } },
      ],
    },

    // Webster Senior receives.
    parlour: {
      at: [3, 2],
      name: "The Parlour",
      tiles: `
        ####################
        #VVV....VV.VV...VVV#
        #..................#
        #...$$$$$$$$$$$$...#
        ....$$$$$$$$$$$$...#
        ....$$$$$$$$$$$$...#
        #...$$$$$$$$$$$$...#
        #...$$$$$$$$$$$$...#
        #l................l#
        #########..#########`,
      objects: [
        { type: "decor", x: 6, y: 0, sprite: "oak_portrait_a", text: "\"Great-Grandmother Webstrina. She knitted the fog.\"" },
        { type: "decor", x: 13, y: 0, sprite: "oak_portrait_b", text: "\"Uncle Silk. Never hung up in his life.\"" },
        { type: "webster_senior", x: 9.5, y: 4, when: "!boss:webster_senior", reward: [] },
        { type: "chest", x: 9.5, y: 5, big: true, item: "cymbal", id: "cymbal", hidden: true, flag: "oak_cymbal" },
        { type: "decor", x: 15, y: 7, sprite: "oak_tea", w: 24, when: "oak_cymbal", text: "The tea is still warm. One saucer is missing." },
        { type: "decor", x: 15, y: 5, sprite: "webster_senior_free", w: 34, h: 14, when: "oak_cymbal", text: teaTime },
      ],
      exits: { s: "key", w: "shut" },
      logic: [
        { when: "?boss:webster_senior", do: [{ show: "cymbal" }] },
        { when: "?tool:cymbal", do: [{ open: "w" }, { sound: "secret" }] },
      ],
    },

    // The first throws: a switch, something to bring back, and a switch that needs the right place.
    roots: {
      at: [2, 2],
      name: "The Long Gap",
      tiles: `
        ####################
        #*.l..________.l..*#
        #.....____1___.....#
        #.....________.....#
        ......________......
        ......________......
        #.....________.....#
        #.M...______2_...M.#
        #MM*..___3____..*MM#
        ####################`,
      legend: {
        1: { type: "crystal", id: "a" },
        2: { type: "item", item: "key" },
        3: { type: "crystal", id: "b" },
      },
      objects: [
        hint(14, 2, 5, 5, "throw", ["There is a crystal out there. Stand in line with it, and throw the Cymbal with {tool}.", "It always comes back. It is far better than you at that."]),
        hint(6, 4, 8, 2, "fetch", ["See the key down there? The Cymbal picks things up on its way.", "And you call ME useless."]),
      ],
      exits: { e: "shut", w: "shut" },
      logic: [
        { when: "switch:a", do: [{ tiles: [[6, 4, 8, 2, PLANKS]] }, { sound: "secret" }] },
        { when: "switch:b", do: [{ open: "w" }, { sound: "secret" }] },
      ],
    },

    // A calm place in front of the last door.
    cross: {
      at: [1, 1],
      name: "The Fork in the Root",
      tiles: `
        ####################
        #l.I.q...$$...q.I.l#
        #........$$........#
        #.I....*.$$.*....I.#
        ....,,,,,$$,,,,,....
        ....,,,,,$$,,,,,....
        #.I....*.$$.*....I.#
        #..1.....$$.....2..#
        #pp.*....$$....*.pp#
        #########..#########`,
      legend: {
        1: { type: "sign", text: ["LEFT: the ferry. RIGHT: thorns, sorry.", "UP: do not wake him. He gets the low notes from his father."] },
        2: { type: "decor", sprite: "oak_strings", w: 26, text: function* (c) { c.sound("play_a", { pitch: 0.5 }); yield* c.say("BOMMM. The snoring stops. You hold your breath. ... It goes on."); } },
      },
      objects: [
        { type: "snore", x: 9.5, y: 1, when: "!boss:grumbole" },
        hint(6, 2, 8, 2, "bossdoor", ["Hear that? Whoever snores like that has swallowed a Voice.", "The door wants a clef key. Let us look on both sides first."], { if: (world) => !world.state.dungeon.oak?.bossKey }),
      ],
      exits: { n: "boss", s: "shut", w: "open", e: "key" },
    },

    // A leaf-boat over a deep hole. The crystal below it needs a throw at the right moment.
    ferry: {
      at: [0, 1],
      name: "The Deep Drip",
      tiles: `
        ####################
        #*..____....____..*#
        #...____....____...#
        #...____________...#
        #...____________....
        #...____________....
        #...________1___...#
        #.3.____________.l.#
        #l..____2_______..M#
        ####################`,
      legend: {
        1: { type: "crystal", id: "go" },
        2: { type: "crystal", id: "up" },
        3: { type: "chest", item: "key" },
      },
      objects: [
        { type: "platform", x: 14, y: 4, size: 2, path: [[-10, 0]], speed: 0.8, wait: 60, signal: "switch:go" },
        { type: "owlet", x: 2, y: 2 },
        { type: "owlet", x: 10, y: 2 },
        hint(16, 3, 3, 4, "ferry", ["A leaf to ride on! It needs a ding to get going, like most of us."]),
      ],
      exits: { e: "open", n: "key" },
      logic: [
        { when: "switch:up", do: [{ tiles: [[4, 1, 4, 2, PLANKS]] }, { sound: "secret" }] },
      ],
    },

    // The harp of Grumbole's grandfather. It wants to be played from the longest root to the shortest.
    attic: {
      at: [0, 0],
      name: "Grandfather's Harp",
      tiles: `
        ####################
        #VV.W............VV#
        #..................#
        #...$$$$$$$$$$$$...#
        #...$$$$$$$$$$$$...#
        #...$$$$$$$$$$$$...#
        #...$$$$$$$$$$$$...#
        #.1..............2.#
        #ll..............ll#
        #########..#########`,
      legend: {
        1: { type: "sign", text: ["GRANDFATHER'S HARP. Tuned by hand, claw and nose.", "Play it from the longest root to the shortest. Then bow."] },
        2: { type: "decor", sprite: "chair", text: "A tiny chair with \"BEST GRANDSON\" cut into it, and one claw mark." },
      },
      objects: [
        { type: "root_string", x: 5, y: 4, length: 3, harp: "oak_harp" },
        { type: "root_string", x: 8, y: 4, length: 1, harp: "oak_harp" },
        { type: "root_string", x: 11, y: 4, length: 4, harp: "oak_harp", sets: ["oak_harp"] },
        { type: "root_string", x: 14, y: 4, length: 2, harp: "oak_harp" },
        { type: "chest", x: 9.5, y: 6, big: true, item: "charm_sword", id: "sword", hidden: true, flag: "oak_sword" },
      ],
      exits: { s: "key" },
      logic: [{ when: "?oak_harp", do: [{ show: "sword" }, { sound: "secret" }] }],
    },

    // Crystals that forget. Two of them have to ring at the same time.
    lanes: {
      at: [2, 1],
      name: "The Forgetful Bridge",
      tiles: `
        ####################
        #..l___....._2_..M.#
        #...___1....___....#
        #...___.....___..*.#
        ....___..h..___.....
        ....___.....___.....
        #...___...h.___..*.#
        #.*.___.....___....#
        #MM.___*...._3_.lMM#
        ####################`,
      legend: {
        1: { type: "crystal", id: "a", time: 260 },
        2: { type: "crystal", id: "b", time: 330 },
        3: { type: "crystal", id: "c", time: 330 },
      },
      objects: [
        hint(1, 3, 3, 4, "timer", ["Hear it tick? That crystal forgets. Ring it, and then run!"]),
      ],
      exits: { w: "key", e: "open" },
      logic: [
        { when: "switch:a", do: { tiles: [[4, 4, 3, 2, PLANKS]] }, else: { tiles: [[4, 4, 3, 2, PIT]] }, keep: false },
        { when: ["switch:b", "switch:c"], do: [{ tiles: [[12, 4, 3, 2, PLANKS]] }, { sound: "secret" }, { shake: 10 }] },
      ],
    },

    // One crystal that can be hit from three sides, and each side opens another.
    vault: {
      at: [3, 1],
      name: "The Acorn Vault",
      tiles: `
        ####################
        #*....r_____b...r..#
        #.....r__x__b...r..#
        #.....r_____b...rrr#
        ......r_____b......#
        ......r.....b......#
        #.....r.....b......#
        #M....r.....b.....M#
        #MM.l.r.....b..l.MM#
        ####################`,
      objects: [
        { type: "chest", x: 17.5, y: 1, big: true, item: "bosskey", id: "boss", flag: "oak_bosskey" },
        { type: "webster", x: 9, y: 6 },
        { type: "sporeling", x: 10, y: 8 },
        { type: "thornback", x: 15, y: 6 },
        { type: "sporeling", x: 14, y: 3 },
        hint(1, 3, 4, 4, "vault", ["That is the biggest chest that I have ever seen. Well, the only big one with a lock.", "One crystal, and blocks everywhere. Try to see it from more than one side."]),
      ],
      exits: { w: "open" },
    },

    // The bedroom of Grumbole, and the largest bass in the world.
    burrow: {
      at: [1, 0],
      name: "The Great Burrow",
      dark: 0.24,
      tiles: `
        ####################
        #l................l#
        #..................#
        #..................#
        #..................#
        #..................#
        #..................#
        #..................#
        #l................l#
        #########..#########`,
      objects: [
        { type: "grumbole", x: 9.5, y: 2, when: "!boss:grumbole", reward: ["heart_full", "voice_bass"], exit: { to: "world", spot: "door:oak" } },
        { type: "beam", x: 12.5, y: 6, when: "boss:grumbole", to: "world", spot: "door:oak" },
        { type: "decor", x: 9.5, y: 4, sprite: "grumbole_free", w: 48, h: 20, when: "boss:grumbole", text: bedTime },
        // His strings are his own while he is there. Later everybody can play them.
        ...[0, 1, 2, 3, 4, 5].map((n) => ({ type: "bass_string", x: 2 + n * 3, y: 4.5, n, when: "boss:grumbole" })),
      ],
      exits: { s: "boss" },
    },
  },
  spots: { start: ["gate", 9.5, 7, "up"] },
});
