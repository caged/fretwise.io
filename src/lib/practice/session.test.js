import { describe, it, expect } from "vitest";
import {
  defaultSettings,
  buildSession,
  strumEvents,
  arpeggioOrder,
  arpeggioEvents,
  clock,
  barsDuration,
} from "./session.js";
import { openVoicing } from "./voicings.js";

describe("strumEvents", () => {
  it("plays D · DU · UDU, upstrokes on the top three strings only", () => {
    const g = openVoicing("G");
    const events = strumEvents(g, "d-du-udu");
    expect(events.map((e) => `${e.slot}${e.dir[0]}`)).toEqual(["0d", "2d", "3u", "5u", "6d", "7u"]);
    expect(events[0].notes.map((n) => n.string)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(events[2].notes.map((n) => n.string)).toEqual([5, 4, 3]);
  });
});

describe("arpeggioOrder", () => {
  it("goes bass, up the top four strings and back down", () => {
    expect(arpeggioOrder(6, "updown")).toEqual([0, 2, 3, 4, 5, 4, 3, 2]);
    expect(arpeggioOrder(4, "updown")).toEqual([0, 1, 2, 3, 2, 1, 2, 3]);
    expect(arpeggioOrder(3, "updown")).toEqual([0, 1, 2, 1, 2, 1, 2, 1]);
  });

  it("can run upward only", () => {
    expect(arpeggioOrder(6, "up")).toEqual([0, 2, 3, 4, 5, 2, 3, 4]);
  });

  it("alternates the thumb in Travis picking", () => {
    expect(arpeggioOrder(6, "travis")).toEqual([0, 5, 1, 4, 0, 5, 1, 4]);
  });

  it("picks one note per eighth", () => {
    const events = arpeggioEvents(openVoicing("C"), "updown");
    expect(events).toHaveLength(8);
    expect(events.every((e) => e.notes.length === 1)).toBe(true);
    expect(events[0].notes[0]).toMatchObject({ string: 1, fret: 3 });
  });
});

describe("buildSession", () => {
  // A four-bar progression keeps the bar arithmetic below easy to follow.
  const popInG = () => ({ ...defaultSettings(), key: "G", preset: "pop" });

  it("starts on a minor rock progression in A", () => {
    const { bars } = buildSession(defaultSettings());
    expect(bars.map((b) => b.chord).slice(0, 3)).toEqual(["Am", "F", "G"]);
  });

  it("plays strum, then arpeggio, then mixed, each twice", () => {
    const { bars, lines } = buildSession(popInG());
    expect(bars).toHaveLength(24);
    expect(bars.map((b) => b.chord).slice(0, 4)).toEqual(["G", "D", "Em", "C"]);
    expect(bars.slice(0, 8).every((b) => b.technique === "strum")).toBe(true);
    expect(bars.slice(8, 16).every((b) => b.technique === "arpeggio")).toBe(true);
    expect(bars.slice(16, 20).map((b) => b.technique)).toEqual(["strum", "arpeggio", "strum", "arpeggio"]);
    expect(lines).toHaveLength(6);
    expect(lines[2]).toMatchObject({ stage: "arpeggio", stagePass: 0 });
    expect(bars.map((b) => b.index)).toEqual([...Array(24).keys()]);
  });

  it("skips stages that are off and honours pass counts", () => {
    const settings = popInG();
    settings.stages.strum.passes = 1;
    settings.stages.arpeggio.on = false;
    settings.stages.mixed.passes = 3;
    const { bars } = buildSession(settings);
    expect(bars).toHaveLength(16);
    expect(bars.filter((b) => b.stage === "arpeggio")).toHaveLength(0);
    expect(bars.at(-1)).toMatchObject({ stage: "mixed", stagePass: 2, pass: 3 });
  });

  it("holds each chord of a vamp for two bars", () => {
    const settings = { ...defaultSettings(), key: "A", preset: "minor-vamp" };
    const { bars, lines } = buildSession(settings);
    expect(bars).toHaveLength(24);
    expect(lines[0].bars.map((b) => b.chord)).toEqual(["Am7", "Am7", "Dm7", "Dm7"]);
  });

  it("draws the same random bars every time", () => {
    const settings = defaultSettings();
    settings.stages.mixed.pattern = "random";
    const a = buildSession(settings).bars.map((b) => b.technique);
    const b = buildSession(settings).bars.map((b) => b.technique);
    expect(a).toEqual(b);
  });

  it("mixes voicings within every pass when mixing them", () => {
    const settings = { ...popInG(), style: "mix" };
    const { bars } = buildSession(settings);
    expect(bars.slice(0, 4).map((b) => b.voicing.style)).toEqual(["open", "triads", "barre", "triads"]);
    expect(bars.slice(4, 8).map((b) => b.voicing.style)).toEqual(["triads", "barre", "triads", "open"]);
  });
});

describe("timing", () => {
  it("formats a duration", () => {
    expect(clock(72)).toBe("1:12");
    expect(barsDuration(24, 80)).toBe(72);
  });
});
