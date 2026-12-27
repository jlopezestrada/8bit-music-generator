// The bell tower of Prelude, where Chip lives and the story starts: the hall at its foot, the room of the
// clock, Chip's room, and the great bell under the roof. What happens here is in story/main.js.

import { defineRooms } from "../world/map.js";
import { VOICES } from "../core/state.js";
import { setFlag } from "../world/progress.js";
import { TALKS } from "../story/talks.js";
import { drawBelfry } from "../entity/things-story.js";

const decor = (sprite, x, y, more = {}) => ({ type: "decor", sprite, x, y, ...more });
const flat = (sprite, x, y, more = {}) => decor(sprite, x, y, { layer: "floor", solid: false, ...more });
const wall = (sprite, x, y, more = {}) => decor(sprite, x, y, { solid: false, ...more });
const lamp = (x, y, r = 46) => decor("oak_lamp", x, y, { solid: false, light: { r, strength: 0.8 } });

/** The part of the story that the tower is in: "festival", "quiet" or "after". */
const part = ({ flags }) => (flags.awake ? "after" : flags.story_quiet ? "quiet" : "festival");

/** How dark each room is on the night of the festival. */
const NIGHT = { belfry: 0.12, loft: 0.46, clock: 0.42, hall: 0.3 };
// The light changes slowly from one room to the next. The options of a map only have what does not
// change, so these two look here.
let now = null; // the saved game that is in the tower
let dark = 0;

function goal(world) {
  const time = part(world.state);
  if (time === "festival") return NIGHT[world.room?.id] ?? 0.3;
  return time === "after" && world.state.sky !== "day" ? 0.25 : 0;
}

/** Say other things in each part of the story. */
const by = (festival, quiet, after) => (c) => TALKS.story_look(c, { festival, quiet, after }[part(c.state)]);

defineRooms({
  id: "bell_tower",
  name: "The bell tower",
  theme: "house",
  weather: "dust",
  get dark() { return dark; },
  darkTint: [0.3, 0.28, 0.52],
  get music() {
    const time = now ? part(now) : "after";
    if (time !== "quiet") return time === "festival" ? "festival" : "house";
    return now.flags.story_tick ? "sad" : null;
  },

  onLoad(world) {
    now = world.state;
    dark = -1;
  },

  onEnter(world, room) {
    const { flags } = world.state;
    if (dark < 0) dark = goal(world);
    if (room.id === "clock") setFlag(world, "story_loft");
    if (flags.awake) return;
    // The night is still full of music, whatever the saved game has.
    world.audio.voices(flags.story_quiet ? world.state.voices : VOICES);
    if (flags.story_quiet && !world.all("story_hush").length) world.spawn("story_hush", 0, 0, { r: 46 });
  },

  drawFloor(world, screen) {
    const to = goal(world);
    dark += Math.max(-0.02, Math.min(0.02, to - dark));
    if (world.camera.y > 100) return;
    const time = part(world.state);
    const look = time !== "after" ? time : world.state.sky === "day" ? "day" : "night";
    drawBelfry(screen, { time: world.age, now: world.beat.count + world.beat.phase, voices: time === "festival" ? VOICES : world.state.voices, look });
  },

  legend: {
    s: { ground: "void" }, // the air around the belfry, where the land is painted
    p: { type: "pot", ground: "stairs", when: "!story_loft" },
  },

  rooms: {
    belfry: {
      at: [0, 0],
      name: "Under the roof",
      tiles: `
        ssssssssssssssssssss
        ssssssssssssssssssss
        ssssssssssssssssssss
        ssssssssssssssssssss
        ssssssssssssssssssss
        #..................#
        #..................#
        #..................#
        #........//........#
        ####################`,
      exits: { s: "open" },
      objects: [
        { type: "story_bell", id: "bell", talk: "story_bell", x: 6, y: 6.4, needs: ["story_view"], sets: ["story_quiet", "story_tick"] },
        { type: "trigger", x: 8, y: 7, w: 4, h: 2, run: "story_early", if: "!story_task" },
        { type: "trigger", x: 8, y: 7, w: 4, h: 1, run: "story_view", once: "story_view", if: "story_task", needs: ["story_task"], sets: ["story_view"] },
        { type: "trigger", x: 1, y: 5, w: 18, h: 4, run: "story_wake", if: ["story_quiet", "!story_tick"] },
        { type: "sign", x: 15, y: 5, text: "For the bell ringer: Do not lick the bell in winter. (It was you, Chip.)" },
        lamp(2, 5, 40), lamp(17, 5, 40),
        decor("meadow_basket", 16, 7, { text: by("A blanket and a flask. Granny thinks of everything, but not of coffee.", "The tea in the flask is still warm. Two weeks later.", "An empty flask. You are not sorry.") }),
      ],
    },

    loft: {
      at: [0, 1],
      name: "Chip's room",
      tiles: `
        ####################
        ###......//......###
        ###..............###
        ###..............###
        ###..............###
        ###..............###
        ###..............###
        ###..............###
        #########pp#########
        ####################`,
      exits: { n: "open", s: "open" },
      objects: [
        decor("bed_red", 4, 3, { id: "bed", h: 20, sort: -14, text: (c) => TALKS.story_bed(c) }),
        decor("story_window", 4.6, 1.1, { solid: false, h: 14, w: 22, frame: "night", when: "!story_quiet", light: { r: 44, strength: 0.7 }, text: (c) => TALKS.story_window(c) }),
        decor("story_window", 4.6, 1.1, { solid: false, h: 14, w: 22, frame: "quiet", when: ["story_quiet", "!awake"], text: (c) => TALKS.story_window(c) }),
        decor("story_window", 4.6, 1.1, { solid: false, h: 14, w: 22, frame: "day", when: "awake", text: (c) => TALKS.story_window(c) }),
        decor("bookshelf", 12, 2, { frame: "a", text: by("One Hundred Ways to Wake Up. You fell asleep at way number three.", "Even the books are quiet. More than usual.", "One Hundred Ways to Wake Up. You could write number one hundred and one.") }),
        decor("bookshelf", 13, 2, { frame: "b", text: by("Bells for Beginners. The page about ropes has a nut in it.", "Bells for Beginners. There is no page about this.", "Bells for Beginners. You are on page nine now. That is a lot.") }),
        wall("painting_b", 15, 1.3, { text: "You and Granny Viola, on the day when you rang the bell alone. You are the blur." }),
        flat("rug_blue", 9.5, 5),
        decor("table_round", 13, 5, { w: 22, text: by("A plate with crumbs. The rest of the cake is asleep in you.", "A crumb hangs over the plate. It has been falling for two weeks.", "Crumbs. They are quite old crumbs now.") }),
        decor("chair", 14.6, 5, { frame: "left", w: 10, solid: false }),
        decor("plant", 16, 7), decor("plant", 3, 7),
        { type: "story_rope", x: 15.5, y: 3.4, long: 70 },
        lamp(7, 2, 56),
        { type: "sign", x: 12, y: 7, text: by("Somebody wrote: NO MORNINGS BEYOND THIS POINT. It is your writing.", "NO MORNINGS BEYOND THIS POINT. It worked a bit too well.", "NO MORNINGS BEYOND THIS POINT. Somebody wrote below it: Ha! (Granny)") },
        { type: "pot", x: 4, y: 7, drop: "rich" },
        { type: "trigger", x: 8, y: 6, w: 4, h: 2, run: "story_pots", once: "story_pots", if: ["story_intro", "!story_loft"] },
        { type: "story_scene", x: 4, y: 3, run: "story_intro", when: "!story_intro" },
      ],
    },

    clock: {
      at: [0, 2],
      name: "The clock",
      tiles: `
        ####################
        ###......//......###
        ###..............###
        ###..............###
        #########..#########
        #########..#########
        #########..#########
        ###..............###
        ###......//......###
        ####################`,
      exits: { n: "open", s: "open" },
      objects: [
        { type: "story_pendulum", x: 9.5, y: 5 },
        ...[[5, 5.6, "gear_big"], [14.4, 5.6, "gear_big"], [7, 5.9, "gear_small"], [12.4, 5.9, "gear_small"]].map(([x, y, sprite], i) => ({ type: "story_gear", x, y, sprite, way: i % 2 ? -1 : 1 })),
        { type: "sign", x: 7, y: 2, text: by("The pendulum has right of way. Signed: the pendulum.", "The pendulum has right of way. It is not using it.", "The pendulum has right of way. Signed: the pendulum.") },
        { type: "trigger", x: 8, y: 3, w: 4, h: 1, run: "story_roll", once: "story_roll", if: "!story_quiet" },
        { type: "trigger", x: 8, y: 3, w: 4, h: 1, run: "story_stopped", once: "story_stopped", if: ["story_quiet", "!awake"] },
        { type: "story_rope", x: 15.5, y: 2.6, long: 62 },
        { type: "pot", x: 3, y: 3 }, { type: "pot", x: 4, y: 3, drop: "rich" },
        { type: "pot", x: 16, y: 8, drop: "rich" }, { type: "pot", x: 15, y: 8 }, { type: "pot", x: 3, y: 8 },
        lamp(12.6, 2, 52), lamp(6, 7, 52),
        decor("oak_crate", 14, 2, { text: "Spare cogs. The label says: For when it goes tock, tock." }),
        decor("chair", 4.4, 7.2, { frame: "right", w: 10, solid: false }),
      ],
    },

    hall: {
      at: [0, 3],
      name: "The hall",
      tiles: `
        ####################
        ###......//......###
        ###..............###
        ###..............###
        ###..............###
        ###..............###
        ###..............###
        ###..............###
        ###..............###
        #########..#########`,
      exits: { n: "open" },
      onTick: (world) => TALKS.story_watch(world),
      objects: [
        { type: "warp", x: 9, y: 9, w: 2, to: "world", spot: "door:bell_tower", open: "awake", text: "Not without a word to Granny. She would find out. She always does." },
        { type: "story_person", id: "viola", who: "viola", talk: "story_viola", x: 6, y: 4, when: "!story_quiet", sets: ["story_task"] },
        { type: "story_person", id: "viola", who: "viola", talk: "story_viola", x: 11, y: 4, dir: "left", when: ["story_quiet", "!awake"], cold: true, solid: true },
        { type: "trigger", x: 3, y: 1, w: 14, h: 3, run: "story_fork", if: ["story_tick", "!story_fork"], needs: ["story_tick"], gives: ["fork"], sets: ["story_fork", "awake"] },
        { type: "trigger", x: 3, y: 1, w: 14, h: 8, run: "story_fight", if: ["story_fork", "!awake"] },
        decor("stove", 4, 2, { anim: "lit", light: { r: 52, strength: 0.85 }, text: by("So there {y}was{/} soup.", "The bubbles in the soup have stopped halfway up.", "The soup has outlived the Great Quiet. It is mostly spoon now.") }),
        decor("cauldron", 5, 2, { text: by("Soup, for after the bell. It smells of chestnuts and patience.", "You could cut this soup and wear it.", "Soup, for after the bell. It smells of chestnuts and patience.") }),
        wall("painting_c", 7.4, 1.3, { text: "The bell ringers of Prelude, two hundred years of them. All of them have large ears." }),
        decor("table_round", 12.4, 4, { frame: "cloth", w: 22, text: by("Two cups of tea. One has a nut in it. That one is yours.", "Two cups of tea. The steam stands still over them.", "Two cups of tea. Cold, but together.") }),
        decor("icon_fork", 12.4, 4, { id: "fork", solid: false, dy: -9, sort: 14, when: "!story_fork" }),
        decor("chair", 13.9, 4, { frame: "left", w: 10, solid: false }),
        { type: "story_rope", x: 15, y: 3.4, long: 38, cut: true },
        decor("story_coil", 15, 4, { w: 18, text: by("The rope of the great bell. It snapped today. It has never liked Tuesdays.", "The rope of the great bell. For once, it is not the problem.", "Granny has started to knit a new rope. In purple.") }),
        flat("rug", 9.5, 6),
        decor("oak_crate", 3, 7, { text: "Candles, flags, and one hat for a very small elephant. Festival things." }),
        decor("meadow_basket", 4, 7.6, { text: "Buns for the ringers. You count them. Granny counts them too." }),
        decor("plant", 16, 7), decor("bench", 14.5, 7.4, { w: 28, text: "The waiting bench. You know every one of its splinters by name." }),
        lamp(8, 2, 46), lamp(12, 2, 46),
      ],
    },
  },

  spots: {
    start: ["loft", 4, 3, "down"],
    bell: ["belfry", 8, 7, "down"],
    hall: ["hall", 9, 4, "right"],
    door: ["hall", 9, 8, "up"],
  },
});
