// Every conversation of the game by its name. Each file of this folder adds its own.

export const TALKS = {};

export function addTalks(talks) {
  for (const [name, talk] of Object.entries(talks)) {
    if (name in TALKS) throw new Error(`There are two conversations called ${name}`);
    TALKS[name] = talk;
  }
}
