import { describe, expect, it } from "vitest";
import {
  CIRCLE,
  CIRCLE_KEYS,
  carouselSlot,
  explorerHref,
  keySignature,
  keyView,
  neckNotes,
  shortestTurn,
} from "./circle.js";

describe("CIRCLE", () => {
  it("runs clockwise in fifths from C, sharps then flats", () => {
    expect(CIRCLE).toEqual(["C", "G", "D", "A", "E", "B", "F#", "Db", "Ab", "Eb", "Bb", "F"]);
  });

  it("pairs each major key with its relative minor", () => {
    expect(CIRCLE_KEYS.map((k) => k.minor)).toEqual([
      "Am", "Em", "Bm", "F#m", "C#m", "G#m", "D#m", "Bbm", "Fm", "Cm", "Gm", "Dm",
    ]);
  });
});

describe("shortestTurn", () => {
  it("takes the short way round", () => {
    expect(shortestTurn(1, 2)).toBe(1);
    expect(shortestTurn(1, 0)).toBe(-1);
    expect(shortestTurn(0, 11)).toBe(-1);
    expect(shortestTurn(11, 0)).toBe(1);
    expect(shortestTurn(0, 6)).toBe(6);
    expect(shortestTurn(0, 7)).toBe(-5);
    expect(shortestTurn(3, 3)).toBe(0);
  });
});

describe("keySignature", () => {
  it("adds a sharp each step clockwise and a flat each step back", () => {
    expect(keySignature("C")).toMatchObject({ count: 0, label: "No sharps or flats" });
    expect(keySignature("D")).toMatchObject({ count: 2, kind: "sharp", notes: ["F#", "C#"], short: "2♯" });
    expect(keySignature("Eb")).toMatchObject({ count: 3, kind: "flat", notes: ["Bb", "Eb", "Ab"], label: "3 flats" });
    expect(keySignature("F")).toMatchObject({ label: "1 flat" });
  });
});

describe("keyView", () => {
  it("describes G major", () => {
    const g = keyView(1);
    expect(g.title).toBe("G major");
    expect(g.relative.title).toBe("E minor");
    expect(g.scale).toEqual(["G", "A", "B", "C", "D", "E", "F#"]);
    expect(g.degrees).toEqual(["1", "2", "3", "4", "5", "6", "7"]);
    expect(g.fifthsOrder).toEqual(["C", "G", "D", "A", "E", "B", "F#"]);
    expect(g.chords.map((c) => `${c.numeral} ${c.name}`)).toEqual([
      "I G", "ii Am", "iii Bm", "IV C", "V D", "vi Em", "vii° F#dim",
    ]);
    expect(g.related.map((r) => r.name)).toEqual(["C", "D", "Em", "Am", "Bm"]);
    expect(g.strong).toEqual({ from: "D", to: "G", two: "Am" });
  });

  it("describes its relative minor with the same notes", () => {
    const e = keyView(1, "minor");
    expect(e.title).toBe("E minor");
    expect(e.relative.title).toBe("G major");
    expect(e.scale).toEqual(["E", "F#", "G", "A", "B", "C", "D"]);
    expect(e.majorScale).toEqual(keyView(1).majorScale);
    expect(e.degrees).toEqual(["1", "2", "♭3", "4", "5", "♭6", "♭7"]);
    expect(e.chords.map((c) => c.numeral)).toEqual(["i", "ii°", "III", "iv", "v", "VI", "VII"]);
    expect(e.related.map((r) => r.name)).toEqual(["C", "D", "G", "Am", "Bm"]);
    expect(e.strong).toEqual({ from: "Bm", to: "Em", dominant: "B7" });
  });

  it("wraps around the circle", () => {
    expect(keyView(-1).title).toBe("F major");
    expect(keyView(0).related.map((r) => r.name)).toEqual(["F", "G", "Am", "Dm", "Em"]);
  });
});

describe("carouselSlot", () => {
  it("turns the major scale two places for the relative minor", () => {
    const g = keyView(1).majorScale;
    const minorOrder = [];
    g.forEach((note, degree) => (minorOrder[carouselSlot(degree, "minor")] = note));
    expect(minorOrder).toEqual(keyView(1, "minor").scale);
    expect(g.map((_, d) => carouselSlot(d, "major"))).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});

describe("neckNotes", () => {
  it("finds every scale note up to the 12th fret, spelled for the key", () => {
    const notes = neckNotes(keyView(1).scale);
    // seven notes, a little over an octave on each string
    expect(notes.filter((n) => n.string === 0).map((n) => `${n.fret}${n.note}`)).toEqual([
      "0E", "2F#", "3G", "5A", "7B", "8C", "10D", "12E",
    ]);
    expect(neckNotes(keyView(9).scale).some((n) => n.note === "Bb")).toBe(true);
  });
});

describe("explorerHref", () => {
  it("links to the home page with a key it can pick", () => {
    expect(explorerHref("E", "minor")).toBe("/?key=E&scale=minor");
    expect(explorerHref("Db", "major")).toBe("/?key=C%23&scale=major");
  });
});
