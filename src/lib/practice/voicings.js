/**
 * Picks a fingering for each chord of a practice session, in one of the
 * voicing styles the Practice page offers, and turns it into the per-string
 * notes the tab and the player need.
 *
 * Shapes come from the same sources as the chord pages (chords-db through
 * getChordVariations, and frets/triads.js), so ChordDiagram draws them as is.
 */
import { Chord, Note } from "tonal";
import { getChordVariations } from "../../frets/chordFingerings.js";
import { triadInversions } from "../../frets/triads.js";
import { ordinal } from "../theory.js";

/** Standard tuning, low string first. Practice uses standard tuning only. */
export const TUNING = ["E2", "A2", "D3", "G3", "B3", "E4"];
const OPEN_MIDI = TUNING.map((n) => Note.midi(n));

export const VOICING_STYLES = [
  { id: "triads", title: "Triads", blurb: "Three strings, close to one spot on the neck." },
  { id: "inversions", title: "Inversions", blurb: "Root, 1st and 2nd inversion, one per pass." },
  { id: "open", title: "Open", blurb: "First position, with open strings ringing." },
  { id: "barre", title: "Barre", blurb: "E and A shapes you can move anywhere." },
  { id: "mix", title: "Mix it up", blurb: "Open, barre and triads, a different one each pass." },
];

export const STYLE_TITLES = { triads: "Triads", inversions: "Inversions", open: "Open chords", barre: "Barre chords", mix: "Mixed voicings" };

/** Which style "mix" uses on a given pass. */
const MIX_ORDER = ["open", "barre", "triads"];
const INVERSION_ORDER = ["root", "first", "second"];
const INVERSION_LABELS = { root: "root position", first: "1st inversion", second: "2nd inversion" };
/** Triads are drilled on the top three strings, where they are most used. */
const TRIAD_SET = "Strings 3–1";
/** Where a run of triads or barre chords starts when nothing came before. */
const TRIAD_HOME = 5;
const BARRE_HOME = 3;

/**
 * The notes a diagram shape sounds, low string first.
 *
 * @param {Object} shape - svguitar-style shape (fingers, position)
 * @returns {{ string: number, fret: number, midi: number }[]} `string` is 0 for the low E
 */
export function shapeNotes(shape) {
  const count = shape?.fingers?.length ?? 6;
  const base = shape?.position ?? 1;
  return (shape?.fingers ?? [])
    .map(([stringNumber, fret]) => {
      if (typeof fret !== "number") return null;
      const string = count - stringNumber;
      const abs = fret === 0 ? 0 : fret + base - 1;
      return { string, fret: abs, midi: OPEN_MIDI[string] + abs };
    })
    .filter(Boolean)
    .sort((a, b) => a.string - b.string);
}

const fretted = (notes) => notes.filter((n) => n.fret > 0).map((n) => n.fret);
const lowest = (notes) => (fretted(notes).length ? Math.min(...fretted(notes)) : 0);
const centre = (notes) => {
  const f = notes.map((n) => n.fret);
  return f.reduce((a, b) => a + b, 0) / Math.max(1, f.length);
};

function voicing(name, style, shape, label) {
  return { name, style, shape, label, notes: shapeNotes(shape) };
}

function positionsFor(name) {
  return getChordVariations(name)?.positions ?? [];
}

/** First-position shape with open strings, or the first shape there is. */
export function openVoicing(name) {
  const positions = positionsFor(name);
  if (!positions.length) return null;
  const hasOpen = (p) => p.fingers.some(([, f]) => f === 0);
  const shape =
    positions.find((p) => (p.position ?? 1) === 1 && hasOpen(p)) ??
    positions.find((p) => (p.position ?? 1) === 1) ??
    positions[0];
  const notes = shapeNotes(shape);
  const label = hasOpen(shape)
    ? "Open"
    : shape.barres?.length
      ? `Barre, ${ordinal(lowest(notes))} fret`
      : `${ordinal(lowest(notes))} fret`;
  return voicing(name, "open", shape, label);
}

/**
 * A movable barre shape with its root in the bass (the E and A shapes and
 * their relatives), as close as possible to `near`, the fret the previous
 * chord sat at.
 */
export function barreVoicing(name, near = null) {
  const positions = positionsFor(name);
  const rootChroma = Note.chroma(Chord.get(name).tonic ?? "");
  const candidates = positions
    .map((shape) => ({ shape, notes: shapeNotes(shape) }))
    .filter(({ shape, notes }) => shape.barres?.length && notes.length >= 5 && notes.every((n) => n.fret > 0));
  // E and A shapes: the root in the bass, on the low E or A string, under the barre.
  const rooted = candidates.filter(
    ({ notes }) => notes[0].midi % 12 === rootChroma && notes[0].string <= 1 && notes[0].fret === lowest(notes),
  );
  const pool = rooted.length ? rooted : candidates;
  if (!pool.length) return openVoicing(name);

  const target = near ?? BARRE_HOME;
  const best = pool.reduce((a, b) => (Math.abs(lowest(b.notes) - target) < Math.abs(lowest(a.notes) - target) ? b : a));
  return voicing(name, "barre", best.shape, `Barre, ${ordinal(lowest(best.notes))} fret`);
}

/**
 * The plain triad under a chord name: G7 → G, Am7 → Am. Seventh chords have no
 * triad shapes of their own, so triad practice plays their triad.
 */
export function baseTriad(name) {
  const chord = Chord.get(name);
  if (chord.empty) return name;
  const has = (i) => chord.intervals.includes(i);
  const minor = has("3m");
  const quality = minor && has("5d") ? "dim" : minor ? "m" : has("5A") ? "aug" : "";
  return chord.tonic + quality;
}

function triadShapes(name) {
  return triadInversions(baseTriad(name), TUNING).flatMap((group) =>
    group.shapes.filter((s) => s.set === TRIAD_SET).map((s) => ({ inversion: group.id, shape: s.shape })),
  );
}

function triadVoicing(name, pick, style) {
  const label = `Triad, ${INVERSION_LABELS[pick.inversion]}`;
  return voicing(name, style, pick.shape, label);
}

/**
 * The inversion of a chord's triad on the top three strings that moves the
 * least from `near` (the previous voicing's notes), which is how triads are
 * practised: each change is a small step on the neck.
 */
export function nearestTriad(name, near = null) {
  const shapes = triadShapes(name);
  if (!shapes.length) return openVoicing(name);
  const target = near ? centre(near) : TRIAD_HOME;
  const best = shapes.reduce((a, b) =>
    Math.abs(centre(shapeNotes(b.shape)) - target) < Math.abs(centre(shapeNotes(a.shape)) - target) ? b : a,
  );
  return triadVoicing(name, best, "triads");
}

/** One given inversion of the chord's triad on the top three strings. */
export function triadInversion(name, inversion) {
  const pick = triadShapes(name).find((s) => s.inversion === inversion);
  return pick ? triadVoicing(name, pick, "inversions") : openVoicing(name);
}

/** The concrete style a pass uses: "mix" cycles through open, barre and triads. */
export function styleForPass(style, pass) {
  return style === "mix" ? MIX_ORDER[pass % MIX_ORDER.length] : style;
}

/**
 * Voicings for one pass of a progression, one per bar. Repeated chords keep
 * the same voicing within a pass so the hand isn't moving for nothing.
 *
 * @param {string[]} bars - chord name per bar
 * @param {string} style - a VOICING_STYLES id
 * @param {number} pass - 0-based pass number across the whole session
 */
export function voicePass(bars, style, pass) {
  const concrete = styleForPass(style, pass);
  const chosen = new Map();
  let previous = null;
  return bars.map((name) => {
    if (!chosen.has(name)) {
      let v;
      if (concrete === "open") v = openVoicing(name);
      else if (concrete === "barre") v = barreVoicing(name, previous ? lowest(previous.notes) : null);
      else if (concrete === "inversions") v = triadInversion(name, INVERSION_ORDER[pass % 3]);
      else v = nearestTriad(name, previous?.notes);
      chosen.set(name, v);
    }
    previous = chosen.get(name);
    return previous;
  });
}
