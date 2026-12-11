import { renderPluck, random } from "./pluck.js";

/**
 * Plays plucked-string notes through Web Audio.
 *
 * Notes are synthesised on first use (see pluck.js) and cached per pitch, so
 * every note on the neck is available in any tuning without loading samples.
 */

/** Render rate. The body filter rolls off above 8.5 kHz, so this is plenty. */
const RENDER_RATE = 22050;
/** Gaps shorter than this are a strum; longer ones are picked one by one. */
const STRUM_MAX_GAP = 60;
/** Most notes kept rendered at once. */
const CACHE_SIZE = 64;

/**
 * Works out when and how hard each note is played.
 *
 * Short gaps are a downstroke strum: a little timing and velocity spread so
 * it doesn't sound mechanical, and every string rings. Longer gaps are
 * picked: each note rings until the one after next starts, like fingers
 * moving across strings, so runs stay clear instead of piling up.
 *
 * @param {number[]} midi - Notes in the order they are played
 * @param {number} gap - Milliseconds between notes
 * @param {() => number} [rand] - Random source in [0, 1)
 * @returns {{ midi: number, index: number, at: number, velocity: number, until: number|null }[]}
 *   `at` and `until` are seconds from the start of the gesture
 *
 * @example
 * planNotes([40, 47, 52], 15) // a quick downstroke on three strings
 */
export function planNotes(midi, gap = 0, rand = Math.random) {
  const notes = [...midi]
    .map((m, index) => ({ midi: m === null || m === "" ? NaN : Number(m), index }))
    .filter(({ midi }) => Number.isFinite(midi));
  const strum = gap < STRUM_MAX_GAP;
  const step = gap / 1000;

  let time = 0;
  const plan = notes.map(({ midi, index }, i) => {
    if (i > 0) time = strum ? time + step * (0.75 + rand() * 0.5) : (i * gap) / 1000;
    const accent = strum ? (i === 0 ? 0.05 : 0) - i * 0.015 : 0;
    const velocity = Math.min(1, Math.max(0.3, 0.8 + accent + (rand() - 0.5) * 0.12));
    return { midi, index, at: time, velocity, until: null };
  });

  if (!strum) {
    plan.forEach((note, i) => {
      if (plan[i + 2]) note.until = plan[i + 2].at;
    });
  }
  return plan;
}

/** A short, soft room so the guitar isn't playing in a vacuum. */
function roomImpulse(ctx, seconds = 1.4) {
  const length = Math.round(ctx.sampleRate * seconds);
  const ir = ctx.createBuffer(2, length, ctx.sampleRate);
  const rand = random(1234);
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / ctx.sampleRate;
      // Darker as it decays, like a real room absorbing highs.
      const k = Math.min(0.92, 0.35 + t * 0.6);
      lp = (1 - k) * (rand() * 2 - 1) + k * lp;
      data[i] = lp * Math.exp(-t * 4.5) * (t < 0.012 ? 0 : 1);
    }
  }
  return ir;
}

/**
 * @param {Object} [options]
 * @param {number} [options.volume=0.5]
 * @param {() => AudioContext} [options.createContext]
 */
export function createGuitar({ volume = 0.5, createContext } = {}) {
  let ctx = null;
  let master = null;
  let input = null;
  const cache = new Map();
  let voices = new Set();
  let level = volume;

  function setup() {
    if (ctx) return ctx;
    const Ctor = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    ctx = createContext ? createContext() : new Ctor({ latencyHint: "interactive" });

    master = ctx.createGain();
    master.gain.value = level;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 12;
    comp.ratio.value = 3;
    comp.attack.value = 0.004;
    comp.release.value = 0.25;

    input = ctx.createGain();
    const reverb = ctx.createConvolver();
    reverb.buffer = roomImpulse(ctx);
    const wet = ctx.createGain();
    wet.gain.value = 0.16;

    input.connect(comp);
    input.connect(reverb).connect(wet).connect(comp);
    comp.connect(master).connect(ctx.destination);
    return ctx;
  }

  function bufferFor(midi) {
    let buffer = cache.get(midi);
    if (buffer) {
      cache.delete(midi); // refresh its place in the LRU order
    } else {
      const samples = renderPluck({ midi, sampleRate: RENDER_RATE });
      buffer = ctx.createBuffer(1, samples.length, RENDER_RATE);
      buffer.copyToChannel(samples, 0);
      if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value);
    }
    cache.set(midi, buffer);
    return buffer;
  }

  function damp(voice, when, timeConstant = 0.04) {
    voice.gain.gain.cancelScheduledValues(when);
    voice.gain.gain.setTargetAtTime(0, when, timeConstant);
    try {
      voice.source.stop(when + timeConstant * 8);
    } catch {
      // already stopped
    }
  }

  /**
   * Plays notes as one gesture. A new gesture damps whatever is still
   * ringing, as your hand does when it plays the next chord.
   *
   * @param {number[]} midi - Notes, in playing order (low string first for a downstroke)
   * @param {Object} [options]
   * @param {number} [options.gap=0] - Milliseconds between notes
   * @param {(note: { midi: number, index: number, at: number }) => void} [options.onNote]
   *   Called once per note when it is scheduled; `at` is the
   *   `performance.now()` time the note will sound
   * @param {boolean} [options.ring=false] - Let every picked note ring on, as
   *   in an arpeggiated chord, instead of damping it two notes later
   */
  function play(midi, { gap = 0, onNote, ring = false } = {}) {
    setup();
    if (ctx.state === "suspended") ctx.resume();

    const plan = planNotes(midi, gap);
    // Render first so the strum timing isn't stretched by synthesis.
    const buffers = plan.map((note) => bufferFor(note.midi));

    const now = ctx.currentTime;
    voices.forEach((voice) => damp(voice, now, 0.05));
    voices = new Set();

    const start = now + 0.03;
    const perfStart = performance.now() + 30;
    // Keep a strum from getting louder with every string added.
    const strumGain = gap < STRUM_MAX_GAP ? 1 / Math.sqrt(Math.max(1, plan.length / 2)) : 0.9;

    plan.forEach((note, i) => {
      const source = ctx.createBufferSource();
      source.buffer = buffers[i];
      const gain = ctx.createGain();
      gain.gain.value = note.velocity * strumGain;
      // Spread strings across the stereo field a little, low left, high right.
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      if (pan) {
        pan.pan.value = Math.max(-0.35, Math.min(0.35, (note.midi - 60) / 50));
        source.connect(gain).connect(pan).connect(input);
      } else {
        source.connect(gain).connect(input);
      }

      const voice = { source, gain };
      voices.add(voice);
      source.onended = () => voices.delete(voice);
      source.start(start + note.at);
      if (note.until !== null && !ring) damp(voice, start + note.until, 0.06);

      onNote?.({ midi: note.midi, index: note.index, at: perfStart + note.at * 1000 });
    });
  }

  /** Stops everything that is ringing. */
  function stop() {
    if (!ctx) return;
    voices.forEach((voice) => damp(voice, ctx.currentTime, 0.03));
    voices = new Set();
  }

  function setVolume(value) {
    level = value;
    if (master) master.gain.setTargetAtTime(value, ctx.currentTime, 0.02);
  }

  return { play, stop, volume: setVolume };
}
