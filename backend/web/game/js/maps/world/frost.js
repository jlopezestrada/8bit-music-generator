// Frostfell. Not painted yet.

export const frost = {
  id: "frost",
  name: "Frostfell",
  x: 0, y: 0, w: 80, h: 52,
  theme: "frost",
  music: "frost",
  paint(b) {
    b.scatter(0, 0, 80, 52, "tree", 0.05);
    b.seal("tree");
  },
};
