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
      "soul-vamp": ["Am7", "Dm7"],
      "neo-soul": ["Fmaj7", "E7", "Am7"],
      "minor-two-five": ["Bm7b5", "E7", "Am7"],
      "royal-road": ["Dmaj7", "E7", "C#m7", "F#m7"],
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
    expect(progressionBars("A", presetById("neo-soul"))).toEqual(["Fmaj7", "E7", "Am7", "Am7"]);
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
