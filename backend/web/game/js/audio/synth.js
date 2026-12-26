// The sound of the game: thin pulse waves, a stepped triangle and a noise register, whose volume
// changes 60 times a second. It is the console and arcade sound of app/console.py, app/arcade.py
// and app/effects.py, in JavaScript. Nothing here needs a browser.
//
// Songs come from data/songs.js. Each part of a song is a voice that the player can win back.

export const RATE = 32000;
export const PARTS = ["hum", "lead", "harmony", "bass", "drums", "pads", "echo"];

const TICKS = 60; // volume changes in a second
const LEVELS = 15; // volume steps above silence
const C0 = 440 * 2 ** (-57 / 12); // note 0
const BEATS_PER_BAR = 4;
const QUARTERS = 4; // the lengths of the notes are quarters of a beat

// Loudest point of each part alone. All together they stay below the limiter most of the time.
const VOLUMES = { hum: 0.34, lead: 0.25, harmony: 0.2, bass: 0.3, drums: 0.42, pads: 0.21, echo: 0.11 };

// Volume at each tick of a note, from 0 to 15. The last one stays until the note ends.
const ENVELOPES = {
  lead: [15, 15, 14, 13, 12, 12, 11, 11, 10],
  pluck: [13, 11, 10, 8, 7, 6, 5, 5, 4, 4, 3],
  short: [15, 13, 10, 7, 5, 3, 2, 1, 0],
  bell: [15, 12, 10, 9, 8, 8, 7, 7, 6, 6, 5, 5, 5, 4, 4, 4, 3, 3, 3, 3, 2, 2, 2, 2, 2, 1],
  organ: [7, 9, 10, 10, 10, 9],
  bass: [15, 14, 13, 12, 12, 11, 11, 10],
  knock: [12, 7, 4, 2, 1, 0],
  arpeggio: [10, 10, 9, 9, 8, 8, 7, 7, 6, 6, 5, 5, 5, 4, 4, 4, 3],
};

const LEAD_VIBRATO = { hz: 6, cents: 14, delay: 0.25 };
const SLIDE_BEATS = 1.5; // shortest note that the lead slides into
const SLIDE_SECONDS = 0.08;

// Waves. A table holds one cycle, made of only those harmonics that the sample rate can hold,
// because a raw square wave would add notes that do not belong to it.

const TABLE = 2048;
const SINE = new Float64Array(TABLE);
for (let i = 0; i < TABLE; i++) SINE[i] = Math.sin((2 * Math.PI * i) / TABLE);
const COSINE_SHIFT = TABLE / 4;

const DUTIES = { pulse12: 0.125, pulse25: 0.25, pulse50: 0.5 };
export const WAVES = ["noise", "pulse12", "pulse25", "pulse50", "triangle", "sine"];

/** Strength of a harmonic of a wave, as a cosine and a sine. */
function harmonic(kind, number) {
  if (kind === "sine") return [0, number === 1 ? 1 : 0];
  if (kind !== "triangle") return [Math.sin(Math.PI * number * DUTIES[kind]) / number, 0];

  // The triangle channel moves in 32 steps, down from 15 to 0 and up again.
  let real = 0;
  let imaginary = 0;
  for (let step = 0; step < 32; step++) {
    const level = step < 16 ? 15 - step : step - 16;
    const from = (2 * Math.PI * number * step) / 32;
    const to = (2 * Math.PI * number * (step + 1)) / 32;
    real += level * (Math.sin(to) - Math.sin(from));
    imaginary += level * (Math.cos(from) - Math.cos(to));
  }
  return [real / number, imaginary / number];
}

const tables = new Map();

/**
 * One cycle of a wave, from -1 to 1.
 * @param {number} harmonics how many it can have
 * @param {number} soft the harmonic where the wave starts to lose its edge. 0 leaves it as it is
 */
function waveTable(kind, harmonics, soft = 0) {
  const key = `${kind} ${harmonics} ${soft}`;
  let table = tables.get(key);
  if (table) return table;

  const cycle = new Float64Array(TABLE);
  const count = kind === "sine" ? 1 : harmonics;
  for (let number = 1; number <= count; number++) {
    let [cosine, sine] = harmonic(kind, number);
    if (soft) {
      const loss = 1 / (1 + (number / soft) ** 2);
      cosine *= loss;
      sine *= loss;
    }
    if (Math.abs(cosine) + Math.abs(sine) < 1e-9) continue;
    for (let i = 0; i < TABLE; i++) {
      const angle = number * i;
      cycle[i] += cosine * SINE[(angle + COSINE_SHIFT) % TABLE] + sine * SINE[angle % TABLE];
    }
  }

  let peak = 0;
  for (const value of cycle) peak = Math.max(peak, Math.abs(value));
  table = new Float32Array(TABLE + 1);
  for (let i = 0; i <= TABLE; i++) table[i] = cycle[i % TABLE] / peak;
  if (tables.size > 600) tables.clear();
  tables.set(key, table);
  return table;
}

/** The wave for a frequency, without the harmonics that the sample rate cannot hold. */
function waveFor(kind, frequency, rate, cutoff = 0) {
  const harmonics = Math.max(1, Math.min(TABLE / 2, Math.floor(rate / 2 / frequency)) - 1);
  return waveTable(kind, harmonics, cutoff && Math.round((8 * cutoff) / frequency) / 8);
}

let noise = null;

/** The pattern of the noise channel, which a 15-bit shift register makes. */
function noiseBits() {
  if (noise) return noise;
  noise = new Float32Array(2 ** 15 - 1);
  let register = 1;
  for (let i = 0; i < noise.length; i++) {
    noise[i] = register & 1 ? -1 : 1;
    const feedback = (register ^ (register >> 1)) & 1;
    register = (register >> 1) | (feedback << 14);
  }
  return noise;
}

export const noteFrequency = (note) => C0 * 2 ** (note / 12);

/** First sample of a tick. */
const tickStart = (tick, rate) => Math.round((tick * rate) / TICKS);

// Songs as time

const songBeats = (song) => song.bars * BEATS_PER_BAR + song.tail;
const samplesPerBeat = (song, rate) => (60 * rate) / song.tempo;

/** Samples of one pass of a song. */
export const songLength = (song, rate = RATE) => Math.round(songBeats(song) * samplesPerBeat(song, rate));

/** Move the middle of each beat, which gives the song its swing. */
function swung(beat, middle) {
  const whole = Math.floor(beat);
  const part = beat - whole;
  return whole + (part < 0.5 ? part * 2 * middle : middle + (part - 0.5) * 2 * (1 - middle));
}

/** The notes of a track as { note, beat, beats, start, length }, the last two in samples. */
export function trackNotes(song, track, rate = RATE) {
  const { bars = [], order = [] } = song.tracks[track] || {};
  const perBeat = samplesPerBeat(song, rate);
  const middle = song.sound.swing / 100;
  const notes = [];
  order.forEach((number, bar) => {
    let beat = bar * BEATS_PER_BAR;
    for (let i = 0; i < bars[number].length; i += 2) {
      const note = bars[number][i];
      const beats = bars[number][i + 1] / QUARTERS;
      if (note) {
        const start = Math.round(swung(beat, middle) * perBeat);
        const end = Math.round(swung(beat + beats, middle) * perBeat);
        notes.push({ note, beat, beats, start, length: end - start });
      }
      beat += beats;
    }
  });
  return notes;
}

const PART_TRACKS = {
  hum: ["lead"],
  lead: ["lead"],
  harmony: ["harmony"],
  bass: ["bass"],
  drums: ["kick", "snare", "hat"],
  pads: ["pad_1", "pad_2", "pad_3"],
  echo: ["lead"],
};

/** Whether a song has anything to play in a part. Floating songs have no drums. */
export const hasPart = (song, part) => PART_TRACKS[part].some((track) => song.tracks[track]);

const average = (notes) => notes.reduce((sum, { note }) => sum + note, 0) / (notes.length || 1);

// Playing notes. What goes beyond the end of a loop comes back at its start.

/**
 * Add a note to a wave.
 * @param {object} voice { table, levels, volume } and optionally
 *   vibrato: { hz, cents, delay }, slide: octaves above the note where it starts,
 *   rise: seconds that each volume step takes, to make it softer, detune: cents,
 *   open: true if the note does not fall silent just before its end
 */
function addNote(out, start, length, frequency, voice, rate, loop) {
  const { table, levels, volume, vibrato, slide = 0, rise = 0.001, detune = 0, open = false } = voice;
  const size = out.length;
  const tick = rate / TICKS;
  const gate = length - Math.min(Math.floor(tick), length >> 2);
  const smooth = Math.max(1, Math.round(rise * rate));
  const base = (frequency * 2 ** (detune / 1200)) / rate;
  const slideSamples = SLIDE_SECONDS * rate;
  const moves = vibrato || slide;

  let at = start;
  let phase = 0;
  let level = 0; // reached
  let target = 0;
  let step = 0;
  let position = 0;
  let number = 0;
  while (position < length) {
    // The volume changes at each tick, and at the gate.
    const tickEnd = tickStart(number + 1, rate);
    const silent = !open && position >= gate;
    const wanted = silent ? 0 : (levels[Math.min(number, levels.length - 1)] / LEVELS) * volume;
    if (wanted !== target) {
      target = wanted;
      step = (target - level) / smooth;
    }
    let end = Math.min(tickEnd, length);
    if (!open && position < gate) end = Math.min(end, gate);
    if (end === tickEnd) number++;

    while (position < end) {
      const piece = Math.min(end, position + (moves ? 64 : 1e9));
      let speed = base;
      if (moves) {
        const time = position / rate;
        let cents = 0;
        if (vibrato && time > vibrato.delay) {
          cents = vibrato.cents * Math.sin(2 * Math.PI * vibrato.hz * (time - vibrato.delay));
        }
        if (slide && position < slideSamples) cents += 1200 * slide * (1 - position / slideSamples);
        speed *= 2 ** (cents / 1200);
      }
      for (; position < piece; position++) {
        if (step) {
          level += step;
          if (step > 0 ? level >= target : level <= target) {
            level = target;
            step = 0;
          }
        }
        phase += speed;
        if (phase >= 1) phase -= 1;
        if (at >= size) {
          if (!loop) return;
          at -= size;
        }
        const place = phase * TABLE;
        const index = place | 0;
        out[at++] += level * (table[index] + (table[index + 1] - table[index]) * (place - index));
      }
    }
  }
}

/** Add a short sound that is ready, such as a drum. */
function addSample(out, start, sample, volume, loop) {
  let at = start;
  for (let i = 0; i < sample.length; i++, at++) {
    if (at >= out.length) {
      if (!loop) return;
      at -= out.length;
    }
    out[at] += volume * sample[i];
  }
}

// The parts. Each one is a generator that stops now and then, so that a page without a worker
// can render a song little by little.

const HUM = { glide: 0.028, hz: 5.1, cents: 17, delay: 0.32, grow: 0.5 };

/**
 * The melody as if someone hums it alone: one thin and soft voice that never stops between two
 * notes that touch, bends into each one, and trembles a little when it stays.
 */
function* humPart(song, rate, out) {
  const notes = trackNotes(song, "lead", rate);
  const shift = average(notes) > 61 ? -12 : 0; // nobody hums that high
  const block = 64;
  const ramp = 1 - Math.exp(-block / (0.012 * rate)); // how fast the volume follows its steps
  // One wave for the whole song, because it never stops between tied notes.
  const table = waveTable("pulse12", 16, 1150 / noteFrequency(average(notes) + shift));
  let phase = 0;
  let volume = 0;
  let pitch = 0;
  for (let i = 0; i < notes.length; i++) {
    const { note, start, length } = notes[i];
    const before = notes[i - 1];
    const after = notes[i + 1];
    const tied = before && before.start + before.length === start;
    const ties = after && start + length === after.start;
    const from = tied ? pitch - (note + shift) : -0.7; // without a note before, it starts a little low
    if (!tied) volume = 0;

    const release = Math.min(length >> 2, 0.09 * rate);
    for (let position = 0; position < length; position += block) {
      const time = position / rate;
      const tick = Math.floor(time * TICKS);
      let level = tick < 3 ? [8, 11, 13][tick] : Math.max(9, 13 - Math.floor((tick - 3) / 14));
      if (tied && note === before.note && tick < 2) level = 4; // the same note again
      if (!ties && position > length - release) level = 0;
      const grown = Math.min(1, Math.max(0, (time - HUM.delay) / HUM.grow));
      const cents =
        grown * HUM.cents * Math.sin(2 * Math.PI * HUM.hz * (time - HUM.delay)) +
        4 * Math.sin((2 * Math.PI * (start + position)) / rate / 1.7); // nobody is quite in tune
      pitch = note + shift + from * Math.exp(-time / HUM.glide) + cents / 100;
      const speed = noteFrequency(pitch) / rate;

      const goal = (level / LEVELS) * VOLUMES.hum;
      const next = volume + (goal - volume) * ramp;
      const end = Math.min(position + block, length);
      const step = (next - volume) / block;
      for (let at = start + position; at < start + end; at++) {
        phase += speed;
        if (phase >= 1) phase -= 1;
        volume += step;
        const place = phase * TABLE;
        const index = place | 0;
        out[at] += volume * (table[index] + (table[index + 1] - table[index]) * (place - index));
      }
    }
    // Let go of the last bit, so that the voice never stops with a click.
    if (!ties) {
      const tail = Math.min(length, Math.round(0.004 * rate));
      for (let k = 0; k < tail; k++) out[start + length - 1 - k] *= k / tail;
    }
    if (i % 16 === 15) yield;
  }
}

/** Slow songs have rounder tones. */
const isGentle = (song) => song.style === "calm" || song.style === "ambient";

/** The octave of the second voice of the lead. High melodies get it below. */
function doubling(song, notes) {
  return average(notes) > 66 ? -12 : song.sound.double;
}

/** The lead in full: it slides into its long notes, trembles, and has a soft second voice. */
function* leadPart(song, rate, out) {
  const notes = trackNotes(song, "lead", rate);
  const octave = doubling(song, notes);
  const cutoff = isGentle(song) ? 2600 : 4800;
  for (let i = 0; i < notes.length; i++) {
    const { note, beats, start, length } = notes[i];
    const before = notes[i - 1];
    const follows = before && before.start + before.length === start;
    const slide = follows && beats >= SLIDE_BEATS ? (before.note - note) / 12 : 0;
    const frequency = noteFrequency(note);
    addNote(out, start, length, frequency, {
      table: waveFor("pulse25", frequency, rate, cutoff),
      levels: ENVELOPES.lead,
      volume: VOLUMES.lead,
      vibrato: LEAD_VIBRATO,
      slide,
    }, rate, song.loop);

    const second = noteFrequency(note + octave);
    addNote(out, start, length, second, {
      table: waveFor("pulse50", second, rate, cutoff * 0.7),
      levels: ENVELOPES.lead,
      volume: VOLUMES.lead * (octave > 0 ? 0.17 : 0.3),
      vibrato: LEAD_VIBRATO,
      slide,
      detune: 4, // a little out of tune, so that the two voices move against each other
    }, rate, song.loop);
    if (i % 16 === 15) yield;
  }
}

const ECHOES = [[1, 1], [2, 0.42]]; // how many times later, and how loud

/** A quieter and thinner copy of the lead, some time later. */
function* echoPart(song, rate, out) {
  const notes = trackNotes(song, "lead", rate);
  const delay = (song.sound.echo / QUARTERS) * samplesPerBeat(song, rate);
  for (let i = 0; i < notes.length; i++) {
    const { note, start, length } = notes[i];
    const frequency = noteFrequency(note);
    for (const [times, volume] of ECHOES) {
      addNote(out, start + Math.round(times * delay), length, frequency, {
        table: waveFor("pulse25", frequency, rate, 2400 / times),
        levels: ENVELOPES.lead,
        volume: VOLUMES.echo * volume,
        vibrato: LEAD_VIBRATO,
      }, rate, song.loop);
    }
    if (i % 16 === 15) yield;
  }
}

/** The chords, one note after another, on the instrument that the song asks for. */
function* harmonyPart(song, rate, out) {
  const notes = trackNotes(song, "harmony", rate);
  const kind = song.sound.chords;
  const gentle = isGentle(song);
  for (let i = 0; i < notes.length; i++) {
    const { note, beats, start, length } = notes[i];
    const add = (pitch, wave, cutoff, voice, samples = length) => {
      const frequency = noteFrequency(pitch);
      addNote(out, start, samples, frequency, { table: waveFor(wave, frequency, rate, cutoff), ...voice }, rate, song.loop);
    };
    const volume = VOLUMES.harmony;
    if (kind === "bell") {
      // It rings on over the next note, with a brighter first moment an octave above.
      const ring = Math.round(length * 1.9);
      add(note, "pulse50", 1500, { levels: ENVELOPES.bell, volume: volume * 0.95 }, ring);
      add(note + 12, "pulse25", 3000, { levels: ENVELOPES.pluck, volume: volume * 0.3 });
    } else if (kind === "organ") {
      const voice = { levels: ENVELOPES.organ, rise: 0.012, vibrato: { hz: 5.5, cents: 5, delay: 0 } };
      add(note, "pulse25", gentle ? 1500 : 2200, { ...voice, volume: volume * 0.72 });
      add(note + 12, "pulse50", 2000, { ...voice, volume: volume * 0.3, detune: 5 });
    } else {
      const short = kind === "short" && beats <= 2;
      if (short) add(note, "pulse25", 3200, { levels: ENVELOPES.short, volume: volume * 1.7 });
      else add(note, "pulse12", 5200, { levels: ENVELOPES.pluck, volume: volume * 1.55 });
    }
    if (i % 24 === 23) yield;
  }
}

/** The triangle channel, with a round layer above it that small speakers can play. */
function* bassPart(song, rate, out) {
  const notes = trackNotes(song, "bass", rate);
  const lively = song.style === "battle" || song.style === "victory";
  for (let i = 0; i < notes.length; i++) {
    const { note, start, length } = notes[i];
    const frequency = noteFrequency(note);
    const slide = lively ? 1 / 3 : 0; // a short drop gives each note a punch
    addNote(out, start, length, frequency, {
      table: waveFor("triangle", frequency, rate),
      levels: ENVELOPES.bass,
      volume: VOLUMES.bass * 0.8,
      slide,
    }, rate, song.loop);
    addNote(out, start, length, frequency, {
      table: waveFor("pulse25", frequency, rate, 420),
      levels: ENVELOPES.pluck,
      volume: VOLUMES.bass * 0.3,
    }, rate, song.loop);
    if (i % 24 === 23) yield;
  }
}

/** The chords as fast arpeggios on one channel, over a soft layer that holds them. */
function* padsPart(song, rate, out) {
  const voices = PART_TRACKS.pads.map((track) => trackNotes(song, track, rate));
  const gentle = isGentle(song);
  const turn = tickStart(gentle ? 4 : 2, rate); // how long each note of the arpeggio plays
  const repeat = Math.round(2 * samplesPerBeat(song, rate));
  const swell = Math.round(0.3 * rate);
  const size = out.length;

  for (let i = 0; i < voices[0].length; i++) {
    const { start, length } = voices[0][i];
    const pitches = voices.map((notes) => noteFrequency(notes[i].note));
    const waves = pitches.map((frequency) => waveFor("pulse50", frequency, rate, 2300));
    const loud = VOLUMES.pads * (gentle ? 0.3 : 0.42);
    let phase = 0;
    let level = 0;
    for (let position = 0; position < length; position++) {
      const tone = Math.floor(position / turn) % 3;
      if (position % 64 === 0) {
        const tick = Math.floor(((position % repeat) * TICKS) / rate);
        const steps = ENVELOPES.arpeggio;
        const end = position > length - 0.02 * rate;
        level += (((end ? 0 : steps[Math.min(tick, steps.length - 1)]) / LEVELS) * loud - level) * 0.4;
      }
      phase += pitches[tone] / rate;
      if (phase >= 1) phase -= 1;
      out[(start + position) % size] += level * waves[tone][(phase * TABLE) | 0];
    }

    // Each chord swells while the one before fades away.
    pitches.forEach((frequency, voice) => {
      const table = waveFor("pulse25", frequency, rate, 520);
      const speed = (frequency * 2 ** ((voice - 1) * 0.0025)) / rate;
      const full = VOLUMES.pads * 0.3;
      let at = 0.3 * voice;
      let soft = 0;
      for (let position = 0; position < length + swell; position++) {
        const place = start + position;
        if (place >= size && !song.loop) break;
        if (position % 16 === 0) {
          const fade = Math.min(1, position / swell, (length + swell - position) / swell);
          soft = full * fade * fade * (3 - 2 * fade) * (1 + 0.12 * Math.sin((2 * Math.PI * 3.2 * position) / rate + voice * 2));
        }
        at += speed;
        if (at >= 1) at -= 1;
        out[place % size] += soft * table[(at * TABLE) | 0];
      }
    });
    if (i % 2 === 1) yield;
  }
}

// Drums. Noise is how often the register steps, in Hz. A cut takes away the lowest or highest
// tones, which makes the raw noise easier to listen to for a long time.
const CPU_HZ = 1789773;
const NOISES = { hat: CPU_HZ / 16, snare: CPU_HZ / 96, brush: CPU_HZ / 64, crash: CPU_HZ / 48 };
const KICKS = {
  soft: { drop: [150, 105, 78, 62, 54, 50], levels: [13, 12, 10, 8, 5, 3, 1, 0], click: 0 },
  pop: { drop: [220, 160, 115, 85, 65, 52, 45], levels: [15, 15, 13, 11, 8, 5, 2, 0], click: 0.12 },
  hard: { drop: [260, 180, 125, 90, 68, 54, 46], levels: [15, 15, 14, 12, 9, 6, 3, 1, 0], click: 0.25 },
  clock: { drop: [180, 130, 95, 75, 62, 54], levels: [14, 12, 9, 6, 3, 1, 0], click: 0.1 },
  deep: { drop: [140, 100, 74, 60, 52, 46, 42], levels: [15, 15, 14, 13, 11, 9, 7, 5, 4, 3, 2, 1, 0], click: 0 },
};
const SNARES = {
  soft: { noise: NOISES.brush, levels: [5, 7, 6, 5, 4, 3, 2, 2, 1, 1, 0], low: 1200, high: 6500, body: 0 },
  pop: { noise: NOISES.snare, levels: [15, 13, 10, 8, 6, 4, 3, 2, 1, 0], low: 500, high: 8500, body: 0.55 },
  hard: { noise: NOISES.snare, levels: [15, 14, 12, 10, 8, 6, 4, 3, 2, 1, 0], low: 350, high: 10000, body: 0.7 },
  clock: { noise: NOISES.brush, levels: [12, 7, 4, 2, 1, 0], low: 900, high: 8000, body: 0.5 },
  deep: { noise: NOISES.snare, levels: [11, 11, 9, 8, 7, 6, 5, 4, 4, 3, 3, 2, 2, 1, 1, 0], low: 250, high: 5000, body: 0.6 },
};
const HATS = [
  { levels: [7, 3, 1, 0], volume: 0.2 },
  { levels: [12, 6, 2, 0], volume: 0.26 },
  { levels: [12, 10, 8, 7, 6, 5, 4, 3, 2, 1, 0], volume: 0.24 },
];
const CRASH = { levels: Array.from({ length: 46 }, (_, i) => Math.round(13 * (1 - i / 46) ** 2)), volume: 0.4 };
const STRENGTHS = [0, 0.55, 0.85, 1];

/** Noise with volume steps, between two frequencies. */
function noiseBurst(hz, levels, low, high, rate) {
  const bits = noiseBits();
  const samples = tickStart(levels.length, rate);
  const out = new Float32Array(samples);
  const keepLow = Math.exp((-2 * Math.PI * low) / rate);
  const keepHigh = Math.exp((-2 * Math.PI * Math.min(high, rate / 2.2)) / rate);
  let bottom = 0;
  let top = 0;
  let level = levels[0] / LEVELS;
  for (let i = 0; i < samples; i++) {
    const goal = levels[Math.floor((i * TICKS) / rate)] / LEVELS || 0;
    level += (goal - level) * 0.03;
    const raw = bits[Math.floor((i * hz) / rate) % bits.length];
    top = raw + (top - raw) * keepHigh;
    bottom = top + (bottom - top) * keepLow;
    out[i] = (top - bottom) * level;
  }
  return out;
}

/** A tone that falls, with volume steps. */
function dropTone(kind, drop, levels, rate) {
  const out = new Float32Array(tickStart(levels.length, rate));
  const table = waveFor(kind, drop[0], rate);
  let phase = 0;
  let level = 0;
  for (let i = 0; i < out.length; i++) {
    const tick = Math.floor((i * TICKS) / rate);
    level += ((levels[tick] || 0) / LEVELS - level) * 0.04;
    phase += drop[Math.min(tick, drop.length - 1)] / rate;
    out[i] = table[((phase % 1) * TABLE) | 0] * level;
  }
  return out;
}

function mixed(sounds) {
  const out = new Float32Array(Math.max(...sounds.map(([sound]) => sound.length)));
  for (const [sound, volume] of sounds) sound.forEach((value, i) => (out[i] += volume * value));
  return out;
}

const drumKits = new Map();

/** The drums of a kit, ready to mix: { kick, snare, hat } by strength. */
function drumKit(name, rate) {
  const key = `${name} ${rate}`;
  if (drumKits.has(key)) return drumKits.get(key);
  const kick = KICKS[name];
  const snare = SNARES[name];
  const kit = {
    kick: mixed([
      [dropTone("triangle", kick.drop, kick.levels, rate), 1],
      [noiseBurst(NOISES.snare, [10, 3, 0], 800, 6000, rate), kick.click],
    ]),
    snare: mixed([
      [noiseBurst(snare.noise, snare.levels, snare.low, snare.high, rate), 0.62],
      [dropTone("triangle", [240, 200, 180, 170], [12, 9, 6, 3, 1, 0], rate), snare.body],
    ]),
    hats: HATS.map(({ levels, volume }) => {
      const quieter = name === "soft" || name === "deep" ? 0.6 : 1;
      return mixed([[noiseBurst(NOISES.hat, levels, 5500, 12000, rate), volume * quieter * 1.5]]);
    }),
    crash: mixed([[noiseBurst(NOISES.crash, CRASH.levels, 2500, 9000, rate), CRASH.volume]]),
  };
  if (name === "clock") {
    // A clock ticks: two small wooden knocks in place of the hats.
    kit.hats = [820, 1090, 1090].map((hz, i) => mixed([[dropTone("sine", [hz], ENVELOPES.knock, rate), i ? 0.34 : 0.26]]));
  }
  drumKits.set(key, kit);
  return kit;
}

function* drumsPart(song, rate, out) {
  const kit = drumKit(song.sound.kit, rate);
  for (const track of PART_TRACKS.drums) {
    for (const { note, start } of trackNotes(song, track, rate)) {
      const strength = STRENGTHS[Math.min(note, 3)];
      if (track === "hat") {
        const sound = note > 3 ? kit.crash : kit.hats[note - 1];
        addSample(out, start, sound, VOLUMES.drums, song.loop);
      } else {
        addSample(out, start, kit[track], VOLUMES.drums * strength * (track === "kick" ? 1 : 0.75), song.loop);
      }
    }
    yield;
  }
}

const RENDERERS = {
  hum: humPart,
  lead: leadPart,
  harmony: harmonyPart,
  bass: bassPart,
  drums: drumsPart,
  pads: padsPart,
  echo: echoPart,
};

/**
 * Render a part in small steps. The last value of the generator is a Float32Array with one
 * pass of the whole song, that loops without a click.
 */
export function* renderSteps(song, part, rate = RATE) {
  const out = new Float32Array(songLength(song, rate));
  if (hasPart(song, part)) yield* RENDERERS[part](song, rate, out);
  const volume = song.sound.volume / 100;
  if (volume !== 1) for (let i = 0; i < out.length; i++) out[i] *= volume;
  return out;
}

/** Render several parts of a song into one wave, in small steps. */
export function* mixSteps(song, parts, rate = RATE) {
  const [first, ...others] = parts;
  const out = yield* renderSteps(song, first, rate);
  for (const part of others) {
    const wave = yield* renderSteps(song, part, rate);
    for (let i = 0; i < out.length; i++) out[i] += wave[i];
  }
  return out;
}

/** Run a generator to its end. */
export function finish(steps) {
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}

/** Render a part of a song at once. */
export const renderPart = (song, part, rate = RATE) => finish(renderSteps(song, part, rate));

// Sound effects, as in app/effects.py: channels with a pitch and a volume for each tick.

const PEAK = 0.7;

/** Read the channels of a sound from data/sounds.js as { wave, frequencies, levels }. */
export function soundChannels(sound) {
  return sound.channels.map(([kind, cents, levels]) => {
    let pitch = 0;
    return {
      wave: WAVES[kind],
      frequencies: cents.map((move) => C0 * 2 ** ((pitch += move) / 1200)),
      levels: [...levels].map((level) => parseInt(level, 16)),
    };
  });
}

/** Render a sound effect. Its loudest point is always 0.7: its volume is for the player. */
export function renderSound(sound, rate = RATE) {
  const channels = soundChannels(sound);
  const out = new Float32Array(tickStart(Math.max(...channels.map(({ levels }) => levels.length)), rate));
  const smooth = Math.floor(rate / 1000);
  for (const { wave, frequencies, levels } of channels) {
    const samples = tickStart(levels.length, rate);
    const gate = samples - Math.min(Math.floor(rate / TICKS), samples >> 2);
    const bits = wave === "noise" && noiseBits();
    let cycles = 0; // times the rate
    let level = 0;
    let target = 0;
    let step = 0;
    for (let tick = 0; tick < levels.length; tick++) {
      const frequency = frequencies[tick];
      const table = bits ? null : waveFor(wave, frequency, rate);
      const end = tickStart(tick + 1, rate);
      for (let i = tickStart(tick, rate); i < end; i++) {
        const wanted = i >= gate ? 0 : levels[tick] / LEVELS;
        if (wanted !== target) {
          target = wanted;
          step = (target - level) / smooth;
        }
        if (step) {
          level += step;
          if (step > 0 ? level >= target : level <= target) {
            level = target;
            step = 0;
          }
        }
        cycles += frequency;
        const time = cycles / rate;
        if (bits) {
          out[i] += level * bits[Math.floor(time) % bits.length];
        } else {
          const place = (time % 1) * TABLE;
          const index = place | 0;
          out[i] += level * (table[index] + (table[index + 1] - table[index]) * (place - index));
        }
      }
    }
  }
  let peak = 0;
  for (const value of out) peak = Math.max(peak, Math.abs(value));
  if (peak) for (let i = 0; i < out.length; i++) out[i] *= PEAK / peak;
  return out;
}
