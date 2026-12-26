// Puts files together in a ZIP. It does not compress them, because audio files already are.
// The format is described at https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT

const VERSION = 20; // the oldest version of ZIP that can read it
const UTF8 = 1 << 11;
const DATE = 1 << 5 | 1; // 1 January 1980, the first one that a ZIP can hold
const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, byte) => {
  for (let bit = 0; bit < 8; bit++) byte = byte & 1 ? byte >>> 1 ^ 0xedb88320 : byte >>> 1;
  return byte;
});

// Takes the files as { name: Blob }.
export async function makeZip(files) {
  const parts = [];
  const list = [];
  let start = 0;
  for (const [name, file] of Object.entries(files)) {
    const path = new TextEncoder().encode(name);
    const checksum = crc(new Uint8Array(await file.arrayBuffer()));
    const details = [[UTF8, 2], [0, 2], [0, 2], [DATE, 2], [checksum, 4], [file.size, 4], [file.size, 4], [path.length, 2], [0, 2]];
    const header = bytes([[0x04034b50, 4], [VERSION, 2], ...details]);
    parts.push(header, path, file);
    list.push(bytes([[0x02014b50, 4], [VERSION, 2], [VERSION, 2], ...details, [0, 2], [0, 2], [0, 2], [0, 4], [start, 4]]), path);
    start += header.length + path.length + file.size;
  }
  const count = Object.keys(files).length;
  const size = list.reduce((sum, part) => sum + part.length, 0);
  const end = bytes([[0x06054b50, 4], [0, 2], [0, 2], [count, 2], [count, 2], [size, 4], [start, 4], [0, 2]]);
  return new Blob([...parts, ...list, end], { type: "application/zip" });
}

// Writes numbers as [value, size in bytes], starting with their lowest byte.
function bytes(numbers) {
  return Uint8Array.from(numbers.flatMap(([value, size]) => Array.from({ length: size }, (_, i) => value >>> 8 * i & 0xff)));
}

function crc(data) {
  let value = 0xffffffff;
  for (const byte of data) value = CRC_TABLE[(value ^ byte) & 0xff] ^ value >>> 8;
  return (value ^ 0xffffffff) >>> 0;
}
