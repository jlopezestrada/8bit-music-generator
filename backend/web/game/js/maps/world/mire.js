// Murkmire. Not painted yet.

export const mire = {
  id: "mire",
  name: "Murkmire",
  x: 160, y: 56, w: 80, h: 50,
  theme: "mire",
  music: "mire",
  paint(b) {
    b.scatter(0, 0, 80, 50, "tree", 0.05);
    b.seal("tree");
  },
};
