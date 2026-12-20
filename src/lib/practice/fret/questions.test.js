import { describe, expect, it } from "vitest";
import {
  KEYS,
  TOPICS,
  checkNote,
  chordLabel,
  chordMidi,
  dealPairs,
  deckCards,
  keyById,
  keyInfo,
  answerView,
  nameIt,
  pairLine,
} from "./questions.js";

/** A repeatable random source. */
function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

describe("KEYS", () => {
  it("holds 12 major and 12 minor keys, each minor the relative of the major in its slot", () => {
    expect(KEYS).toHaveLength(24);
    const majors = KEYS.filter((k) => k.scale === "major");
    const minors = KEYS.filter((k) => k.scale === "minor");
    majors.forEach((k, i) => expect(keyInfo(k).relative.tonic).toBe(minors[i].tonic));
  });
});

describe("keyInfo", () => {
  it("spells a major key's notes and numbered chords", () => {
    const g = keyInfo(keyById("G major"));
    expect(g.notes).toEqual(["G", "A", "B", "C", "D", "E", "F#"]);
    expect(g.chords.map((c) => c.numeral)).toEqual(["I", "ii", "iii", "IV", "V", "vi", "vii°"]);
    expect(g.chords[5].chord).toBe("Em");
    expect(g.signature).toBe("#");
  });

  it("builds minor keys from natural minor", () => {
    const a = keyInfo(keyById("A minor"));
    expect(a.chords.map((c) => c.numeral)).toEqual(["i", "ii°", "♭III", "iv", "v", "♭VI", "♭VII"]);
    expect(a.chords[4].chord).toBe("Em");
    expect(a.relative).toEqual({ tonic: "C", scale: "major" });
    expect(a.signature).toBe("");
  });
});

describe("nameIt", () => {
  it("gives four different choices with the answer among them, for every key and topic", () => {
    const random = seeded(7);
    for (const key of KEYS) {
      for (const { id } of TOPICS) {
        for (let n = 0; n < 5; n++) {
          const q = nameIt({ topic: id, key, random });
          expect(q.choices).toHaveLength(4);
          expect(new Set(q.choices).size).toBe(4);
          expect(q.answer).toBeGreaterThanOrEqual(0);
          expect(q.prompt).toBeTruthy();
        }
      }
    }
  });

  it("asks for chords by numeral and offers the other quality as a near miss", () => {
    // random() = 0.75 picks degree 5 (vi) in G major.
    const q = nameIt({ topic: "chords", key: keyById("G major"), random: () => 0.75 });
    expect(q.prompt).toBe("What's the vi chord?");
    expect(q.choices[q.answer]).toBe("Em");
    expect(q.choices).toContain("E");
  });

  it("counts Em as the v in A minor and notes that songs often play E", () => {
    const q = nameIt({ topic: "chords", key: keyById("A minor"), random: () => 0.6 });
    expect(q.prompt).toBe("What's the v chord?");
    expect(q.choices[q.answer]).toBe("Em");
    expect(q.note).toMatch(/Songs often play E here/);
  });

  it("names relative keys, with the parallel key as a near miss", () => {
    const q = nameIt({ topic: "relative", key: keyById("Eb major"), random: seeded(3) });
    expect(q.prompt).toBe("Relative minor?");
    expect(q.choices[q.answer]).toBe("C minor");
    expect(q.choices).toContain("E♭ minor");
  });

  it("counts a key signature's sharps or flats", () => {
    const q = nameIt({ topic: "signatures", key: keyById("Bb major"), random: seeded(5) });
    expect(q.prompt).toBe("How many flats?");
    expect(q.choices[q.answer]).toBe("2 ♭");
  });
});

describe("answerView", () => {
  it("lights the asked chord in the key's row", () => {
    const q = nameIt({ topic: "chords", key: keyById("A minor"), random: () => 0.6 });
    const view = answerView(q);
    expect(view.cells.map((c) => c.label)).toEqual(["Am", "B°", "C", "Dm", "Em", "F", "G"]);
    expect(view.cells.filter((c) => c.lit).map((c) => c.label)).toEqual(["Em"]);
    expect(view.line).toMatch(/harmonic minor/);
  });

  it("lights a signature's sharps", () => {
    const q = nameIt({ topic: "signatures", key: keyById("A major"), random: seeded(2) });
    const view = answerView(q);
    expect(view.cells.filter((c) => c.lit).map((c) => c.label)).toEqual(["C♯", "F♯", "G♯"]);
    expect(view.line).toBe("3 sharps: C♯ F♯ G♯.");
  });
});

describe("deckCards", () => {
  it("has a card for each of the 24 scales", () => {
    const cards = deckCards("keys");
    expect(cards).toHaveLength(24);
    expect(cards.find((c) => c.id === "keys:B major").notes).toEqual(["B", "C#", "D#", "E", "F#", "G#", "A#"]);
  });

  it("spells triads and leaves out ones that need double flats", () => {
    const cards = deckCards("chords");
    expect(cards.find((c) => c.prompt === "F♯ minor triad").notes).toEqual(["F#", "A", "C#"]);
    expect(cards.some((c) => c.notes.some((n) => /bb|##/.test(n)))).toBe(false);
  });

  it("can leave out triads on sharp and flat roots", () => {
    const cards = deckCards("chords", { roots: "natural" });
    expect(cards).toHaveLength(14);
    expect(cards.map((c) => c.prompt)).toContain("D major triad");
    expect(cards.some((c) => /[♯♭]/.test(c.prompt))).toBe(false);
    expect(deckCards("keys", { roots: "natural" })).toHaveLength(24);
  });
});

describe("checkNote", () => {
  it("counts the other spelling of a pitch as right and says so", () => {
    expect(checkNote("Gb", "F#")).toEqual({ right: true, spelled: "F#", respelled: true });
    expect(checkNote("F#", "F#")).toEqual({ right: true, spelled: "F#", respelled: false });
    expect(checkNote("G", "F#").right).toBe(false);
  });
});

describe("dealPairs", () => {
  it("deals each major key with its relative minor", () => {
    const tiles = dealPairs({ pairs: 6, random: seeded(11) });
    expect(tiles).toHaveLength(12);
    // Object.groupBy isn't in Node 20, which CI runs.
    const byPair = {};
    for (const t of tiles) (byPair[t.pair] ??= []).push(t);
    for (const [tonic, pair] of Object.entries(byPair)) {
      expect(pair).toHaveLength(2);
      expect(pair.map((t) => t.quality).sort()).toEqual(["major", "minor"]);
      expect(pairLine(tonic)).toMatch(/share every note/);
    }
  });
});

describe("labels and sound", () => {
  it("prints chord names with ♯, ♭ and °", () => {
    expect(chordLabel("F#dim")).toBe("F♯°");
    expect(chordLabel("Bbm")).toBe("B♭m");
  });

  it("stacks a chord's notes upward from the root", () => {
    expect(chordMidi("Em")).toEqual([52, 55, 59]);
    expect(chordMidi("A")).toEqual([57, 61, 64]);
  });
});
