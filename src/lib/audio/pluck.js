import { Midi } from "tonal";

/**
 * A plucked steel string, rendered sample by sample.
 *
 * This is an extended Karplus-Strong model (Jaffe & Smith, 1983, with the
 * loop filter design from Välimäki et al.). A delay line one period long
 * holds the travelling wave; each trip round the loop it passes through a
 * one-pole low-pass, so high harmonics die faster than the fundamental, which
 * is what makes it sound like a string rather than a held tone. Because the
 * pitch comes from the delay length, any MIDI note works, in any tuning,
 * without samples.
 *
 * On top of the bare string:
 * - the pick: a triangular initial shape plus a little filtered noise, with
 *   the pick position notching the harmonics the way picking near the bridge
 *   does, and a short click for the pick leaving the string
 * - two polarisations, slightly detuned and decaying at different rates,
 *   which gives a guitar's quick "pling" followed by a longer, quieter ring
 * - a body: resonant peaks for the air cavity and top plate, then gentle
 *   high and low cuts, so the tone sits like an acoustic instead of a harp
 */

export const DEFAULTS = {
  /** Where the pick hits, as a fraction of the string from the bridge. */
  pickPosition: 0.16,
  /** Seconds the fundamental takes to fall 60 dB at low E (82 Hz). */
  sustain: 7,
  /** Seconds for the harmonics around 3.5 kHz to fall 60 dB. */
  brightDecay: 0.55,
  /** Longest render, in seconds; the tail fades out before this. */
  maxSeconds: 5,
  /** Filter through an acoustic body. Off for an electric, whose amp does the shaping. */
  body: true,
};

/** An electric's bare string: no body, a little brighter and longer. */
const ELECTRIC_TRIM = [
  ["highpass", 70, 0.7, 0],
  ["lowpass", 9000, 0.6, 0],
];

/** Small seeded PRNG so a render can be repeated exactly (mulberry32). */
export function random(seed = (Math.random() * 2 ** 32) >>> 0) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * How long a string at this pitch takes to fall 60 dB. Low strings ring for
 * several seconds; notes high on the neck die away in a second or two.
 *
 * @param {number} freq - Fundamental in Hz
 * @param {number} [sustain] - T60 at low E (82.4 Hz)
 * @returns {number} Seconds
 */
export function decayTime(freq, sustain = DEFAULTS.sustain) {
  return sustain * Math.pow(Math.max(freq, 30) / 82.41, -0.6);
}

/**
 * Designs the one-pole loop filter H(z) = g(1 - p) / (1 - p z^-1) so the
 * fundamental decays in `t0` seconds and `fHigh` decays in `tHigh` seconds.
 *
 * @returns {{ g: number, p: number }}
 */
export function loopFilter(f0, t0, fHigh, tHigh, sampleRate) {
  // Gain per trip round the loop that gives a 60 dB fall in t seconds.
  const perPeriod = (t) => Math.pow(10, -3 / (f0 * t));
  const g0 = perPeriod(t0);
  const gh = perPeriod(Math.min(tHigh, t0));
  const w0 = (2 * Math.PI * f0) / sampleRate;
  const wh = (2 * Math.PI * fHigh) / sampleRate;

  let p = 0;
  const r2 = (gh / g0) ** 2;
  if (r2 < 1) {
    // |H(wh)|² / |H(w0)|² = r2 is a quadratic in p whose roots multiply to
    // 1; the stable one is inside the unit circle.
    const a = r2 - 1;
    const b = 2 * (Math.cos(w0) - r2 * Math.cos(wh));
    const disc = Math.max(b * b - 4 * a * a, 0);
    const roots = [(-b + Math.sqrt(disc)) / (2 * a), (-b - Math.sqrt(disc)) / (2 * a)];
    p = roots.find((r) => r >= 0 && r < 1) ?? 0;
  }
  const mag0 = (1 - p) / Math.sqrt(1 - 2 * p * Math.cos(w0) + p * p);
  const g = Math.min(g0 / mag0, 0.99999);
  return { g, p };
}

/** Phase delay, in samples, of the one-pole low-pass at w. */
function onePoleDelay(p, w) {
  return Math.atan2(p * Math.sin(w), 1 - p * Math.cos(w)) / w;
}

/**
 * Renders one polarisation of the string into `out` (added in place).
 */
function renderString(out, excitation, { f0, sampleRate, t0, tHigh, gain }) {
  const fHigh = Math.min(Math.max(3500, f0 * 4), sampleRate * 0.4);
  const { g, p } = loopFilter(f0, t0, fHigh, tHigh, sampleRate);

  // Total loop delay must equal one period. The low-pass adds a little;
  // a first-order all-pass supplies the fractional part so tuning is exact.
  const w0 = (2 * Math.PI * f0) / sampleRate;
  const period = sampleRate / f0;
  const target = period - onePoleDelay(p, w0);
  let n = Math.floor(target - 0.1);
  let frac = target - n;
  if (frac < 0.1) { n -= 1; frac += 1; }
  // All-pass coefficient for that fractional delay, corrected for phase at w0.
  const c = Math.sin((w0 * (1 - frac)) / 2) / Math.sin((w0 * (1 + frac)) / 2);

  const line = new Float32Array(n);
  for (let i = 0; i < n; i++) line[i] = excitation[i % excitation.length];

  let idx = 0;
  let lp = 0;
  let apIn = 0;
  let apOut = 0;
  const len = out.length;
  for (let i = 0; i < len; i++) {
    const x = line[idx];
    // Loop low-pass (damping), then fractional-delay all-pass (tuning).
    lp = g * (1 - p) * x + p * lp;
    const y = c * lp + apIn - c * apOut;
    apIn = lp;
    apOut = y;
    line[idx] = y;
    idx = idx + 1 === n ? 0 : idx + 1;
    out[i] += x * gain;
  }
}

/** RBJ biquad coefficients. */
function biquad(type, f, q, db, sampleRate) {
  const w = (2 * Math.PI * f) / sampleRate;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  const A = Math.pow(10, db / 40);
  let b0, b1, b2, a0, a1, a2;
  if (type === "peak") {
    b0 = 1 + alpha * A; b1 = -2 * cos; b2 = 1 - alpha * A;
    a0 = 1 + alpha / A; a1 = -2 * cos; a2 = 1 - alpha / A;
  } else if (type === "lowpass") {
    b0 = (1 - cos) / 2; b1 = 1 - cos; b2 = (1 - cos) / 2;
    a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha;
  } else {
    b0 = (1 + cos) / 2; b1 = -(1 + cos); b2 = (1 + cos) / 2;
    a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha;
  }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}

function filterInPlace(buf, [b0, b1, b2, a1, a2]) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < buf.length; i++) {
    const x = buf[i];
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    buf[i] = y;
  }
}

/** Acoustic body: air and top-plate resonances, presence, and trims. */
const BODY = [
  ["highpass", 75, 0.7, 0],
  ["peak", 102, 2.2, 6],
  ["peak", 205, 2.5, 4],
  ["peak", 410, 2, 2],
  ["peak", 2600, 0.9, 2.5],
  ["lowpass", 8500, 0.6, 0],
];

/**
 * Renders a single plucked note.
 *
 * @param {Object} options
 * @param {number} options.midi - MIDI note number (e.g. 40 is low E)
 * @param {number} options.sampleRate - Output sample rate
 * @param {number} [options.velocity=0.8] - 0..1, how hard the string is picked
 * @param {number} [options.seed] - Seed for the pick noise
 * @param {boolean} [options.body=true] - Shape through an acoustic body;
 *   false leaves a bare (electric) string. Other DEFAULTS keys override too.
 * @returns {Float32Array} Mono samples, peak around `0.5 * velocity`
 *
 * @example
 * renderPluck({ midi: 40, sampleRate: 48000 }) // low E, about 5 seconds
 */
export function renderPluck({ midi, sampleRate, velocity = 0.8, seed, ...opts }) {
  const cfg = { ...DEFAULTS, ...opts };
  const rand = random(seed);
  const f0 = Midi.midiToFreq(midi);
  const t0 = decayTime(f0, cfg.sustain);
  const seconds = Math.min(cfg.maxSeconds, t0 * 0.9 + 0.4);
  const length = Math.ceil(seconds * sampleRate);
  const period = Math.round(sampleRate / f0);

  // Pick: triangular shape peaking at the pick position, softened for a
  // gentle pluck, plus a little noise for the texture of a pick on steel.
  const excitation = new Float32Array(period);
  const apex = Math.max(1, Math.round(period * cfg.pickPosition));
  for (let i = 0; i < period; i++) {
    const tri = i < apex ? i / apex : (period - i) / (period - apex);
    excitation[i] = tri + (rand() * 2 - 1) * 0.25;
  }
  // Remove DC so the string doesn't thump, then soften by velocity.
  const mean = excitation.reduce((s, v) => s + v, 0) / period;
  const soft = 0.75 - velocity * 0.55; // harder pick, brighter tone
  let prev = 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < period; i++) {
      const v = (pass === 0 ? excitation[i] - mean : excitation[i]);
      prev = (1 - soft) * v + soft * prev;
      excitation[i] = prev;
    }
  }

  const out = new Float32Array(length);
  // Vertical polarisation: louder, couples to the bridge, dies sooner.
  renderString(out, excitation, { f0, sampleRate, t0: t0 * 0.7, tHigh: cfg.brightDecay * 0.8, gain: 0.6 });
  // Horizontal polarisation: a hair sharp, quieter, rings on.
  const f1 = f0 * Math.pow(2, 0.6 / 1200);
  renderString(out, excitation, { f0: f1, sampleRate, t0: t0 * 1.4, tHigh: cfg.brightDecay * 1.2, gain: 0.4 });

  // Pick click: a few milliseconds of bright noise as the pick releases.
  const click = Math.round(sampleRate * 0.004);
  for (let i = 0; i < click && i < length; i++) {
    const env = 1 - i / click;
    out[i] += (rand() * 2 - 1) * env * env * 0.12 * velocity;
  }

  for (const [type, f, q, db] of cfg.body ? BODY : ELECTRIC_TRIM) {
    if (f < sampleRate / 2) filterInPlace(out, biquad(type, f, q, db, sampleRate));
  }

  // Fade the tail to silence so long notes end cleanly.
  const fade = Math.round(sampleRate * Math.min(0.6, seconds / 3));
  for (let i = 0; i < fade; i++) out[length - 1 - i] *= i / fade;

  let peak = 0;
  for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(out[i]));
  const scale = peak > 0 ? (0.5 * (0.35 + 0.65 * velocity)) / peak : 0;
  for (let i = 0; i < length; i++) out[i] *= scale;
  return out;
}
