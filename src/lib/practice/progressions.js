/**
 * Chord progressions for the Practice page: the presets, and the chords each
 * one gives in a key. Chords are spelled by Tonal from roman numerals.
 *
 * Imports are relative (not `$lib`) because vitest does not load SvelteKit's
 * alias config.
 */
import { Key, Note, Progression } from "tonal";

/**
 * Each preset fixes the key's mode: major and minor progressions use that
 * scale's chords, blues uses dominant sevenths. `numerals` are in Tonal's
 * roman-numeral spelling, relative to the key's tonic; `bars` lists which
 * numeral plays in each bar (one bar each when left out).
 */
export const PRESETS = [
  { id: "pop", title: "I–V–vi–IV", mode: "major", blurb: "The pop progression", numerals: ["I", "V", "VIm", "IV"] },
  { id: "doowop", title: "I–vi–IV–V", mode: "major", blurb: "Fifties doo-wop", numerals: ["I", "VIm", "IV", "V"] },
  { id: "jazz", title: "ii–V–I", mode: "major", blurb: "Jazz turnaround", numerals: ["IIm", "V", "I"] },
  { id: "rock", title: "I–IV–V", mode: "major", blurb: "Three-chord rock", numerals: ["I", "IV", "V"] },
  { id: "epic", title: "i–VI–III–VII", mode: "minor", blurb: "Minor epic", numerals: ["Im", "bVI", "bIII", "bVII"] },
  {
    id: "blues",
    title: "12-bar blues",
    mode: "blues",
    blurb: "I7–IV7–V7 over 12 bars",
    numerals: ["I7", "IV7", "V7"],
    // I I I I | IV IV I I | V IV I V
    bars: [0, 0, 0, 0, 1, 1, 0, 0, 2, 1, 0, 2],
  },
];

export const MODE_LABELS = { major: "Major", minor: "Minor", blues: "Blues" };

export function presetById(id) {
  return PRESETS.find((preset) => preset.id === id) ?? PRESETS[0];
}

/** How many sharps or flats a list of names carries; double accidentals count twice. */
function accidentals(names) {
  return names.reduce((sum, name) => sum + (name.match(/^[A-G](#+|b+)/)?.[1].length ?? 0), 0);
}

/**
 * The tonic a progression is best spelled from. Some keys read better under
 * their other name (E♭ minor would need C♭ and G♭), so try both spellings and
 * keep the one with fewer accidentals.
 */
export function spellingTonic(tonic, numerals) {
  const other = Note.enharmonic(tonic);
  if (!other || other === tonic) return tonic;
  const a = accidentals(Progression.fromRomanNumerals(tonic, numerals));
  const b = accidentals(Progression.fromRomanNumerals(other, numerals));
  return b < a ? other : tonic;
}

/**
 * The distinct chords of a preset in a key, in numeral order.
 *
 * @example
 * progressionChords("G", presetById("pop")) // ["G", "D", "Em", "C"]
 */
export function progressionChords(tonic, preset) {
  const root = spellingTonic(tonic, preset.numerals);
  return Progression.fromRomanNumerals(root, preset.numerals);
}

/**
 * One chord name per bar for a single pass of the progression.
 *
 * @example
 * progressionBars("A", presetById("blues")) // ["A7", "A7", "A7", "A7", "D7", …]
 */
export function progressionBars(tonic, preset) {
  const chords = progressionChords(tonic, preset);
  return (preset.bars ?? chords.map((_, i) => i)).map((i) => chords[i]);
}

/**
 * The key a preset puts you in, for the line under the key picker:
 * "G major · G A B C D E F♯".
 *
 * @returns {{ tonic: string, name: string, scale: string[] }}
 */
export function keyFor(tonic, preset) {
  const root = spellingTonic(tonic, preset.numerals);
  if (preset.mode === "minor") {
    return { tonic: root, name: `${root} minor`, scale: Key.minorKey(root).natural.scale };
  }
  if (preset.mode === "blues") {
    return { tonic: root, name: `${root} blues`, scale: Key.majorKey(root).scale };
  }
  return { tonic: root, name: `${root} major`, scale: Key.majorKey(root).scale };
}
