// Prelude Meadows, where the story starts.

export const meadow = {
  id: "meadow",
  name: "Prelude Meadows",
  x: 80, y: 96, w: 80, h: 64,
  theme: "meadow",
  music: "meadows",
  paint(b) {
    b.path([[0, 8], [39, 8], [39, 34], [79, 31]], "path", 3, 0.4);
    b.blob(60, 14, 9, 6, "water");
    b.scatter(0, 0, 80, 64, "tree", 0.08);
    b.scatter(0, 0, 80, 64, "tallgrass", 0.08, { salt: 2 });
    b.scatter(0, 0, 80, 64, "flower", 0.06, { salt: 3 });
    b.seal("tree");
    b.clear(36, 32, 8, 8);
    b.spot("start", 39, 36);
    b.foes("mumble", 4, 4, 70, 56, 20);
  },
};
