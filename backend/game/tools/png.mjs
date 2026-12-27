// Saves pictures of the game as PNG files, so that art can be checked without a browser.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  let crc = 0xffffffff;
  for (const byte of body) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, body.length + 4);
  return out;
}

/** Write pixels, given as the numbers that Screen.present makes, to a PNG file. */
export function savePng(path, pixels, w, h, scale = 1) {
  const row = w * scale * 4 + 1;
  const raw = Buffer.alloc(row * h * scale);
  for (let y = 0; y < h * scale; y++) {
    for (let x = 0; x < w * scale; x++) {
      const pixel = pixels[Math.floor(y / scale) * w + Math.floor(x / scale)];
      raw.writeUInt32LE(pixel, y * row + 1 + x * 4);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(w * scale, 0);
  header.writeUInt32BE(h * scale, 4);
  header.set([8, 6, 0, 0, 0], 8);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0)),
  ]));
}

export function saveScreen(path, screen, scale = 1) {
  const pixels = new Uint32Array(screen.w * screen.h);
  screen.present(pixels);
  savePng(path, pixels, screen.w, screen.h, scale);
}
