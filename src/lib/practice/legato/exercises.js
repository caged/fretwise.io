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

/**
 * One beat of a pattern: its notes, each a note reference `[string, step]`
 * (add "pick" as a third item to pick a note that would otherwise be
 * slurred), and how long each lasts in beats.
 *
 * `beat(div, ...refs)` splits the beat evenly: 1 is a held quarter note,
 * 2 eighths, 4 sixteenths, 6 a sextuplet. `split(...refs)` is two 16ths
 * then a 16th-note triplet in the second half of the beat.
 */
const beat = (div, ...refs) => ({ refs, durs: refs.map(() => 1 / div) });
const split = (...refs) => ({ refs, durs: [1 / 4, 1 / 4, 1 / 6, 1 / 6, 1 / 6] });
/** Note references on one string: on(3, 0, 1, 2) → [[3,0],[3,1],[3,2]]. */
const on = (string, ...steps) => steps.map((step) => [string, step]);

const [E, A, D, G, B, HIGH_E] = [0, 1, 2, 3, 4, 5];

// Justin's legato workout, written on the three-notes-per-string shape (in
// A minor from the 5th fret: E 5-7-8, A 5-7-8, D 5-7-9, G 5-7-9, B 6-8-10,
// e 7-8-10). Pattern 1: beats 1 and 3 are four 16ths, beats 2 and 4 two
// 16ths then a triplet, up the shape and back down. Pattern 2: sextuplets
// up and down, ending 7 h 8 p 5 on the low E, counted "3 & 4". The top
// note of each run is played twice.
const climbAndFall = [
  [
    beat(4, ...on(E, 0, 1, 2), [A, 0]),
    split(...on(A, 1, 2), ...on(D, 0, 1, 2)),
    beat(4, ...on(G, 0, 1, 2), [B, 0]),
    split(...on(B, 1, 2), ...on(HIGH_E, 0, 1, 2)),
  ],
  [
    beat(4, ...on(HIGH_E, 2, 1, 0), [B, 2]),
    split(...on(B, 1, 0), ...on(G, 2, 1, 0)),
    beat(4, ...on(D, 2, 1, 0), [A, 2]),
    split(...on(A, 1, 0), ...on(E, 2, 1, 0)),
  ],
];
const sextupletRun = [
  [
    beat(6, ...on(E, 0, 1, 2), ...on(A, 0, 1, 2)),
    beat(6, ...on(D, 0, 1, 2), ...on(G, 0, 1, 2)),
    beat(6, ...on(B, 0, 1, 2), ...on(HIGH_E, 0, 1, 2)),
    beat(6, ...on(HIGH_E, 2, 1, 0), ...on(B, 2, 1, 0)),
  ],
  [
    beat(6, ...on(G, 2, 1, 0), ...on(D, 2, 1, 0)),
    beat(6, ...on(A, 2, 1, 0), ...on(E, 2, 1, 0)),
    beat(2, [E, 1, "pick"], [E, 2]),
    beat(1, [E, 0]),
  ],
];

export const WORKOUTS = [
  {
    id: "workout",
    title: "Legato workout",
    tag: "Whole shape",
    blurb: "Up the scale shape and back down, then a sextuplet run.",
    patterns: [
      { title: "Play 3 times", reps: 3, bars: climbAndFall },
      { title: "Play once", reps: 1, bars: sextupletRun },
    ],
    tips: [
      "Pick only the first note on each string, and pick the top 10 on the high e again as the run turns down.",
      "Hammer from above the fret, close to the wire, so the note speaks without the pick.",
      "Pull off down toward the floor, not straight up, and keep the lower finger planted.",
      "In Pattern 1, beats 2 and 4 squeeze a triplet into the second half of the beat. Keep the 16ths before it even.",
      "Pattern 2 is all sextuplets until the last three notes: 3, & and 4.",
    ],
  },
];

export const workoutById = (id) => WORKOUTS.find((w) => w.id === id) ?? WORKOUTS[0];

/** How a workout climbs: after every full cycle, the next tempo up to the top. */
export const LADDER = { step: 10, start: 30, top: 120 };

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
 * @param {{ string: number, fret: number, dur?: number, pick?: boolean }[]} notes - In playing order,
 *   across the whole loop. A note after a held one (`dur` of a beat or
 *   more) starts a new phrase, and `pick` forces a pick.
 * @param {"legato"|"alternate"|"hybrid"} technique
 * @returns {{ how: "pick"|"finger"|"hammer"|"pull", stroke: "down"|"up"|null }[]}
 */
export function articulate(notes, technique = "legato") {
  let stroke = "up";
  return notes.map((note, i) => {
    const prev = notes[i - 1] ?? notes.at(-1);
    // A held note (a beat or longer) ends a phrase: the next note starts it again.
    const afterHeld = i > 0 && prev.dur >= 1;
    if (technique === "alternate") {
      stroke = afterHeld || i === 0 || stroke === "up" ? "down" : "up";
      return { how: "pick", stroke };
    }
    const newString = i === 0 || note.pick || afterHeld || prev.string !== note.string || prev.fret === note.fret;
    if (!newString) return { how: note.fret > prev.fret ? "hammer" : "pull", stroke: null };
    if (technique === "hybrid" && i > 0 && note.string > prev.string) return { how: "finger", stroke: null };
    return { how: "pick", stroke: technique === "hybrid" ? "down" : null };
  });
}

/** Lays one pattern bar out: every note with its fret, pitch and timing in beats. */
function layoutBar(bar, shape) {
  const notes = [];
  bar.forEach((b, i) => {
    let at = i;
    b.refs.forEach(([string, step, pick], k) => {
      notes.push({ ...shape[string][step], beat: at, dur: b.durs[k], ...(pick ? { pick: true } : {}) });
      at += b.durs[k];
    });
  });
  return { beats: bar.map((b) => ({ count: b.refs.length, durs: b.durs })), notes };
}

/**
 * Lays a workout out in a key, for a technique.
 *
 * `patterns` are for the tab: each pattern's bars once. `bars` are what
 * plays: each pattern its `reps` times in order (one cycle, after which
 * the tempo climbs), each bar marked with its pattern and rep, with the
 * chord of the backing under it.
 *
 * @param {Object} options
 * @param {string} options.workout - Workout id
 * @param {string} options.tonic
 * @param {"major"|"minor"} options.scale
 * @param {"legato"|"alternate"|"hybrid"} options.technique
 */
export function buildWorkout({ workout: id, tonic = "A", scale = "minor", technique = "legato" }) {
  const workout = workoutById(id);
  const shape = scaleShape(tonic, scale);

  let tabIndex = 0;
  const patterns = workout.patterns.map((pattern, p) => ({
    title: pattern.title,
    number: p + 1,
    reps: pattern.reps,
    bars: pattern.bars.map((bar, b) => ({ ...layoutBar(bar, shape), pattern: p, barInPattern: b, index: tabIndex++ })),
  }));

  const bars = [];
  patterns.forEach((pattern, p) => {
    const { reps } = pattern;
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
  // The tab shows the first rep of each bar, which is how every rep is played.
  patterns.forEach((pattern) =>
    pattern.bars.forEach((tabBar) => {
      const played = bars.find((b) => b.tabIndex === tabBar.index && b.rep === 0);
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
