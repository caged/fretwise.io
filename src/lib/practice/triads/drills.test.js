import { describe, expect, it } from "vitest";
import { Chord, Note } from "tonal";
import { ROOTS } from "../../theory.js";
import {
  DRILLS,
  INVERSIONS,
  QUALITIES,
  STRING_SETS,
  TOP_FRET,
  barEvents,
  buildDrill,
  chordName,
  cycleOfFourths,
  keyTonic,
  keyTriads,
  nearest,
  playableInversion,
  triadShape,
} from "./drills.js";

const chroma = (midi) => midi % 12;
const chordChromas = (name) => Chord.get(name).notes.map((n) => Note.chroma(n));

describe("cycleOfFourths", () => {
  it("runs through all twelve keys in fourths", () => {
    expect(cycleOfFourths("C")).toEqual(["C", "F", "Bb", "Eb", "Ab", "C#", "F#", "B", "E", "A", "D", "G"]);
    expect(new Set(cycleOfFourths("A")).size).toBe(12);
  });
});

describe("triadShape", () => {
  it("knows the C major root position shape on the top strings", () => {
    const shape = triadShape("C", "Strings 3–1", "root");
    expect(shape.strings).toEqual([3, 4, 5]);
    expect(shape.labels).toEqual(["R", "3", "5"]);
    expect(shape.placements).toContainEqual([5, 5, 3]);
  });

  it("puts the 3rd in the bass for 1st inversion and the 5th for 2nd", () => {
    expect(triadShape("Am", "Strings 4–2", "first").labels[0]).toBe("♭3");
    expect(triadShape("Am", "Strings 4–2", "second").labels[0]).toBe("5");
  });

  it("only places shapes between fret 1 and the top fret, so every one is movable", () => {
    for (const root of ROOTS) {
      for (const q of QUALITIES) {
        for (const set of STRING_SETS) {
          for (const inv of INVERSIONS) {
            const shape = triadShape(chordName(root, q.id), set.id, inv.id);
            if (!shape) continue;
            for (const frets of shape.placements) {
              expect(Math.min(...frets)).toBeGreaterThanOrEqual(1);
              expect(Math.max(...frets)).toBeLessThanOrEqual(TOP_FRET);
            }
          }
        }
      }
    }
  });

  it("has every major and minor shape somewhere on the neck", () => {
    for (const root of ROOTS) {
      for (const quality of ["major", "minor"]) {
        for (const set of STRING_SETS) {
          for (const inv of INVERSIONS) {
            expect(triadShape(chordName(root, quality), set.id, inv.id)?.placements.length).toBeGreaterThan(0);
          }
        }
      }
    }
  });
});

describe("nearest", () => {
  it("plays the chord's notes on the shape's strings", () => {
    const v = nearest(triadShape("F#m", "Strings 5–3", "first"), 7);
    expect(v.notes.map((n) => n.string)).toEqual([1, 2, 3]);
    expect(new Set(v.notes.map((n) => chroma(n.midi)))).toEqual(new Set(chordChromas("F#m")));
    expect(v.shape.midi).toEqual(v.notes.map((n) => n.midi));
  });
});

describe("buildDrill", () => {
  const options = { root: "C", quality: "major", set: "Strings 3–1", inversion: "root" };
  const frets = (bars) => bars.map((b) => b.voicing.frets);

  it("moves one shape through every key for Around the neck", () => {
    const bars = buildDrill({ drill: "around", ...options });
    expect(bars.map((b) => b.chord)).toEqual(cycleOfFourths("C"));
    expect(bars.every((b) => b.voicing.inversion === "root" && b.voicing.set === "Strings 3–1")).toBe(true);
    // The same pattern each time, only moved.
    const pattern = (f) => f.map((x) => x - f[0]);
    expect(new Set(frets(bars).map((f) => pattern(f).join()))).toEqual(new Set(["0,0,-2"]));
    // And it stays around the middle of the neck rather than creeping up.
    expect(Math.max(...frets(bars).flat())).toBeLessThanOrEqual(14);
  });

  it("climbs through the inversions to the octave and comes back", () => {
    const bars = buildDrill({ drill: "climb", ...options });
    expect(bars.map((b) => b.voicing.inversion)).toEqual(["root", "first", "second", "root", "second", "first"]);
    expect(bars[3].voicing.frets).toEqual(bars[0].voicing.frets.map((f) => f + 12));
    const middles = bars.slice(0, 4).map((b) => b.voicing.frets.reduce((a, c) => a + c, 0));
    expect(middles).toEqual([...middles].sort((a, b) => a - b));
  });

  it("takes the closest shape each time for Closest shape", () => {
    const bars = buildDrill({ drill: "nearest", ...options });
    expect(bars.map((b) => b.chord)).toEqual(cycleOfFourths("C"));
    for (let i = 1; i < bars.length; i++) {
      const moved = bars[i].voicing.frets.map((f, s) => Math.abs(f - bars[i - 1].voicing.frets[s]));
      expect(Math.max(...moved)).toBeLessThanOrEqual(4);
    }
  });

  it("moves one note a fret between qualities", () => {
    const bars = buildDrill({ drill: "quality", ...options });
    expect(bars.map((b) => b.chord)).toEqual(["C", "Cm", "Cdim", "Cm", "C", "Caug"]);
    for (let i = 0; i < bars.length; i++) {
      const a = bars[i].voicing.frets;
      const b = bars[(i + 1) % bars.length].voicing.frets;
      const moved = a.map((f, s) => Math.abs(f - b[s]));
      expect(moved.filter(Boolean)).toEqual([1]);
    }
  });

  it("keeps every quality change to one fret, even where a low shape would need an open string", () => {
    for (const root of ROOTS) {
      for (const set of STRING_SETS) {
        for (const inv of INVERSIONS) {
          const bars = buildDrill({ drill: "quality", ...options, root, set: set.id, inversion: inv.id });
          for (let i = 0; i < bars.length; i++) {
            const a = bars[i].voicing.frets;
            const b = bars[(i + 1) % bars.length].voicing.frets;
            expect(Math.max(...a.map((f, s) => Math.abs(f - b[s])))).toBeLessThanOrEqual(1);
          }
        }
      }
    }
  });

  it("leaves out a quality whose shape is too wide, without repeating a chord", () => {
    const bars = buildDrill({ drill: "quality", ...options, set: "Strings 5–3" });
    expect(bars.map((b) => b.chord)).toEqual(["C", "Cm", "C", "Caug"]);
  });

  it("falls back to an inversion that fits when the chosen one is too wide", () => {
    expect(playableInversion("C", "dim", "Strings 5–3", "root")).toBe("first");
    expect(playableInversion("C#", "dim", "Strings 5–3", "root")).toBe("first");
    expect(playableInversion("C", "major", "Strings 5–3", "root")).toBe("root");
    const bars = buildDrill({ drill: "around", ...options, quality: "dim", set: "Strings 6–4" });
    expect(bars).toHaveLength(12);
    expect(bars.every((b) => b.voicing.inversion === "first")).toBe(true);
  });

  it("goes down the string sets and back up for Across the strings", () => {
    const bars = buildDrill({ drill: "sets", ...options });
    expect(bars.map((b) => b.voicing.set)).toEqual([
      "Strings 3–1",
      "Strings 4–2",
      "Strings 5–3",
      "Strings 6–4",
      "Strings 5–3",
      "Strings 4–2",
    ]);
    expect(bars[5].voicing.frets).toEqual(bars[1].voicing.frets);
  });

  it("builds every drill in every key, quality and shape", () => {
    for (const drill of DRILLS) {
      for (const root of ROOTS) {
        for (const q of QUALITIES) {
          for (const set of STRING_SETS) {
            for (const inv of INVERSIONS) {
              const bars = buildDrill({ drill: drill.id, root, quality: q.id, set: set.id, inversion: inv.id });
              // Diminished shapes are scarce on the low strings, so a climb
              // or a run across them can be as short as two bars.
              expect(bars.length).toBeGreaterThanOrEqual(["climb", "sets"].includes(drill.id) ? 2 : 4);
              for (const bar of bars) {
                expect(new Set(bar.voicing.notes.map((n) => chroma(n.midi)))).toEqual(new Set(chordChromas(bar.chord)));
              }
            }
          }
        }
      }
    }
  });
});

describe("barEvents", () => {
  const voicing = nearest(triadShape("G", "Strings 3–1", "first"), 7);

  it("strums the shape on every beat", () => {
    const events = barEvents(voicing, "strum");
    expect(events.map((e) => e.slot)).toEqual([0, 2, 4, 6]);
    expect(events[0].notes).toBe(voicing.notes);
  });

  it("picks low, middle, high, middle in eighths", () => {
    const events = barEvents(voicing, "arpeggio");
    expect(events.map((e) => voicing.notes.indexOf(e.notes[0]))).toEqual([0, 1, 2, 1, 0, 1, 2, 1]);
  });

  it("strikes once and lets it ring", () => {
    expect(barEvents(voicing, "hold")).toHaveLength(1);
  });
});

describe("Through the key", () => {
  it("lists the key's seven triads, spelled the friendly way", () => {
    expect(keyTriads("A", "minor")).toEqual(["Am", "Bdim", "C", "Dm", "Em", "F", "G"]);
    expect(keyTriads("C", "major")).toEqual(["C", "Dm", "Em", "F", "G", "Am", "Bdim"]);
    // C# major would need E# and B#; D♭ major doesn't.
    expect(keyTonic("C#", "major")).toBe("Db");
    expect(keyTonic("C#", "minor")).toBe("C#");
  });

  it("plays the key's triads to the octave on one string set and back", () => {
    const bars = buildDrill({ drill: "key", root: "A", quality: "minor", set: STRING_SETS[0].id, inversion: "root" });
    expect(bars.map((b) => b.chord)).toEqual(["Am", "Bdim", "C", "Dm", "Em", "F", "G", "Am", "G", "F", "Em", "Dm", "C", "Bdim"]);
    bars.forEach((b) => expect(b.voicing.set).toBe(STRING_SETS[0].id));
  });

  it("climbs straight up the neck while there is room", () => {
    const bars = buildDrill({ drill: "key", root: "C", quality: "major", set: "Strings 5–3", inversion: "first" });
    const mid = (v) => v.frets.reduce((a, f) => a + f, 0) / 3;
    for (let i = 1; i < 7; i++) expect(mid(bars[i].voicing)).toBeGreaterThan(mid(bars[i - 1].voicing));
  });

  it("works in every key, string set and inversion", () => {
    for (const root of ["C", "C#", "Eb", "F#", "Ab", "B"]) {
      for (const set of STRING_SETS) {
        for (const inversion of ["root", "first", "second"]) {
          for (const quality of ["minor", "major"]) {
            const bars = buildDrill({ drill: "key", root, quality, set: set.id, inversion });
            expect(bars.length, `${root} ${quality} ${set.id} ${inversion}`).toBe(14);
          }
        }
      }
    }
  });
});
