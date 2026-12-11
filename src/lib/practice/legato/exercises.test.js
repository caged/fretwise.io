import { describe, expect, it } from "vitest";
import {
  EXERCISES,
  BEATS,
  articulate,
  backingBar,
  barChords,
  buildExercise,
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

describe("EXERCISES", () => {
  it.each(EXERCISES.map((e) => [e.id, e]))("%s fills every bar exactly", (_, exercise) => {
    exercise.bars.forEach((bar) => {
      const units = bar.notes.reduce((sum, n) => sum + (Array.isArray(n) ? 1 : n.len), 0);
      expect(units).toBe(bar.div * BEATS);
    });
  });

  it("climbs the ladder from eighths to sextuplets", () => {
    const ladder = EXERCISES.find((e) => e.id === "ladder");
    expect(ladder.bars.map((b) => b.div)).toEqual([2, 2, 3, 3, 4, 4, 6, 6]);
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
    const { bars } = buildExercise({ exercise: "fours", tonic: "E", scale: "minor", technique: "alternate" });
    expect(bars[4].notes[0]).toMatchObject({ beat: 0, stroke: "down" });
    expect(bars[4].notes[1].stroke).toBe("up");
  });

  it("plucks a higher new string with a finger for hybrid picking", () => {
    expect(articulate(notes, "hybrid").map((a) => a.how)).toEqual(["pick", "hammer", "pull", "finger", "pick", "pick"]);
  });
});

describe("buildExercise", () => {
  it("transposes the same exercise to a new key", () => {
    const inA = buildExercise({ exercise: "pedal", tonic: "A", scale: "minor" });
    const inC = buildExercise({ exercise: "pedal", tonic: "C", scale: "minor" });
    const shift = inC.bars[0].notes[0].midi - inA.bars[0].notes[0].midi;
    expect(shift).toBe(3);
    inA.bars.forEach((bar, b) =>
      bar.notes.forEach((note, n) => expect(inC.bars[b].notes[n].fret - note.fret).toBe(shift)),
    );
  });

  it("times notes in beats from the bar line", () => {
    const { bars } = buildExercise({ exercise: "climb", tonic: "E", scale: "minor" });
    expect(bars[0].notes.map((n) => n.beat).slice(0, 4)).toEqual([0, 1 / 3, 2 / 3, 1]);
    expect(bars.at(-1).notes.at(-1)).toMatchObject({ beat: 3, dur: 1, fret: 12, string: 0 });
  });

  it("puts a chord from the key under every bar", () => {
    const { chords } = buildExercise({ exercise: "ladder", tonic: "A", scale: "minor" });
    expect(chords).toEqual(["Am", "Am", "F", "F", "C", "C", "G", "G"]);
    expect(barChords("G", "major", 4, 1)).toEqual(["G", "Em", "C", "D"]);
  });
});

describe("backing", () => {
  it("voices the bass in the second octave and the pad above it", () => {
    expect(chordVoicing("Am")).toEqual({ bass: 45, pad: [57, 60, 64] });
  });

  it("plays a rock beat with eighth-note bass", () => {
    const bar = backingBar("C");
    expect(bar.filter((e) => e.part === "snare").map((e) => e.beat)).toEqual([1, 3]);
    expect(bar.filter((e) => e.part === "bass")).toHaveLength(8);
    expect(bar.filter((e) => e.part === "pad")).toHaveLength(1);
  });
});
