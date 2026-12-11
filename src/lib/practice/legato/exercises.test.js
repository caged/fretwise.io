import { describe, expect, it } from "vitest";
import {
  WORKOUTS,
  BEATS,
  articulate,
  backingBar,
  barChords,
  buildWorkout,
  chordVoicing,
  rootFret,
  scaleShape,
} from "./exercises.js";

describe("rootFret", () => {
  it("puts the root on the low E string between frets 2 and 13", () => {
    expect(rootFret("G")).toBe(3);
    expect(rootFret("A")).toBe(5);
    expect(rootFret("E")).toBe(12);
    expect(rootFret("F")).toBe(13);
    expect(rootFret("F#")).toBe(2);
    expect(rootFret("Bb")).toBe(6);
  });
});

describe("scaleShape", () => {
  it("lays G major out three notes per string from the 3rd fret", () => {
    const frets = scaleShape("G", "major").map((string) => string.map((n) => n.fret));
    expect(frets).toEqual([
      [3, 5, 7],
      [3, 5, 7],
      [4, 5, 7],
      [4, 5, 7],
      [5, 7, 8],
      [5, 7, 8],
    ]);
  });

  it("starts the minor shape on the root and keeps a hand-sized span", () => {
    const shape = scaleShape("A", "minor");
    expect(shape[0][0]).toMatchObject({ fret: 5, note: "A2" });
    shape.forEach((string) => {
      const frets = string.map((n) => n.fret);
      expect(Math.max(...frets) - Math.min(...frets)).toBeLessThanOrEqual(4);
    });
  });
});

describe("WORKOUTS", () => {
  it.each(WORKOUTS.map((w) => [w.id, w]))("%s fills every beat exactly", (_, workout) => {
    workout.patterns.forEach((pattern) =>
      pattern.bars.forEach((bar) => {
        expect(bar).toHaveLength(BEATS);
        bar.forEach((b) => {
          expect(b.durs).toHaveLength(b.refs.length);
          expect(b.durs.reduce((x, y) => x + y, 0)).toBeCloseTo(1, 9);
          b.refs.forEach(([string, step]) => {
            expect(string).toBeGreaterThanOrEqual(0);
            expect(string).toBeLessThan(6);
            expect([0, 1, 2]).toContain(step);
          });
        });
      }),
    );
  });
});

describe("articulate", () => {
  const notes = [
    { string: 3, fret: 5 },
    { string: 3, fret: 7 },
    { string: 3, fret: 5 },
    { string: 4, fret: 5 },
    { string: 4, fret: 5 },
    { string: 3, fret: 7 },
  ];

  it("picks a new string and slurs the rest for legato", () => {
    expect(articulate(notes, "legato").map((a) => a.how)).toEqual(["pick", "hammer", "pull", "pick", "pick", "pick"]);
  });

  it("alternates down and up for alternate picking", () => {
    expect(articulate(notes, "alternate").map((a) => a.stroke)).toEqual(["down", "up", "down", "up", "down", "up"]);
  });

  it("starts again after a held note", () => {
    const held = [
      { string: 0, fret: 5, dur: 0.25 },
      { string: 0, fret: 7, dur: 1 },
      { string: 0, fret: 8, dur: 0.25 },
    ];
    expect(articulate(held, "legato").map((a) => a.how)).toEqual(["pick", "hammer", "pick"]);
    expect(articulate(held, "alternate").map((a) => a.stroke)).toEqual(["down", "up", "down"]);
  });

  it("plucks a higher new string with a finger for hybrid picking", () => {
    expect(articulate(notes, "hybrid").map((a) => a.how)).toEqual(["pick", "hammer", "pull", "finger", "pick", "pick"]);
  });
});

// Fret, then h or p when it's slurred: "5 7h 8h".
const tab = (bar) =>
  bar.notes.map((n) => `${"EADGBe"[n.string]}${n.fret}${n.how === "hammer" ? "h" : n.how === "pull" ? "p" : ""}`).join(" ");

describe("buildWorkout", () => {
  const { patterns, bars } = buildWorkout({ workout: "workout", tonic: "A", scale: "minor" });

  it("plays Pattern 1 as written: up the shape and back down", () => {
    expect(tab(patterns[0].bars[0])).toBe(
      "E5 E7h E8h A5 A7h A8h D5 D7h D9h G5 G7h G9h B6 B8h B10h e7 e8h e10h",
    );
    expect(tab(patterns[0].bars[1])).toBe(
      "e10 e8p e7p B10 B8p B6p G9 G7p G5p D9 D7p D5p A8 A7p A5p E8 E7p E5p",
    );
  });

  it("times Pattern 1 in 16ths, with a triplet on the back half of beats 2 and 4", () => {
    const beats = patterns[0].bars[0].notes.map((n) => +n.beat.toFixed(3));
    expect(beats.slice(0, 9)).toEqual([0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.667, 1.833]);
    expect(beats.slice(9)).toEqual([2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.667, 3.833]);
  });

  it("plays Pattern 2 in sextuplets, ending 7 h 8 p 5 on 3, & and 4", () => {
    expect(tab(patterns[1].bars[0])).toBe(
      "E5 E7h E8h A5 A7h A8h D5 D7h D9h G5 G7h G9h B6 B8h B10h e7 e8h e10h e10 e8p e7p B10 B8p B6p",
    );
    expect(tab(patterns[1].bars[1])).toBe("G9 G7p G5p D9 D7p D5p A8 A7p A5p E8 E7p E5p E7 E8h E5p");
    expect(patterns[1].bars[1].notes.slice(-3).map((n) => n.beat)).toEqual([2, 2.5, 3]);
    expect(patterns[1].bars[1].notes.at(-1).dur).toBe(1);
  });

  it("plays Pattern 1 three times, then Pattern 2 once", () => {
    expect(bars.map((b) => `${b.pattern}${b.rep}`).join(" ")).toBe("00 00 01 01 02 02 10 10");
    expect(bars.map((b) => b.tabIndex)).toEqual([0, 1, 0, 1, 0, 1, 2, 3]);
  });

  it("keeps the same chords under every rep of a pattern", () => {
    expect(bars.map((b) => b.chord)).toEqual(["Am", "F", "Am", "F", "Am", "F", "C", "G"]);
    expect(barChords("G", "major", 4, 1)).toEqual(["G", "Em", "C", "D"]);
  });

  it("moves the whole workout to a new key", () => {
    const inC = buildWorkout({ workout: "workout", tonic: "C", scale: "minor" });
    bars.forEach((bar, b) => bar.notes.forEach((note, n) => expect(inC.bars[b].notes[n].fret - note.fret).toBe(3)));
  });
});

describe("backing", () => {
  it("voices the bass in the second octave and the pad above it", () => {
    expect(chordVoicing("Am")).toEqual({ bass: 45, pad: [57, 60, 64] });
  });

  it("plays a rock beat with eighth-note bass", () => {
    const bar = backingBar("C");
    expect(bar.filter((e) => e.part === "hat")).toHaveLength(8);
    expect(backingBar("C", { bpm: 50 }).filter((e) => e.part === "hat")).toHaveLength(16);
    expect(bar.filter((e) => e.part === "snare").map((e) => e.beat)).toEqual([1, 3]);
    expect(bar.filter((e) => e.part === "bass")).toHaveLength(8);
    expect(bar.filter((e) => e.part === "pad")).toHaveLength(1);
  });
});
