import guitar from '@tombatossals/chords-db/lib/guitar.json';
import { splitChordName, getChordFingerings } from './chordFingerings.js';

/**
 * The chord index: every chord type chords-db has for a root, grouped into
 * families for the /chords page. Names are built from chords-db's own
 * suffixes so each one resolves back to the same entry in
 * `getChordFingerings`.
 */

/** Families in page order. Suffixes not listed here land in "Other". */
export const CHORD_FAMILIES = [
  { id: 'basic', title: 'Major, minor and power chords', suffixes: ['major', 'minor', 'dim', 'aug', '5'] },
  { id: 'suspended', title: 'Suspended', suffixes: ['sus', 'sus2', 'sus4', 'sus2sus4', '7sus4'] },
  {
    id: 'sevenths',
    title: 'Sixths and sevenths',
    suffixes: ['6', '69', 'm6', 'm69', '7', '7b5', 'aug7', 'maj7', 'maj7b5', 'maj7#5', 'maj7sus2', 'm7', 'm7b5', 'mmaj7', 'mmaj7b5', 'dim7', 'alt']
  },
  {
    id: 'extended',
    title: 'Extended',
    suffixes: ['9', '9b5', 'aug9', '7b9', '7#9', '11', '9#11', '13', 'maj9', 'maj11', 'maj13', 'm9', 'm11', 'mmaj9', 'mmaj11']
  },
  { id: 'added', title: 'Added tones', suffixes: ['add9', 'add11', 'madd9'] }
];

/** The eight chords the index shows as cards, with their card eyebrow. */
export const COMMON_CHORDS = [
  { suffix: 'major', label: 'Major' },
  { suffix: 'minor', label: 'Minor' },
  { suffix: '7', label: 'Dominant 7th' },
  { suffix: 'maj7', label: 'Major 7th' },
  { suffix: 'm7', label: 'Minor 7th' },
  { suffix: 'sus4', label: 'Suspended 4th' },
  { suffix: 'dim', label: 'Diminished' },
  { suffix: 'aug', label: 'Augmented' }
];

/**
 * Chord symbol for a root and a chords-db suffix: ("C#", "minor") → "C#m",
 * ("C#", "m/A") → "C#m/A".
 */
export function chordSymbol(root, suffix) {
  if (suffix === 'major') return root;
  if (suffix === 'minor') return `${root}m`;
  return `${root}${suffix}`;
}

function dbEntries(root) {
  const parts = splitChordName(root);
  return parts ? guitar.chords[parts.dbKey] ?? [] : [];
}

/**
 * Every chord type chords-db has for a root, grouped by family.
 *
 * @param {string} root - e.g. "C#"
 * @returns {{ total: number, families: { id: string, title: string, chords: { name: string, suffix: string }[] }[] }}
 */
export function chordIndexForRoot(root) {
  const entries = dbEntries(root);
  const available = new Set(entries.map((e) => e.suffix));
  const listed = new Set();

  const families = CHORD_FAMILIES.map((family) => {
    const chords = family.suffixes
      .filter((suffix) => available.has(suffix))
      .map((suffix) => {
        listed.add(suffix);
        return { name: chordSymbol(root, suffix), suffix };
      });
    return { id: family.id, title: family.title, chords };
  });

  // Slash chords keep chords-db's order; anything unexpected goes to "Other"
  // so a database update never silently hides chords.
  const slash = [];
  const other = [];
  for (const { suffix } of entries) {
    if (listed.has(suffix)) continue;
    (suffix.includes('/') ? slash : other).push({ name: chordSymbol(root, suffix), suffix });
  }
  families.push({ id: 'slash', title: 'Slash chords', chords: slash });
  families.push({ id: 'other', title: 'Other', chords: other });

  const nonEmpty = families.filter((f) => f.chords.length > 0);
  return { total: entries.length, families: nonEmpty };
}

/**
 * The common chords for a root that chords-db has shapes for.
 *
 * @param {string} root
 * @returns {{ name: string, suffix: string, label: string }[]}
 */
export function commonChordsForRoot(root) {
  const available = new Set(dbEntries(root).map((e) => e.suffix));
  return COMMON_CHORDS.filter(({ suffix }) => available.has(suffix)).map(({ suffix, label }) => ({
    name: chordSymbol(root, suffix),
    suffix,
    label
  }));
}

/**
 * A handful of other chords on the same root to suggest from a chord page,
 * picked to suit the chord's colour (minor chords suggest minor extensions).
 *
 * @param {string} chordName
 * @param {number} [limit]
 * @returns {string[]} chord symbols
 */
export function relatedChords(chordName, limit = 6) {
  const match = /^([A-G](?:#|b|♯|♭){0,2})(.*)$/.exec(String(chordName));
  if (!match) return [];
  const root = match[1];
  const own = getChordFingerings(chordName)?.name;

  const isMinor = /^m(?!aj)/.test(match[2]);
  const suffixes = isMinor
    ? ['major', 'm7', 'm9', 'm6', 'madd9', 'sus4', 'minor', 'mmaj7']
    : ['minor', 'maj7', '7', '6', 'add9', 'sus4', 'major', '9'];

  if (!splitChordName(root)) return [];
  const out = [];
  for (const suffix of suffixes) {
    const symbol = chordSymbol(root, suffix);
    const found = getChordFingerings(symbol);
    if (!found || found.name === own) continue;
    if (!out.includes(symbol)) out.push(symbol);
    if (out.length === limit) break;
  }
  return out;
}
