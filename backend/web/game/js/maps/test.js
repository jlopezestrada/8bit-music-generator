// A small place to try things while the game is being built.

import { defineRooms } from "../world/map.js";

defineRooms({
  id: "test",
  name: "Workshop",
  theme: "oak",
  music: "cave",
  dungeonId: "test",
  legend: {
    m: { type: "mumble" },
    p: { type: "pot" },
    t: { type: "torch", id: "a" },
    b: { type: "block", id: "b" },
    c: { type: "chest", item: "heart_piece", id: "c", hidden: true },
    k: { type: "item", item: "key" },
    n: { type: "npc", who: "viola", talk: [["Hello there!", "This is a place to try things."], "Off you go."] },
    s: { type: "crystal", id: "s" },
    x: { type: "plate", id: "x" },
    r: { type: "shrine", bell: "test" },
  },
  rooms: {
    a: {
      at: [0, 0],
      tiles: `
        ####################
        #..p.p.........t...#
        #..................#
        #...m......*.......#
        #.......n..........#
        #..r.........""""..#
        #............""""..#
        #...s....b....x....#
        #......c.....BB..k.#
        ####################`,
      exits: { e: "key", s: "shut" },
      logic: [
        { when: "clear", do: { show: "c" } },
        { when: ["switch:s"], do: { open: "s" } },
      ],
    },
    b: {
      at: [1, 0],
      tiles: `
        ####################
        #......____........#
        #......____........#
        #..m...____....K...#
        #......____........#
        #......____........#
        #......____..m.....#
        #..~~~~.........A..#
        #..~~~~........AA..#
        ####################`,
      exits: { w: "key" },
    },
    c: {
      at: [0, 1],
      dark: 0.85,
      tiles: `
        ####################
        #......O...........#
        #......O...I...I...#
        #..m...O...........#
        #......U###........#
        #......#..#........#
        #......#..#..m.....#
        #..@@@@###......W..#
        #..@@@@........ZZ..#
        ####################`,
      exits: { n: "shut" },
    },
  },
  spots: { start: ["a", 9, 5, "down"] },
});
