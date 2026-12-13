import { describe, it, expect } from "vitest";
import { roll } from "./roll.js";

describe("roll", () => {
  it("picks every field from its choices", () => {
    const next = roll({ key: "A", scale: "minor" }, { key: ["C", "D"], scale: ["major"] });
    expect(["C", "D"]).toContain(next.key);
    expect(next.scale).toBe("major");
  });

  it("always changes something", () => {
    for (let i = 0; i < 50; i++) {
      const next = roll({ key: "A", scale: "minor" }, { key: ["A", "B"], scale: ["minor", "major"] });
      expect(next.key !== "A" || next.scale !== "minor").toBe(true);
    }
  });

  it("only returns the fields it rolls", () => {
    expect(Object.keys(roll({ a: 1, b: 2 }, { a: [3] }))).toEqual(["a"]);
  });
});
