import { afterEach, describe, expect, it, vi } from "vitest";
import { emitNoteOn, onNoteOn } from "./noteEvents.js";

describe("noteEvents", () => {
  afterEach(() => vi.useRealTimers());

  it("delivers note-ons to subscribers with their source", () => {
    const seen = [];
    const source = {};
    const off = onNoteOn((event) => seen.push(event));
    emitNoteOn({ midi: 60, index: 0, source });
    off();
    expect(seen).toEqual([{ midi: 60, index: 0, source }]);
    expect(seen[0].source).toBe(source);
  });

  it("stops delivering after unsubscribe", () => {
    const fn = vi.fn();
    const off = onNoteOn(fn);
    off();
    emitNoteOn({ midi: 60, index: 0 });
    expect(fn).not.toHaveBeenCalled();
  });

  it("waits until `at` for notes scheduled ahead", () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const off = onNoteOn(fn);
    emitNoteOn({ midi: 64, index: 1, at: performance.now() + 200 });
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    expect(fn).toHaveBeenCalledOnce();
    off();
  });

  it("keeps other listeners running when one throws", () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const fn = vi.fn();
    const offA = onNoteOn(() => {
      throw new Error("boom");
    });
    const offB = onNoteOn(fn);
    emitNoteOn({ midi: 67, index: 2 });
    expect(fn).toHaveBeenCalledOnce();
    offA();
    offB();
    err.mockRestore();
  });
});
