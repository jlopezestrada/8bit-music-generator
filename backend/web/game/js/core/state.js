// Everything that a saved game remembers. It is plain data, so it can be written as JSON.

export const VERSION = 1;
export const MAX_NOTES = 999;
export const VOICES = ["bass", "drums", "harmony", "pads", "echo", "lead"];
export const TOOLS = ["cymbal", "drum", "lamp", "hook", "chime", "mirror", "horn"];

export function newState({ name = "Chip", difficulty = "normal" } = {}) {
  return {
    version: VERSION,
    name,
    difficulty, // "easy", "normal" or "hard"
    ticks: 0, // time played
    where: { map: "bell_tower", spot: "start" }, // where the game goes on: a map, and a spot or x, y in tiles
    sky: "day", // "day", "dusk" or "night"
    life: 6, // in halves of a heart
    maxLife: 6,
    pieces: 0, // of a heart
    notes: 0,
    fork: 0, // level of the Tuning Fork. 0 is none
    scarf: 0, // each level takes less harm
    tools: [], // names, in the order of TOOLS
    tool: null, // the one on the button
    drums: 0, // to blast
    maxDrums: 10,
    gear: {}, // flippers, gloves, lamp...
    items: {}, // how many of each other thing
    keys: {}, // small keys, by dungeon
    dungeon: {}, // by dungeon: { map, compass, bossKey }
    voices: [], // the Voices that are free
    melodies: [],
    charms: [], // found
    worn: [], // in use
    charmSlots: 1,
    records: [],
    bells: [], // shrines where Homecoming can go
    flags: {}, // what has happened: opened chests, quests, and so on
    visited: {}, // by map: rooms, or squares of the world, that were seen
    freed: {}, // enemies of each kind that were freed
    stats: { hits: 0, inTime: 0, falls: 0, rolls: 0, steps: 0, hurt: 0 },
  };
}

/** Bring a saved game of an older version up to date. Returns null if it cannot be read. */
export function readState(data) {
  if (!data || typeof data !== "object" || !data.where || !(data.version <= VERSION)) return null;
  const fresh = newState();
  return { ...fresh, ...data, stats: { ...fresh.stats, ...data.stats }, version: VERSION };
}
