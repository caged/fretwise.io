import { describe, it, expect } from "vitest";
import {
  BLOCKS,
  blockSeconds,
  blockUrl,
  blockForPath,
  dayKey,
  dayNumber,
  shiftDay,
  dailyPlan,
  presetsFor,
  rollPreset,
  readLog,
  emptyLog,
  dayEntry,
  resetDay,
  started,
  lastTempo,
  streak,
  history,
  setParam,
  START_BPM,
} from "./plan.js";
import { fromParams } from "../jam/state.js";

describe("days", () => {
  it("keys a date by its local calendar day", () => {
    expect(dayKey(new Date(2026, 11, 13, 23, 59))).toBe("2026-12-13");
    expect(dayKey(new Date(2027, 0, 1, 0, 1))).toBe("2027-01-01");
  });

  it("counts and shifts whole days", () => {
    expect(dayNumber("2026-12-14") - dayNumber("2026-12-13")).toBe(1);
    expect(shiftDay("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDay("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("dailyPlan", () => {
  it("is the same all day and moves on the next", () => {
    expect(dailyPlan("2026-12-13")).toEqual(dailyPlan("2026-12-13"));
    const today = dailyPlan("2026-12-13");
    const tomorrow = dailyPlan("2026-12-14");
    expect(tomorrow.key).not.toBe(today.key);
    expect(tomorrow.set).not.toBe(today.set);
  });

  it("walks every key in twelve days", () => {
    const keys = new Set(Array.from({ length: 12 }, (_, i) => dailyPlan(shiftDay("2026-12-13", i)).key));
    expect(keys.size).toBe(12);
  });

  it("gives a key different string sets from one round of keys to the next", () => {
    const a = dailyPlan("2026-12-13");
    const b = dailyPlan(shiftDay("2026-12-13", 12));
    expect(b.key).toBe(a.key);
    expect(b.set).not.toBe(a.set);
  });

  it("rolls a progression in the day's mode", () => {
    for (let i = 0; i < 20; i++) {
      const day = shiftDay("2026-12-13", i);
      expect(presetsFor("minor").map((p) => p.id)).toContain(dailyPlan(day, "minor").preset);
      expect(presetsFor("major").map((p) => p.id)).toContain(dailyPlan(day, "major").preset);
    }
  });

  it("rerolls to a different progression", () => {
    const current = presetsFor("minor")[0].id;
    for (let i = 0; i < 10; i++) expect(rollPreset(current, "minor")).not.toBe(current);
  });
});

describe("blockUrl", () => {
  const plan = { key: "F#", scale: "minor", set: "Strings 5–3", inversion: "first", preset: "minor-pop" };

  it("opens each practice page with the day's settings", () => {
    expect(blockUrl(0, plan)).toBe("/practice/legato?key=F%23&scale=minor");
    expect(blockUrl(1, plan)).toBe("/practice/triads?drill=key&root=F%23&quality=minor&strings=5-3&inversion=first");
    expect(blockUrl(2, plan, 90)).toBe("/practice/progressions?key=F%23&prog=minor-pop&voicing=triads&play=strum&bpm=90");
  });

  it("writes a link the progression page reads back", () => {
    const query = blockUrl(2, plan, 90).split("?")[1];
    expect(fromParams(new URLSearchParams(query))).toMatchObject({
      key: "F#",
      preset: "minor-pop",
      style: "triads",
      play: "strum",
      bpm: 90,
    });
  });

  it("finds the block a page belongs to", () => {
    expect(blockForPath("/practice/triads")).toBe(1);
    expect(blockForPath("/practice/progressions")).toBe(2);
    expect(blockForPath("/practice")).toBe(-1);
    expect(setParam("Strings 3–1")).toBe("3-1");
  });
});

describe("the log", () => {
  it("reads junk as an empty log", () => {
    expect(readLog("not json")).toEqual(emptyLog());
    expect(readLog(null)).toEqual(emptyLog());
    expect(readLog(JSON.stringify({ settings: { scale: "lydian" }, days: { bad: {} }, run: { day: "x" } }))).toEqual(emptyLog());
  });

  it("carries over days saved by the routine's first version", () => {
    const old = {
      plan: { key: "F", set: "Strings 4–2", inversion: "root", pattern: 0, preset: "minor-rock", scale: "minor" },
      block: 1,
      elapsed: [300, 40, 0],
      legato: { pattern: 0, bpm: 40, clean: 30 },
      triads: { bpm: 60 },
      progressions: { bpm: 80 },
    };
    const log = readLog(JSON.stringify({ days: { "2026-12-13": old } }));
    const day = log.days["2026-12-13"];
    expect(day.bpm).toEqual({ legato: 30, triads: 60, progressions: 80 });
    expect(day.block).toBe(1);
    expect(day.elapsed).toEqual([300, 40, 0]);
    expect(blockUrl(day.block, day.plan, day.bpm.progressions)).toMatch(/^\/practice\/triads\?/);
  });

  it("keeps a running routine only for a day it has", () => {
    const day = { plan: dailyPlan("2026-12-13"), block: 1, elapsed: [300, 20, 0], bpm: {} };
    const log = readLog(JSON.stringify({ days: { "2026-12-13": day }, run: { day: "2026-12-13", running: 1, collapsed: 0 } }));
    expect(log.run).toEqual({ day: "2026-12-13", running: true, collapsed: false });
  });

  it("makes today's entry from the daily plan and the last progression tempo", () => {
    const log = emptyLog();
    const entry = dayEntry(log, "2026-12-13");
    expect(entry.plan).toEqual(dailyPlan("2026-12-13"));
    expect(entry.block).toBe(0);
    expect(entry.elapsed).toEqual([0, 0, 0]);
    expect(entry.bpm.progressions).toBe(START_BPM);

    log.days["2026-12-11"] = { plan: entry.plan, elapsed: [0, 0, 400], bpm: { progressions: 100 } };
    expect(dayEntry(log, "2026-12-13").bpm.progressions).toBe(100);
    expect(lastTempo(log, "legato", "2026-12-13")).toBe(null);
    // A day's own entry doesn't count as an earlier one.
    expect(lastTempo(log, "progressions", "2026-12-11")).toBe(null);
  });

  it("counts days in a row with a minute or more on the clock", () => {
    const log = emptyLog();
    const on = { elapsed: [120, 0, 0] };
    log.days["2026-12-10"] = on;
    log.days["2026-12-11"] = on;
    log.days["2026-12-12"] = on;
    expect(streak(log, "2026-12-13")).toBe(3);
    log.days["2026-12-13"] = { elapsed: [30, 0, 0] };
    expect(streak(log, "2026-12-13")).toBe(3);
    log.days["2026-12-13"] = on;
    expect(streak(log, "2026-12-13")).toBe(4);
    delete log.days["2026-12-11"];
    expect(streak(log, "2026-12-13")).toBe(2);
  });

  it("lists a block's tempos day by day", () => {
    const log = emptyLog();
    log.days["2026-12-12"] = { elapsed: [300, 420, 30], bpm: { legato: 50, triads: 70, progressions: 90 } };
    expect(history(log, "2026-12-13", "legato", 3)).toEqual([
      { day: "2026-12-11", bpm: null },
      { day: "2026-12-12", bpm: 50 },
      { day: "2026-12-13", bpm: null },
    ]);
    expect(history(log, "2026-12-13", "triads", 3)[1].bpm).toBe(70);
    // Less than a minute on progressions that day: not logged.
    expect(history(log, "2026-12-13", "progressions", 3)[1].bpm).toBe(null);
  });

  it("times the blocks by length", () => {
    expect(blockSeconds("short")).toEqual([300, 420, 480]);
    expect(blockSeconds("full").reduce((a, b) => a + b, 0)).toBe(25 * 60);
    expect(BLOCKS.map((b) => b.id)).toEqual(["legato", "triads", "progressions"]);
  });
});

describe("resetting a day", () => {
  it("clears the day's time and tempos but keeps the plan", () => {
    const log = emptyLog();
    log.days["2026-12-12"] = { ...dayEntry(log, "2026-12-12"), block: 3, bpm: { legato: 60, triads: 70, progressions: 96 } };
    const today = dayEntry(log, "2026-12-13");
    today.plan = { ...today.plan, key: "E", set: "5-3" };
    today.block = 2;
    today.elapsed = [300, 420, 12];
    today.bpm = { legato: 70, triads: 80, progressions: 110 };
    log.days["2026-12-13"] = today;

    const fresh = resetDay(log, "2026-12-13");
    expect(fresh.block).toBe(0);
    expect(fresh.elapsed).toEqual([0, 0, 0]);
    expect(fresh.bpm).toEqual({ legato: null, triads: null, progressions: 96 });
    expect(fresh.plan).toMatchObject({ key: "E", set: "5-3" });
    expect(started(today)).toBe(true);
    expect(started(fresh)).toBe(false);
  });

  it("makes a fresh day when there's nothing to reset", () => {
    const fresh = resetDay(emptyLog(), "2026-12-13");
    expect(fresh.block).toBe(0);
    expect(fresh.bpm.progressions).toBe(START_BPM);
  });
});
