import { describe, it, expect, beforeEach } from "vitest";
import { createTransport } from "./transport.js";
import { buildSession, defaultSettings } from "./session.js";

function fakeAudio() {
  const audio = {
    now: 0,
    plays: [],
    clicks: [],
    stops: 0,
    time: () => audio.now,
    play: (midi, gap, opts) => audio.plays.push({ midi, gap, ...opts }),
    click: (opts) => audio.clicks.push(opts),
    stop: () => audio.stops++,
    prepared: [],
    prepare: (midi) => audio.prepared.push(midi),
  };
  return audio;
}

/** Advance the fake clock in scheduler-sized steps. */
function run(transport, audio, seconds) {
  const end = audio.now + seconds;
  while (audio.now < end) {
    audio.now = Math.min(end, audio.now + 0.025);
    transport.tick();
  }
}

describe("createTransport", () => {
  let audio, transport, ended, notes, bars;

  beforeEach(() => {
    audio = fakeAudio();
    ended = 0;
    notes = [];
    transport = createTransport({
      audio,
      onNote: (e) => notes.push(e),
      onEnd: () => ended++,
      perfNow: () => 0,
      setTimer: () => 1,
      clearTimer: () => {},
    });
    bars = buildSession({ ...defaultSettings(), key: "G", preset: "pop" }).bars.slice(0, 2);
    transport.setBars(bars);
    transport.setTempo(120); // a beat every 0.5 s, a bar every 2 s
  });

  it("counts in one bar of clicks before the first chord", () => {
    transport.play();
    run(transport, audio, 1.9);
    expect(audio.clicks.slice(0, 4).map((c) => c.accent)).toEqual([true, false, false, false]);
    expect(audio.plays).toHaveLength(0);
    expect(transport.position()).toMatchObject({ countIn: true, beat: 3 });
    run(transport, audio, 0.3);
    expect(audio.plays).toHaveLength(1);
    expect(transport.position()).toMatchObject({ countIn: false, bar: 0, slot: 0 });
  });

  it("plays each stroke of the pattern on its eighth note", () => {
    transport.setCountIn(false);
    transport.play();
    run(transport, audio, 2.05);
    // D · DU · UDU is six strokes; then bar two starts
    expect(audio.plays.slice(0, 6).map((p) => +(p.when - audio.plays[0].when).toFixed(3))).toEqual([0, 0.5, 0.75, 1.25, 1.5, 1.75]);
    expect(audio.plays[0]).toMatchObject({ gap: 12 });
    expect(audio.plays[1]).toMatchObject({ damp: "strings" });
    expect(audio.plays[0].strings).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("renders each bar's notes before they are due", () => {
    transport.setCountIn(false);
    transport.play();
    expect(audio.prepared).toHaveLength(2);
    expect(audio.prepared[1]).toEqual(expect.arrayContaining(bars[1].voicing.notes.map((n) => n.midi)));
    run(transport, audio, 1.1);
    expect(audio.prepared).toHaveLength(3);
  });

  it("stops the last chord ringing when the chord changes", () => {
    transport.setCountIn(false);
    transport.play();
    run(transport, audio, 2.05);
    const firstOfBar = audio.plays.filter((p) => p.damp === "all");
    expect(firstOfBar).toHaveLength(2); // G on bar 1, D on bar 2
    expect(audio.plays.filter((p) => p.damp === "strings")).toHaveLength(5);
  });

  it("tells the chord diagram which dot each note is", () => {
    transport.setCountIn(false);
    transport.play();
    run(transport, audio, 0.1);
    expect(notes.slice(0, 6).map((n) => n.index)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(notes[0].source).toBe(bars[0].voicing.shape);
  });

  it("clicks on every beat only when the click is on", () => {
    transport.setCountIn(false);
    transport.setClick(false);
    transport.play();
    run(transport, audio, 2);
    expect(audio.clicks).toHaveLength(0);
    transport.setClick(true);
    run(transport, audio, 1.5);
    expect(audio.clicks.length).toBeGreaterThanOrEqual(3);
  });

  it("stops after the last bar, or loops", () => {
    transport.setCountIn(false);
    transport.play();
    run(transport, audio, 4.3);
    expect(ended).toBe(1);
    expect(transport.playing).toBe(false);

    transport.setLoop(true);
    transport.play();
    run(transport, audio, 5);
    expect(ended).toBe(1);
    expect(transport.position().bar).toBe(0);
  });

  it("follows tempo changes from the next eighth note", () => {
    transport.setCountIn(false);
    transport.play();
    run(transport, audio, 0.3);
    transport.setTempo(60);
    run(transport, audio, 3);
    const whens = audio.plays.map((p) => p.when);
    // after the change an eighth lasts 0.5 s, so the D on beat 2 lands later than 0.5 s in
    expect(whens[1] - whens[0]).toBeGreaterThan(0.5);
  });

  it("pauses at the bar it is in and resumes from its start", () => {
    transport.setCountIn(false);
    transport.play();
    run(transport, audio, 2.5);
    transport.pause();
    expect(transport.playing).toBe(false);
    transport.play();
    run(transport, audio, 0.1);
    expect(transport.position().bar).toBe(1);
  });

  it("jumps to a bar while playing", () => {
    transport.setCountIn(false);
    transport.play();
    run(transport, audio, 0.5);
    transport.seek(1);
    run(transport, audio, 0.2);
    expect(transport.position().bar).toBe(1);
  });
});
