import { describe, it, expect } from "vitest";
import {
  DEFAULTS,
  fromParams,
  toParams,
  randomState,
  reroll,
  sessionSettings,
  clampBpm,
  MAX_BPM,
} from "./state.js";
import { buildSession } from "../session.js";
import { ROOTS } from "../../theory.js";
import { PRESETS } from "../progressions.js";

describe("fromParams", () => {
  it("is null when the link names no key or progression", () => {
    expect(fromParams(new URLSearchParams(""))).toBeNull();
    expect(fromParams(new URLSearchParams("bpm=90"))).toBeNull();
  });

  it("reads every field", () => {
    const state = fromParams(
      new URLSearchParams("key=E&prog=minor-pop&voicing=triads&play=strum&strum=quarters&arp=travis&bpm=95"),
    );
    expect(state).toEqual({
      key: "E",
      preset: "minor-pop",
      style: "triads",
      play: "strum",
      strum: "quarters",
      arpeggio: "travis",
      bpm: 95,
    });
  });

  it("falls back to defaults for unknown values", () => {
    const state = fromParams(new URLSearchParams("key=H&prog=nope&voicing=x&bpm=abc"));
    expect(state).toEqual({ ...DEFAULTS });
  });

  it("clamps the tempo", () => {
    expect(fromParams(new URLSearchParams("key=C&bpm=999")).bpm).toBe(MAX_BPM);
  });
});

describe("toParams", () => {
  it("always carries the key and progression, and only changed extras", () => {
    expect(toParams({ ...DEFAULTS, key: "E", preset: "pop" }).toString()).toBe("key=E&prog=pop");
    expect(toParams({ ...DEFAULTS, bpm: 100, style: "barre" }).toString()).toBe(
      "key=A&prog=minor-rock&voicing=barre&bpm=100",
    );
  });

  it("round-trips through fromParams", () => {
    const state = { ...DEFAULTS, key: "F#", preset: "minor-blues", play: "arpeggio", arpeggio: "up", bpm: 120 };
    expect(fromParams(new URLSearchParams(toParams(state).toString()))).toEqual(state);
  });
});

describe("randomState", () => {
  it("picks a key and progression from the lists", () => {
    const state = randomState(() => 0.999);
    expect(state.key).toBe(ROOTS.at(-1));
    expect(state.preset).toBe(PRESETS.at(-1).id);
    expect(randomState(() => 0).key).toBe(ROOTS[0]);
  });
});

describe("reroll", () => {
  it("changes the key or progression and keeps the rest", () => {
    const state = { ...DEFAULTS, style: "barre", bpm: 110 };
    const next = reroll(state);
    expect(next.key !== state.key || next.preset !== state.preset).toBe(true);
    expect(next.style).toBe("barre");
    expect(next.bpm).toBe(110);
  });
});

describe("sessionSettings", () => {
  it("plays every stage twice for the routine", () => {
    const { stages } = sessionSettings(DEFAULTS);
    expect(Object.values(stages).map((s) => [s.on, s.passes])).toEqual([
      [true, 2],
      [true, 2],
      [true, 2],
    ]);
  });

  it("plays one technique on its own", () => {
    const settings = sessionSettings({ ...DEFAULTS, play: "arpeggio", arpeggio: "travis" });
    expect(settings.stages.arpeggio).toEqual({ on: true, pattern: "travis", passes: 12 });
    expect(settings.stages.strum.on).toBe(false);
    const session = buildSession(settings);
    expect(session.bars.every((bar) => bar.technique === "arpeggio")).toBe(true);
  });
});

describe("clampBpm", () => {
  it("rounds and keeps the tempo in range", () => {
    expect(clampBpm(10)).toBe(40);
    expect(clampBpm(80.4)).toBe(80);
  });
});
