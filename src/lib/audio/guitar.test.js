import { describe, it, expect } from "vitest";
import { planNotes } from "./guitar.js";

const steady = () => 0.5;

describe("planNotes", () => {
  it("strums short gaps and lets every string ring", () => {
    const plan = planNotes([40, 47, 52, 56, 59, 64], 15, steady);
    expect(plan.map((n) => n.midi)).toEqual([40, 47, 52, 56, 59, 64]);
    expect(plan[0].at).toBe(0);
    expect(plan[5].at).toBeCloseTo(0.075, 5);
    expect(plan.every((n) => n.until === null)).toBe(true);
  });

  it("accents the bass string of a downstroke", () => {
    const plan = planNotes([40, 47, 52], 15, steady);
    expect(plan[0].velocity).toBeGreaterThan(plan[2].velocity);
  });

  it("picks long gaps one note at a time, each ringing into the next", () => {
    const plan = planNotes([57, 60, 64, 69], 280, steady);
    expect(plan.map((n) => n.at)).toEqual([0, 0.28, 0.56, 0.84]);
    expect(plan[0].until).toBeCloseTo(0.56, 5);
    expect(plan[1].until).toBeCloseTo(0.84, 5);
    expect(plan[2].until).toBeNull();
    expect(plan[3].until).toBeNull();
  });

  it("skips muted strings but keeps each note's original index", () => {
    const plan = planNotes([null, 48, 52, "55", undefined, 64], 15, steady);
    expect(plan.map((n) => [n.midi, n.index])).toEqual([[48, 1], [52, 2], [55, 3], [64, 5]]);
  });

  it("keeps velocities in range", () => {
    const plan = planNotes([40, 45, 50, 55, 59, 64], 15);
    plan.forEach((n) => {
      expect(n.velocity).toBeGreaterThanOrEqual(0.3);
      expect(n.velocity).toBeLessThanOrEqual(1);
    });
  });
});
