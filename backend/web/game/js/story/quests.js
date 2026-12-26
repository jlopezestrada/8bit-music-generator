// The quests that the notebook of the player shows.

/**
 * By id: name, region, start (a condition: the quest is known), done (a condition: it is finished),
 * and steps, a list of [condition, text]. The notebook shows the text of the last step whose
 * condition is true. main: true for the story itself.
 */
export const QUESTS = {};

export function addQuests(quests) {
  for (const [id, quest] of Object.entries(quests)) {
    if (QUESTS[id]) throw new Error(`There are two quests called ${id}`);
    QUESTS[id] = quest;
  }
}
