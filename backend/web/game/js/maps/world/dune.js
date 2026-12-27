// Golden Dunes. Not painted yet.

export const dune = {
  id: "dune",
  name: "Golden Dunes",
  x: 0, y: 110, w: 80, h: 50,
  theme: "dune",
  music: "dunes",
  paint(b) {
    b.scatter(0, 0, 80, 50, "tree", 0.05);
    b.seal("tree");
  },
};
