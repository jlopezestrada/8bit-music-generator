// Cinder Peaks. Not painted yet.

export const cinder = {
  id: "cinder",
  name: "Cinder Peaks",
  x: 160, y: 0, w: 80, h: 56,
  theme: "cinder",
  music: "cinder",
  paint(b) {
    b.scatter(0, 0, 80, 56, "tree", 0.05);
    b.seal("tree");
  },
};
