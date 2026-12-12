/**
 * Chord progressions for the Practice page: the presets, and the chords each
 * one gives in a key. Chords are spelled by Tonal from roman numerals.
 *
 * Imports are relative (not `$lib`) because vitest does not load SvelteKit's
 * alias config.
 */
import { Key, Note, Progression, Scale } from "tonal";

/**
 * Presets are grouped by genre. Each fixes the key's mode (major or minor);
 * `scale` names the scale the key line shows when the progression leaves the
 * plain major or natural minor scale. `numerals` are in Tonal's
 * roman-numeral spelling, relative to the key's tonic; `bars` lists which
 * numeral plays in each bar (one bar each when left out).
 */
export const PRESETS = [
  { id: "minor-rock", genre: "rock", title: "i–♭VI–♭VII", mode: "minor", blurb: "Minor rock anthem", numerals: ["Im", "bVI", "bVII"], bars: [0, 1, 2, 2] },
  { id: "andalusian", genre: "rock", title: "i–♭VII–♭VI–V", mode: "minor", blurb: "Descending minor", numerals: ["Im", "bVII", "bVI", "V"] },
  { id: "three-chord", genre: "rock", title: "I–IV–V", mode: "major", blurb: "Three-chord rock", numerals: ["I", "IV", "V"], bars: [0, 1, 2, 2] },
  {
    id: "mixolydian",
    genre: "rock",
    title: "I–♭VII–IV",
    mode: "major",
    scale: "mixolydian",
    blurb: "Mixolydian rock",
    numerals: ["I", "bVII", "IV"],
    bars: [0, 1, 2, 2],
  },
  { id: "minor-pop", genre: "pop", title: "i–♭VI–♭III–♭VII", mode: "minor", blurb: "Minor pop", numerals: ["Im", "bVI", "bIII", "bVII"] },
  { id: "minor-ballad", genre: "pop", title: "i–iv–♭VII–♭III", mode: "minor", blurb: "Minor ballad", numerals: ["Im", "IVm", "bVII", "bIII"] },
  { id: "pop", genre: "pop", title: "I–V–vi–IV", mode: "major", blurb: "The pop progression", numerals: ["I", "V", "VIm", "IV"] },
  { id: "minor-iv", genre: "pop", title: "I–iii–IV–iv", mode: "major", blurb: "Major with a minor iv", numerals: ["I", "IIIm", "IV", "IVm"] },
  {
    id: "minor-blues",
    genre: "blues",
    title: "i7–iv7–♭VI7–V7",
    mode: "minor",
    blurb: "Minor 12-bar blues",
    numerals: ["Im7", "IVm7", "bVI7", "V7"],
    bars: [0, 0, 0, 0, 1, 1, 0, 0, 2, 3, 0, 3],
  },
  {
    id: "minor-blues-8",
    genre: "blues",
    title: "i7–iv7–V7",
    mode: "minor",
    blurb: "Minor 8-bar blues",
    numerals: ["Im7", "IVm7", "V7"],
    bars: [0, 0, 1, 1, 0, 2, 0, 2],
  },
  {
    id: "minor-vamp",
    genre: "blues",
    title: "i7–iv7",
    mode: "minor",
    blurb: "Minor blues vamp",
    numerals: ["Im7", "IVm7"],
    bars: [0, 0, 1, 1],
  },
  {
    id: "twelve-bar",
    genre: "blues",
    title: "I7–IV7–V7",
    mode: "major",
    blurb: "12-bar blues",
    numerals: ["I7", "IV7", "V7"],
    bars: [0, 0, 0, 0, 1, 1, 0, 0, 2, 1, 0, 2],
  },
];

export const GENRES = [
  { id: "rock", title: "Rock" },
  { id: "pop", title: "Pop" },
  { id: "blues", title: "Blues" },
];

export const MODE_LABELS = { major: "Major", minor: "Minor" };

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
 * progressionBars("A", presetById("minor-vamp")) // ["Am7", "Am7", "Dm7", "Dm7"]
 */
export function progressionBars(tonic, preset) {
  const chords = progressionChords(tonic, preset);
  return (preset.bars ?? chords.map((_, i) => i)).map((i) => chords[i]);
}

/**
 * The key a preset puts you in, for the line under the key picker:
 * "G major · G A B C D E F♯", or the preset's own scale when it has one:
 * "G mixolydian · G A B C D E F".
 *
 * @returns {{ tonic: string, name: string, scale: string[] }}
 */
export function keyFor(tonic, preset) {
  const root = spellingTonic(tonic, preset.numerals);
  if (preset.scale) {
    return { tonic: root, name: `${root} ${preset.scale}`, scale: Scale.get(`${root} ${preset.scale}`).notes };
  }
  if (preset.mode === "minor") {
    return { tonic: root, name: `${root} minor`, scale: Key.minorKey(root).natural.scale };
  }
  return { tonic: root, name: `${root} major`, scale: Key.majorKey(root).scale };
}
