import { describe, it, expect } from "vitest";
import { PRESETS, presetById, progressionChords, progressionBars, keyFor, spellingTonic } from "./progressions.js";

describe("progressions", () => {
  it("spells every preset in G", () => {
    const chords = Object.fromEntries(PRESETS.map((p) => [p.id, progressionChords("G", p)]));
    expect(chords).toEqual({
      pop: ["G", "D", "Em", "C"],
      doowop: ["G", "Em", "C", "D"],
      jazz: ["Am", "D", "G"],
      rock: ["G", "C", "D"],
      epic: ["Gm", "Eb", "Bb", "F"],
      blues: ["G7", "C7", "D7"],
    });
  });

  it("lays the blues out over twelve bars", () => {
    expect(progressionBars("A", presetById("blues"))).toEqual([
      "A7", "A7", "A7", "A7", "D7", "D7", "A7", "A7", "E7", "D7", "A7", "E7",
    ]);
  });

  it("gives one bar per chord otherwise", () => {
    expect(progressionBars("C", presetById("doowop"))).toEqual(["C", "Am", "F", "G"]);
  });

  it("respells a key when the other name needs fewer accidentals", () => {
    expect(spellingTonic("Eb", presetById("epic").numerals)).toBe("D#");
    expect(progressionChords("Eb", presetById("epic"))).toEqual(["D#m", "B", "F#", "C#"]);
    expect(spellingTonic("Eb", presetById("pop").numerals)).toBe("Eb");
  });

  it("names the key and its scale", () => {
    expect(keyFor("G", presetById("pop"))).toEqual({
      tonic: "G",
      name: "G major",
      scale: ["G", "A", "B", "C", "D", "E", "F#"],
    });
    expect(keyFor("G", presetById("epic")).scale).toEqual(["G", "A", "Bb", "C", "D", "Eb", "F"]);
  });

  it("falls back to the first preset for an unknown id", () => {
    expect(presetById("nope").id).toBe("pop");
  });
});
