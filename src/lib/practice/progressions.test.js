import { describe, it, expect } from "vitest";
import { PRESETS, GENRES, presetById, progressionChords, progressionBars, keyFor, spellingTonic } from "./progressions.js";

describe("progressions", () => {
  it("spells every preset in A", () => {
    const chords = Object.fromEntries(PRESETS.map((p) => [p.id, progressionChords("A", p)]));
    expect(chords).toEqual({
      "minor-rock": ["Am", "F", "G"],
      andalusian: ["Am", "G", "F", "E"],
      "three-chord": ["A", "D", "E"],
      mixolydian: ["A", "G", "D"],
      "minor-pop": ["Am", "F", "C", "G"],
      "minor-ballad": ["Am", "Dm", "G", "C"],
      pop: ["A", "E", "F#m", "D"],
      "minor-iv": ["A", "C#m", "D", "Dm"],
      "minor-blues": ["Am7", "Dm7", "F7", "E7"],
      "minor-blues-8": ["Am7", "Dm7", "E7"],
      "minor-vamp": ["Am7", "Dm7"],
      "twelve-bar": ["A7", "D7", "E7"],
    });
  });

  it("files every preset under a genre, leaning minor", () => {
    for (const genre of GENRES) {
      const presets = PRESETS.filter((p) => p.genre === genre.id);
      expect(presets.some((p) => p.mode === "major")).toBe(true);
      expect(presets.some((p) => p.mode === "minor")).toBe(true);
    }
    expect(PRESETS.every((p) => GENRES.some((g) => g.id === p.genre))).toBe(true);
    const minor = PRESETS.filter((p) => p.mode === "minor").length;
    expect(minor).toBeGreaterThan(PRESETS.length / 2);
  });

  it("holds vamp chords for two bars", () => {
    expect(progressionBars("A", presetById("minor-vamp"))).toEqual(["Am7", "Am7", "Dm7", "Dm7"]);
  });

  it("lays the 12-bar blues out over twelve bars", () => {
    expect(progressionBars("A", presetById("twelve-bar"))).toEqual(
      ["A7", "A7", "A7", "A7", "D7", "D7", "A7", "A7", "E7", "D7", "A7", "E7"],
    );
    expect(progressionBars("A", presetById("minor-blues"))).toHaveLength(12);
  });

  it("holds the last chord of the three-chord rock presets for a second bar", () => {
    expect(progressionBars("A", presetById("three-chord"))).toEqual(["A", "D", "E", "E"]);
    expect(progressionBars("A", presetById("minor-rock"))).toEqual(["Am", "F", "G", "G"]);
    expect(progressionBars("A", presetById("mixolydian"))).toEqual(["A", "G", "D", "D"]);
  });

  it("gives one bar per chord otherwise", () => {
    expect(progressionBars("C", presetById("minor-pop"))).toEqual(["Cm", "Ab", "Eb", "Bb"]);
  });

  it("respells a key when the other name needs fewer accidentals", () => {
    expect(spellingTonic("Eb", presetById("minor-pop").numerals)).toBe("D#");
    expect(progressionChords("Eb", presetById("minor-pop"))).toEqual(["D#m", "B", "F#", "C#"]);
    expect(spellingTonic("Eb", presetById("pop").numerals)).toBe("Eb");
  });

  it("names the key and its scale", () => {
    expect(keyFor("G", presetById("pop"))).toEqual({
      tonic: "G",
      name: "G major",
      scale: ["G", "A", "B", "C", "D", "E", "F#"],
    });
    expect(keyFor("G", presetById("minor-rock")).scale).toEqual(["G", "A", "Bb", "C", "D", "Eb", "F"]);
    expect(keyFor("A", presetById("mixolydian"))).toEqual({
      tonic: "A",
      name: "A mixolydian",
      scale: ["A", "B", "C#", "D", "E", "F#", "G"],
    });
  });

  it("falls back to the first preset for an unknown id", () => {
    expect(presetById("nope").id).toBe("minor-rock");
  });
});
