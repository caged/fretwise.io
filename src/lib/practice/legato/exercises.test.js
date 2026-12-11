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
  it.each(WORKOUTS.map((w) => [w.id, w]))("%s has two patterns of full 4/4 bars", (_, workout) => {
    expect(workout.patterns).toHaveLength(2);
    workout.patterns.forEach((pattern) =>
      pattern.bars.forEach((bar) => {
        expect(bar).toHaveLength(BEATS);
        bar.forEach((b) => {
          expect(b.refs).toHaveLength(b.div);
          b.refs.forEach(([string, step]) => {
            expect(string).toBeGreaterThanOrEqual(0);
            expect(string).toBeLessThan(6);
            expect([0, 1, 2]).toContain(step);
          });
        });
      }),
    );
  });

  it("changes note value from beat to beat", () => {
    const { patterns } = buildWorkout({ workout: "ladder" });
    expect(patterns[0].bars.map((b) => b.beats.join(""))).toEqual(["3361", "2461"]);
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

  it("keeps alternate picking's downstrokes on the beat after a held note", () => {
    const { bars } = buildWorkout({ workout: "ladder", tonic: "E", scale: "minor", technique: "alternate" });
    const afterHeld = bars[1].notes[0];
    expect(afterHeld).toMatchObject({ beat: 0, stroke: "down" });
    expect(bars[1].notes[1].stroke).toBe("up");
  });

  it("plucks a higher new string with a finger for hybrid picking", () => {
    expect(articulate(notes, "hybrid").map((a) => a.how)).toEqual(["pick", "hammer", "pull", "finger", "pick", "pick"]);
  });
});

describe("buildWorkout", () => {
  it("transposes the same workout to a new key", () => {
    const inA = buildWorkout({ workout: "top", tonic: "A", scale: "minor" });
    const inC = buildWorkout({ workout: "top", tonic: "C", scale: "minor" });
    const shift = inC.bars[0].notes[0].midi - inA.bars[0].notes[0].midi;
    expect(shift).toBe(3);
    inA.bars.forEach((bar, b) =>
      bar.notes.forEach((note, n) => expect(inC.bars[b].notes[n].fret - note.fret).toBe(shift)),
    );
  });

  it("times every beat by its own note value", () => {
    const { bars } = buildWorkout({ workout: "ladder", tonic: "A", scale: "minor" });
    const beats = bars[0].notes.map((n) => +n.beat.toFixed(3));
    expect(beats.slice(0, 7)).toEqual([0, 0.333, 0.667, 1, 1.333, 1.667, 2]);
    expect(beats.slice(6, 13)).toEqual([2, 2.167, 2.333, 2.5, 2.667, 2.833, 3]);
    expect(bars[0].notes.at(-1)).toMatchObject({ beat: 3, dur: 1 });
  });

  it("plays each pattern for its reps, then the next", () => {
    const { bars } = buildWorkout({ workout: "ladder", reps: 3 });
    expect(bars).toHaveLength(12);
    expect(bars.map((b) => `${b.pattern}${b.rep}`).join(" ")).toBe(
      "00 00 01 01 02 02 10 10 11 11 12 12",
    );
    expect(bars.map((b) => b.tabIndex)).toEqual([0, 1, 0, 1, 0, 1, 2, 3, 2, 3, 2, 3]);
  });

  it("keeps the same chords under every rep of a pattern", () => {
    const { bars, patterns } = buildWorkout({ workout: "ladder", tonic: "A", scale: "minor" });
    expect(bars.map((b) => b.chord).slice(0, 6)).toEqual(["Am", "F", "Am", "F", "Am", "F"]);
    expect(patterns[1].bars.map((b) => b.chord)).toEqual(["C", "G"]);
    expect(barChords("G", "major", 4, 1)).toEqual(["G", "Em", "C", "D"]);
  });

  it("slurs inside a string and picks each new one for legato", () => {
    const { bars } = buildWorkout({ workout: "ladder", tonic: "A", scale: "minor" });
    expect(bars[2].notes.slice(0, 7).map((n) => n.how)).toEqual(["pick", "hammer", "hammer", "pick", "hammer", "hammer", "pick"]);
    expect(bars[2].notes.slice(7, 12).map((n) => n.how)).toEqual(["hammer", "hammer", "pull", "pull", "hammer"]);
  });

  it("picks again after a held note, even on the same string", () => {
    const { bars } = buildWorkout({ workout: "top", tonic: "A", scale: "minor" });
    // Turns ends on a held high E note and starts again on the high E.
    const turns = bars.filter((b) => b.pattern === 1);
    expect(turns[1].notes.at(-1)).toMatchObject({ string: 5, div: 1 });
    expect(turns[2].notes[0]).toMatchObject({ string: 5, how: "pick" });
  });

  it("puts the low-string workout three strings down", () => {
    const top = buildWorkout({ workout: "top" });
    const low = buildWorkout({ workout: "low" });
    low.bars[0].notes.forEach((n, i) => expect(n.string).toBe(top.bars[0].notes[i].string - 3));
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
