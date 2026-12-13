import { describe, it, expect } from "vitest";
import {
  BLOCKS,
  blockSeconds,
  dayKey,
  dayNumber,
  shiftDay,
  dailyPlan,
  presetsFor,
  rollPreset,
  keyTriads,
  keyClimb,
  progressionSettings,
  readLog,
  emptyLog,
  dayEntry,
  startTempo,
  cleanRun,
  streak,
  history,
  START_BPM,
} from "./plan.js";
import { buildSession } from "../session.js";
import { STRING_SETS } from "../triads/drills.js";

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
    expect(tomorrow.pattern).not.toBe(today.pattern);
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

describe("keyTriads", () => {
  it("lists the key's seven triads", () => {
    expect(keyTriads("A", "minor")).toEqual(["Am", "Bdim", "C", "Dm", "Em", "F", "G"]);
    expect(keyTriads("C", "major")).toEqual(["C", "Dm", "Em", "F", "G", "Am", "Bdim"]);
  });

  it("spells from the friendlier name of the tonic", () => {
    // C# major would need E# and B#; D♭ major doesn't.
    expect(keyTriads("C#", "major")[0]).toBe("Db");
    expect(keyTriads("C#", "minor")[0]).toBe("C#m");
  });
});

describe("keyClimb", () => {
  it("climbs the key's triads on one string set and comes back down", () => {
    const bars = keyClimb({ key: "A", scale: "minor", set: STRING_SETS[0].id, inversion: "root" });
    const names = bars.map((b) => b.chord);
    expect(names.slice(0, 8)).toEqual(["Am", "Bdim", "C", "Dm", "Em", "F", "G", "Am"]);
    expect(names.slice(8)).toEqual(["G", "F", "Em", "Dm", "C", "Bdim"]);
    bars.forEach((b, i) => {
      expect(b.index).toBe(i);
      expect(b.voicing.set).toBe(STRING_SETS[0].id);
      expect(b.events.length).toBeGreaterThan(0);
    });
  });

  it("climbs straight up the neck while there is room", () => {
    const bars = keyClimb({ key: "C", scale: "major", set: "Strings 5–3", inversion: "first" });
    const mid = (v) => v.frets.reduce((a, f) => a + f, 0) / 3;
    for (let i = 1; i < 7; i++) expect(mid(bars[i].voicing)).toBeGreaterThan(mid(bars[i - 1].voicing));
  });

  it("works in every key, string set and inversion", () => {
    for (const key of ["C", "C#", "Eb", "F#", "Ab", "B"]) {
      for (const set of STRING_SETS) {
        for (const inversion of ["root", "first", "second"]) {
          for (const scale of ["minor", "major"]) {
            const bars = keyClimb({ key, scale, set: set.id, inversion });
            // All seven chords and the octave, then back down.
            expect(bars.length, `${key} ${scale} ${set.id} ${inversion}`).toBe(14);
          }
        }
      }
    }
  });
});

describe("progressionSettings", () => {
  it("strums the progression twice with triads on the day's string set", () => {
    const set = "Strings 5–3";
    const session = buildSession(progressionSettings({ key: "A", preset: "minor-pop", set }));
    expect(new Set(session.bars.map((b) => b.pass))).toEqual(new Set([0, 1]));
    session.bars.forEach((b) => {
      expect(b.technique).toBe("strum");
      expect(b.voicing.set).toBe(set);
    });
  });
});

describe("the log", () => {
  it("reads junk as an empty log", () => {
    expect(readLog("not json")).toEqual(emptyLog());
    expect(readLog(null)).toEqual(emptyLog());
    expect(readLog(JSON.stringify({ settings: { scale: "lydian" }, days: { bad: {} } }))).toEqual(emptyLog());
  });

  it("makes today's entry from the daily plan and the last tempos", () => {
    const log = emptyLog();
    const entry = dayEntry(log, "2026-12-13");
    expect(entry.plan.key).toBe(dailyPlan("2026-12-13").key);
    expect(entry.block).toBe(0);
    expect(entry.elapsed).toEqual([0, 0, 0]);
    expect(entry.legato.bpm).toBe(START_BPM.legato);
    expect(entry.triads.bpm).toBe(START_BPM.triads);
    expect(entry.progressions.bpm).toBe(START_BPM.progressions);
  });

  it("starts legato at the last clean tempo for the same pattern", () => {
    const log = emptyLog();
    log.days["2026-12-10"] = { legato: { pattern: 0, bpm: 70, clean: 60 }, triads: { bpm: 70 } };
    log.days["2026-12-11"] = { legato: { pattern: 1, bpm: 40, clean: null } };
    expect(startTempo(log, "legato", "2026-12-13", 0)).toBe(60);
    expect(startTempo(log, "legato", "2026-12-13", 1)).toBe(40);
    expect(startTempo(log, "triads", "2026-12-13")).toBe(70);
    expect(startTempo(log, "progressions", "2026-12-13")).toBe(START_BPM.progressions);
    // Today's own entry doesn't count as an earlier day.
    expect(startTempo(log, "triads", "2026-12-10")).toBe(START_BPM.triads);
  });

  it("raises the tempo after a clean run and keeps the best clean tempo", () => {
    let legato = { pattern: 0, bpm: 50, clean: null };
    legato = cleanRun(legato, 50);
    expect(legato).toEqual({ pattern: 0, bpm: 60, clean: 50 });
    legato = cleanRun({ ...legato, bpm: 40 }, 40);
    expect(legato.clean).toBe(50);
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
    log.days["2026-12-12"] = { elapsed: [300, 420, 30], legato: { pattern: 0, bpm: 60, clean: 50 }, triads: { bpm: 70 }, progressions: { bpm: 90 } };
    const legato = history(log, "2026-12-13", "legato", { count: 3, pattern: 0 });
    expect(legato).toEqual([
      { day: "2026-12-11", bpm: null },
      { day: "2026-12-12", bpm: 50 },
      { day: "2026-12-13", bpm: null },
    ]);
    expect(history(log, "2026-12-13", "legato", { count: 3, pattern: 1 })[1].bpm).toBe(null);
    expect(history(log, "2026-12-13", "triads", { count: 3 })[1].bpm).toBe(70);
    // Less than a minute on progressions that day: not logged.
    expect(history(log, "2026-12-13", "progressions", { count: 3 })[1].bpm).toBe(null);
  });

  it("times the blocks by length", () => {
    expect(blockSeconds("short")).toEqual([300, 420, 480]);
    expect(blockSeconds("full").reduce((a, b) => a + b, 0)).toBe(25 * 60);
    expect(BLOCKS.map((b) => b.id)).toEqual(["legato", "triads", "progressions"]);
  });
});
