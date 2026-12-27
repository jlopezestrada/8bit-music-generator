// Windmill Highlands. Not painted yet.

export const highland = {
  id: "highland",
  name: "Windmill Highlands",
  x: 80, y: 0, w: 80, h: 56,
  theme: "highland",
  music: "highlands",
  paint(b) {
    b.scatter(0, 0, 80, 56, "tree", 0.05);
    b.seal("tree");
  },
};
