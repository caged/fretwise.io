import { Chord, Interval, Note } from 'tonal';
import { FRET_WINDOW } from './chordFingerings.js';

/**
 * Three-note triad shapes: every inversion of a major, minor, diminished or
 * augmented triad on each set of three neighbouring strings, in close
 * voicing (the three notes stacked as tightly as they go).
 *
 * Shapes come out in the same svguitar-style format as getChordVariations,
 * so ChordDiagram can draw them, plus a label and a role for each dot.
 */

const STANDARD = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'];
const TRIAD_TYPES = ['major', 'minor', 'diminished', 'augmented'];

/** Highest fret a triad's lowest note may start on before we look an octave lower. */
const MAX_FRET = 15;

export const INVERSIONS = [
  { id: 'root', title: 'Root position', bass: 0 },
  { id: 'first', title: 'First inversion', bass: 1 },
  { id: 'second', title: 'Second inversion', bass: 2 }
];

/**
 * Sets of three neighbouring strings, low string first, as indexes into a
 * low-to-high tuning. `label` uses guitarists' numbering (1 is the high E).
 */
export function stringSets(stringCount = 6) {
  const sets = [];
  for (let low = 0; low + 2 < stringCount; low++) {
    const strings = [low, low + 1, low + 2];
    const numbers = strings.map((i) => stringCount - i);
    sets.push({ strings, label: `Strings ${numbers[0]}–${numbers[2]}` });
  }
  return sets;
}

/** Short degree label for a dot: R, 3, ♭3, 5, ♭5, ♯5. */
export function degreeLabel(interval) {
  const { num, alt, q } = Interval.get(interval);
  if (num === 1) return 'R';
  if (q === 'M' || q === 'P') return String(num);
  if (alt < 0) return `♭${num}`;
  return `♯${num}`;
}

/**
 * The triad behind a chord name, or null if it isn't a plain triad (sevenths,
 * sus chords, slash chords and power chords have no triad inversions here).
 *
 * @param {string} chordName
 * @returns {{ tonic: string, notes: string[], intervals: string[] }|null}
 */
export function triadFor(chordName) {
  const chord = Chord.get(chordName);
  if (chord.empty || chord.bass || !TRIAD_TYPES.includes(chord.type)) return null;
  if (chord.notes.length !== 3) return null;
  return { tonic: chord.tonic, notes: chord.notes, intervals: chord.intervals };
}

/**
 * One close-voiced triad on three strings with a given note in the bass.
 *
 * @returns {Object|null} svguitar-style shape, or null if it won't fit
 */
function triadShape(triad, strings, inversion, tuning) {
  const order = [0, 1, 2].map((i) => (inversion.bass + i) % 3);
  const chromas = order.map((i) => Note.get(triad.notes[i]).chroma);
  const open = strings.map((s) => Note.midi(tuning[s]));

  // Try each place the bass note falls on its string, lowest first, and keep
  // the first that fits the diagram.
  for (let bassFret = 0; bassFret <= MAX_FRET; bassFret++) {
    if ((open[0] + bassFret) % 12 !== chromas[0]) continue;

    const pitches = [open[0] + bassFret];
    for (let i = 1; i < 3; i++) {
      let pitch = pitches[i - 1] + 1;
      while (pitch % 12 !== chromas[i]) pitch++;
      pitches.push(pitch);
    }

    const frets = pitches.map((pitch, i) => pitch - open[i]);
    if (frets.some((fret) => fret < 0)) continue;

    const fretted = frets.filter((fret) => fret > 0);
    const low = fretted.length ? Math.min(...fretted) : 0;
    const high = fretted.length ? Math.max(...fretted) : 0;
    if (fretted.length && high - low + 1 > FRET_WINDOW) continue;

    const base = high <= FRET_WINDOW ? 1 : low;
    const count = tuning.length;
    const byString = new Map(strings.map((s, i) => [s, i]));

    const fingers = [];
    const labels = new Array(count).fill(null);
    const roles = new Array(count).fill(null);
    for (let s = 0; s < count; s++) {
      const stringNumber = count - s;
      if (!byString.has(s)) {
        fingers.push([stringNumber, 'x']);
        continue;
      }
      const i = byString.get(s);
      const fret = frets[i];
      fingers.push([stringNumber, fret === 0 ? 0 : fret - base + 1]);
      const interval = triad.intervals[order[i]];
      labels[s] = degreeLabel(interval);
      roles[s] = order[i] === 0 ? 'root' : 'chord';
    }

    return {
      fingers,
      barres: [],
      position: base,
      midi: pitches,
      labels,
      roles,
      showMutes: false,
      notes: order.map((i) => triad.notes[i]),
      lowestFret: low || 0
    };
  }
  return null;
}

/**
 * Every inversion of a triad on every string set, grouped by inversion.
 *
 * @param {string} chordName - e.g. "C#m"
 * @param {string[]} [tuning] - low string first
 * @returns {{ id: string, title: string, bass: string, shapes: { set: string, shape: Object }[] }[]}
 */
export function triadInversions(chordName, tuning = STANDARD) {
  const triad = triadFor(chordName);
  if (!triad) return [];

  return INVERSIONS.map((inversion) => ({
    id: inversion.id,
    title: inversion.title,
    bass: triad.notes[inversion.bass],
    shapes: stringSets(tuning.length)
      .reverse() // high strings first, where triads are most often played
      .map((set) => ({ set: set.label, shape: triadShape(triad, set.strings, inversion, tuning) }))
      .filter(({ shape }) => shape !== null)
  }));
}

const INVERSION_CHIP = { root: 'Root', first: '1st inv', second: '2nd inv' };

/**
 * The triads most often swapped in for a chord: every inversion on the given
 * string sets (strings 3–1 and 4–2 by default), one set after another, each
 * set ordered from the lowest shape on the neck up.
 *
 * @param {string} chordName - e.g. "Am"
 * @param {string[]} [sets] - string-set labels as stringSets() names them
 * @param {string[]} [tuning] - low string first
 * @returns {{ set: string, inversion: string, title: string, chip: string, shape: Object }[]}
 */
export function commonTriads(chordName, sets = ['Strings 3–1', 'Strings 4–2'], tuning = STANDARD) {
  const groups = triadInversions(chordName, tuning);
  return sets.flatMap((set) =>
    groups
      .flatMap((group) =>
        group.shapes
          .filter((entry) => entry.set === set)
          .map(({ shape }) => ({
            set,
            inversion: group.id,
            title: `${set}, ${group.title.toLowerCase()}`,
            chip: `${set.replace('Strings ', '')} · ${INVERSION_CHIP[group.id]}`,
            shape
          }))
      )
      .sort((a, b) => a.shape.lowestFret - b.shape.lowestFret)
  );
}
