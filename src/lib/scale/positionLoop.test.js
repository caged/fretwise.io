import { describe, it, expect, vi } from "vitest";
import { createPositionLoop, upAndDown } from "./positionLoop.js";

describe("upAndDown", () => {
  it("goes up and back down without repeating the ends when looping", () => {
    expect(upAndDown(4)).toEqual([0, 1, 2, 3, 2, 1]);
  });

  it("ends back on the bottom note for a single trip", () => {
    expect(upAndDown(4, { loop: false })).toEqual([0, 1, 2, 3, 2, 1, 0]);
  });

  it("handles tiny runs", () => {
    expect(upAndDown(0)).toEqual([]);
    expect(upAndDown(1)).toEqual([0]);
    expect(upAndDown(2)).toEqual([0, 1]);
  });
});

/** A fake audio clock and timers the test moves forward by hand. */
function rig() {
  let now = 0;
  let tickFn = null;
  let timeouts = [];
  const played = [];
  const audio = {
    time: () => now,
    play: vi.fn((midi, gap, { when }) => played.push({ midi: midi[0], when })),
    stop: vi.fn(),
  };
  const steps = [];
  const onEnd = vi.fn();
  const loop = createPositionLoop({
    audio,
    onStep: (step) => steps.push(step && step.index),
    onEnd,
    perfNow: () => now * 1000,
    setTimer: (fn) => ((tickFn = fn), 1),
    clearTimer: () => (tickFn = null),
    setTimeout: (fn, ms) => {
      const t = { fn, at: now + ms / 1000 };
      timeouts.push(t);
      return t;
    },
    clearTimeout: (t) => (timeouts = timeouts.filter((x) => x !== t)),
  });
  const advance = (seconds) => {
    const end = now + seconds;
    while (now < end) {
      now = Math.min(end, now + 0.025);
      const due = timeouts.filter((t) => t.at <= now + 1e-9);
      timeouts = timeouts.filter((t) => !due.includes(t));
      due.forEach((t) => t.fn());
      tickFn?.();
    }
  };
  return { loop, audio, played, steps, onEnd, advance };
}

const notes = [60, 62, 64].map((midi) => ({ midi }));

describe("createPositionLoop", () => {
  it("plays one note per beat, up then down, and keeps going round", () => {
    const { loop, played, advance } = rig();
    loop.setNotes(notes);
    loop.setBpm(120);
    loop.start();
    advance(4);
    expect(played.slice(0, 7).map((n) => n.midi)).toEqual([
      60,
      62,
      64,
      62,
      60,
      62,
      64,
    ]);
    const gaps = played.slice(1, 6).map((n, i) => n.when - played[i].when);
    gaps.forEach((gap) => expect(gap).toBeCloseTo(0.5));
  });

  it("reports each step as it sounds and null when stopped", () => {
    const { loop, steps, audio, advance } = rig();
    loop.setNotes(notes);
    loop.setBpm(120);
    loop.start();
    advance(1.2);
    loop.stop();
    expect(steps).toEqual([0, 1, 2, null]);
    expect(audio.stop).toHaveBeenCalled();
    expect(loop.playing).toBe(false);
  });

  it("stops by itself after one trip when not looping", () => {
    const { loop, played, onEnd, steps, audio, advance } = rig();
    loop.setNotes(notes);
    loop.setBpm(120);
    loop.setLoop(false);
    loop.start();
    advance(5);
    expect(played.map((n) => n.midi)).toEqual([60, 62, 64, 62, 60]);
    expect(onEnd).toHaveBeenCalledOnce();
    expect(steps.at(-1)).toBe(null);
    expect(audio.stop).not.toHaveBeenCalled();
  });

  it("turns a single trip into a loop mid-trip without a break", () => {
    const { loop, played, onEnd, advance } = rig();
    loop.setNotes(notes);
    loop.setBpm(120);
    loop.setLoop(false);
    loop.start();
    advance(1);
    loop.setLoop(true);
    advance(4);
    expect(played.slice(0, 8).map((n) => n.midi)).toEqual([
      60,
      62,
      64,
      62,
      60,
      62,
      64,
      62,
    ]);
    expect(onEnd).not.toHaveBeenCalled();
    expect(loop.playing).toBe(true);
  });

  it.each([
    ["just after the last note is scheduled", 0.05],
    ["while it waits out the last beat", 0.45],
  ])("keeps going when switched to a loop %s", (_, wait) => {
    const { loop, played, onEnd, advance } = rig();
    loop.setNotes(notes);
    loop.setBpm(120);
    loop.setLoop(false);
    loop.start();
    // Every note of the trip is on the clock; it is only waiting to end.
    while (played.length < 5) advance(0.025);
    advance(wait);
    loop.setLoop(true);
    advance(3);
    const heard = played.map((n) => n.midi);
    expect(heard.slice(0, 8)).toEqual([60, 62, 64, 62, 60, 62, 64, 62]);
    const gaps = played.slice(1, 8).map((n, i) => n.when - played[i].when);
    gaps.forEach((gap) => expect(gap).toBeCloseTo(0.5));
    expect(onEnd).not.toHaveBeenCalled();
    expect(loop.playing).toBe(true);
  });

  it("does nothing without notes", () => {
    const { loop, played, advance } = rig();
    loop.start();
    advance(1);
    expect(played).toEqual([]);
    expect(loop.playing).toBe(false);
  });
});
