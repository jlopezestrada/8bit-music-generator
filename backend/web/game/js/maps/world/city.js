// Cadence. Not painted yet.

export const city = {
  id: "city",
  name: "Cadence",
  x: 80, y: 56, w: 80, h: 40,
  theme: "city",
  music: "city",
  paint(b) {
    b.scatter(0, 0, 80, 40, "tree", 0.05);
    b.seal("tree");
  },
};
