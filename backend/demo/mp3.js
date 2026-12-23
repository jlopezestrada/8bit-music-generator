// Makes the first frame of an MP3 file, which tells a player how long the song is and how
// much silence the encoder added, so that the song can repeat without a gap. The encoder in
// worker.js leaves it out. The format is described at https://linux.m2osw.com/mp3-info-tag-specifications-rev0-lame-3100

const SAMPLES_PER_FRAME = 1152;
const ENCODER_DELAY = 576; // samples of silence before the song
const KILOBITS = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const MONO = 3;

// Takes the encoded MP3, at 44100 samples a second, and the length of the song in samples.
export function firstFrame(mp3, samples) {
  const frames = countFrames(mp3);
  const silence = frames * SAMPLES_PER_FRAME - ENCODER_DELAY - samples; // after the song

  // An empty frame at 128 kilobits, in mono or stereo like the others.
  const header = [mp3[0], mp3[1], KILOBITS.indexOf(128) << 4, mp3[3]];
  const frame = new Uint8Array(frameSize(header));
  frame.set(header);

  const view = new DataView(frame.buffer);
  const tag = mp3[3] >> 6 === MONO ? 21 : 36;
  writeText(frame, tag, "Xing");
  view.setUint32(tag + 4, 0b11); // the two numbers that follow
  view.setUint32(tag + 8, frames);
  view.setUint32(tag + 12, frame.length + mp3.length);
  writeText(frame, tag + 16, "LAME3.100");
  view.setUint32(tag + 36, ENCODER_DELAY << 12 | silence); // after a byte that stays 0
  return frame;
}

function countFrames(mp3) {
  let frames = 0;
  for (let start = 0; start < mp3.length; start += frameSize(mp3.subarray(start, start + 4))) frames++;
  return frames;
}

function frameSize(header) {
  const padding = header[2] >> 1 & 1;
  return Math.floor(SAMPLES_PER_FRAME / 8 * KILOBITS[header[2] >> 4] * 1000 / 44100) + padding;
}

function writeText(bytes, start, text) {
  bytes.set(new TextEncoder().encode(text), start);
}
