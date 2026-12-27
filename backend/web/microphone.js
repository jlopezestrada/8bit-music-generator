// Records the microphone, and turns the recording into the WAV file that the generator reads.

const RATE = 16000; // samples per second, enough for a voice
const HEADER = 44; // bytes

export class Microphone {
  #recorder;
  #pieces = [];
  #startedAt;

  // Starts to record, which needs the permission of the user the first time.
  async start(context) {
    let stream;
    try {
      // The changes that help in a call would make a melody harder to hear.
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch {
      throw new Error("The page can't use the microphone. Allow it in your browser, or play the melody on the keys.");
    }
    this.#pieces = [];
    this.#recorder = new MediaRecorder(stream);
    this.#recorder.ondataavailable = ({ data }) => this.#pieces.push(data);
    await new Promise((resolve) => {
      this.#recorder.onstart = resolve;
      this.#recorder.start();
    });
    this.#startedAt = context.currentTime;
  }

  // Stops, and returns what was recorded from a time of the context that start had.
  async stop(from) {
    await new Promise((resolve) => {
      this.#recorder.onstop = resolve;
      this.#recorder.stop();
    });
    this.#close();
    const recording = await new Blob(this.#pieces, { type: this.#recorder.mimeType }).arrayBuffer();
    const sound = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(recording);
    return toWav(sound.getChannelData(0).subarray(Math.max(0, Math.round((from - this.#startedAt) * RATE))));
  }

  cancel() {
    if (this.#recorder?.state === "recording") this.#recorder.stop();
    this.#close();
  }

  #close() {
    for (const track of this.#recorder?.stream.getTracks() ?? []) track.stop();
  }
}

function toWav(samples) {
  const file = new DataView(new ArrayBuffer(HEADER + samples.length * 2));
  const write = (place, text) => [...text].forEach((letter, i) => file.setUint8(place + i, letter.charCodeAt(0)));
  write(0, "RIFF");
  file.setUint32(4, HEADER - 8 + samples.length * 2, true);
  write(8, "WAVEfmt ");
  file.setUint32(16, 16, true); // bytes of this part
  file.setUint16(20, 1, true); // samples as they are, without compression
  file.setUint16(22, 1, true); // one channel
  file.setUint32(24, RATE, true);
  file.setUint32(28, RATE * 2, true);
  file.setUint16(32, 2, true);
  file.setUint16(34, 16, true);
  write(36, "data");
  file.setUint32(40, samples.length * 2, true);
  samples.forEach((sample, i) => file.setInt16(HEADER + i * 2, Math.max(-1, Math.min(1, sample)) * 32767, true));
  return new Blob([file], { type: "audio/wav" });
}
