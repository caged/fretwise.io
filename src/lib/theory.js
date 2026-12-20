/**
 * Music-theory helpers for the page copy: display spellings, roman numerals,
 * plain-English chord descriptions and the keys a chord belongs to.
 *
 * Everything here is pure and built on Tonal so it can be unit-tested without
 * a browser. Imports are relative (not `$lib`) because vitest does not load
 * SvelteKit's alias config.
 */
import { Chord, Interval, Key, Mode, Note } from "tonal";

/** The twelve roots offered by the key and root pickers, in chromatic order. */
export const ROOTS = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];
const NUMBER_WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
const INTERVAL_ORDINALS = {
  2: "second",
  3: "third",
  4: "fourth",
  5: "fifth",
  6: "sixth",
  7: "seventh",
  9: "ninth",
  10: "tenth",
  11: "eleventh",
  13: "thirteenth",
};
const INTERVAL_QUALITIES = { P: "perfect", M: "major", m: "minor", d: "diminished", A: "augmented", dd: "doubly diminished", AA: "doubly augmented" };

/**
 * chords-db suffixes that Tonal doesn't know under that name. Used only to
 * describe a chord (its notes and intervals); fingerings are looked up in
 * chords-db directly.
 */
const TONAL_SUFFIX_ALIASES = {
  mmaj7: "mMaj7",
  mmaj9: "mMaj9",
  sus2sus4: "sus24",
  aug9: "9#5",
  maj7b5: "M7b5",
};

/**
 * Display spelling for a note or chord symbol: C# → C♯, Bbm7b5 → B♭m7♭5,
 * C#m/Ab → C♯m/A♭. Lower-case "b" is only treated as a flat straight after a
 * note letter or in front of a number, so "Cdim" and "Csus" are left alone.
 *
 * @param {string} name
 * @returns {string}
 */
export function prettyName(name) {
  return String(name ?? "")
    .replace(/([A-G])(#{1,2}|b{1,2})/g, (_, letter, acc) => letter + acc.replace(/#/g, "♯").replace(/b/g, "♭"))
    .replace(/[b#](?=\d)/g, (acc) => (acc === "#" ? "♯" : "♭"));
}

/**
 * Turn typed input into the ASCII spelling routes and Tonal use:
 * "c♯m7" → "C#m7".
 *
 * @param {string} text
 * @returns {string}
 */
export function normalizeChordInput(text) {
  const ascii = String(text ?? "")
    .trim()
    .replace(/\s+/g, "")
    .replace(/♯/g, "#")
    .replace(/♭/g, "b");
  return ascii.charAt(0).toUpperCase() + ascii.slice(1);
}

/** "1st", "2nd", "3rd", "4th", "11th", "12th", "21st"… */
export function ordinal(n) {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  return `${n}${{ 1: "st", 2: "nd", 3: "rd" }[n % 10] ?? "th"}`;
}

/** "One", "Two"… for small counts, digits beyond twelve. */
export function countWord(n) {
  return NUMBER_WORDS[n] ?? String(n);
}

/** Join words as English prose: "a, b and c". */
export function listPhrase(items) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** Capitalise the first letter of a string. */
export function capitalize(text) {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : "";
}

/**
 * How a dot should be coloured for a scale or chord degree: the root, the
 * third or fifth (the notes that make the triad), or any other scale tone.
 *
 * @param {string|null} interval - Tonal interval name such as "3m"
 * @returns {"root"|"third"|"fifth"|"tone"|"off"}
 */
export function intervalRole(interval) {
  if (!interval) return "off";
  const { num } = Interval.get(interval);
  if (num === 1 || num === 8) return "root";
  if (num === 3) return "third";
  if (num === 5) return "fifth";
  return "tone";
}

/**
 * Roman numeral for a triad on a scale degree: upper case for major, lower
 * case for minor, ° for diminished and + for augmented.
 *
 * @param {number} degree - 0-based scale degree
 * @param {string} quality - Tonal chord quality ("Major", "Minor"…)
 */
export function romanNumeral(degree, quality) {
  const base = ROMAN[degree] ?? String(degree + 1);
  switch (quality) {
    case "Minor":
      return base.toLowerCase();
    case "Diminished":
      return `${base.toLowerCase()}°`;
    case "Augmented":
      return `${base}+`;
    default:
      return base;
  }
}

/**
 * Name of a scale degree's harmonic function. The seventh degree is the
 * leading tone when it sits a semitone under the tonic, otherwise the subtonic.
 *
 * @param {number} degree - 0-based scale degree
 * @param {string} [seventh] - interval of the seventh degree, e.g. "7M"
 */
export function degreeName(degree, seventh = "7M") {
  const names = ["Tonic", "Supertonic", "Mediant", "Subdominant", "Dominant", "Submediant"];
  if (degree < names.length) return names[degree];
  return seventh === "7M" ? "Leading tone" : "Subtonic";
}

/**
 * The diatonic triads of a seven-note scale, with what the page shows for
 * each: roman numeral, function and spelled-out notes. Scales Tonal has no
 * mode for (pentatonics, blues, harmonic minor) return an empty list.
 *
 * @param {Object} scale - a Tonal scale (Scale.get)
 * @returns {{ name: string, numeral: string, fn: string, notes: string[] }[]}
 */
export function scaleTriads(scale) {
  if (!scale?.tonic || scale.empty) return [];
  const triads = Mode.triads(scale.type, scale.tonic);
  const seventh = scale.intervals?.[6];

  return triads.map((name, degree) => {
    const chord = Chord.get(name);
    return {
      name,
      quality: chord.quality,
      numeral: romanNumeral(degree, chord.quality),
      fn: degreeName(degree, seventh),
      notes: chord.notes,
    };
  });
}

/**
 * Scale chords for display: the same list with any diminished chord moved
 * to the end, so the major and minor chords lead. The tonic stays first even
 * when it is diminished (locrian).
 */
export function diminishedLast(triads) {
  const isMoved = (triad, i) => i > 0 && triad.quality === "Diminished";
  return [...triads.filter((t, i) => !isMoved(t, i)), ...triads.filter(isMoved)];
}

/**
 * Describe one interval in words: "a root", "a minor third", "an augmented
 * fifth".
 */
export function intervalWords(interval) {
  const iv = Interval.get(interval);
  if (iv.empty) return null;
  if (iv.num === 1) return "a root";
  const ordinalWord = INTERVAL_ORDINALS[Math.abs(iv.num)] ?? `${ordinal(Math.abs(iv.num))} degree`;
  const quality = INTERVAL_QUALITIES[iv.q] ?? "";
  const phrase = quality ? `${quality} ${ordinalWord}` : ordinalWord;
  return `${/^[aeiou]/.test(phrase) ? "an" : "a"} ${phrase}`;
}

/** Spell a note in words: "C♯" → "C sharp", "Bb" → "B flat". */
export function spokenNote(note) {
  const { letter, acc } = Note.get(note);
  if (!letter) return prettyName(note);
  const accidental = { "#": " sharp", "##": " double sharp", b: " flat", bb: " double flat" }[acc] ?? "";
  return `${letter}${accidental}`;
}

/**
 * Resolve a chord for description. Accepts anything Tonal parses, plus the
 * chords-db suffixes it doesn't (mmaj7, sus2sus4, aug9…).
 *
 * @param {string} name
 * @returns {Object} a Tonal chord; `empty` when nothing matched
 */
export function tonalChord(name) {
  const chord = Chord.get(name);
  if (!chord.empty) return chord;

  const match = /^([A-G](?:#|b){0,2})([^/]*)(\/.*)?$/.exec(String(name));
  if (match) {
    const alias = TONAL_SUFFIX_ALIASES[match[2]];
    if (alias) {
      const aliased = Chord.get(`${match[1]}${alias}${match[3] ?? ""}`);
      if (!aliased.empty) return aliased;
    }
  }
  return chord;
}

/**
 * Everything the chord page says about a chord in words.
 *
 * @param {string} name - chord symbol, e.g. "C#m"
 * @returns {{ known: boolean, tonic: string, typeLabel: string, spoken: string,
 *   notes: string[], intervals: string[], intervalPhrase: string }}
 */
export function describeChord(name) {
  const chord = tonalChord(name);
  if (chord.empty) {
    const root = /^([A-G](?:#|b){0,2})/.exec(String(name))?.[1] ?? "";
    return { known: false, tonic: root, typeLabel: "Chord", spoken: prettyName(name), notes: [], intervals: [], intervalPhrase: "" };
  }

  // A slash chord lists its bass first, with a negative interval; describe the
  // chord above it and mention the bass separately.
  const pairs = chord.notes
    .map((note, i) => ({ note, interval: chord.intervals[i] }))
    .filter(({ interval }) => !interval.startsWith("-"));

  // "Minor chord", not "minor triad": the shapes we draw are full voicings
  // with doubled notes, and guitarists read "triad" as a three-string shape.
  const basicTypes = ["major", "minor", "diminished", "augmented"];
  let typeLabel = chord.type ? capitalize(chord.type) : capitalize(chord.aliases?.[0] ?? "chord");
  if (basicTypes.includes(chord.type) && pairs.length === 3) typeLabel = `${capitalize(chord.type)} chord`;
  if (chord.bass) typeLabel = `${typeLabel} over ${prettyName(chord.bass)}`;

  const typeWords = chord.type || chord.aliases?.[0] || "";
  const spoken = [spokenNote(chord.tonic), typeWords].filter(Boolean).join(" ") + (chord.bass ? ` over ${spokenNote(chord.bass)}` : "");

  return {
    known: true,
    tonic: chord.tonic,
    typeLabel,
    spoken,
    notes: pairs.map(({ note }) => note),
    intervals: pairs.map(({ interval }) => interval),
    intervalPhrase: listPhrase(pairs.map(({ interval }) => intervalWords(interval)).filter(Boolean)),
  };
}

/** "standard tuning", "Drop D tuning". */
export function tuningPhrase(tuningName) {
  if (!tuningName || tuningName === "Standard") return "standard tuning";
  if (tuningName === "Half Step Down") return "half-step-down tuning";
  return `${tuningName} tuning`;
}

/**
 * Absolute frets a diagram stops, given svguitar-format fingers relative to
 * the diagram's first fret. Open strings are 0; muted strings are left out.
 */
export function frettedNotes(position) {
  const base = position?.position ?? 1;
  return (position?.fingers ?? [])
    .filter(([, fret]) => typeof fret === "number" && fret > 0)
    .map(([, fret]) => fret + base - 1);
}

/** Lowest fretted note of a shape, or 0 for a shape of open strings. */
export function lowestFret(position) {
  const frets = frettedNotes(position);
  return frets.length ? Math.min(...frets) : 0;
}

/**
 * Short title for a chord shape: "Open position", "1st fret",
 * "4th fret barre".
 */
export function positionTitle(position) {
  const hasOpen = (position?.fingers ?? []).some(([, fret]) => fret === 0);
  const lowest = lowestFret(position);
  if (lowest === 0) return "Open strings";
  if (hasOpen && (position.position ?? 1) === 1) return "Open position";
  const barre = position.barres?.length ? " barre" : "";
  return `${ordinal(lowest)} fret${barre}`;
}

/**
 * Lead sentence for the chord page: how many shapes there are and where on
 * the neck they sit.
 */
export function positionsPhrase(positions, tuningName) {
  const tuning = tuningPhrase(tuningName);
  if (!positions?.length) return `No shapes for it in ${tuning} yet.`;

  const frets = positions.map((p) => Math.max(lowestFret(p), 1));
  const low = Math.min(...frets);
  const high = Math.max(...frets);
  const count = positions.length;
  const ways = `${countWord(count)} way${count === 1 ? "" : "s"} to play it in ${tuning}`;

  if (low === high) return `${ways}, at the ${ordinal(low)} fret.`;
  return `${ways}, from the ${ordinal(low)} fret up to the ${ordinal(high)}.`;
}

/**
 * Pitch classes a shape sounds, low string to high, spelled the way the chord
 * spells them where possible.
 *
 * @param {number[]} midi - sounding notes, low to high
 * @param {string[]} chordNotes - the chord's own spelling, e.g. ["C#", "E", "G#"]
 */
export function spellMidi(midi, chordNotes = []) {
  const byChroma = new Map(chordNotes.map((n) => [Note.get(n).chroma, Note.get(n).pc]));
  const preferSharps = chordNotes.some((n) => n.includes("#"));
  return (midi ?? []).map((m) => {
    const chroma = ((m % 12) + 12) % 12;
    if (byChroma.has(chroma)) return byChroma.get(chroma);
    return Note.pitchClass(preferSharps ? Note.fromMidiSharps(m) : Note.fromMidi(m));
  });
}

/**
 * Pitch class each string sounds for a shape, low string first, or null for
 * a muted string. Needs the tuning the shape was built for.
 *
 * @param {Object} position - svguitar-format position
 * @param {string[]} tuning - low string first
 * @param {string[]} chordNotes - spelling to prefer
 */
export function stringNotes(position, tuning, chordNotes = []) {
  const fingers = position?.fingers ?? [];
  const count = fingers.length;
  if (!tuning || tuning.length !== count) return [];

  const base = position.position ?? 1;
  const perString = new Array(count).fill(null);
  for (const [stringNumber, fret] of fingers) {
    if (typeof fret !== "number") continue;
    const index = count - stringNumber;
    const absolute = fret === 0 ? 0 : fret + base - 1;
    perString[index] = Note.midi(tuning[index]) + absolute;
  }
  return perString.map((m) => (m === null ? null : spellMidi([m], chordNotes)[0]));
}

/**
 * A copy of a shape whose dots name their notes (A, C, E) instead of fingers
 * or degrees. Every sounding string gets its own dot, open strings too, with
 * the chord's root in ink and its other notes in the accent colour, so a
 * barre is drawn as separate dots.
 *
 * @param {Object} shape - svguitar-format position, as ChordDiagram draws it
 * @param {string[]} tuning - low string first
 * @param {string} chordName - e.g. "Am"
 */
export function withNoteLabels(shape, tuning, chordName) {
  if (!shape) return shape;
  const chord = tonalChord(chordName);
  const notes = stringNotes(shape, tuning, chord.notes);
  if (notes.length === 0) return shape;
  const rootChroma = Note.get(chord.tonic ?? "").chroma;
  return {
    ...shape,
    barres: [],
    labels: notes.map((n) => (n ? prettyName(n) : null)),
    roles: notes.map((n) => (n ? (Note.get(n).chroma === rootChroma ? "root" : "chord") : null)),
  };
}

/**
 * Major and natural-minor keys whose diatonic triads or seventh chords include
 * the chord, with the degree it sits on. The key where the chord is the tonic
 * comes first, then its relative key, then other major keys, then minor.
 *
 * @param {string} name - chord symbol
 * @returns {{ tonic: string, mode: "major"|"minor", numeral: string, fn: string }[]}
 */
export function keysForChord(name) {
  const target = tonalChord(name);
  if (target.empty || target.bass) return [];
  const targetChroma = Note.get(target.tonic).chroma;

  const sameChord = (symbol) => {
    const c = Chord.get(symbol);
    return !c.empty && c.type === target.type && Note.get(c.tonic).chroma === targetChroma;
  };

  const found = [];
  for (const tonic of ROOTS) {
    const major = Key.majorKey(tonic);
    const minor = Key.minorKey(tonic).natural;

    for (const [mode, key, seventh] of [
      ["major", major, "7M"],
      ["minor", minor, "7m"],
    ]) {
      const degree = key.triads.findIndex((triad, i) => sameChord(triad) || sameChord(key.chords[i]));
      if (degree === -1) continue;

      let fn = degreeName(degree, seventh);
      if (mode === "major" && degree === 5) fn = "Relative minor";
      if (mode === "minor" && degree === 2) fn = "Relative major";

      found.push({
        tonic,
        mode,
        degree,
        numeral: romanNumeral(degree, Chord.get(key.triads[degree]).quality),
        fn,
      });
    }
  }

  const rank = (k) => {
    if (k.degree === 0) return 0;
    if (k.fn.startsWith("Relative")) return 1;
    return k.mode === "major" ? 2 : 3;
  };
  return found
    .map((k, i) => ({ k, i }))
    .sort((a, b) => rank(a.k) - rank(b.k) || a.i - b.i)
    .map(({ k }) => ({ tonic: k.tonic, mode: k.mode, numeral: k.numeral, fn: k.fn }));
}

/**
 * The twelve-root spelling (from ROOTS) for any note: Db → C#, G# → Ab.
 */
export function rootSpelling(note) {
  const { chroma } = Note.get(note);
  return chroma === undefined || Number.isNaN(chroma) ? null : ROOTS[chroma];
}
