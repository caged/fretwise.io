/**
 * Legato exercises: short loops of hammer-ons and pull-offs written on a
 * three-notes-per-string scale shape, so any exercise moves to any key.
 *
 * An exercise is written as note references (`[string, step]`, where step is
 * 0–2, the scale note's place on that string, low fret first), never as
 * frets. `buildExercise` lays those on the shape for a key, times them, and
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

/** Repeat a figure until it fills `count` notes. */
const fill = (figure, count) => Array.from({ length: count }, (_, i) => figure[i % figure.length]);
/** A figure on one string from steps: on(3, [0, 1, 2]) → [[3,0],[3,1],[3,2]]. */
const on = (string, steps) => steps.map((step) => [string, step]);
/** A held note, `len` subdivisions long. */
const hold = (ref, len) => ({ ref, len });

const B = 4;
const G = 3;
const HIGH_E = 5;

// 1. Ladder: the same rolls, the subdivision climbing every two bars.
const roll4 = (s) => on(s, [0, 1, 2, 1]);
const roll3 = (s) => on(s, [0, 1, 2]);
const ladder = [2, 3, 4, 6].flatMap((div) => {
  const figure = div === 3 || div === 6 ? roll3 : roll4;
  return [B, G].map((s) => ({ div, notes: fill(figure(s), div * BEATS) }));
});

// 2. Climb: six-note groups on pairs of strings, up the shape and back down.
const pairUp = (s) => [...on(s, [0, 1, 2]), ...on(s + 1, [0, 1, 2])];
const pairDown = (s) => [...on(s + 1, [2, 1, 0]), ...on(s, [2, 1, 0])];
const climbNotes = [0, 1, 2, 3, 4].map(pairUp).concat([4, 3, 2, 1, 0].map(pairDown)).flat();
const climb = [];
for (let i = 0; i < climbNotes.length; i += 12) climb.push({ div: 3, notes: climbNotes.slice(i, i + 12) });
climb.push({ div: 3, notes: [...fill(on(0, [1, 2, 1, 0]), 9), hold([0, 0], 3)] });

// 3. Fours: the scale in groups of four, up the whole shape then down.
const scaleRefs = [0, 1, 2, 3, 4, 5].flatMap((s) => on(s, [0, 1, 2]));
const foursUp = [];
for (let i = 0; i + 3 < scaleRefs.length; i++) foursUp.push(...scaleRefs.slice(i, i + 4));
const foursDown = [];
for (let i = scaleRefs.length - 1; i - 3 >= 0; i--) foursDown.push(...scaleRefs.slice(i - 3, i + 1).reverse());
const toBars16 = (notes, last) => {
  const all = [...notes, hold(last, 4)];
  const bars = [];
  let current = [];
  let units = 0;
  for (const note of all) {
    current.push(note);
    units += note.len ?? 1;
    if (units === 16) {
      bars.push({ div: 4, notes: current });
      current = [];
      units = 0;
    }
  }
  return bars;
};
const fours = [...toBars16(foursUp, scaleRefs.at(-1)), ...toBars16(foursDown, scaleRefs[0])];

// 4. Trills: two fingers at a time, then all three, on the G and B strings.
const trillBars = (s) => [
  { div: 4, notes: fill(on(s, [0, 1]), 16) },
  { div: 4, notes: fill(on(s, [1, 2]), 16) },
  { div: 4, notes: fill(on(s, [0, 2]), 16) },
  { div: 4, notes: [...fill(on(s, [0, 1, 2, 1]), 12), hold([s, 0], 4)] },
];
const trills = [...trillBars(G), ...trillBars(B)];

// 5. Pedal: pull off to a lower note and hammer back to the top one.
const pedalFigure = (s) => on(s, [2, 1, 2, 0]);
const pedal = [HIGH_E, B, G, B].map((s) => ({ div: 4, notes: fill(pedalFigure(s), 16) }));

export const EXERCISES = [
  {
    id: "ladder",
    title: "Note-value ladder",
    tag: "8ths → sextuplets",
    blurb: "One roll on the B and G strings while the rhythm climbs from eighths to sextuplets.",
    tips: [
      "Every change of subdivision is a gear change: keep the hand still and let the rhythm do the work.",
      "Hammer from the fingertip, close to the fret, hard enough that the note is as loud as the picked one.",
      "Pull off slightly down, toward the floor, so the string is plucked rather than lifted.",
    ],
    startBpm: 60,
    chordEvery: 2,
    bars: ladder,
  },
  {
    id: "climb",
    title: "Two-string climb",
    tag: "Triplets · whole shape",
    blurb: "Six-note bursts on pairs of strings, up the three-note-per-string shape and back down.",
    tips: [
      "Each burst lands on a beat: feel the groups of six, not the individual notes.",
      "Coming down, the first note on each string is picked and the next two are pull-offs.",
      "Mute the string you just left with the underside of your first finger.",
    ],
    startBpm: 60,
    chordEvery: 2,
    bars: climb,
  },
  {
    id: "fours",
    title: "Fours cascade",
    tag: "16ths · scale sequence",
    blurb: "The scale in groups of four, all the way up and back down, crossing strings mid-group.",
    tips: [
      "String changes fall in different places in each group. Keep the picked notes the same volume as the slurs.",
      "Say the group starts out loud the first few times: the accent should land on every beat.",
      "If a crossing trips you up, loop that bar at a slower tempo before going back to the whole line.",
    ],
    startBpm: 50,
    chordEvery: 2,
    bars: fours,
  },
  {
    id: "trills",
    title: "Trill stamina",
    tag: "16ths · finger pairs",
    blurb: "Trill each pair of fingers for a full bar, then roll all three, on the G and then the B string.",
    tips: [
      "Stay relaxed: if your forearm tightens, drop 10 BPM and build back up.",
      "Keep the trilling fingers low over the string. Big lifts cost time.",
      "The 1–3 pair is the hard one. It's where the stamina comes from.",
    ],
    startBpm: 60,
    chordEvery: 1,
    bars: trills,
  },
  {
    id: "pedal",
    title: "Pedal-tone pull-offs",
    tag: "16ths · top note pedal",
    blurb: "Pull off from the top note and hammer back to it, a bar each on the high E, B, G and B strings.",
    tips: [
      "The top note is the pedal. It should ring out evenly every other note.",
      "Keep your first finger planted while the others hammer and pull.",
      "Once it's smooth, accent the pedal note slightly so the moving line stands out.",
    ],
    startBpm: 60,
    chordEvery: 1,
    bars: pedal,
  },
];

export const exerciseById = (id) => EXERCISES.find((e) => e.id === id) ?? EXERCISES[0];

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
      const unit = note.div % 2 === 0 ? Math.round(note.beat * note.div) : null;
      stroke = unit !== null && Number.isFinite(unit) ? (unit % 2 === 0 ? "down" : "up") : stroke === "down" ? "up" : "down";
      return { how: "pick", stroke };
    }
    const newString = i === 0 || prev.string !== note.string || prev.fret === note.fret;
    if (!newString) return { how: note.fret > prev.fret ? "hammer" : "pull", stroke: null };
    if (technique === "hybrid" && i > 0 && note.string > prev.string) return { how: "finger", stroke: null };
    return { how: "pick", stroke: technique === "hybrid" ? "down" : null };
  });
}

/**
 * Lays an exercise out in a key, for a technique: every bar with its chord,
 * and every note with its fret, pitch, timing (in beats from the bar's
 * start) and how it's played.
 *
 * @param {Object} options
 * @param {string} options.exercise - Exercise id
 * @param {string} options.tonic
 * @param {"major"|"minor"} options.scale
 * @param {"legato"|"alternate"|"hybrid"} options.technique
 */
export function buildExercise({ exercise: id, tonic = "A", scale = "minor", technique = "legato" }) {
  const exercise = exerciseById(id);
  const shape = scaleShape(tonic, scale);
  const chords = barChords(tonic, scale, exercise.bars.length, exercise.chordEvery);

  const bars = exercise.bars.map((bar, index) => {
    let unit = 0;
    const notes = bar.notes.map((item) => {
      const { ref, len = 1 } = Array.isArray(item) ? { ref: item } : item;
      const [string, step] = ref;
      const at = unit;
      unit += len;
      return { ...shape[string][step], beat: at / bar.div, dur: len / bar.div, div: bar.div, bar: index };
    });
    return { index, div: bar.div, chord: chords[index], notes };
  });

  const flat = bars.flatMap((bar) => bar.notes);
  articulate(flat, technique).forEach((a, i) => Object.assign(flat[i], a));

  return { exercise, shape, bars, chords };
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
 * chord's root in eighths and a soft pad holding the chord.
 *
 * @returns {{ beat: number, part: "kick"|"snare"|"hat"|"bass"|"pad", midi?: number|number[], dur?: number, accent?: boolean }[]}
 */
export function backingBar(chordName) {
  const { bass, pad } = chordVoicing(chordName);
  const events = [{ beat: 0, part: "pad", midi: pad, dur: BEATS }];
  for (let e = 0; e < BEATS * 2; e++) {
    const beat = e / 2;
    events.push({ beat, part: "hat", accent: e % 2 === 0 });
    events.push({ beat, part: "bass", midi: e === 7 ? bass + 12 : bass, dur: 0.45 });
  }
  events.push({ beat: 0, part: "kick" }, { beat: 2, part: "kick" }, { beat: 2.5, part: "kick" });
  events.push({ beat: 1, part: "snare" }, { beat: 3, part: "snare" });
  return events.sort((a, b) => a.beat - b.beat);
}
