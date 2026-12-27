// Plays a song. Loops use the Web Audio API, which repeats them without a gap. The others
// use an audio element, which does not need to hold the whole song in memory.

export class Player {
  onEnd = () => {}; // to call when a song that does not repeat ends
  #audio = new Audio();
  #context;
  #buffer;
  #source;
  #startedAt = 0;
  #pausedAt = 0;
  #loop = true;
  #url;

  constructor() {
    this.#audio.addEventListener("ended", () => this.onEnd());
  }

  async load(blob, { gapless, loop }) {
    this.pause();
    this.#pausedAt = 0;
    this.#loop = loop;
    this.#buffer = undefined;
    URL.revokeObjectURL(this.#url);
    this.#url = undefined;

    if (gapless) {
      this.#context ??= new AudioContext();
      this.#buffer = await this.#context.decodeAudioData(await blob.arrayBuffer());
    } else {
      this.#url = URL.createObjectURL(blob);
      this.#audio.src = this.#url;
      this.#audio.loop = loop;
      await new Promise((resolve, reject) => {
        this.#audio.onloadedmetadata = resolve;
        this.#audio.onerror = () => reject(new Error("This browser could not play the song."));
      });
    }
  }

  get playing() {
    return this.#buffer ? Boolean(this.#source) : Boolean(this.#url) && !this.#audio.paused;
  }

  get duration() {
    return this.#buffer ? this.#buffer.duration : this.#audio.duration || 0;
  }

  get time() {
    if (!this.#buffer) return this.#url ? this.#audio.currentTime : 0;
    if (!this.#source) return this.#pausedAt;
    const played = Math.max(0, this.#context.currentTime - this.#startedAt);
    return this.#loop ? played % this.duration : Math.min(played, this.duration);
  }

  async play() {
    if (this.#buffer) {
      if (this.#source) return;
      // The browser only allows sound after a click, so a link that was just opened waits for Play.
      if (this.#context.state !== "running") {
        if (!navigator.userActivation?.hasBeenActive) return;
        await this.#context.resume();
      }
      this.#startSource(this.#pausedAt >= this.duration ? 0 : this.#pausedAt);
    } else if (this.#url) {
      await this.#audio.play().catch(() => {});
    }
  }

  pause() {
    if (this.#buffer) {
      this.#pausedAt = this.time;
      this.#stopSource();
    } else {
      this.#audio.pause();
    }
  }

  seek(time) {
    const target = Math.min(Math.max(time, 0), this.duration);
    if (!this.#buffer) {
      this.#audio.currentTime = target;
    } else if (this.#source) {
      this.#stopSource();
      this.#startSource(target);
    } else {
      this.#pausedAt = target;
    }
  }

  setLoop(loop) {
    const time = this.time;
    this.#loop = loop;
    this.#audio.loop = loop;
    if (this.#source) {
      this.#stopSource();
      this.#startSource(time);
    }
  }

  #startSource(offset) {
    const source = this.#context.createBufferSource();
    source.buffer = this.#buffer;
    source.loop = this.#loop;
    source.connect(this.#context.destination);
    source.onended = () => {
      if (this.#source !== source) return;
      this.#source = undefined;
      this.#pausedAt = 0;
      this.onEnd();
    };
    source.start(0, offset);
    this.#source = source;
    this.#startedAt = this.#context.currentTime - offset;
  }

  #stopSource() {
    const source = this.#source;
    this.#source = undefined;
    source?.stop();
  }
}
