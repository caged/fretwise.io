import { describe, it, expect } from "vitest";
import { Midi } from "tonal";
import { renderPluck, decayTime, loopFilter, random } from "./pluck.js";

const SR = 48000;
// The engine renders at a low rate to keep first-play latency down.
const ENGINE_SR = 22050;

/** Estimates pitch from the autocorrelation peak near the expected period. */
function estimatePitch(samples, expected, SR) {
  const start = Math.round(0.3 * SR);
  const size = Math.round(0.25 * SR);
  const seg = samples.subarray(start, start + size);
  const period = SR / expected;
  const corr = (lag) => {
    let s = 0;
    for (let i = 0; i + lag < seg.length; i++) s += seg[i] * seg[i + lag];
    return s;
  };
  let best = 0;
  let bestLag = 0;
  for (let lag = Math.floor(period * 0.9); lag <= Math.ceil(period * 1.1); lag++) {
    const c = corr(lag);
    if (c > best) { best = c; bestLag = lag; }
  }
  // Parabolic interpolation around the peak for sub-sample precision.
  const a = corr(bestLag - 1), b = best, c = corr(bestLag + 1);
  const lag = bestLag + (a - c) / (2 * (a - 2 * b + c));
  return SR / lag;
}

const cents = (f, ref) => 1200 * Math.log2(f / ref);
const rms = (buf, from, to) => {
  let s = 0;
  for (let i = from; i < to; i++) s += buf[i] * buf[i];
  return Math.sqrt(s / (to - from));
};

describe("renderPluck", () => {
  // Low B on a seven-string, drop C and D, every open string in standard,
  // up to the 24th fret on the high E.
  const notes = ["B1", "C2", "D2", "E2", "A2", "D3", "G3", "B3", "E4", "A4", "E5", "B5", "E6"];

  it.each(notes)("plays %s in tune", (name) => {
    const midi = Midi.toMidi(name);
    const freq = Midi.midiToFreq(midi);
    for (const rate of [ENGINE_SR, SR]) {
      const out = renderPluck({ midi, sampleRate: rate, seed: 7 });
      expect(Math.abs(cents(estimatePitch(out, freq, rate), freq))).toBeLessThan(3);
    }
  });

  it("stays finite and below full scale", () => {
    for (let midi = 23; midi <= 100; midi += 7) {
      const out = renderPluck({ midi, sampleRate: SR, velocity: 1, seed: midi });
      let peak = 0;
      let finite = true;
      for (const v of out) {
        if (!Number.isFinite(v)) finite = false;
        peak = Math.max(peak, Math.abs(v));
      }
      expect(finite).toBe(true);
      expect(peak).toBeGreaterThan(0.1);
      expect(peak).toBeLessThanOrEqual(0.5 + 1e-6);
    }
  });

  it("decays like a plucked string, then ends in silence", () => {
    const out = renderPluck({ midi: 52, sampleRate: SR, seed: 3 });
    const early = rms(out, 0, SR * 0.1);
    const later = rms(out, SR * 1, SR * 1.1);
    expect(later).toBeLessThan(early / 2);
    expect(later).toBeGreaterThan(early / 100);
    expect(out[out.length - 1]).toBe(0);
  });

  it("rings longer on low strings than high up the neck", () => {
    const low = renderPluck({ midi: 40, sampleRate: SR, seed: 1 });
    const high = renderPluck({ midi: 88, sampleRate: SR, seed: 1 });
    expect(low.length).toBeGreaterThan(high.length);
  });

  it("is repeatable with a seed", () => {
    const a = renderPluck({ midi: 60, sampleRate: SR, seed: 42 });
    const b = renderPluck({ midi: 60, sampleRate: SR, seed: 42 });
    expect(a).toEqual(b);
  });
});

describe("decayTime", () => {
  it("is longest for low notes", () => {
    expect(decayTime(82.41)).toBeCloseTo(7, 5);
    expect(decayTime(330)).toBeLessThan(decayTime(82.41));
  });
});

describe("loopFilter", () => {
  it("is stable and darker for a shorter high-frequency decay", () => {
    const bright = loopFilter(110, 4, 3500, 1, SR);
    const dark = loopFilter(110, 4, 3500, 0.2, SR);
    expect(bright.g).toBeLessThan(1);
    expect(dark.p).toBeGreaterThan(bright.p);
    expect(dark.p).toBeLessThan(1);
  });
});

describe("random", () => {
  it("returns numbers in [0, 1)", () => {
    const r = random(1);
    for (let i = 0; i < 100; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});
