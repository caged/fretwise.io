import { describe, expect, it } from "vitest";
import { rateFor } from "./lead.js";

describe("rateFor", () => {
  it("turns frets into a playback rate on the same string", () => {
    expect(rateFor(55, 55)).toBe(1);
    expect(rateFor(67, 55)).toBeCloseTo(2);
    expect(rateFor(57, 55)).toBeCloseTo(1.1225, 4);
    expect(rateFor(53, 55)).toBeCloseTo(0.8909, 4);
  });
});
