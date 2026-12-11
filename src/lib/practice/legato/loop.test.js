import { describe, expect, it } from "vitest";
import { createLoop, barEvents } from "./loop.js";
import { buildWorkout } from "./exercises.js";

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

const session = buildWorkout({ workout: "ladder", tonic: "A", scale: "minor" });
// Bar 0 is two triplets, a sextuplet and a held note: 13 notes.
const FIRST_BAR = 13;

describe("barEvents", () => {
  it("merges notes, clicks and the band in beat order", () => {
    const events = barEvents(session.bars[0], { click: true, backing: true });
    expect(events.filter((e) => e.kind === "note")).toHaveLength(FIRST_BAR);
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

  it("counts in one bar, then plays triplets at the tempo", () => {
    const { audio, log, loop } = make();
    loop.setTempo(60);
    loop.play();
    run(loop, audio, 6);
    const clicks = log.filter((e) => e.type === "click").map((e) => e.when);
    expect(clicks.slice(0, 4).map((w) => +w.toFixed(3))).toEqual([0.08, 1.08, 2.08, 3.08]);
    const notes = log.filter((e) => e.type === "note");
    expect(+notes[0].when.toFixed(3)).toBe(4.08);
    expect(+(notes[1].when - notes[0].when).toFixed(3)).toBe(0.333);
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
    // bar 1 at 60 BPM: triplets a third of a second apart; bar 2 (eighths) at 120: a quarter second
    expect(+(notes[1] - notes[0]).toFixed(3)).toBe(0.333);
    expect(+notes[FIRST_BAR].toFixed(3)).toBe(4.08);
    expect(+(notes[FIRST_BAR + 1] - notes[FIRST_BAR]).toFixed(3)).toBe(0.25);
  });

  it("loops back to the first bar", () => {
    const { audio, log, loop } = make();
    loop.setCountIn(false);
    loop.setTempo(200);
    loop.play();
    const barSeconds = (4 * 60) / 200;
    run(loop, audio, barSeconds * (session.bars.length + 1));
    const notes = log.filter((e) => e.type === "note").map((e) => e.when);
    const firstOfLoop2 = notes.findIndex((w) => w >= 0.08 + barSeconds * session.bars.length - 1e-6);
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

  it("asks before each new round and finishes when told to", () => {
    const { audio, log } = fakeAudio();
    const rounds = [];
    let ended = 0;
    const loop = createLoop({
      audio,
      perfNow: () => 0,
      setTimer: () => 1,
      clearTimer: () => {},
      onRound: (round) => {
        rounds.push(round);
        if (round === 1) loop.setTempo(240);
        return round < 2;
      },
      onEnd: () => ended++,
    });
    loop.setBars(session.bars);
    loop.setCountIn(false);
    loop.setTempo(200);
    loop.play();
    const first = (session.bars.length * 4 * 60) / 200;
    const second = (session.bars.length * 4 * 60) / 240;
    run(loop, audio, first + second + 1);
    expect(rounds).toEqual([1, 2]);
    expect(ended).toBe(1);
    expect(loop.playing).toBe(false);
    const notes = log.filter((e) => e.type === "note").map((e) => e.when);
    const start = notes.findIndex((w) => w >= 0.08 + first - 1e-6);
    // round two runs at the new tempo: the first triplet is a third of a 240 BPM beat
    expect(+(notes[start + 1] - notes[start]).toFixed(4)).toBe(+(60 / 240 / 3).toFixed(4));
    expect(notes).toHaveLength(2 * session.bars.reduce((n, b) => n + b.notes.length, 0));
  });

  it("sends notes to the lead when there is one", () => {
    const { audio, log } = fakeAudio();
    const played = [];
    audio.lead = () => ({ play: (note, when) => played.push({ how: note.how, when }), prepare: () => {}, stop: () => {} });
    const loop = createLoop({ audio, perfNow: () => 0, setTimer: () => 1, clearTimer: () => {} });
    loop.setBars(session.bars);
    loop.setCountIn(false);
    loop.play();
    run(loop, audio, 2);
    expect(played.length).toBeGreaterThan(0);
    expect(played[1].how).toBe("hammer");
    expect(log.some((e) => e.type === "note")).toBe(false);
  });
});
