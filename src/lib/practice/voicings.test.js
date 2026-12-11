import { describe, it, expect } from "vitest";
import {
  shapeNotes,
  openVoicing,
  barreVoicing,
  baseTriad,
  nearestTriad,
  triadInversion,
  voicePass,
  styleForPass,
  triadSetForPass,
} from "./voicings.js";

const frets = (v) => v.notes.map((n) => `${n.string}:${n.fret}`).join(" ");

describe("shapeNotes", () => {
  it("turns a diagram shape into absolute frets, low string first", () => {
    const shape = { fingers: [[6, 1], [5, 3], [4, 3], [3, 2], [2, 1], [1, 1]], position: 3 };
    expect(shapeNotes(shape)).toEqual([
      { string: 0, fret: 3, midi: 43 },
      { string: 1, fret: 5, midi: 50 },
      { string: 2, fret: 5, midi: 55 },
      { string: 3, fret: 4, midi: 59 },
      { string: 4, fret: 3, midi: 62 },
      { string: 5, fret: 3, midi: 67 },
    ]);
  });

  it("leaves out muted strings and keeps open ones", () => {
    const shape = { fingers: [[6, "x"], [5, 3], [4, 2], [3, 0], [2, 1], [1, 0]], position: 1 };
    expect(shapeNotes(shape).map((n) => n.fret)).toEqual([3, 2, 0, 1, 0]);
  });
});

describe("openVoicing", () => {
  it("picks the first-position shape with open strings", () => {
    expect(frets(openVoicing("G"))).toBe("0:3 1:2 2:0 3:0 4:0 5:3");
    expect(frets(openVoicing("D"))).toBe("2:0 3:2 4:3 5:2");
    expect(openVoicing("Em").label).toBe("Open");
  });

  it("falls back to a first-position barre when there is no open shape", () => {
    const f = openVoicing("F");
    expect(f.notes[0]).toMatchObject({ string: 0, fret: 1 });
    expect(f.label).toBe("Barre, 1st fret");
  });
});

describe("barreVoicing", () => {
  it("uses a rooted barre shape with no open strings", () => {
    const g = barreVoicing("G");
    expect(frets(g)).toBe("0:3 1:5 2:5 3:4 4:3 5:3");
    expect(g.label).toBe("Barre, 3rd fret");
  });

  it("stays near the fret it is given", () => {
    expect(barreVoicing("D", 3).label).toBe("Barre, 5th fret");
    expect(barreVoicing("A7", 5).label).toBe("Barre, 5th fret");
  });
});

describe("triads", () => {
  it("reduces seventh chords to their triad", () => {
    expect(baseTriad("G7")).toBe("G");
    expect(baseTriad("Am7")).toBe("Am");
    expect(baseTriad("Bdim")).toBe("Bdim");
  });

  it("plays triads on the top three strings", () => {
    const v = nearestTriad("G");
    expect(v.notes.map((n) => n.string)).toEqual([3, 4, 5]);
    expect(v.notes.map((n) => n.midi % 12).sort((a, b) => a - b)).toEqual([2, 7, 11]);
  });

  it("moves to the nearest inversion of the next chord", () => {
    const g = nearestTriad("G");
    const d = nearestTriad("D", g.notes);
    const spread = Math.abs(d.notes[0].fret - g.notes[0].fret);
    expect(spread).toBeLessThanOrEqual(3);
  });

  it("can ask for a given inversion", () => {
    expect(triadInversion("C", "first").label).toBe("Triad, 1st inversion");
    expect(triadInversion("C", "first").notes[0].midi % 12).toBe(4); // E in the bass
  });
});

describe("voicePass", () => {
  it("gives repeated chords the same voicing within a pass", () => {
    const pass = voicePass(["A7", "A7", "D7", "A7"], "open", 0);
    expect(pass[0]).toBe(pass[1]);
    expect(pass[0]).toBe(pass[3]);
  });

  it("cycles open, barre and triads when mixing", () => {
    expect([0, 1, 2, 3].map((p) => styleForPass("mix", p))).toEqual(["open", "barre", "triads", "open"]);
    expect(voicePass(["G"], "mix", 1)[0].style).toBe("barre");
  });

  it("moves triads to the next string set each pass", () => {
    const strings = (pass) => voicePass(["G", "D", "Em", "C"], "triads", pass).map((v) => v.notes.map((n) => n.string));
    expect(strings(0).every((s) => s.join() === "3,4,5")).toBe(true);
    expect(strings(1).every((s) => s.join() === "2,3,4")).toBe(true);
    expect(strings(2).every((s) => s.join() === "1,2,3")).toBe(true);
    expect(strings(3).every((s) => s.join() === "0,1,2")).toBe(true);
    expect(strings(4).every((s) => s.join() === "3,4,5")).toBe(true);
    expect(voicePass(["G"], "triads", 1)[0].set).toBe("Strings 4–2");
  });

  it("moves on a set each time a mix comes round to triads", () => {
    expect([2, 5, 8].map((p) => triadSetForPass("mix", p))).toEqual(["Strings 3–1", "Strings 4–2", "Strings 5–3"]);
    expect(voicePass(["G"], "mix", 5)[0].set).toBe("Strings 4–2");
  });

  it("drills one inversion per pass", () => {
    expect(voicePass(["G", "C"], "inversions", 0)[0].label).toBe("Triad, root position");
    expect(voicePass(["G", "C"], "inversions", 1)[0].label).toBe("Triad, 1st inversion");
    expect(voicePass(["G", "C"], "inversions", 2)[1].label).toBe("Triad, 2nd inversion");
  });

  it("has a voicing for every chord of every preset in every key", async () => {
    const { PRESETS, progressionBars } = await import("./progressions.js");
    const { ROOTS } = await import("../theory.js");
    for (const key of ROOTS) {
      for (const preset of PRESETS) {
        for (const [style, pass] of [["triads", 0], ["triads", 1], ["triads", 2], ["triads", 3], ["inversions", 0], ["open", 0], ["barre", 0]]) {
          for (const v of voicePass(progressionBars(key, preset), style, pass)) {
            expect(v, `${key} ${preset.id} ${style}`).toBeTruthy();
            expect(v.notes.length, `${key} ${preset.id} ${style} ${v.name}`).toBeGreaterThanOrEqual(3);
          }
        }
      }
    }
  });
});
