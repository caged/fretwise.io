import { describe, it, expect } from "vitest";
import { Scale } from "tonal";
import frets from "../../frets";
import { tunings } from "../index.js";
import { wholeNeck } from "./wholeNeck.js";

const board = (name) => frets(tunings.get("Standard"), 16, Scale.get(name));

describe("wholeNeck", () => {
  it("runs root to root across the board, low to high, each pitch once", () => {
    const run = wholeNeck(board("A minor pentatonic"));
    const midis = run.map((n) => n.midi);
    expect(midis[0]).toBe(45); // A2, fret 5 on the low E
    expect(midis.at(-1)).toBe(69); // A4, the highest A on 15 frets
    expect(midis).toEqual([...midis].sort((a, b) => a - b));
    expect(new Set(midis).size).toBe(midis.length);
    expect(midis).toEqual([45, 48, 50, 52, 55, 57, 60, 62, 64, 67, 69]);
  });

  it("lists every cell a pitch sits in", () => {
    const a2 = wholeNeck(board("A minor pentatonic")).find(
      (n) => n.midi === 45
    );
    expect(a2.cells.sort()).toEqual(["4-0", "5-5"]);
  });
});
