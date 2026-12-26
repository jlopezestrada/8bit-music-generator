// Tidewater Coast. Not painted yet.

export const coast = {
  id: "coast",
  name: "Tidewater Coast",
  x: 160, y: 106, w: 80, h: 54,
  theme: "coast",
  music: "tidewater",
  paint(b) {
    b.scatter(0, 0, 80, 54, "tree", 0.05);
    b.seal("tree");
  },
};
