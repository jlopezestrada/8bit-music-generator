// Where the regions of the world meet. Every other part of their borders is closed. Tiles are those of
// the whole map. Each gate covers some tiles on both sides of the border.

export const GATES = [
  // Open from the start.
  { id: "meadow-wood", x: 74, y: 102, w: 12, h: 4 },
  // City guards stand here until the first Voice is free ("voice:bass").
  { id: "meadow-city", x: 118, y: 92, w: 4, h: 8 },
  // A river. The Cymbal reaches the crystal that lowers the bridge.
  { id: "meadow-coast", x: 154, y: 126, w: 12, h: 4 },
  // Cracked rocks, for the Boom Drum.
  { id: "coast-mire", x: 196, y: 102, w: 4, h: 8 },
  // Shortcut. It opens from the inside of the city.
  { id: "city-wood", x: 74, y: 76, w: 12, h: 4 },
  // Shortcut. It opens from the inside of the city, once the player has the Glow Lamp.
  { id: "city-mire", x: 154, y: 80, w: 12, h: 4 },
  // Shortcut from the desert to the meadows. It opens from the desert.
  { id: "meadow-dune", x: 74, y: 140, w: 12, h: 4 },
  // A canyon with posts for the Harp Hook.
  { id: "wood-dune", x: 36, y: 105, w: 4, h: 10 },
  // A chasm with posts for the Harp Hook.
  { id: "highland-frost", x: 73, y: 24, w: 14, h: 4 },
  // A river of lava, for the Frost Chime.
  { id: "highland-cinder", x: 153, y: 22, w: 14, h: 4 },
  // Ledges that can only be jumped down, towards the south.
  { id: "frost-wood", x: 20, y: 48, w: 4, h: 8 },
  { id: "cinder-mire", x: 200, y: 52, w: 4, h: 8 },
];
// There is no gate between Cadence and the Highlands: the way is the cave "highpass", which is dark.
