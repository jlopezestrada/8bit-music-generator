// Whisperwood. Not painted yet.

export const wood = {
  id: "wood",
  name: "Whisperwood",
  x: 0, y: 52, w: 80, h: 58,
  theme: "wood",
  music: "whisperwood",
  paint(b) {
    b.scatter(0, 0, 80, 58, "tree", 0.05);
    b.seal("tree");
  },
};
