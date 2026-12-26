// Large things of the maps, such as houses. A map places them with
// { type: "prop", prop: "house_a", x, y }, where x and y are the left top tile of the ground
// that they stand on.

/**
 * w and h are the tiles of that ground. solid has a row of text for each row of tiles:
 * "#" cannot be walked on and "." can. "D" is a door: it can be walked on, and maps put a
 * way in there. All solid if it is missing. sprite is the picture, by default that with the same
 * name. The middle of its bottom edge goes on the middle of the bottom edge of the ground.
 *
 * Some have more, for the code that draws them. All of it is in pixels from the left top
 * corner of the picture, and optional:
 *   anim: the animation of its sprite that it always plays.
 *   sails: [x, y], where the middle of the sprite "windmill_sails" goes, over the picture.
 *   smoke: [x, y], the top of a chimney.
 *   lights: [[x, y, radius]], the lamps and windows that shine when it is dark. A sprite
 *     that has a frame called "night" shows its lit windows with it.
 */
export const PROPS = {
  // Prelude and its farms
  house_a: { w: 5, h: 3, solid: ["#####", "#####", "##D##"], smoke: [63, 0], lights: [[18, 66, 26], [62, 66, 26], [40, 38, 18]] },
  house_b: { w: 4, h: 3, solid: ["####", "####", "#D##"], smoke: [12, 8], lights: [[47, 65, 26], [33, 40, 18]] },
  house_c: { w: 5, h: 3, solid: ["#####", "#####", "##D##"], smoke: [65, 4], lights: [[18, 61, 26], [65, 61, 26]] },
  viola_house: { w: 5, h: 3, solid: ["#####", "#####", "##D##"], smoke: [15, 28], lights: [[18, 86, 26], [63, 86, 26]] },
  belltower: { w: 3, h: 2, solid: ["###", "#D#"], lights: [[29, 80, 20]] },
  shop_fiddle: { w: 5, h: 3, solid: ["#####", "#####", "###D#"], lights: [[27, 66, 34]] },
  mayor_house: {
    w: 7, h: 3, solid: ["#######", "#######", "###D###"], smoke: [17, 6],
    lights: [[23, 88, 26], [93, 88, 26], [23, 64, 22], [93, 64, 22], [58, 66, 30]],
  },
  barn: { w: 5, h: 3, solid: ["#####", "#####", "##D##"] },
  well: { w: 2, h: 2 },
  haystack: { w: 2, h: 1 },
  scarecrow: { w: 1, h: 1 },
  signpost: { w: 1, h: 1 },
  mailbox: { w: 1, h: 1 },
  bench: { w: 2, h: 1 },
  lamp_post: { w: 1, h: 1, lights: [[9, 12, 48]] },
  cart: { w: 3, h: 1 },
  stall_a: { w: 3, h: 2 },
  stall_b: { w: 3, h: 2 },
  flowerbed: { w: 2, h: 1 },
  statue_note: { w: 2, h: 1 },

  // Tidewater
  hut_beach: { w: 3, h: 3, solid: ["###", "###", "#D#"], lights: [[18, 49, 24], [53, 49, 24]] },
  harbour_house: { w: 5, h: 3, solid: ["#####", "#####", "#D###"], lights: [[59, 64, 28], [60, 39, 18]] },
  lighthouse: { w: 5, h: 2, solid: [".###.", "##D##"], lights: [[37, 34, 100], [37, 76, 14], [37, 124, 14]] },
  boat: { w: 3, h: 2 },
  ship: { w: 11, h: 3, lights: [[20, 130, 18], [32, 130, 18], [44, 130, 18]] },
  crane: { w: 3, h: 2 },
  barrels: { w: 2, h: 1 },
  nets: { w: 2, h: 1 },
  anchor: { w: 2, h: 1 },
  tide_organ_gate: { w: 11, h: 3, solid: [".#########.", "###########", "#####D#####"], lights: [[82, 109, 34]] },

  // Whisperwood
  hollow_oak: {
    w: 13, h: 3, solid: ["....#####....", "..#########..", "######D######"],
    lights: [[89, 143, 14], [122, 143, 14], [30, 121, 12], [184, 125, 12]],
  },
  hut_mushroom: { w: 5, h: 2, solid: [".###.", "##D##"], smoke: [62, 2], lights: [[23, 62, 24], [59, 62, 24]] },
  giant_mushroom: { w: 2, h: 1, lights: [[26, 16, 34]] },
  fallen_log: { w: 4, h: 1 },

  // Murkmire
  witch_hut: { w: 7, h: 3, solid: [".#####.", ".######", ".##D###"], smoke: [96, 10], lights: [[42, 67, 26], [78, 67, 26], [106, 104, 30]] },
  manor: {
    w: 10, h: 4, solid: ["##########", "##########", "##########", "####D#####"],
    lights: [[82, 72, 26], [71, 108, 24], [44, 113, 18], [155, 85, 26], [119, 146, 18]],
  },
  crooked_grave: { w: 1, h: 1 },
  dead_boat: { w: 4, h: 1 },

  // Windmill Highlands
  windmill: { w: 3, h: 2, solid: ["###", "#D#"], sails: [38, 30], lights: [[38, 59, 22]] },
  clockwork_mill: {
    w: 11, h: 4, solid: ["###########", "###########", "###########", "#####D#####"],
    anim: "turn", sails: [92, 34], smoke: [24, 62], lights: [[92, 118, 40]],
  },
  stone_circle: { w: 5, h: 3, lights: [[45, 60, 26]] },
  menhir_a: { w: 1, h: 1 },
  menhir_b: { w: 1, h: 1 },
  mine_gate: { w: 5, h: 2, solid: [".###.", "##D##"], lights: [[58, 33, 36]] },

  // Frostfell
  igloo: { w: 3, h: 2, solid: ["###", "#D#"], lights: [[29, 39, 24]] },
  cabin_snow: { w: 5, h: 3, solid: ["#####", "#####", "##D##"], smoke: [66, 3], lights: [[20, 63, 28], [66, 63, 28]] },
  cathedral: {
    w: 11, h: 4, solid: ["###########", "###########", "###########", "#####D#####"],
    lights: [[93, 150, 50], [31, 153, 26], [155, 153, 26], [31, 216, 28], [155, 216, 28]],
  },
  snowman: { w: 1, h: 1 },
  frozen_fountain: { w: 3, h: 2 },

  // Golden Dunes
  tent_a: { w: 5, h: 2, solid: [".###.", "##D##"], lights: [[37, 60, 30]] },
  tent_b: { w: 5, h: 2, lights: [[41, 32, 40]] },
  oasis_stall: { w: 3, h: 2 },
  ruin_wall: { w: 3, h: 1 },
  ruin_arch: { w: 3, h: 1, solid: ["#.#"] },
  obelisk: { w: 1, h: 1, lights: [[14, 44, 26]] },
  tomb: {
    w: 11, h: 4, solid: ["###########", "###########", "###########", "#####D#####"],
    lights: [[79, 143, 30], [111, 143, 30], [85, 69, 14], [105, 69, 14]],
  },
  bones: { w: 4, h: 1 },

  // Cinder
  forge_house: { w: 5, h: 3, solid: ["#####", "#####", "##D##"], smoke: [75, 3], lights: [[72, 82, 48], [22, 71, 24], [75, 4, 20]] },
  forge_gate: {
    w: 11, h: 4, solid: [".#########.", "###########", "###########", "#####D#####"],
    lights: [[88, 140, 44], [66, 76, 18], [110, 76, 18], [20, 125, 36], [157, 125, 36]],
  },
  anvil_stand: { w: 1, h: 1, lights: [[15, 5, 22]] },
  slag_heap: { w: 2, h: 1, lights: [[22, 20, 24]] },
  chimney_stack: { w: 3, h: 1, smoke: [23, 4], lights: [[23, 5, 26], [23, 109, 24]] },

  // Cadence
  city_house_a: { w: 4, h: 3, solid: ["####", "####", "#D##"], smoke: [12, 4], lights: [[13, 101, 24], [38, 101, 24], [34, 70, 30]] },
  city_house_b: { w: 5, h: 3, solid: ["#####", "#####", "###D#"], smoke: [66, 14], lights: [[34, 98, 30], [42, 57, 34]] },
  city_house_c: { w: 4, h: 3, solid: ["####", "####", "##D#"], smoke: [48, 18], lights: [[58, 114, 24], [16, 62, 20], [16, 110, 20], [48, 78, 24]] },
  city_house_d: { w: 5, h: 3, solid: ["#####", "#####", "##D##"], smoke: [42, 0], lights: [[30, 96, 24], [53, 96, 24], [42, 66, 34]] },
  palace_gate: { w: 7, h: 1, solid: ["##...##"], lights: [[19, 49, 18], [99, 49, 18]] },
  city_wall_h: { w: 2, h: 1 },
  city_wall_v: { w: 1, h: 2 },
  city_tower: { w: 3, h: 2, lights: [[28, 68, 20]] },
  opera: {
    w: 19, h: 5, solid: ["###################", "###################", "###################", "###################", "#########D#########"],
    lights: [[81, 201, 36], [227, 201, 36], [154, 200, 50], [29, 145, 30], [279, 145, 30], [77, 158, 30], [231, 158, 30], [154, 58, 40]],
  },
  everchime: { w: 5, h: 3, solid: ["#####", "#####", "##D##"], lights: [[46, 122, 46], [46, 196, 40], [46, 42, 16]] },
  fountain: { w: 5, h: 2, anim: "flow", solid: ["#####", ".###."] },
  bandstand: { w: 5, h: 2 },
  theatre_poster: { w: 2, h: 1, lights: [[14, 18, 22]] },
  cafe_table: { w: 3, h: 1 },
  concert_hall: {
    w: 9, h: 4, solid: ["#########", "#########", "#########", "####D####"],
    lights: [[76, 78, 48], [21, 92, 24], [41, 92, 24], [111, 92, 24], [131, 92, 24]],
  },
  inn: { w: 7, h: 3, solid: ["#######", "#######", "###D###"], smoke: [93, 8], lights: [[29, 92, 32], [85, 92, 32], [46, 92, 20], [69, 92, 20], [58, 58, 40]] },
  arch: { w: 5, h: 1, solid: ["#...#"] },

  // Everywhere. The mouths of caves come in the rock of each region too
  cave_mouth: { w: 2, h: 1, solid: ["DD"] },
  cave_mouth_sand: { w: 2, h: 1, solid: ["DD"] },
  cave_mouth_snow: { w: 2, h: 1, solid: ["DD"] },
  cave_mouth_ash: { w: 2, h: 1, solid: ["DD"] },
  cave_mouth_b: { w: 3, h: 2, solid: ["###", "#D#"] },
  cave_mouth_b_sand: { w: 3, h: 2, solid: ["###", "#D#"] },
  cave_mouth_b_snow: { w: 3, h: 2, solid: ["###", "#D#"] },
  cave_mouth_b_ash: { w: 3, h: 2, solid: ["###", "#D#"] },
  song_stone: { w: 1, h: 1, lights: [[14, 20, 26]] },
  bell_shrine: { w: 3, h: 2, lights: [[27, 32, 44]] },
  dungeon_statue: { w: 1, h: 1, lights: [[13, 10, 14]] },
};
