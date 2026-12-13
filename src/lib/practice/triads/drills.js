/**
 * Triad shape drills: the twelve movable shapes of a triad (three inversions
 * on each of four string sets) and short loops that move them around the
 * neck, one shape per bar.
 *
 * Shapes come from frets/triads.js (the same close voicings the chord pages
 * draw). A shape there is the lowest place it fits; here it is a fret
 * pattern you can slide anywhere, so `placements` lists every place it sits
 * on the neck without open strings, and the drills pick one per bar.
 *
 * Bars come out in the format practice/transport.js plays, so the drills
 * reuse the progressions page's scheduler, click and count-in.
 */
import { Chord, Key, Note } from "tonal";
import { FRET_WINDOW } from "../../../frets/chordFingerings.js";
import { INVERSIONS, triadInversions } from "../../../frets/triads.js";
import { ROOTS } from "../../theory.js";
import { SLOTS } from "../session.js";

/** Standard tuning, low string first. */
export const TUNING = ["E2", "A2", "D3", "G3", "B3", "E4"];
const OPEN_MIDI = TUNING.map((n) => Note.midi(n));

/** The highest fret a drill takes a shape to. */
export const TOP_FRET = 17;
/** The middle of the neck drills stay around, so they don't creep up to the top frets. */
const HOME = 7;

export const QUALITIES = [
  { id: "major", title: "Major", suffix: "" },
  { id: "minor", title: "Minor", suffix: "m" },
  { id: "dim", title: "Diminished", short: "Dim", suffix: "dim" },
  { id: "aug", title: "Augmented", short: "Aug", suffix: "aug" },
];

/** String sets, high strings first, as triads.js labels them. */
export const STRING_SETS = [
  { id: "Strings 3–1", short: "3–1", names: "G B e" },
  { id: "Strings 4–2", short: "4–2", names: "D G B" },
  { id: "Strings 5–3", short: "5–3", names: "A D G" },
  { id: "Strings 6–4", short: "6–4", names: "E A D" },
];

export { INVERSIONS };
export const INVERSION_SHORT = { root: "Root", first: "1st inv", second: "2nd inv" };

export const SOUNDS = [
  { id: "strum", title: "Strum" },
  { id: "arpeggio", title: "Arpeggio" },
  { id: "hold", title: "Let ring" },
];

export const DRILLS = [
  {
    id: "around",
    title: "Around the neck",
    tag: "One shape · 12 keys",
    blurb: "Keep one shape and slide it through every key in fourths: C, F, B♭, E♭…",
    uses: ["quality", "set", "inversion"],
    tips: [
      "The shape never changes, only the fret. Say each chord's name as you land on it.",
      "Find the root dot first, then let the other two fingers fall into place around it.",
      "Each move is five frets up or seven down. Look ahead to the next fret while this bar rings.",
    ],
    startBpm: 60,
  },
  {
    id: "climb",
    title: "Inversion climb",
    tag: "One chord · up the neck",
    blurb: "One chord, root, 1st and 2nd inversion up the string set to the octave and back.",
    uses: ["quality", "set"],
    tips: [
      "Each shape's top note is a step on the way up: listen for the melody it makes.",
      "The root moves to a new string in each shape. Keep track of where it is.",
      "Slide between shapes on one string to connect them, then try jumping without the slide.",
    ],
    startBpm: 60,
  },
  {
    id: "nearest",
    title: "Closest shape",
    tag: "Voice leading · 12 keys",
    blurb: "Every key in fourths again, but take the nearest shape each time, so the hand barely moves.",
    uses: ["quality", "set", "inversion"],
    tips: [
      "From one chord to the next, at least one note stays put. Find it and keep that finger down.",
      "The other notes move one or two frets. Don't lift your hand off the neck.",
      "This is how triads are played in real songs: change chords without changing position.",
    ],
    startBpm: 60,
  },
  {
    id: "quality",
    title: "Change the quality",
    tag: "Major · minor · dim · aug",
    blurb: "Change the quality in place: major, minor, diminished, minor, major, augmented. One note moves a fret each time.",
    uses: ["set", "inversion"],
    tips: [
      "Major to minor lowers the 3rd. Minor to diminished lowers the 5th. Augmented raises it.",
      "Watch which dot moves: the labels on the shape tell you which degree it is.",
      "Hear the change before you play it. Each quality has its own colour.",
    ],
    startBpm: 60,
  },
  {
    id: "sets",
    title: "Across the strings",
    tag: "One inversion · four string sets",
    blurb: "Take one inversion from the top three strings down to the bottom three and back up.",
    uses: ["quality", "inversion"],
    tips: [
      "Moving down a set, the shape changes when it crosses the B string. The G–B pair is tuned a 3rd apart.",
      "Each inversion has one home per octave on each set, so some sets take the shape further up the neck.",
      "Learn the top set well first, then add one set at a time.",
    ],
    startBpm: 60,
  },
  {
    id: "key",
    title: "Through the key",
    tag: "Seven chords · one string set",
    blurb: "The key's seven triads up one string set to the octave and back, all in one inversion.",
    uses: ["key", "set", "inversion"],
    tips: [
      "Say each chord's name out loud as you land on it, and its number in the key: one, two, three…",
      "Major, minor and diminished each have their own shape. Watch which dot moves from one chord to the next.",
      "Where the octave doesn't fit on the neck, the run jumps back down once. Find the next shape before you get there.",
    ],
    startBpm: 60,
  },
];

export const drillById = (id) => DRILLS.find((d) => d.id === id) ?? DRILLS[0];

export const qualityById = (id) => QUALITIES.find((q) => q.id === id) ?? QUALITIES[0];

/** The chord name for a root and quality: "C", "F#m", "Bbdim". */
export const chordName = (root, quality) => root + qualityById(quality).suffix;


/** Twelve roots in fourths from `root`: C F Bb Eb Ab Db F# B E A D G. */
export function cycleOfFourths(root) {
  const start = Note.chroma(root);
  return Array.from({ length: 12 }, (_, i) => ROOTS[(start + i * 5) % 12]);
}

const fretted = (frets) => frets.filter((f) => f > 0);
const lowest = (frets) => Math.min(...fretted(frets));
const highest = (frets) => Math.max(...frets);
const centre = (frets) => frets.reduce((a, b) => a + b, 0) / frets.length;

/** Draw-ready shape (ChordDiagram's svguitar format) for a pattern at given frets. */
function diagramShape(template, strings, frets) {
  const count = TUNING.length;
  const low = lowest(frets);
  const high = highest(frets);
  const base = high <= FRET_WINDOW ? 1 : low;
  const byString = new Map(strings.map((s, i) => [s, i]));
  const fingers = [];
  for (let s = 0; s < count; s++) {
    const i = byString.get(s);
    fingers.push([count - s, i === undefined ? "x" : frets[i] - base + 1]);
  }
  return {
    ...template,
    fingers,
    position: base,
    midi: strings.map((s, i) => OPEN_MIDI[s] + frets[i]),
    lowestFret: low,
  };
}

/**
 * One movable triad shape: a chord's inversion on a string set, with the
 * strings it uses, each string's degree label and role, and every place it
 * sits on the neck between fret 1 and `TOP_FRET`.
 *
 * @param {string} name - Chord name, e.g. "F#m"
 * @param {string} setId - A STRING_SETS id
 * @param {string} inversion - "root", "first" or "second"
 */
export function triadShape(name, setId, inversion) {
  const key = `${name}|${setId}|${inversion}`;
  if (!shapeCache.has(key)) shapeCache.set(key, buildShape(name, setId, inversion));
  return shapeCache.get(key);
}

/** Shapes are pure and few (48 triads × 4 sets × 3 inversions), so each is worked out once. */
const shapeCache = new Map();

function buildShape(name, setId, inversion) {
  const group = triadInversions(name, TUNING).find((g) => g.id === inversion);
  const template = group?.shapes.find((s) => s.set === setId)?.shape;
  if (!template) return null;
  const strings = template.labels.map((l, s) => (l ? s : null)).filter((s) => s !== null);
  const frets = strings.map((s, i) => template.midi[i] - OPEN_MIDI[s]);

  const placements = [];
  for (let shift = -24; shift <= 24; shift += 12) {
    const at = frets.map((f) => f + shift);
    // Fretted all the way, a shape that leaned on an open string can be too
    // wide to reach (C#dim on strings 5–3), so it isn't movable.
    if (Math.min(...at) < 1 || highest(at) > TOP_FRET) continue;
    if (highest(at) - Math.min(...at) + 1 > FRET_WINDOW) continue;
    placements.push(at);
  }
  return {
    name,
    set: setId,
    inversion,
    strings,
    labels: strings.map((s) => template.labels[s]),
    roles: strings.map((s) => template.roles[s]),
    notes: template.notes,
    template,
    placements,
  };
}

/**
 * A shape at one place on the neck, ready to draw and play.
 *
 * @returns {{ name, set, inversion, frets: number[], shape: Object, notes: { string, fret, midi, label, role }[] }}
 */
export function place(triad, frets) {
  const shape = diagramShape(triad.template, triad.strings, frets);
  return {
    name: triad.name,
    set: triad.set,
    inversion: triad.inversion,
    frets,
    low: lowest(frets),
    shape,
    notes: triad.strings.map((string, i) => ({
      string,
      fret: frets[i],
      midi: OPEN_MIDI[string] + frets[i],
      label: triad.labels[i],
      role: triad.roles[i],
    })),
  };
}

/** The placement of a shape nearest `target` (a fret), or its lowest. */
export function nearest(triad, target = null) {
  if (!triad?.placements.length) return null;
  if (target === null) return place(triad, triad.placements[0]);
  const best = triad.placements.reduce((a, b) =>
    Math.abs(centre(b) - target) < Math.abs(centre(a) - target) ? b : a,
  );
  return place(triad, best);
}

/** Where a voicing sits, as one number: the middle of its frets. */
export const middle = (voicing) => centre(voicing.frets);

// ---- the drills ----

function around({ root, quality, set, inversion }) {
  // Five frets up or seven down: whichever keeps the shape nearer the middle of the neck.
  return cycleOfFourths(root).map((r) => nearest(triadShape(chordName(r, quality), set, inversion), HOME));
}

function nearestRun({ root, quality, set, inversion }) {
  let previous = null;
  return cycleOfFourths(root).map((r) => {
    const name = chordName(r, quality);
    let v;
    if (!previous) {
      v = nearest(triadShape(name, set, inversion), HOME - 2);
    } else {
      // Fewest frets moved, summed over the three notes, on the same strings.
      const options = INVERSIONS.flatMap(({ id }) => {
        const triad = triadShape(name, set, id);
        return (triad?.placements ?? []).map((frets) => ({ triad, frets }));
      });
      // Moving in fourths drifts up the neck, so straying far from the middle
      // costs extra and the run drops back down an octave now and then.
      const drift = (frets) => Math.max(0, Math.abs(centre(frets) - HOME) - 3) * 4;
      const cost = (frets) => frets.reduce((sum, f, i) => sum + Math.abs(f - previous.frets[i]), 0) + drift(frets);
      const best = options.reduce((a, b) => (cost(b.frets) < cost(a.frets) ? b : a));
      v = place(best.triad, best.frets);
    }
    previous = v;
    return v;
  });
}

function climb({ root, quality, set }) {
  const name = chordName(root, quality);
  const shapes = INVERSIONS.map(({ id }) => triadShape(name, set, id)).filter(Boolean);
  const all = shapes
    .flatMap((triad) => triad.placements.map((frets) => ({ triad, frets })))
    .sort((a, b) => centre(a.frets) - centre(b.frets));
  if (!all.length) return [];
  // Four shapes up (the last an octave above the first, when the neck has
  // room for it), then back down.
  const up = all.slice(0, 4).map(({ triad, frets }) => place(triad, frets));
  if (up.length < 3) return up;
  return [...up, ...up.slice(1, -1).reverse()];
}

const QUALITY_TOUR = ["major", "minor", "dim", "minor", "major", "aug"];

function qualities({ root, set, inversion }) {
  const shapes = QUALITY_TOUR.map((q) => triadShape(chordName(root, q), set, inversion));
  // Try the tour at each place the major shape sits and keep the one that
  // moves least, loop included, so no change forces an octave jump (C#
  // second inversion on the top strings fits at the 13th fret, not the 1st).
  const tours = (shapes[0]?.placements ?? []).map((home) => {
    let previous = { frets: home };
    // A shape too stretched to play (a root-position diminished triad on the
    // low strings) is left out, and the tour goes on without it.
    const tour = shapes.map((triad) => {
      const v = nearest(triad, middle(previous));
      if (v) previous = v;
      return v;
    });
    const kept = tour.filter(Boolean).filter((v, i, all) => v.name !== all[(i + 1) % all.length].name);
    const cost = kept.reduce((sum, v, i) => {
      const next = kept[(i + 1) % kept.length];
      return sum + v.frets.reduce((a, f, s) => a + Math.abs(f - next.frets[s]), 0);
    }, 0);
    return { kept, cost: cost + Math.abs(middle(kept[0]) - HOME) / 100 };
  });
  if (!tours.length) return [];
  return tours.reduce((a, b) => (b.cost < a.cost ? b : a)).kept;
}

function sets({ root, quality, inversion }) {
  const name = chordName(root, quality);
  // Down from the top set to the bottom one, each shape near the last, then
  // back up through the same shapes.
  let previous = null;
  const down = STRING_SETS.map(({ id }) => {
    const v = nearest(triadShape(name, id, inversion), previous ? middle(previous) : HOME - 2);
    if (v) previous = v;
    return v;
  }).filter(Boolean);
  return [...down, ...down.slice(1, -1).reverse()];
}

const countAccidentals = (names) => names.reduce((sum, n) => sum + (n.match(/^[A-G](#+|b+)/)?.[1].length ?? 0), 0);

/**
 * A key's seven triads, I to vii° (or i to VII in minor), spelled from
 * whichever name of the tonic needs fewer sharps and flats (C# major reads
 * as D♭ major).
 *
 * @param {string} tonic
 * @param {"major"|"minor"} scale
 */
export function keyTriads(tonic, scale = "major") {
  const triads = (t) => (scale === "minor" ? Key.minorKey(t).natural.triads : Key.majorKey(t).triads);
  const other = Note.enharmonic(tonic);
  if (!other || other === tonic) return triads(tonic);
  return countAccidentals(triads(other)) < countAccidentals(triads(tonic)) ? triads(other) : triads(tonic);
}

/** The tonic as its key is spelled: "Db" for C# major. */
export const keyTonic = (tonic, scale = "major") => Chord.get(keyTriads(tonic, scale)[0]).tonic ?? tonic;

/** A drill's quality picker doubles as major or minor key for "Through the key". */
export const keyScale = (quality) => (quality === "minor" ? "minor" : "major");

/** A triad's shape in the inversion asked for, or the first one playable on the set. */
function playableShape(name, set, inversion) {
  const wanted = triadShape(name, set, inversion);
  if (wanted?.placements.length) return wanted;
  for (const { id } of INVERSIONS) {
    const shape = triadShape(name, set, id);
    if (shape?.placements.length) return shape;
  }
  return null;
}

/**
 * One step at a time through `shapes` from the placement `from`: each the
 * nearest placement above (`dir` 1) or below (`dir` -1) the last. When the
 * neck runs out, the run jumps an octave back and carries on, so every
 * chord is played; `jumps` counts how often.
 */
function walk(shapes, from, dir) {
  const run = [place(shapes[0], from)];
  let at = centre(from);
  let jumps = 0;
  for (const triad of shapes.slice(1)) {
    if (!triad?.placements.length) continue;
    let options = triad.placements.filter((f) => (centre(f) - at) * dir > 0);
    let target = at;
    if (!options.length) {
      options = triad.placements;
      target = at - 12 * dir;
      jumps++;
    }
    const best = options.reduce((a, b) => (Math.abs(centre(b) - target) < Math.abs(centre(a) - target) ? b : a));
    run.push(place(triad, best));
    at = centre(best);
  }
  return { run, jumps, dir, start: centre(from) };
}

/**
 * The key's triads on one string set in one inversion, step by step to the
 * tonic an octave away and back: the harmonised scale. It climbs from the
 * tonic where the neck has room for the octave, walks down from it where
 * that fits better, and otherwise jumps back an octave once on the way.
 */
function keyRun({ root, quality, set, inversion }) {
  const names = keyTriads(root, keyScale(quality));
  const up = [...names, names[0]].map((name) => playableShape(name, set, inversion));
  const down = [names[0], ...[...names].reverse()].map((name) => playableShape(name, set, inversion));
  if (!up[0]?.placements.length) return [];
  // Fewest jumps, then climbing rather than descending, then lower on the neck.
  const score = (w) => w.jumps * 100 + (w.dir < 0 ? 50 : 0) + w.start;
  const runs = up[0].placements.flatMap((from) => [walk(up, from, 1), walk(down, from, -1)]);
  const best = runs.reduce((a, b) => (score(b) < score(a) ? b : a)).run;
  return best.length > 2 ? [...best, ...best.slice(1, -1).reverse()] : best;
}

const BUILDERS = { around, climb, nearest: nearestRun, quality: qualities, sets, key: keyRun };

/** The notes struck in one bar of a voicing, by eighth-note slot. */
export function barEvents(voicing, sound) {
  const low = voicing.notes;
  if (sound === "arpeggio") {
    return [0, 1, 2, 1, 0, 1, 2, 1].map((i, slot) => ({ slot, kind: "pick", dir: null, notes: [low[i]] }));
  }
  if (sound === "hold") return [{ slot: 0, kind: "strum", dir: "down", notes: low }];
  return [0, 2, 4, 6].map((slot) => ({ slot, kind: "strum", dir: "down", notes: low }));
}

/**
 * The inversion a drill can actually use: the one asked for, unless that
 * shape is too wide to play on the string set (root-position diminished on
 * the low strings), in which case the first inversion that fits.
 */
export function playableInversion(root, quality, set, inversion) {
  const name = chordName(root, quality);
  if (triadShape(name, set, inversion)?.placements.length) return inversion;
  return INVERSIONS.find(({ id }) => triadShape(name, set, id)?.placements.length)?.id ?? inversion;
}

/**
 * Every bar of a drill: one voicing per bar, with the notes the transport
 * plays on each eighth.
 *
 * @param {Object} options
 * @param {string} options.drill - A DRILLS id
 * @param {string} options.root - One of ROOTS
 * @param {string} options.quality - A QUALITIES id
 * @param {string} options.set - A STRING_SETS id
 * @param {string} options.inversion - "root", "first" or "second"
 * @param {string} [options.sound] - A SOUNDS id
 */
export function buildDrill({ drill, root = "C", quality = "major", set = STRING_SETS[0].id, inversion = "root", sound = "strum" }) {
  const builder = BUILDERS[drillById(drill).id];
  const shapeSet = drill === "sets" ? STRING_SETS[0].id : set;
  const inv = drill === "quality" || drill === "key" ? inversion : playableInversion(root, quality, shapeSet, inversion);
  const voicings = builder({ root, quality, set, inversion: inv }).filter(Boolean);
  return voicings.map((voicing, index) => ({
    index,
    chord: voicing.name,
    voicing,
    events: barEvents(voicing, sound),
    slots: SLOTS,
  }));
}
