import { describe, expect, it } from "vitest";
import { LICKS, BEATS, buildLick, countInFor, degreeChord, lickBarEvents, lickById, shiftFor, slowBluesBacking } from "./licks.js";

const intro = lickById("slow-blues-intro");

describe("LICKS", () => {
  it("fills every full bar exactly, and the pickup plus the last bar make one bar", () => {
    LICKS.forEach((lick) => {
      lick.bars.forEach((bar) => {
        bar.notes.forEach((note) => expect(note.beat).toBeLessThan(bar.length ?? BEATS));
      });
      const pickup = lick.bars.find((bar) => bar.pickup);
      if (pickup) expect(pickup.length + lick.bars.at(-1).length).toBeCloseTo(BEATS);
    });
  });
});

describe("shiftFor", () => {
  it("leaves the lick where it was taught in its own key", () => {
    expect(shiftFor(intro, "C")).toBe(0);
  });

  it("takes the nearest move that keeps every fret between 1 and 22", () => {
    expect(shiftFor(intro, "D")).toBe(2);
    expect(shiftFor(intro, "F")).toBe(5);
    expect(shiftFor(intro, "G")).toBe(-5);
    expect(shiftFor(intro, "A")).toBe(-3);
    // Up 6 or down 6 both fit: down, where the frets are wider.
    expect(shiftFor(intro, "F#")).toBe(-6);
  });
});

describe("degreeChord", () => {
  it("names the I7, IV7 and V7 of a key", () => {
    expect([1, 4, 5].map((d) => degreeChord("C", d))).toEqual(["C7", "F7", "G7"]);
    expect([1, 4, 5].map((d) => degreeChord("Bb", d))).toEqual(["Bb7", "Eb7", "F7"]);
    expect(degreeChord("F#", 5)).toBe("C#7");
  });
});

describe("buildLick", () => {
  it("plays the tab as written in C", () => {
    const { bars, low, high } = buildLick({ lick: intro.id, tonic: "C" });
    expect(bars.map((b) => b.chord)).toEqual(["G7", "C7", "F7", "C7", "G7"]);
    expect(bars[0].notes.map((n) => n.fret)).toEqual([10, 8, 9, 8, 10]);
    expect(bars[2].notes[0]).toMatchObject({ string: 4, fret: 16, midi: 75, bend: 2 });
    expect([low, high]).toEqual([7, 16]);
  });

  it("moves every fret by the same amount in another key", () => {
    const c = buildLick({ lick: intro.id, tonic: "C" });
    const a = buildLick({ lick: intro.id, tonic: "A" });
    a.bars.forEach((bar, i) =>
      bar.notes.forEach((note, k) => {
        expect(note.fret).toBe(c.bars[i].notes[k].fret - 3);
        expect(note.midi).toBe(c.bars[i].notes[k].midi - 3);
      }),
    );
    expect(a.bars[1].chord).toBe("A7");
  });

  it("times each note to the next one and lets chord notes ring together", () => {
    const { bars } = buildLick({ lick: intro.id, tonic: "C" });
    const triad = bars[1].notes.filter((n) => Math.abs(n.beat - 2) < 1e-6);
    expect(triad).toHaveLength(3);
    expect(triad[0].keep.sort()).toEqual(triad.map((n) => n.string).filter((s) => s !== triad[0].string).sort());
    // The B10 over the tied D10 keeps the D string ringing.
    const b10 = bars[3].notes.find((n) => n.string === 4);
    expect(b10.keep).toEqual([2]);
    expect(bars[4].notes[0].dur).toBeCloseTo(8 / 3);
  });
});

describe("countInFor", () => {
  it("counts up to the pickup's first note, or a whole bar from elsewhere", () => {
    const { bars } = buildLick({ lick: intro.id });
    expect(countInFor(bars, 0)).toBeCloseTo(8 / 3);
    expect(countInFor(bars, 2)).toBe(BEATS);
  });
});

describe("slowBluesBacking", () => {
  it("plays twelve eighths of hi-hat with kick on 1 and 3 and snare on 2 and 4", () => {
    const events = slowBluesBacking("C7");
    expect(events.filter((e) => e.part === "hat")).toHaveLength(12);
    expect(events.filter((e) => e.part === "kick").map((e) => e.beat)).toEqual([0, 2]);
    expect(events.filter((e) => e.part === "snare").map((e) => e.beat)).toEqual([1, 3]);
    expect(events.find((e) => e.part === "pad").midi).toHaveLength(4);
  });

  it("plays only the stretch asked for, counted from its start", () => {
    const events = slowBluesBacking("G7", 8 / 3, 4);
    expect(events.filter((e) => e.part === "hat")).toHaveLength(4);
    expect(events.find((e) => e.part === "snare").beat).toBeCloseTo(1 / 3);
    expect(Math.min(...events.map((e) => e.beat))).toBe(0);
  });
});

describe("lickBarEvents", () => {
  const { bars } = buildLick({ lick: intro.id });

  it("leaves ties silent and clicks on the bar's own beats", () => {
    const events = lickBarEvents(bars[3], { click: true, backing: false });
    expect(events.filter((e) => e.kind === "note")).toHaveLength(7);
    expect(events.filter((e) => e.kind === "click").map((e) => e.beat)).toEqual([0, 1, 2, 3]);
    const pickup = lickBarEvents(bars[0], { click: true, backing: false });
    expect(pickup.filter((e) => e.kind === "click").map((e) => +e.beat.toFixed(3))).toEqual([0.333]);
  });

  it("keeps the band out of a pickup straight after the count-in", () => {
    expect(lickBarEvents(bars[0], { first: true }).some((e) => e.kind === "band")).toBe(false);
    expect(lickBarEvents(bars[0], { first: false }).some((e) => e.kind === "band")).toBe(true);
  });
});

describe("open-string A7 lick", () => {
  const lick = lickById("open-strings");

  it("fills its 4/4 bars with sixteenths and its 3/4 bar with three beats", () => {
    const { bars } = buildLick({ lick: lick.id });
    expect(bars.map((b) => b.length)).toEqual([4, 4, 3, 4]);
    expect(bars.map((b) => b.meter)).toEqual(["4/4", "4/4", "3/4", "4/4"]);
    expect(bars.map((b) => b.showMeter)).toEqual([true, false, true, true]);
    expect(bars[0].notes).toHaveLength(16);
    expect(bars[0].notes.slice(0, 3).map((n) => [n.string, n.fret, n.how])).toEqual([
      [0, 4, "pick"],
      [0, 5, "slide"],
      [1, 0, "pick"],
    ]);
  });

  it("only moves up the neck, since its open strings can't go lower", () => {
    expect(shiftFor(lick, "A")).toBe(0);
    expect(shiftFor(lick, "G")).toBe(10);
    expect(shiftFor(lick, "Bb")).toBe(1);
    const { low, high } = buildLick({ lick: lick.id, tonic: "G" });
    expect([low, high]).toEqual([10, 17]);
  });

  it("plays a straight rock backing, cut to a 3/4 bar", () => {
    const { bars } = buildLick({ lick: lick.id });
    const band = lickBarEvents(bars[2], { bpm: 60 }).filter((e) => e.kind === "band");
    expect(band.some((e) => e.event.part === "snare" && e.beat === 3)).toBe(false);
    expect(band.find((e) => e.event.part === "pad").event.dur).toBe(3);
  });
});
