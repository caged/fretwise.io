import { describe, expect, it } from "vitest";
import { MAX_ROW, barWidth, splitRows } from "./layout.js";
import { LEFT } from "../tab/staff.js";
import { buildWorkout } from "./exercises.js";

describe("splitRows", () => {
  const { patterns } = buildWorkout({ workout: "workout", tonic: "A", scale: "minor" });

  it("keeps every bar, in order", () => {
    for (const pattern of patterns) {
      expect(splitRows(pattern.bars).flat()).toEqual(pattern.bars);
    }
  });

  it("keeps rows within the widest a row gets, unless one bar is wider", () => {
    for (const pattern of patterns) {
      for (const row of splitRows(pattern.bars)) {
        const width = LEFT + row.reduce((sum, bar) => sum + barWidth(bar), 0);
        expect(row.length === 1 || width <= MAX_ROW).toBe(true);
      }
    }
  });

  it("puts bars that fit on one row", () => {
    const bars = patterns[0].bars;
    expect(splitRows(bars, 100000)).toEqual([bars]);
  });
});
