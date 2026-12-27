// Makes a video of a song, frame by frame, with the encoders of the browser. The song does not have to play.

import { writeMp4 } from "./mp4.js";
import { drawScene } from "./scenes.js";

const FRAMES = 30; // for each second
const RATE = 48000; // samples of the sound for each second
const KEY = 60; // frames from one that is whole to the next
const FADE = 1.5; // seconds at the end of a loop, which has no ending of its own
const QUEUE = 6; // frames that wait for the encoder
const VIDEO_CODECS = ["avc1.640028", "avc1.42E028", "vp09.00.40.08"];
const SOUND_CODECS = ["mp4a.40.2", "opus"]; // the first one plays in more places
const PACKETS = { mp4a: 1024, opus: 960 }; // samples

// The drawing has large pixels, which are six by six in the video.
const PIXEL = 6;
const SHAPES = { wide: [320, 180], tall: [180, 320] };

// Returns an MP4 file. Its options are:
// - audio: the WAV file of the song
// - scene and song: what to draw, with the song that prepareScene gives
// - beatAt: a function that gives the beat of each second of the audio
// - title: the text to show at the start
// - shape: wide or tall
// - times: how many times it plays, for a loop
// - isLoop: whether to fade out at the end
// - signal: to stop it
// - onProgress: a function that gets how much is done, from 0 to 1
export async function makeVideo({ audio, scene, song, beatAt, title, shape, times, isLoop, signal, onProgress }) {
  if (!globalThis.VideoEncoder || !globalThis.AudioEncoder) {
    throw new Error("This browser can't make videos. Try the latest Chrome, Edge, Firefox or Safari on a computer.");
  }
  const sound = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(await audio.arrayBuffer());
  const seconds = sound.duration * times;
  const fade = (time) => (isLoop ? Math.min(1, (seconds - time) / FADE) : 1);

  const small = new OffscreenCanvas(...SHAPES[shape]);
  const large = new OffscreenCanvas(...SHAPES[shape].map((size) => size * PIXEL));
  const context = large.getContext("2d", { alpha: false });
  const [width, height] = [large.width, large.height];
  const video = await startEncoder(VideoEncoder, VIDEO_CODECS, { width, height, framerate: FRAMES, bitrate: 6e6 });
  const voice = await startEncoder(AudioEncoder, SOUND_CODECS,
    { sampleRate: RATE, numberOfChannels: sound.numberOfChannels, bitrate: 192000 });

  try {
    encodeSound(voice.encoder, sound, times, fade);
    const count = Math.round(seconds * FRAMES);
    for (let i = 0; i < count; i++) {
      const time = i / FRAMES;
      drawScene(small, scene, song, beatAt(time % sound.duration), time < sound.duration && title);
      context.imageSmoothingEnabled = false;
      context.globalAlpha = 1;
      context.drawImage(small, 0, 0, width, height);
      context.globalAlpha = 1 - fade(time);
      context.fillRect(0, 0, width, height);
      const frame = new VideoFrame(large, { timestamp: Math.round(time * 1e6), duration: Math.round(1e6 / FRAMES) });
      video.encoder.encode(frame, { keyFrame: i % KEY === 0 });
      frame.close();
      while (video.encoder.encodeQueueSize > QUEUE) {
        await new Promise((resolve) => video.encoder.addEventListener("dequeue", resolve, { once: true }));
      }
      if (i % 10 === 0) {
        onProgress(i / count);
        await nextTurn();
        signal.throwIfAborted();
      }
      for (const { error } of [video, voice]) if (error) throw error;
    }
    await Promise.all([video.encoder.flush(), voice.encoder.flush()]);
  } finally {
    for (const { encoder } of [video, voice]) if (encoder.state !== "closed") encoder.close();
  }

  const { config } = voice;
  const isOpus = config.codec === "opus";
  return writeMp4([
    { kind: "video", ...video, timescale: FRAMES, duration: 1, width, height },
    {
      kind: "audio", ...voice, timescale: RATE, duration: PACKETS[isOpus ? "opus" : "mp4a"], channels: sound.numberOfChannels,
      skip: isOpus ? readSkip(config.description) : 0,
    },
  ]);
}

// Starts an encoder with the first codec that this browser has. It collects the packets and the last error.
async function startEncoder(Encoder, codecs, options) {
  for (const codec of codecs) {
    const { supported } = await Encoder.isConfigSupported({ ...options, codec }).catch(() => ({}));
    if (!supported) continue;
    const result = { packets: [], config: undefined, error: undefined };
    result.encoder = new Encoder({
      output: (chunk, details) => {
        if (details?.decoderConfig) result.config ??= { ...details.decoderConfig, codec };
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        result.packets.push({ data, isKey: chunk.type === "key" });
      },
      error: (error) => { result.error = error; },
    });
    result.encoder.configure({ ...options, codec });
    return result;
  }
  throw new Error("This browser can't encode this video. Try the latest Chrome, Edge, Firefox or Safari on a computer.");
}

function encodeSound(encoder, sound, times, fade) {
  const { numberOfChannels, length } = sound;
  const channels = Array.from({ length: numberOfChannels }, (_, i) => sound.getChannelData(i));
  for (let time = 0; time < times; time++) {
    for (let start = 0; start < length; start += RATE) {
      const frames = Math.min(RATE, length - start);
      const data = new Float32Array(frames * numberOfChannels);
      const first = time * length + start;
      channels.forEach((samples, i) => data.set(samples.subarray(start, start + frames), i * frames));
      if (fade((first + frames) / RATE) < 1) {
        for (let i = 0; i < data.length; i++) data[i] *= Math.max(0, Math.min(1, fade((first + i % frames) / RATE)));
      }
      const piece = new AudioData({
        format: "f32-planar", sampleRate: RATE, numberOfFrames: frames, numberOfChannels, timestamp: Math.round(first / RATE * 1e6), data,
      });
      encoder.encode(piece);
      piece.close();
    }
  }
}

// Get the samples that an Opus decoder has to leave out at the start, from its header.
function readSkip(description) {
  if (!description) return 312;
  const bytes = ArrayBuffer.isView(description) ? description : new Uint8Array(description);
  return new DataView(bytes.buffer, bytes.byteOffset).getUint16(10, true);
}

// Lets the page answer to clicks. Timers would be slow in a page that is not on screen.
function nextTurn() {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = resolve;
    port2.postMessage(0);
  });
}
