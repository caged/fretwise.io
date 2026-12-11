/**
 * Legato workouts: two short patterns of hammer-ons and pull-offs, played a
 * few reps each over a backing band, then again a step faster, up a tempo
 * ladder. Patterns change note value beat by beat (triplets, sixteenths,
 * sextuplets, a held note), and are written on a three-notes-per-string
 * scale shape, so every workout moves to any key.
 *
 * Patterns are written as note references (`[string, step]`, where step is
 * 0–2, the scale note's place on that string, low fret first), never as
 * frets. `buildWorkout` lays those on the shape for a key, times them, and
 * marks how each note is played for the chosen technique: legato (pick on
 * a new string, hammer or pull the rest), alternate picking, or hybrid
 * picking (pick on the lower string, middle finger on the higher one).
 */
import { Chord, Key, Note, Scale } from "tonal";

/** Standard tuning, low E first. Index 0 is the low E string throughout. */
export const OPEN_STRINGS = [40, 45, 50, 55, 59, 64];
export const STRING_NAMES = ["E", "A", "D", "G", "B", "e"];
export const BEATS = 4;

/** The lowest and highest fret the root on the low E string may sit at. */
const LOWEST_ROOT = 2;

export const SCALES = [
  { id: "major", title: "Major" },
  { id: "minor", title: "Minor" },
];

export const TECHNIQUES = [
  {
    id: "legato",
    title: "Legato",
    blurb: "Pick only the first note on each string. Hammer on going up, pull off coming down.",
  },
  {
    id: "alternate",
    title: "Alternate",
    blurb: "Pick every note, strictly down, up, down, up. The same line, as a picking workout.",
  },
  {
    id: "hybrid",
    title: "Hybrid",
    blurb: "Pick the lower string, pluck the higher one with your middle finger, and slur the rest.",
  },
];

export const DIVISIONS = {
  2: { title: "8ths", long: "eighth notes" },
  3: { title: "Triplets", long: "eighth-note triplets" },
  4: { title: "16ths", long: "sixteenth notes" },
  6: { title: "Sextuplets", long: "sixteenth-note sextuplets" },
};

/**
 * One beat of a pattern: `div` notes in the beat (1 is a held quarter note,
 * 2 eighths, 3 a triplet, 4 sixteenths, 6 a sextuplet), each a note
 * reference `[string, step]`.
 */
const beat = (div, ...refs) => ({ div, refs });
/** Note references on one string: on(3, 0, 1, 2) → [[3,0],[3,1],[3,2]]. */
const on = (string, ...steps) => steps.map((step) => [string, step]);

const [E, A, D, G, B, HIGH_E] = [0, 1, 2, 3, 4, 5];

/** Moves every note of a pattern to other strings, e.g. top-string figures down to E, A and D. */
const shift = (pattern, by) =>
  pattern.map((bar) => bar.map((b) => ({ div: b.div, refs: b.refs.map(([s, step]) => [s + by, step]) })));

// Workout 1: up the whole shape, then back down, the note values changing
// beat by beat: triplets, sixteenths and sextuplets, landing on a held note.
const wholeUp = [
  [beat(3, ...on(E, 0, 1, 2)), beat(3, ...on(A, 0, 1, 2)), beat(6, ...on(D, 0, 1, 2, 1, 0, 1)), beat(1, ...on(D, 2))],
  [beat(2, ...on(G, 0, 2)), beat(4, ...on(B, 0, 1, 2, 1)), beat(6, ...on(HIGH_E, 0, 1, 2, 1, 0, 1)), beat(1, ...on(HIGH_E, 2))],
];
const wholeDown = [
  [beat(6, ...on(HIGH_E, 2, 1, 0, 1, 2, 1)), beat(3, ...on(B, 2, 1, 0)), beat(4, ...on(G, 2, 1, 0, 1)), beat(2, ...on(G, 2, 0))],
  [beat(3, ...on(D, 2, 1, 0)), beat(6, ...on(A, 2, 1, 0, 1, 2, 1)), beat(4, ...on(E, 2, 1, 0, 1)), beat(1, ...on(E, 0))],
];

// Workout 2: rolls across the G, B and high E strings.
const topRolls = [
  [beat(3, ...on(G, 0, 1, 2)), beat(3, ...on(B, 0, 1, 2)), beat(3, ...on(HIGH_E, 0, 1, 2)), beat(3, ...on(HIGH_E, 1, 0), [B, 2])],
  [beat(6, ...on(B, 1, 0, 1, 2, 1, 0)), beat(6, ...on(G, 2, 1, 0, 1, 2, 1)), beat(4, ...on(G, 0, 1, 2, 1)), beat(1, ...on(G, 0))],
];
const topTurns = [
  [beat(4, ...on(HIGH_E, 2, 1, 0, 1)), beat(4, ...on(HIGH_E, 2, 0), ...on(B, 2, 0)), beat(4, ...on(B, 1, 2, 1, 0)), beat(2, ...on(G, 2, 0))],
  [beat(6, ...on(G, 1, 2, 1, 0, 1, 2)), beat(3, ...on(B, 0, 1, 2)), beat(3, ...on(HIGH_E, 0, 1, 2)), beat(1, ...on(HIGH_E, 0))],
];

export const WORKOUTS = [
  {
    id: "ladder",
    title: "Legato ladder",
    tag: "Whole shape",
    blurb: "Up the scale shape and back down, with the note values changing every beat.",
    tips: [
      "Hammer from above the fret, close to the wire, so the note speaks without the pick.",
      "Pull off down toward the floor, not straight up, and keep the lower finger planted.",
      "Feel where each beat changes from triplets to sixteenths to sextuplets. The first note of every beat lands on the click.",
      "Mute the strings you're not playing with the side of your picking hand.",
    ],
    patterns: [
      { title: "Up", bars: wholeUp },
      { title: "Down", bars: wholeDown },
    ],
  },
  {
    id: "top",
    title: "Top-string rolls",
    tag: "G, B and E",
    blurb: "Triplet and sextuplet rolls across the three high strings.",
    tips: [
      "Keep the pull-offs as loud as the picked notes. If they fade, pull a little harder.",
      "The sextuplets turn around on one string. Keep all three fingers close so the turn stays even.",
      "Let the fretting hand's first finger lightly mute the string below as you cross.",
    ],
    patterns: [
      { title: "Rolls", bars: topRolls },
      { title: "Turns", bars: topTurns },
    ],
  },
  {
    id: "low",
    title: "Low-string rolls",
    tag: "E, A and D",
    blurb: "The same rolls on the three low strings, where slurs take more strength.",
    tips: [
      "Thicker strings need firmer hammers. Build the strength at the slow tempos before you climb.",
      "Rest the picking hand's palm on the strings above to keep the low strings from ringing into each other.",
      "Check the pinky: it does the most work on the low strings and tires first.",
    ],
    patterns: [
      { title: "Rolls", bars: shift(topRolls, -3) },
      { title: "Turns", bars: shift(topTurns, -3) },
    ],
  },
];

export const workoutById = (id) => WORKOUTS.find((w) => w.id === id) ?? WORKOUTS[0];

/** How a workout climbs: reps of each pattern, then the next tempo. */
export const LADDER = { reps: 3, step: 10, start: 40, top: 120 };

/** Fret of the root on the low E string, kept between 2 and 13. */
export function rootFret(tonic) {
  const chroma = Note.chroma(tonic);
  const fret = (((chroma - (OPEN_STRINGS[0] % 12)) % 12) + 12) % 12;
  return fret < LOWEST_ROOT ? fret + 12 : fret;
}

/**
 * The three-notes-per-string shape of a scale, rooted on the low E string.
 *
 * @param {string} tonic - "G", "F#", "Bb"…
 * @param {"major"|"minor"} scale
 * @returns {{ string: number, step: number, fret: number, midi: number, note: string }[][]}
 *   Six strings, low E first, each with its three notes, low fret first
 */
export function scaleShape(tonic, scale = "major") {
  const rootMidi = OPEN_STRINGS[0] + rootFret(tonic);
  const octave = Math.floor(rootMidi / 12) - 1;
  const degree = Scale.degrees(`${tonic}${octave} ${scale}`);
  return OPEN_STRINGS.map((open, string) =>
    [0, 1, 2].map((step) => {
      const note = degree(string * 3 + step + 1);
      const midi = Note.midi(note);
      return { string, step, fret: midi - open, midi, note };
    }),
  );
}

/** The key's triads, I to vii°. */
export function keyTriads(tonic, scale = "major") {
  return scale === "minor" ? Key.minorKey(tonic).natural.triads : Key.majorKey(tonic).triads;
}

/** Scale degrees (1-based) of the backing progression: I–vi–IV–V or i–VI–III–VII. */
export const PROGRESSIONS = { major: [1, 6, 4, 5], minor: [1, 6, 3, 7] };

/** The chord under each bar. */
export function barChords(tonic, scale, barCount, chordEvery = 2) {
  const triads = keyTriads(tonic, scale);
  const degrees = PROGRESSIONS[scale] ?? PROGRESSIONS.major;
  return Array.from({ length: barCount }, (_, i) => triads[degrees[Math.floor(i / chordEvery) % degrees.length] - 1]);
}

/**
 * How each note is played: picked (with a stroke direction for alternate
 * picking), plucked with a finger, hammered on or pulled off.
 *
 * @param {{ string: number, fret: number, beat?: number, div?: number }[]} notes - In playing order,
 *   across the whole loop; `beat` and `div` (notes per beat) keep alternate
 *   picking's downstrokes on the beat
 * @param {"legato"|"alternate"|"hybrid"} technique
 * @returns {{ how: "pick"|"finger"|"hammer"|"pull", stroke: "down"|"up"|null }[]}
 */
export function articulate(notes, technique = "legato") {
  let stroke = "up";
  return notes.map((note, i) => {
    const prev = notes[i - 1] ?? notes.at(-1);
    if (technique === "alternate") {
      // With two or four notes to a beat, every on-beat note is a downstroke
      // (so a held note doesn't flip the hand); triplets just keep alternating.
      const even = note.div === 1 || note.div % 2 === 0;
      const unit = even ? Math.round((note.beat - Math.floor(note.beat)) * note.div) : null;
      stroke = unit !== null && Number.isFinite(unit) ? (unit % 2 === 0 ? "down" : "up") : stroke === "down" ? "up" : "down";
      return { how: "pick", stroke };
    }
    // A held note ends a phrase, so the next one is picked even on the same string.
    const newString = i === 0 || prev.string !== note.string || prev.fret === note.fret || prev.div === 1;
    if (!newString) return { how: note.fret > prev.fret ? "hammer" : "pull", stroke: null };
    if (technique === "hybrid" && i > 0 && note.string > prev.string) return { how: "finger", stroke: null };
    return { how: "pick", stroke: technique === "hybrid" ? "down" : null };
  });
}

/** Lays one pattern bar out: every note with its fret, pitch and timing in beats. */
function layoutBar(bar, shape) {
  const notes = [];
  bar.forEach((b, i) => {
    b.refs.forEach(([string, step], k) => {
      notes.push({ ...shape[string][step], beat: i + k / b.div, dur: 1 / b.div, div: b.div });
    });
  });
  return { beats: bar.map((b) => b.div), notes };
}

/**
 * Lays a workout out in a key, for a technique.
 *
 * `patterns` are for the tab: each pattern's bars once. `bars` are what
 * plays: pattern 1 `reps` times, then pattern 2 `reps` times (one round of
 * the ladder), each bar marked with its pattern and rep, with the chord of
 * the backing under it.
 *
 * @param {Object} options
 * @param {string} options.workout - Workout id
 * @param {string} options.tonic
 * @param {"major"|"minor"} options.scale
 * @param {"legato"|"alternate"|"hybrid"} options.technique
 * @param {number} [options.reps]
 */
export function buildWorkout({ workout: id, tonic = "A", scale = "minor", technique = "legato", reps = LADDER.reps }) {
  const workout = workoutById(id);
  const shape = scaleShape(tonic, scale);

  let tabIndex = 0;
  const patterns = workout.patterns.map((pattern, p) => ({
    title: pattern.title,
    number: p + 1,
    bars: pattern.bars.map((bar, b) => ({ ...layoutBar(bar, shape), pattern: p, barInPattern: b, index: tabIndex++ })),
  }));

  const bars = [];
  patterns.forEach((pattern, p) => {
    for (let rep = 0; rep < reps; rep++) {
      pattern.bars.forEach((bar) => {
        bars.push({
          ...bar,
          index: bars.length,
          tabIndex: bar.index,
          pattern: p,
          rep,
          reps,
          notes: bar.notes.map((n) => ({ ...n })),
        });
      });
    }
  });

  // The progression runs once across both patterns (two chords each), so
  // every rep of a pattern sits on the same chords.
  const chords = barChords(tonic, scale, patterns.reduce((n, p) => n + p.bars.length, 0), 1);
  bars.forEach((bar, i) => {
    bar.chord = chords[bar.tabIndex];
    bar.notes.forEach((n) => (n.bar = i));
  });

  const flat = bars.flatMap((bar) => bar.notes);
  articulate(flat, technique).forEach((a, i) => Object.assign(flat[i], a));
  // The tab shows a middle rep of each bar (the first rep's first note can
  // follow a different string), which is how every rep after it is played.
  patterns.forEach((pattern) =>
    pattern.bars.forEach((tabBar) => {
      const played = bars.find((b) => b.tabIndex === tabBar.index && b.rep === Math.min(1, reps - 1));
      tabBar.notes = played.notes;
      tabBar.chord = played.chord;
    }),
  );

  return { workout, shape, patterns, bars };
}

/** Chord tones for the backing: a bass root and a pad voicing above it. */
export function chordVoicing(chordName) {
  const { notes, tonic } = Chord.get(chordName);
  const bass = 36 + Note.chroma(tonic); // C2–B2
  const pad = notes.map((n) => {
    let midi = 48 + Note.chroma(n);
    while (midi < 55) midi += 12;
    return midi;
  });
  return { bass, pad: pad.sort((a, b) => a - b) };
}

/**
 * The backing band for one bar: a straight rock beat, the bass on the
 * chord's root in eighths and a soft pad holding the chord. Below 80 BPM
 * the hi-hat plays sixteenths.
 *
 * @returns {{ beat: number, part: "kick"|"snare"|"hat"|"bass"|"pad", midi?: number|number[], dur?: number, accent?: boolean }[]}
 */
export function backingBar(chordName, { bpm = 80 } = {}) {
  const { bass, pad } = chordVoicing(chordName);
  const events = [{ beat: 0, part: "pad", midi: pad, dur: BEATS }];
  // Slow tempos get sixteenth hi-hats so the groove still moves.
  const hats = bpm < 80 ? 4 : 2;
  for (let h = 0; h < BEATS * hats; h++) events.push({ beat: h / hats, part: "hat", accent: h % hats === 0 });
  for (let e = 0; e < BEATS * 2; e++) {
    events.push({ beat: e / 2, part: "bass", midi: e === 7 ? bass + 12 : bass, dur: 0.45 });
  }
  events.push({ beat: 0, part: "kick" }, { beat: 2, part: "kick" }, { beat: 2.5, part: "kick" });
  events.push({ beat: 1, part: "snare" }, { beat: 3, part: "snare" });
  return events.sort((a, b) => a.beat - b.beat);
}
