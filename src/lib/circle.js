/**
 * The circle of fifths for the /circle reference page: the twelve keys in
 * fifths order and what the page says about each one (key signature,
 * relative minor, chords, next-door keys and the strongest move home).
 *
 * Everything is built on Tonal's Key and Note modules and kept pure so it can
 * be unit-tested. Imports are relative (not `$lib`) because vitest does not
 * load SvelteKit's alias config.
 */
import { Chord, Key, Note } from "tonal";
import { romanNumeral, rootSpelling } from "./theory.js";

/** Major tonics clockwise from C at the top: C G D … F♯, then D♭ … F on the flat side. */
export const CIRCLE = Array.from({ length: 12 }, (_, i) => Note.transposeFifths("C", i <= 6 ? i : i - 12));

/** Standard tuning, top string (high e) first, as the neck map draws it. */
export const NECK_STRINGS = ["E4", "B3", "G3", "D3", "A2", "E2"];

/** The key at a circle slot, wrapping around both ways. */
export const slot = (index) => ((index % 12) + 12) % 12;

/**
 * Steps to turn the circle from one slot to another the short way round:
 * positive is clockwise, never more than six.
 */
export function shortestTurn(from, to) {
  const steps = slot(to - from);
  return steps > 6 ? steps - 12 : steps;
}

/** A major key's signature: how many sharps or flats, and which. */
export function keySignature(tonic) {
  const { alteration } = Key.majorKey(tonic);
  const count = Math.abs(alteration);
  if (!count) return { count: 0, kind: null, notes: [], label: "No sharps or flats", short: "no ♯/♭" };
  const kind = alteration > 0 ? "sharp" : "flat";
  const notes = Array.from({ length: count }, (_, i) =>
    kind === "sharp" ? Note.transposeFifths("F#", i) : Note.transposeFifths("Bb", -i),
  );
  return {
    count,
    kind,
    notes,
    label: `${count} ${kind}${count > 1 ? "s" : ""}`,
    short: `${count}${kind === "sharp" ? "♯" : "♭"}`,
  };
}

/** Every slot of the circle: the major key and its relative minor. */
export const CIRCLE_KEYS = CIRCLE.map((tonic, index) => ({
  index,
  major: tonic,
  minor: `${Key.majorKey(tonic).minorRelative}m`,
  signature: keySignature(tonic),
}));

/** Degree labels under the notes, from a key's grades: 1 2 ♭3 4 5 ♭6 ♭7 for natural minor. */
const degreeLabel = (grade) => {
  const roman = ["I", "II", "III", "IV", "V", "VI", "VII"];
  const flats = grade.match(/^b*/)[0].length;
  return "♭".repeat(flats) + String(roman.indexOf(grade.slice(flats)) + 1);
};

const triadList = (triads) =>
  triads.map((name, degree) => ({ name, numeral: romanNumeral(degree, Chord.get(name).quality) }));

/**
 * Everything the page shows for the key at a slot, as a major key or as its
 * relative minor.
 *
 * @param {number} index - circle slot, 0 = C
 * @param {"major"|"minor"} mode
 */
export function keyView(index, mode = "major") {
  const i = slot(index);
  const major = Key.majorKey(CIRCLE[i]);
  const minor = Key.minorKey(major.minorRelative);
  const isMajor = mode === "major";
  const home = isMajor ? major.tonic : minor.tonic;
  const other = isMajor ? minor.tonic : major.tonic;
  const name = (tonic, m) => `${tonic} ${m}`;
  const triads = isMajor ? major.triads : minor.natural.triads;

  const related = [
    { index: i - 1, mode: "major" },
    { index: i + 1, mode: "major" },
    { index: i, mode: isMajor ? "minor" : "major" },
    { index: i - 1, mode: "minor" },
    { index: i + 1, mode: "minor" },
  ].map((k) => ({
    index: slot(k.index),
    mode: k.mode,
    name: k.mode === "major" ? CIRCLE_KEYS[slot(k.index)].major : CIRCLE_KEYS[slot(k.index)].minor,
  }));

  return {
    index: i,
    mode,
    home,
    title: name(home, mode),
    relative: { tonic: other, mode: isMajor ? "minor" : "major", title: name(other, isMajor ? "minor" : "major") },
    signature: keySignature(major.tonic),
    /** The major scale, in order from its tonic: the notes never change between the two modes, only the home note. */
    majorScale: major.scale,
    /** The scale from the home note. */
    scale: isMajor ? major.scale : minor.natural.scale,
    degrees: (isMajor ? major.grades : minor.natural.grades).map(degreeLabel),
    /** The seven notes as neighbours on the circle: IV I V ii vi iii vii°. */
    fifthsOrder: Array.from({ length: 7 }, (_, k) => Note.transposeFifths(major.tonic, k - 1)),
    chords: triadList(triads),
    related,
    strong: isMajor
      ? { from: major.triads[4], to: major.triads[0], two: major.triads[1] }
      : { from: minor.natural.triads[4], to: minor.natural.triads[0], dominant: minor.harmonic.chords[4] },
  };
}

/**
 * Which of seven slots each note of the major scale sits in: in order for the
 * major key, and turned two places for its relative minor (vi becomes 1).
 *
 * @param {number} degree - 0-based degree of the major scale
 * @param {"major"|"minor"} mode
 */
export const carouselSlot = (degree, mode) => (mode === "major" ? degree : (degree + 2) % 7);

/**
 * Every scale note on a standard-tuned neck from the open strings up to
 * `frets`, spelled as the key spells it.
 *
 * @param {string[]} scale - the key's seven notes
 * @param {number} [frets]
 * @returns {{ string: number, fret: number, note: string, chroma: number }[]}
 */
export function neckNotes(scale, frets = 12) {
  const byChroma = new Map(scale.map((n) => [Note.chroma(n), n]));
  const out = [];
  NECK_STRINGS.forEach((open, string) => {
    const base = Note.chroma(open);
    for (let fret = 0; fret <= frets; fret++) {
      const chroma = (base + fret) % 12;
      if (byChroma.has(chroma)) out.push({ string, fret, note: byChroma.get(chroma), chroma });
    }
  });
  return out;
}

/** Link to the scale explorer on the home page for a key. */
export function explorerHref(tonic, mode) {
  return `/?key=${encodeURIComponent(rootSpelling(tonic) ?? tonic)}&scale=${mode}`;
}
