/**
 * Fret About It: theory questions built from Tonal for any of the 24 major
 * and minor keys. Everything here is pure so it can be unit-tested; pass a
 * `random` function to make a question repeatable.
 *
 * Minor keys follow natural minor (i ii° ♭III iv v ♭VI ♭VII). When the v
 * chord comes up, the answer notes that songs often play it major (the
 * harmonic-minor V).
 *
 * Imports are relative (not `$lib`) because vitest does not load
 * SvelteKit's alias config.
 */
import { Chord, Key, Note } from "tonal";
import { prettyName } from "../../theory.js";

/** Major tonics round the circle of fifths, C at the top. */
export const MAJOR_TONICS = ["C", "G", "D", "A", "E", "B", "F#", "Db", "Ab", "Eb", "Bb", "F"];
/** Each major key's relative minor, in the same order (inner ring). */
export const MINOR_TONICS = ["A", "E", "B", "F#", "C#", "G#", "D#", "Bb", "F", "C", "G", "D"];

/** All 24 keys: { id: "G major", tonic: "G", scale: "major" }. */
export const KEYS = [
  ...MAJOR_TONICS.map((tonic) => ({ id: `${tonic} major`, tonic, scale: "major" })),
  ...MINOR_TONICS.map((tonic) => ({ id: `${tonic} minor`, tonic, scale: "minor" })),
];

export const keyById = (id) => KEYS.find((k) => k.id === id);

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];

/** "F#dim" → "dim", "Em" → "m", "G" → "". */
function triadQuality(chord) {
  return Chord.get(chord).quality;
}

/** A numeral for a scale degree from its Tonal grade ("bIII") and chord quality. */
function numeral(grade, chord) {
  const flat = grade.startsWith("b") ? "♭" : "";
  const base = ROMAN[["I", "II", "III", "IV", "V", "VI", "VII"].indexOf(grade.replace(/^b/, ""))];
  const quality = triadQuality(chord);
  if (quality === "Minor") return flat + base.toLowerCase();
  if (quality === "Diminished") return `${flat}${base.toLowerCase()}°`;
  return flat + base;
}

/** "F#dim" → "F♯°", "Em" → "Em", "Bb" → "B♭". */
export function chordLabel(chord) {
  return prettyName(chord.replace(/dim$/, "°"));
}

/** "G major" → "G major", "F# minor" → "F♯ minor". */
export const keyLabel = (key) => `${prettyName(key.tonic)} ${key.scale}`;

/**
 * What a key holds: its notes, its seven triads with numerals, its
 * relative key and its signature (a minor key shares its relative major's).
 *
 * @param {{ tonic: string, scale: "major" | "minor" }} key
 */
export function keyInfo(key) {
  if (key.scale === "major") {
    const k = Key.majorKey(key.tonic);
    return {
      notes: k.scale,
      chords: k.triads.map((chord, i) => ({ chord, numeral: numeral(k.grades[i], chord) })),
      relative: { tonic: k.minorRelative, scale: "minor" },
      signature: k.keySignature,
    };
  }
  const k = Key.minorKey(key.tonic);
  return {
    notes: k.natural.scale,
    chords: k.natural.triads.map((chord, i) => ({ chord, numeral: numeral(k.natural.grades[i], chord) })),
    relative: { tonic: k.relativeMajor, scale: "major" },
    signature: k.keySignature,
  };
}

/** "###" → { count: 3, kind: "sharps" }, "" → { count: 0 }. */
export function signatureCount(signature) {
  if (!signature) return { count: 0, kind: "sharps" };
  return { count: signature.length, kind: signature[0] === "#" ? "sharps" : "flats" };
}

/** Whether two note names are the same pitch (G♭ and F♯ count as the same). */
export const samePitch = (a, b) => Note.chroma(a) === Note.chroma(b);

const shuffle = (list, random) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

const pickOne = (list, random) => list[Math.floor(random() * list.length)];

/**
 * Four choices: the answer, the near misses in `first` (in order), then
 * random picks from `rest` to fill three wrong ones, all shuffled.
 */
function withChoices(answer, first, rest, random) {
  const seen = new Set([answer]);
  const wrong = [];
  for (const option of [...first, ...shuffle(rest, random)]) {
    if (wrong.length === 3) break;
    if (!seen.has(option)) {
      seen.add(option);
      wrong.push(option);
    }
  }
  return shuffle([answer, ...wrong], random);
}

/** The same root with its other quality: Em ↔ E, F#dim → F#m. */
function flipQuality(chord) {
  const { tonic, quality } = Chord.get(chord);
  return quality === "Major" ? `${tonic}m` : tonic;
}

/** The topics Beat the Click can ask about. */
export const TOPICS = [
  { id: "chords", title: "Chords in a key" },
  { id: "relative", title: "Relative major and minor" },
  { id: "signatures", title: "Key signatures" },
  { id: "notes", title: "Notes in a key" },
];

/**
 * A multiple-choice question ("Name it"): a prompt, four choices and the
 * index of the right one. Choices are labels ready to show.
 *
 * @param {{ topic: string, key: { tonic: string, scale: string }, random?: () => number }} options
 * @returns {{ topic: string, key: object, context: string, prompt: string, choices: string[], answer: number, note?: string, chord?: string }}
 */
export function nameIt({ topic, key, random = Math.random }) {
  const info = keyInfo(key);
  const context = keyLabel(key);

  if (topic === "chords") {
    const degree = Math.floor(random() * 7);
    const { chord, numeral: num } = info.chords[degree];
    const answer = chordLabel(chord);
    // Near misses: the same root with the other quality, then the key's other chords.
    const others = info.chords.filter((_, i) => i !== degree).map((c) => chordLabel(c.chord));
    const labels = withChoices(answer, [chordLabel(flipQuality(chord))], others, random);
    const note =
      key.scale === "minor" && degree === 4
        ? `${answer} by the book. Songs often play ${chordLabel(flipQuality(chord))} here, the V borrowed from harmonic minor.`
        : undefined;
    return { topic, key, context, degree, prompt: `What's the ${num} chord?`, choices: labels, answer: labels.indexOf(answer), note, chord };
  }

  if (topic === "relative") {
    const other = key.scale === "major" ? "minor" : "major";
    const answer = keyLabel(info.relative);
    const near = (interval) => keyLabel({ tonic: Note.simplify(Note.pitchClass(Note.transpose(info.relative.tonic, interval))), scale: other });
    // Near misses: the parallel key first, then keys next to the right one.
    const labels = withChoices(answer, [keyLabel({ tonic: key.tonic, scale: other })], ["5P", "4P", "2M", "3M"].map(near), random);
    const chord = key.scale === "major" ? `${info.relative.tonic}m` : info.relative.tonic;
    return { topic, key, context, prompt: `Relative ${other}?`, choices: labels, answer: labels.indexOf(answer), chord };
  }

  if (topic === "signatures") {
    const { count, kind } = signatureCount(info.signature);
    const label = (n) => (n === 0 ? "None" : `${n} ${kind === "sharps" ? "♯" : "♭"}`);
    const answer = label(count);
    const near = [count - 1, count + 1, count + 2, count - 2, count + 3].filter((n) => n >= 0 && n <= 7).map(label);
    const labels = withChoices(answer, near.slice(0, 2), near.slice(2), random);
    const word = count === 0 ? "sharps or flats" : kind;
    return { topic, key, context, prompt: `How many ${word}?`, choices: labels, answer: labels.indexOf(answer), chord: key.scale === "major" ? key.tonic : `${key.tonic}m` };
  }

  // notes: a scale degree, 2nd to 7th.
  const degree = 1 + Math.floor(random() * 6);
  const answer = prettyName(info.notes[degree]);
  // Near misses: the same letter with another accidental, and the notes either side.
  const letter = info.notes[degree][0];
  const wrong = [
    ...[letter, `${letter}#`, `${letter}b`].map(prettyName),
    prettyName(info.notes[degree - 1]),
    prettyName(info.notes[(degree + 1) % 7]),
  ];
  const labels = withChoices(answer, wrong.slice(0, 3), wrong.slice(3), random);
  const ord = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th"][degree];
  return { topic, key, context, degree, prompt: `What's the ${ord} note?`, choices: labels, answer: labels.indexOf(answer) };
}

/**
 * What the answer screen shows for a question: a row of cells (the key's
 * seven chords or seven notes) with the ones that answer it lit, and a
 * line that says why, when there's something to add.
 *
 * @returns {{ cells: { top: string, label: string, lit: boolean }[], line?: string }}
 */
export function answerView(question) {
  const { topic, key, degree } = question;
  const info = keyInfo(key);
  const notes = (lit) => info.notes.map((n, i) => ({ top: String(i + 1), label: prettyName(n), lit: lit(n, i) }));
  if (topic === "chords") {
    return { cells: info.chords.map((c, i) => ({ top: c.numeral, label: chordLabel(c.chord), lit: i === degree })), line: question.note };
  }
  if (topic === "notes") return { cells: notes((_, i) => i === degree) };
  if (topic === "relative") {
    return {
      cells: notes((n) => n === info.relative.tonic),
      line: `${keyLabel(key)} and ${keyLabel(info.relative)} share every note.`,
    };
  }
  const { count, kind } = signatureCount(info.signature);
  const altered = info.notes.filter((n) => n.length > 1).map(prettyName);
  return {
    cells: notes((n) => n.length > 1),
    line: count === 0 ? "No sharps or flats." : `${count} ${count === 1 ? kind.slice(0, -1) : kind}: ${altered.join(" ")}.`,
  };
}

/** A random key, or one of `ids` when given. */
export function randomKey(random = Math.random, ids) {
  const pool = ids?.length ? KEYS.filter((k) => ids.includes(k.id)) : KEYS;
  return pickOne(pool, random);
}

/** A random Name it question, any topic or one of `topics`. */
export function randomQuestion({ random = Math.random, topics, keys } = {}) {
  const topic = pickOne(topics?.length ? topics : TOPICS.map((t) => t.id), random);
  return nameIt({ topic, key: randomKey(random, keys), random });
}

// ---- Flashcards: fill in a scale or triad ----

/** The flashcard decks: every card asks the player to fill in a set of notes in order. */
export const DECKS = [
  { id: "keys", title: "Notes in a key", blurb: "All 24 major and minor scales" },
  { id: "chords", title: "Triads", blurb: "Major and minor triads" },
];

/** Degree labels for each empty box, in Roman numerals measured from the root. */
export const DEGREES = {
  major: ["I", "II", "III", "IV", "V", "VI", "VII"],
  minor: ["I", "II", "♭III", "IV", "V", "♭VI", "♭VII"],
  triad: ["I", "III", "V"],
  minorTriad: ["I", "♭III", "V"],
};

const TRIAD_ROOTS = ["C", "C#", "Db", "D", "Eb", "E", "F", "F#", "Gb", "G", "Ab", "A", "Bb", "B"];

/** Triad root choices: every root, or only the seven with no sharp or flat. */
export const ROOTS = [
  { id: "all", title: "All roots" },
  { id: "natural", title: "Natural roots only", sub: "C D E F G A B, no sharp or flat roots" },
];

/**
 * Every card in a deck: { id, prompt, notes, degrees }. With
 * `roots: "natural"`, triads on sharp and flat roots are left out (scales stay).
 */
export function deckCards(deckId, { roots = "all" } = {}) {
  if (deckId === "keys") {
    return KEYS.map((key) => ({ id: `keys:${key.id}`, keyId: key.id, prompt: `${keyLabel(key)} scale`, notes: keyInfo(key).notes, degrees: DEGREES[key.scale] }));
  }
  const cards = [];
  for (const root of roots === "natural" ? TRIAD_ROOTS.filter((r) => r.length === 1) : TRIAD_ROOTS) {
    for (const [suffix, word] of [
      ["", "major"],
      ["m", "minor"],
    ]) {
      const notes = Chord.get(root + suffix).notes;
      // Skip chords spelled with double sharps or flats (D♭m, G♭m).
      if (notes.some((n) => /##|bb/.test(n))) continue;
      cards.push({ id: `chords:${root}${suffix}`, prompt: `${prettyName(root)} ${word} triad`, notes, word, degrees: suffix ? DEGREES.minorTriad : DEGREES.triad });
    }
  }
  return cards;
}

/** The note pad: the 12 pitches, sharps named first. */
export const PAD = [
  { note: "C" },
  { note: "C#", alt: "Db" },
  { note: "D" },
  { note: "D#", alt: "Eb" },
  { note: "E" },
  { note: "F" },
  { note: "F#", alt: "Gb" },
  { note: "G" },
  { note: "G#", alt: "Ab" },
  { note: "A" },
  { note: "A#", alt: "Bb" },
  { note: "B" },
];

/**
 * Checks one tapped note against the next note of the answer. A different
 * spelling of the same pitch counts as right, and says how the key spells it.
 *
 * @returns {{ right: boolean, spelled: string, respelled: boolean }}
 */
export function checkNote(tapped, expected) {
  const right = samePitch(tapped, expected);
  return { right, spelled: expected, respelled: right && Note.pitchClass(tapped) !== Note.pitchClass(expected) };
}

// ---- Match Pairs ----

/**
 * Deals the Match Pairs tiles: `pairs` major keys and their relative
 * minors, shuffled. Tiles of one pair share a `pair` id.
 */
export function dealPairs({ pairs = 6, random = Math.random } = {}) {
  const majors = shuffle(MAJOR_TONICS, random).slice(0, pairs);
  const tiles = majors.flatMap((tonic) => {
    const minor = Key.majorKey(tonic).minorRelative;
    return [
      { id: `${tonic}-major`, pair: tonic, name: prettyName(tonic), quality: "major", chord: tonic },
      { id: `${tonic}-minor`, pair: tonic, name: `${prettyName(minor)}m`, quality: "minor", chord: `${minor}m` },
    ];
  });
  return shuffle(tiles, random);
}

/** "E♭ major and C minor share every note" for a matched pair. */
export function pairLine(tonic) {
  const minor = Key.majorKey(tonic).minorRelative;
  return `${prettyName(tonic)} major and ${prettyName(minor)} minor share every note`;
}

/** MIDI notes for a chord, root in the third octave and the rest stacked above it. */
export function chordMidi(chord) {
  const { notes } = Chord.get(chord);
  let last = 0;
  return notes.map((note, i) => {
    let midi = Note.midi(`${note}3`);
    while (midi <= last) midi += 12;
    last = midi;
    return midi;
  });
}
