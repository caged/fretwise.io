import { describe, it, expect } from "vitest";
import { Scale } from "tonal";
import frets from "./index.js";
import { partition, chunk, rotate, oneBox } from "./utils";

describe("utils tests", () => {
  it("should partition array", () => {
    const data = partition([1, 2, 3], 2, 7);
    expect(data).toEqual([
      [1, 2],
      [2, 3],
      [3, 1],
      [1, 2],
      [2, 3],
      [3, 1],
      [1, 2],
    ]);
  });

  it("should partition array at the given offset", () => {
    const data = partition([1, 2, 3], 2, 4, 1);
    expect(data).toEqual([
      [2, 3],
      [3, 1],
      [1, 2],
      [2, 3],
    ]);
  });

  it("should chunk an array into the given chunks", () => {
    const a = [1, 2, 3];

    expect(chunk(a, 0, 2)).toEqual([1, 2]);
    expect(chunk(a, 1, 2)).toEqual([2, 3]);
    expect(chunk(a, 2, 2)).toEqual([3, 1]);
    expect(chunk(a, 3, 2)).toEqual([1, 2]);
    expect(chunk(a, 4, 2)).toEqual([2, 3]);
    expect(chunk(a, 5, 2)).toEqual([3, 1]);
    expect(chunk(a, 6, 2)).toEqual([1, 2]);
    expect(chunk(a, 7, 2)).toEqual([2, 3]);
  });

  it("should rotate an array", () => {
    const a = [1, 2, 3];
    expect(rotate(a, 0)).toEqual([1, 2, 3]);
    expect(rotate(a, 1)).toEqual([2, 3, 1]);
    expect(rotate(a, 2)).toEqual([3, 1, 2]);
    expect(rotate(a, 3)).toEqual([1, 2, 3]);
  });

  describe("oneBox", () => {
    const at = (...list) => list.map((fret) => ({ fret }));
    const fretsOf = (notes) => notes.map((note) => note.fret);

    it("keeps a single box as it is", () => {
      expect(fretsOf(oneBox(at(5, 7, 8, 5, 7)))).toEqual([5, 7, 8, 5, 7]);
      expect(oneBox([])).toEqual([]);
    });

    it("drops the octave-up repeat of a box", () => {
      expect(fretsOf(oneBox(at(3, 4, 6, 15, 3, 5, 6, 15)))).toEqual([3, 4, 6, 3, 5, 6]);
    });

    it("keeps the whole box over a sliver of it at the nut", () => {
      expect(fretsOf(oneBox(at(1, 10, 11, 13, 0, 1, 10, 12, 13)))).toEqual([10, 11, 13, 10, 12, 13]);
    });

    it("keeps the lower box when both are whole", () => {
      expect(fretsOf(oneBox(at(0, 2, 3, 12, 14, 15)))).toEqual([0, 2, 3]);
    });

    it("plays the C shape of C minor on frets 3 to 6 only", () => {
      const board = frets(["E2", "A2", "D3", "G3", "B3", "E4"], 16, Scale.get("C minor"));
      const inC = board.strings.flat().filter((note) => note.interval && note.positions.CAGED?.includes(3));
      const box = oneBox(inC);
      expect(Math.min(...box.map((n) => n.fret))).toBe(3);
      expect(Math.max(...box.map((n) => n.fret))).toBe(6);
      expect(box.length).toBe(inC.length - 6);
    });
  });
});
