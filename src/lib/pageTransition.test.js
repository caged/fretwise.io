import { describe, expect, it } from "vitest";
import { shouldTransition } from "./pageTransition.js";

const nav = (fromPath, fromId, toPath, toId) => ({
  from: fromPath && { url: new URL(`https://fretwise.io${fromPath}`), route: { id: fromId } },
  to: toPath && { url: new URL(`https://fretwise.io${toPath}`), route: { id: toId } },
});

const on = { supported: true, reduceMotion: false };

describe("shouldTransition", () => {
  it("fades between different pages", () => {
    expect(shouldTransition(nav("/", "/", "/chords", "/chords"), on)).toBe(true);
    expect(shouldTransition(nav("/practice/legato", "/practice/legato", "/practice/triads", "/practice/triads"), on)).toBe(true);
  });

  it("skips query-string updates on the same page", () => {
    expect(shouldTransition(nav("/?key=C", "/", "/?key=G", "/"), on)).toBe(false);
  });

  it("skips moves between two pages of the same route", () => {
    expect(shouldTransition(nav("/chords/C", "/chords/[chord]", "/chords/Am", "/chords/[chord]"), on)).toBe(false);
  });

  it("skips when motion is reduced or the API is missing", () => {
    const n = nav("/", "/", "/circle", "/circle");
    expect(shouldTransition(n, { supported: true, reduceMotion: true })).toBe(false);
    expect(shouldTransition(n, { supported: false, reduceMotion: false })).toBe(false);
  });

  it("skips leaving the site or the first load", () => {
    expect(shouldTransition(nav(null, null, "/", "/"), on)).toBe(false);
    expect(shouldTransition(nav("/", "/", null, null), on)).toBe(false);
  });
});
