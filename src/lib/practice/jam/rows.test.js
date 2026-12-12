import { describe, it, expect } from "vitest";
import { rowTracker } from "./rows.js";

const session = (n) => ({ lines: Array.from({ length: n }, (_, i) => ({ index: i })) });
const lines = (view) => view.rows.map((r) => r.line.index);
const keys = (view) => view.rows.map((r) => r.key);

describe("rowTracker", () => {
  it("starts with the first line on top and playing", () => {
    const view = rowTracker(4)(session(6), 0);
    expect(lines(view)).toEqual([0, 1, 2, 3]);
    expect(view.active).toBe(0);
  });

  it("plays the second line where it is, without moving the rows", () => {
    const track = rowTracker(4);
    const s = session(6);
    const before = keys(track(s, 0));
    const view = track(s, 1);
    expect(keys(view)).toEqual(before);
    expect(view.active).toBe(1);
  });

  it("from then on keeps the line playing second, with the one before above", () => {
    const track = rowTracker(4);
    const s = session(6);
    track(s, 0);
    const a = track(s, 1);
    const b = track(s, 2);
    expect(lines(b)).toEqual([1, 2, 3, 4]);
    expect(b.active).toBe(1);
    expect(keys(b).slice(0, 3)).toEqual(keys(a).slice(1));
    expect(keys(a)).not.toContain(keys(b)[3]);
  });

  it("keeps moving forward when the session wraps to its first line", () => {
    const track = rowTracker(4);
    const s = session(3);
    const a = track(s, 2);
    const b = track(s, 0);
    expect(lines(b)).toEqual([2, 0, 1, 2]);
    expect(b.active).toBe(1);
    expect(keys(b)[0]).toBe(keys(a)[1]);
  });

  it("gives every row a new key when the session changes", () => {
    const track = rowTracker(4);
    const a = keys(track(session(4), 0));
    const b = keys(track(session(4), 0));
    expect(b.some((key) => a.includes(key))).toBe(false);
  });
});
