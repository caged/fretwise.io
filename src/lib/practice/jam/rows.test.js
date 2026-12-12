import { describe, it, expect } from "vitest";
import { rowTracker } from "./rows.js";

const session = (n) => ({
  lines: Array.from({ length: n }, (_, i) => ({ index: i })),
});

describe("rowTracker", () => {
  it("shows the line playing and the next ones, wrapping", () => {
    const rows = rowTracker(3)(session(4), 3);
    expect(rows.map((r) => r.line.index)).toEqual([3, 0, 1]);
  });

  it("keeps a row's key as it moves up, and adds one new key at the bottom", () => {
    const track = rowTracker(3);
    const s = session(4);
    const before = track(s, 0).map((r) => r.key);
    const after = track(s, 1).map((r) => r.key);
    expect(after.slice(0, 2)).toEqual(before.slice(1));
    expect(before).not.toContain(after[2]);
  });

  it("keeps moving forward when the session wraps to its first line", () => {
    const track = rowTracker(3);
    const s = session(2);
    const a = track(s, 1).map((r) => r.key);
    const b = track(s, 0).map((r) => r.key);
    expect(b[0]).toBe(a[1]);
    expect(a).not.toContain(b[1]);
  });

  it("gives every row a new key when the session changes", () => {
    const track = rowTracker(3);
    const a = track(session(4), 0).map((r) => r.key);
    const b = track(session(4), 0).map((r) => r.key);
    expect(b.some((key) => a.includes(key))).toBe(false);
  });
});
