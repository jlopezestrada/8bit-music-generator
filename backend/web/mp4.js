// Writes MP4 files with one track of video and one of sound, already encoded.

const encoder = new TextEncoder();
const MATRIX = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000];
const TIMESCALE = 1000; // of the whole file, in units for each second

// Takes the two tracks, and returns the file. Each track has:
// - kind: "video" or "audio"
// - config: the configuration that the encoder gives for the decoder
// - packets: the encoded pieces, as { data, isKey }
// - timescale and duration: the units in a second, and those that each packet lasts
// - skip: the units at the start that do not play
// The video also has its width and height, and the sound its channels.
export function writeMp4(tracks) {
  const groups = interleave(tracks);
  const type = box("ftyp", text("isom"), u32(0x200), text("isomiso2avc1mp41"));
  // The size of the index does not depend on the places that it holds, so it is made twice.
  const size = makeIndex(tracks, groups, 0).length;
  const header = u32(8 + groups.reduce((sum, group) => sum + group.size, 0));
  return new Blob([
    type, makeIndex(tracks, groups, type.length + size + 8), header, text("mdat"),
    ...groups.flatMap(({ packets }) => packets.map(({ data }) => data)),
  ], { type: "video/mp4" });
}

// Join the packets of each second, first the video and then the sound, so that a player finds both close.
function interleave(tracks) {
  const groups = [];
  const seconds = Math.max(...tracks.map(({ packets, duration, timescale }) => Math.ceil(packets.length * duration / timescale)));
  let place = 0;
  for (let second = 0; second < seconds; second++) {
    for (const track of tracks) {
      const [from, to] = [second, second + 1].map((time) => Math.ceil(time * track.timescale / track.duration));
      const packets = track.packets.slice(from, to);
      if (!packets.length) continue;
      const size = packets.reduce((sum, { data }) => sum + data.length, 0);
      groups.push({ track, packets, place, size });
      place += size;
    }
  }
  return groups;
}

function makeIndex(tracks, groups, start) {
  const lengths = tracks.map(({ packets, duration, timescale, skip = 0 }) =>
    Math.round((packets.length * duration - skip) / timescale * TIMESCALE));
  return box("moov",
    full("mvhd", 0, 0, u32(0, 0, TIMESCALE, Math.max(...lengths), 0x10000), u16(0x100, 0), u32(0, 0, ...MATRIX, 0, 0, 0, 0, 0, 0, tracks.length + 1)),
    ...tracks.map((track, i) => makeTrack(track, i + 1, lengths[i], groups.filter((group) => group.track === track), start)));
}

function makeTrack(track, id, length, groups, start) {
  const { kind, packets, timescale, duration, skip = 0, width = 0, height = 0 } = track;
  const isVideo = kind === "video";
  const keys = packets.flatMap(({ isKey }, i) => (isKey ? [i + 1] : []));
  // Groups with the same number of packets as the one before are left out.
  const sizes = groups.map(({ packets }, i) => [i + 1, packets.length, 1]).filter(([, count], i, all) => count !== all[i - 1]?.[1]);
  return box("trak",
    full("tkhd", 0, 3, u32(0, 0, id, 0, length, 0, 0), u16(0, 0, isVideo ? 0 : 0x100, 0), u32(...MATRIX, width * 0x10000, height * 0x10000)),
    box("edts", full("elst", 0, 0, u32(1, length, skip, 0x10000))),
    box("mdia",
      full("mdhd", 0, 0, u32(0, 0, timescale, packets.length * duration), u16(0x55c4, 0)), // in no language
      full("hdlr", 0, 0, u32(0), text(isVideo ? "vide" : "soun"), u32(0, 0, 0), text("\0")),
      box("minf",
        isVideo ? full("vmhd", 0, 1, u16(0, 0, 0, 0)) : full("smhd", 0, 0, u16(0, 0)),
        box("dinf", full("dref", 0, 0, u32(1), full("url ", 0, 1))),
        box("stbl",
          full("stsd", 0, 0, u32(1), isVideo ? describeVideo(track) : describeSound(track)),
          full("stts", 0, 0, u32(1, packets.length, duration)),
          ...(isVideo ? [full("stss", 0, 0, u32(keys.length, ...keys))] : []),
          full("stsc", 0, 0, u32(sizes.length, ...sizes.flat())),
          full("stsz", 0, 0, u32(0, packets.length), numbers(packets.map(({ data }) => data.length))),
          full("stco", 0, 0, u32(groups.length), numbers(groups.map(({ place }) => start + place)))))));
}

function describeVideo({ config, width, height }) {
  const isAvc = config.codec.startsWith("avc1");
  const [, profile, level, depth] = config.codec.split(".").map(Number);
  const details = isAvc
    ? box("avcC", new Uint8Array(config.description))
    : full("vpcC", 1, 0, Uint8Array.of(profile, level, depth << 4 | 1 << 1, 1, 1, 1, 0, 0));
  return box(isAvc ? "avc1" : "vp09",
    u32(0), u16(0, 1), u32(0, 0, 0, 0), u16(width, height), u32(0x480000, 0x480000, 0), u16(1), new Uint8Array(32), u16(24, 0xffff), details);
}

function describeSound({ config, channels, timescale, skip }) {
  const isAac = config.codec.startsWith("mp4a");
  let details;
  if (isAac) {
    const setup = new Uint8Array(config.description);
    const decoder = descriptor(4, Uint8Array.of(0x40, 0x15, 0, 0, 0), u32(0, 0), descriptor(5, setup));
    details = full("esds", 0, 0, descriptor(3, Uint8Array.of(0, 1, 0), decoder, descriptor(6, Uint8Array.of(2))));
  } else {
    details = box("dOps", Uint8Array.of(0, channels), u16(skip), u32(timescale), u16(0), Uint8Array.of(0));
  }
  return box(isAac ? "mp4a" : "Opus", u32(0), u16(0, 1), u32(0, 0), u16(channels, 16, 0, 0), u32(timescale * 0x10000), details);
}

// The parts of the file

function box(type, ...parts) {
  return join(u32(8 + parts.reduce((sum, part) => sum + part.length, 0)), text(type), ...parts);
}

function full(type, version, flags, ...parts) {
  return box(type, u32(version * 2 ** 24 + flags), ...parts);
}

function descriptor(tag, ...parts) {
  return join(Uint8Array.of(tag, parts.reduce((sum, part) => sum + part.length, 0)), ...parts);
}

function join(...parts) {
  const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}

function text(value) {
  return encoder.encode(value);
}

function u16(...values) {
  return Uint8Array.from(values.flatMap((value) => [value >> 8 & 255, value & 255]));
}

function u32(...values) {
  return numbers(values);
}

function numbers(values) {
  const bytes = new DataView(new ArrayBuffer(values.length * 4));
  values.forEach((value, i) => bytes.setUint32(i * 4, value));
  return new Uint8Array(bytes.buffer);
}
