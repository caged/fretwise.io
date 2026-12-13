/**
 * Today's routine: three timed blocks back to back (legato, triads, then a
 * progression built from the same triads), a plan that changes each day and
 * a log of the tempos reached, kept in localStorage.
 *
 * Everything here is pure, so the page only wires it up. Imports are
 * relative (not `$lib`) because vitest does not load SvelteKit's alias config.
 */
import { Chord, Key, Note } from "tonal";
import { ROOTS } from "../../theory.js";
import { PRESETS } from "../progressions.js";
import { STRUM_PATTERNS } from "../session.js";
import { WORKOUTS, LADDER } from "../legato/exercises.js";
import {
  STRING_SETS,
  INVERSIONS,
  TOP_FRET,
  barEvents,
  cycleOfFourths,
  place,
  triadShape,
} from "../triads/drills.js";
import { SLOTS } from "../session.js";

export const STORE = "fretwise.routine";

export const BLOCKS = [
  {
    id: "legato",
    title: "Legato",
    rule: "Play one pattern at a tempo where it's clean. Three clean passes in a row and the tempo goes up 10.",
  },
  {
    id: "triads",
    title: "Triads",
    rule: "One key and one string set. Say each chord's name out loud as you land on it.",
  },
  {
    id: "progressions",
    title: "Progressions",
    rule: "Play the progression twice with the same triad shapes, then improvise over it.",
  },
];

/** Minutes per block for each routine length. */
export const LENGTHS = [
  { id: "short", title: "20 min", minutes: [5, 7, 8] },
  { id: "full", title: "25 min", minutes: [7, 8, 10] },
];

export const SCALES = [
  { id: "minor", title: "Minor" },
  { id: "major", title: "Major" },
];

/** Where each block's tempo starts the first time. */
export const START_BPM = { legato: LADDER.start, triads: 60, progressions: 80 };
export const BPM_RANGE = {
  legato: { min: 20, max: 240 },
  triads: { min: 30, max: 200 },
  progressions: { min: 40, max: 200 },
};
export const STEP = 10;
/** Clean passes in a row before the legato tempo goes up. */
export const CLEAN_TO_RAISE = 3;
/** Passes of the progression played as written before improvising. */
export const WRITTEN_PASSES = 2;

export const DEFAULT_SETTINGS = { scale: "minor", length: "short", click: true };

export const lengthById = (id) => LENGTHS.find((l) => l.id === id) ?? LENGTHS[0];

/** Seconds each block lasts. */
export const blockSeconds = (lengthId) => lengthById(lengthId).minutes.map((m) => m * 60);

// ---- days ----

const pad = (n) => String(n).padStart(2, "0");

/** "2026-12-13" for a date, in local time. */
export function dayKey(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Whole days since 1 January 1970 for a "YYYY-MM-DD" key (calendar days, so DST can't skew it). */
export function dayNumber(key) {
  const [y, m, d] = key.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

/** The "YYYY-MM-DD" key `offset` days from `key`. */
export function shiftDay(key, offset) {
  const date = new Date((dayNumber(key) + offset) * 86400000);
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** Presets in a mode (the dice only rolls progressions that suit the day's key). */
export const presetsFor = (scale) => PRESETS.filter((p) => p.mode === scale);

/** A repeatable number in [0, 1) for a day and a salt. */
function seeded(day, salt) {
  const x = Math.sin(day * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * What a day practises when nothing's been changed: the key walks the
 * circle in fourths a day at a time, the string set moves down one each day
 * (shifting against the keys every twelve days so a key doesn't always land
 * on the same strings), the inversion changes every four days, and the
 * legato pattern alternates.
 */
export function dailyPlan(key, scale = "minor") {
  const n = dayNumber(key);
  const cycle = cycleOfFourths("A");
  const round = Math.floor(n / 12);
  const presets = presetsFor(scale);
  return {
    key: cycle[((n % 12) + 12) % 12],
    set: STRING_SETS[(((n + round) % 4) + 4) % 4].id,
    inversion: INVERSIONS[(((Math.floor(n / 4) + round) % 3) + 3) % 3].id,
    pattern: ((n % WORKOUTS[0].patterns.length) + WORKOUTS[0].patterns.length) % WORKOUTS[0].patterns.length,
    preset: presets[Math.floor(seeded(n, 1) * presets.length)].id,
  };
}

/** A different progression for the dice, in the same mode. */
export function rollPreset(current, scale, random = Math.random) {
  const options = presetsFor(scale).filter((p) => p.id !== current);
  return options.length ? options[Math.floor(random() * options.length)].id : current;
}

// ---- the triads block ----

const accidentals = (names) => names.reduce((sum, n) => sum + (n.match(/^[A-G](#+|b+)/)?.[1].length ?? 0), 0);

/**
 * The key's seven triads, i to VII (or I to vii°), spelled from whichever
 * name of the tonic needs fewer sharps and flats.
 */
export function keyTriads(tonic, scale = "minor") {
  const triads = (t) => (scale === "minor" ? Key.minorKey(t).natural.triads : Key.majorKey(t).triads);
  const other = Note.enharmonic(tonic);
  if (!other || other === tonic) return triads(tonic);
  return accidentals(triads(other)) < accidentals(triads(tonic)) ? triads(other) : triads(tonic);
}

/** The tonic as the key is spelled: C# major reads as D♭ major. */
export const spelledTonic = (tonic, scale = "minor") => Chord.get(keyTriads(tonic, scale)[0]).tonic ?? tonic;

const centre = (frets) => frets.reduce((a, b) => a + b, 0) / frets.length;

/**
 * The shape of a triad on a string set in the inversion asked for, or the
 * first inversion that's playable there (a root-position diminished triad
 * is too wide on the low strings).
 */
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
 * tonic an octave away and back: the harmonised scale, one chord per bar, so
 * every chord of the key gets named. It climbs from the tonic where the neck
 * has room for the octave, walks down from it where that fits better, and
 * otherwise jumps back an octave once on the way.
 *
 * Bars come out in the format practice/transport.js plays.
 */
export function keyClimb({ key, scale = "minor", set = STRING_SETS[0].id, inversion = "root", sound = "strum" }) {
  const names = keyTriads(key, scale);
  const up = [...names, names[0]].map((name) => playableShape(name, set, inversion));
  const down = [names[0], ...[...names].reverse()].map((name) => playableShape(name, set, inversion));
  if (!up[0]?.placements.length) return [];
  // Fewest jumps, then climbing rather than descending, then lower on the neck.
  const score = (w) => w.jumps * 100 + (w.dir < 0 ? 50 : 0) + w.start;
  const runs = up[0].placements.flatMap((from) => [walk(up, from, 1), walk(down, from, -1)]);
  const best = runs.reduce((a, b) => (score(b) < score(a) ? b : a)).run;
  const voicings = best.length > 2 ? [...best, ...best.slice(1, -1).reverse()] : best;
  return voicings.map((voicing, index) => ({
    index,
    chord: voicing.name,
    voicing,
    events: barEvents(voicing, sound),
    slots: SLOTS,
  }));
}

export { TOP_FRET, STRUM_PATTERNS };

// ---- the progressions block ----

/** Settings for buildSession: the progression strummed with triads on the day's string set, looping. */
export function progressionSettings({ key, preset, set }) {
  return {
    key,
    preset,
    style: "triads",
    set,
    stages: {
      strum: { on: true, pattern: STRUM_PATTERNS[0].id, passes: WRITTEN_PASSES },
      arpeggio: { on: false, pattern: "updown", passes: 0 },
      mixed: { on: false, pattern: "alternate", passes: 0 },
    },
  };
}

// ---- the log ----

/** An empty log. */
export const emptyLog = () => ({ settings: { ...DEFAULT_SETTINGS }, days: {} });

/** A saved log, tidied: anything unreadable falls back to empty. */
export function readLog(text) {
  let raw;
  try {
    raw = JSON.parse(text ?? "null");
  } catch {
    raw = null;
  }
  const log = emptyLog();
  if (!raw || typeof raw !== "object") return log;
  const s = raw.settings ?? {};
  if (SCALES.some((x) => x.id === s.scale)) log.settings.scale = s.scale;
  if (LENGTHS.some((x) => x.id === s.length)) log.settings.length = s.length;
  if (typeof s.click === "boolean") log.settings.click = s.click;
  if (raw.days && typeof raw.days === "object") {
    for (const [key, day] of Object.entries(raw.days)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(key) && day && typeof day === "object") log.days[key] = day;
    }
  }
  return log;
}

/** Today's entry, made from the daily plan the first time it's asked for. */
export function dayEntry(log, key) {
  const saved = log.days[key];
  if (saved?.plan) return saved;
  const plan = dailyPlan(key, log.settings.scale);
  return {
    plan: { ...plan, scale: log.settings.scale },
    block: 0,
    elapsed: [0, 0, 0],
    legato: { pattern: plan.pattern, bpm: startTempo(log, "legato", key, plan.pattern), clean: null },
    triads: { bpm: startTempo(log, "triads", key) },
    progressions: { bpm: startTempo(log, "progressions", key) },
  };
}

/** Day keys before `key` that have an entry, newest first. */
function earlier(log, key) {
  return Object.keys(log.days)
    .filter((k) => k < key)
    .sort()
    .reverse();
}

/**
 * Where a block's tempo starts: legato at the last clean tempo for that
 * pattern (or the last tempo played, if it never got three clean), the
 * others where they were left last time.
 */
export function startTempo(log, block, key, pattern = 0) {
  for (const k of earlier(log, key)) {
    const entry = log.days[k]?.[block];
    if (!entry) continue;
    if (block === "legato") {
      if (entry.pattern !== pattern) continue;
      if (Number.isFinite(entry.clean)) return entry.clean;
      if (Number.isFinite(entry.bpm)) return entry.bpm;
      continue;
    }
    if (Number.isFinite(entry.bpm)) return entry.bpm;
  }
  return START_BPM[block];
}

/**
 * Three clean passes in a row at `bpm`: that's today's clean tempo (if it's
 * the best yet) and the next one is 10 faster.
 */
export function cleanRun(legato, bpm, max = BPM_RANGE.legato.max) {
  return {
    ...legato,
    clean: Math.max(legato.clean ?? 0, bpm),
    bpm: Math.min(max, bpm + STEP),
  };
}

/** Minutes practised on a day, all blocks together. */
export const minutesPractised = (entry) => Math.round((entry?.elapsed ?? []).reduce((a, b) => a + b, 0) / 60);

/** Whether a day counts as practised: some time on the clock. */
const practised = (entry) => (entry?.elapsed ?? []).some((s) => s >= 60);

/** Days in a row practised, up to and including `key` (or up to yesterday, if today hasn't started). */
export function streak(log, key) {
  let day = practised(log.days[key]) ? key : shiftDay(key, -1);
  let count = 0;
  while (practised(log.days[day])) {
    count++;
    day = shiftDay(day, -1);
  }
  return count;
}

/**
 * One block's tempo over the last `count` days, oldest first: `bpm` is null
 * on a day it wasn't logged. Legato reads the clean tempo for one pattern.
 */
export function history(log, key, block, { count = 14, pattern = null } = {}) {
  return Array.from({ length: count }, (_, i) => {
    const day = shiftDay(key, i - count + 1);
    const entry = log.days[day];
    const b = entry?.[block];
    const index = BLOCKS.findIndex((x) => x.id === block);
    let bpm = null;
    // Only days the block itself was on the clock for a minute or more.
    if (b && (entry.elapsed?.[index] ?? 0) >= 60) {
      if (block === "legato") bpm = b.pattern === pattern && Number.isFinite(b.clean) ? b.clean : null;
      else bpm = Number.isFinite(b.bpm) ? b.bpm : null;
    }
    return { day, bpm };
  });
}

export { ROOTS };
