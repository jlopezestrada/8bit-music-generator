// How much of a game is done, from 0 to 100, for the title and the credits.

import { QUESTS } from "../story/quests.js";
import { check } from "../world/progress.js";
import { VOICES, TOOLS } from "./state.js";

export const TOTALS = { voices: VOICES.length, tools: TOOLS.length, pieces: 28, crickets: 30, charms: 16, melodies: 4, records: 11 };

/** The heart pieces that were found. Four of them become a heart, and each guardian and the whole cricket choir give one too. */
export function piecesFound(state) {
  const extra = state.maxLife / 2 - 3 - state.voices.length - (cricketsFound(state) >= TOTALS.crickets ? 1 : 0);
  return Math.min(TOTALS.pieces, Math.max(0, extra) * 4 + state.pieces);
}

export function cricketsFound(state) {
  const flags = Object.keys(state.flags).filter((name) => name.startsWith("cricket:") && state.flags[name] && /^\d+$/.test(name.slice(8)));
  return Math.min(TOTALS.crickets, Math.max(flags.length, state.stats?.crickets ?? 0));
}

/** The quests that are finished, and how many there are. */
export function questsDone(state) {
  const quests = Object.values(QUESTS);
  const done = quests.filter((quest) => {
    try {
      return quest.done !== undefined && check({ state }, quest.done);
    } catch {
      return false; // a condition that needs the world cannot be asked from here
    }
  });
  return { done: done.length, all: quests.length };
}

/** @param {object} state A saved game, or the one that is being played. */
export function percent(state) {
  const quests = questsDone(state);
  const parts = [ // how much each part counts, and the share of it that is done
    [30, state.voices.length / TOTALS.voices],
    [10, state.flags.won ? 1 : 0],
    [14, state.tools.length / TOTALS.tools],
    [12, piecesFound(state) / TOTALS.pieces],
    [10, cricketsFound(state) / TOTALS.crickets],
    [8, state.charms.length / TOTALS.charms],
    [4, state.melodies.length / TOTALS.melodies],
    [5, state.records.length / TOTALS.records],
    [7, quests.all ? quests.done / quests.all : state.flags.won ? 1 : 0],
  ];
  const sum = parts.reduce((total, [weight, share]) => total + weight * Math.min(1, share), 0);
  // 100 is only for who has it all.
  return sum >= 100 - 1e-9 ? 100 : Math.min(99, Math.floor(sum));
}
