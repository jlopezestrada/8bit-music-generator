// The tiles of the maps. Every place has a ground, such as grass, and may have something
// on it, such as a tree. How they look is up to gfx/terrain.js.

/**
 * What a tile does:
 *   solid: nobody can walk through it. fly: flyers and thrown things can pass over a solid one.
 *   deep: only swimmers and flyers can enter. fall: a hole. burn: hurts who stands on it.
 *   slip: no grip. slow: walking is slower. push: [x, y] moves who stands on it.
 *   cut, blast, lift, light: what removes it (the fork, a drum, the gloves, fire).
 *   becomes: the ground that is left. step: the sound of the steps.
 *   hop: a ledge that can only be jumped down, towards the south.
 *   catch: the hook can grab it.
 */
const GROUND = [
  // name, character in maps, properties
  ["void", " ", { solid: true, fly: false }],
  ["floor", ".", {}], // the usual floor of the theme: tiles in a dungeon, grass in a meadow
  ["floor2", ",", {}], // another floor of the theme, to mark places
  ["grass", null, { step: "grass" }],
  ["path", "=", {}],
  ["sand", ":", { step: "sand" }],
  ["snow", "&", { step: "snow" }],
  ["ice", "@", { slip: true }],
  ["ash", null, { step: "sand" }],
  ["mud", "(", { slow: true, step: "water" }],
  ["shallow", "-", { step: "water", wade: true }],
  ["water", "~", { deep: true }],
  ["lava", "A", { deep: true, burn: 2 }],
  ["pit", "_", { fall: true }],
  ["cobble", null, {}],
  ["plaza", null, {}],
  ["wood", null, { step: "wood" }],
  ["carpet", "$", {}],
  ["soil", null, {}], // ploughed earth
  ["bridge_h", "+", { step: "wood", bridge: true }],
  ["bridge_v", "|", { step: "wood", bridge: true }],
  ["stairs", "/", {}],
  ["grate", null, {}],
  ["belt_n", "^", { push: [0, -0.6] }],
  ["belt_s", "v", { push: [0, 0.6] }],
  ["belt_w", "<", { push: [-0.6, 0] }],
  ["belt_e", ">", { push: [0.6, 0] }],
  ["frozen", null, { slip: true }], // water turned into ice by the Frost Chime
  ["crust", null, {}], // lava turned into stone by the Frost Chime
  ["quicksand", null, { slow: true, step: "sand" }],
  ["spikes", "!", { burn: 1 }],
];

const OVER = [
  ["none", null, {}],
  ["wall", "#", { solid: true }], // walls of dungeons and houses. Shows its front if there is floor to its south
  ["cliff", "%", { solid: true }], // the same outdoors
  ["tree", "T", { solid: true, tall: true }], // the usual tree of the theme
  ["pine", "P", { solid: true, tall: true }],
  ["palm", "Y", { solid: true, tall: true }],
  ["deadtree", "D", { solid: true, tall: true }],
  ["bush", "B", { solid: true, fly: true, cut: true, tall: true, drops: "bush" }],
  ["tallgrass", '"', { cut: true, drops: "grass", step: "grass" }],
  ["flower", "*", { step: "grass" }],
  ["boulder", "O", { solid: true, fly: true, blast: true, tall: true }], // cracked, a drum breaks it
  ["rock", "R", { solid: true, fly: true, lift: "gloves", tall: true }],
  ["hedge", "H", { solid: true, fly: true, tall: true }],
  ["fence", "F", { solid: true, fly: true, tall: true }], // joins its neighbours
  ["cactus", "C", { solid: true, fly: true, tall: true, burn: 1 }],
  ["grave", "G", { solid: true, fly: true, tall: true }],
  ["pillar", "I", { solid: true, tall: true }],
  ["crate", "X", { solid: true, fly: true, tall: true, cut: true, drops: "pot" }],
  ["stump", "S", { solid: true, fly: true, tall: true }],
  ["mushroom", "M", { solid: true, fly: true, tall: true }],
  ["web", "W", { solid: true, light: true, tall: true }], // fire burns it
  ["thorns", "Z", { solid: true, fly: true, light: true, tall: true, burn: 1 }],
  ["post", "K", { solid: true, fly: true, catch: true, tall: true }], // the hook grabs it
  ["ledge", "L", { solid: true, fly: true, hop: true }],
  ["reeds", "E", { step: "water" }],
  ["lily", "Q", {}],
  ["blackice", "J", { solid: true, melt: true, tall: true }], // only the Sun Horn melts it
  ["crack", "U", { solid: true, blast: true }], // a weak part of a wall. A drum opens it
  ["rubble", null, {}], // what is left of a broken wall
  ["table", "N", { solid: true, fly: true, tall: true }],
  ["shelf", "V", { solid: true, tall: true }],
];

function build(list) {
  return list.map(([name, char, properties], id) => ({ id, name, char, ...properties }));
}

export const GROUNDS = build(GROUND);
export const OVERS = build(OVER);

/** The number of each tile, by name: G.water, V.tree. */
export const G = Object.fromEntries(GROUNDS.map((tile) => [tile.name, tile.id]));
export const V = Object.fromEntries(OVERS.map((tile) => [tile.name, tile.id]));

/** What each character of a map stands for: [layer, number]. */
export const TILE_CHARS = {};
for (const tile of GROUNDS) if (tile.char && tile.char !== " ") TILE_CHARS[tile.char] = ["ground", tile.id];
for (const tile of OVERS) if (tile.char) TILE_CHARS[tile.char] = ["over", tile.id];

/**
 * The look of each place. Outdoors, floor is the ground that "." stands for.
 * Indoors, floor and wall have their own drawings for each theme, in gfx/terrain.js.
 */
export const THEMES = {
  meadow: { outdoors: true, floor: G.grass },
  wood: { outdoors: true, floor: G.grass },
  coast: { outdoors: true, floor: G.sand },
  mire: { outdoors: true, floor: G.grass },
  highland: { outdoors: true, floor: G.grass },
  frost: { outdoors: true, floor: G.snow },
  dune: { outdoors: true, floor: G.sand },
  cinder: { outdoors: true, floor: G.ash },
  city: { outdoors: true, floor: G.cobble },
  house: { floor: G.wood },
  shop: { floor: G.wood },
  cave: { floor: G.floor },
  oak: { floor: G.floor },
  tide: { floor: G.floor },
  mill: { floor: G.floor },
  cathedral: { floor: G.floor },
  tomb: { floor: G.floor },
  forge: { floor: G.floor },
  opera: { floor: G.floor },
  manor: { floor: G.floor },
  tower: { floor: G.floor },
};
