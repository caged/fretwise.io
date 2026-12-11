import { describe, expect, it } from "vitest";
import { createLoop, barEvents } from "./loop.js";
import { buildExercise } from "./exercises.js";

function fakeAudio() {
  const log = [];
  const audio = {
    now: 0,
    time: () => audio.now,
    play: (midi, gap, opts) => log.push({ type: "note", midi: midi[0], when: opts.when, level: opts.level }),
    click: (opts) => log.push({ type: "click", when: opts.when }),
    stop: () => log.push({ type: "stop" }),
    band: () => ({ play: (event, when) => log.push({ type: event.part, when }), stop: () => {} }),
  };
  return { audio, log };
}

function run(loop, audio, seconds) {
  for (let t = 0; t <= seconds; t += 0.025) {
    audio.now = t;
    loop.tick();
  }
}

const session = buildExercise({ exercise: "ladder", tonic: "A", scale: "minor" });

describe("barEvents", () => {
  it("merges notes, clicks and the band in beat order", () => {
    const events = barEvents(session.bars[0], { click: true, backing: true });
    expect(events.filter((e) => e.kind === "note")).toHaveLength(8);
    expect(events.filter((e) => e.kind === "click")).toHaveLength(4);
    const beats = events.map((e) => e.beat);
    expect(beats).toEqual([...beats].sort((a, b) => a - b));
  });
});

describe("createLoop", () => {
  const make = () => {
    const { audio, log } = fakeAudio();
    const loop = createLoop({ audio, perfNow: () => 0, setTimer: () => 1, clearTimer: () => {} });
    loop.setBars(session.bars);
    return { audio, log, loop };
  };

  it("counts in one bar, then plays eighths at the tempo", () => {
    const { audio, log, loop } = make();
    loop.setTempo(60);
    loop.play();
    run(loop, audio, 6);
    const clicks = log.filter((e) => e.type === "click").map((e) => e.when);
    expect(clicks.slice(0, 4).map((w) => +w.toFixed(3))).toEqual([0.08, 1.08, 2.08, 3.08]);
    const notes = log.filter((e) => e.type === "note");
    expect(+notes[0].when.toFixed(3)).toBe(4.08);
    expect(+(notes[1].when - notes[0].when).toFixed(3)).toBe(0.5);
    expect(notes[0].level).toBe(1);
    expect(notes[1].level).toBeLessThan(1);
  });

  it("changes tempo at the next bar line", () => {
    const { audio, log, loop } = make();
    loop.setCountIn(false);
    loop.setTempo(60);
    loop.play();
    run(loop, audio, 1);
    loop.setTempo(120);
    run(loop, audio, 6);
    const notes = log.filter((e) => e.type === "note").map((e) => e.when);
    // bar 1 at 60 BPM: eighths half a second apart; bar 2 at 120: a quarter second
    expect(+(notes[1] - notes[0]).toFixed(3)).toBe(0.5);
    expect(+notes[8].toFixed(3)).toBe(4.08);
    expect(+(notes[9] - notes[8]).toFixed(3)).toBe(0.25);
  });

  it("loops back to the first bar", () => {
    const { audio, log, loop } = make();
    loop.setCountIn(false);
    loop.setTempo(200);
    loop.play();
    const barSeconds = (4 * 60) / 200;
    run(loop, audio, barSeconds * 9);
    const notes = log.filter((e) => e.type === "note").map((e) => e.when);
    const firstOfLoop2 = notes.findIndex((w) => w >= 0.08 + barSeconds * 8 - 1e-6);
    expect(log.filter((e) => e.type === "note")[firstOfLoop2].midi).toBe(session.bars[0].notes[0].midi);
  });

  it("reports the bar and beat that are sounding", () => {
    const { audio, loop } = make();
    loop.setCountIn(false);
    loop.setTempo(60);
    loop.play();
    run(loop, audio, 5.6);
    expect(loop.position()).toMatchObject({ bar: 1, countIn: false });
    expect(loop.position().beat).toBeCloseTo(1.5, 1);
  });

  it("leaves the band out when the backing is off", () => {
    const { audio, log, loop } = make();
    loop.setBacking(false);
    loop.play();
    run(loop, audio, 6);
    expect(log.some((e) => e.type === "kick")).toBe(false);
  });
});
