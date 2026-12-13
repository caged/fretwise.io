/**
 * Today's routine: the practice pages one after another, each on a clock
 * (legato, then triads, then a progression), with a plan that changes
 * every day and a log of the tempo each block reached, kept in
 * localStorage. The routine bar loads each page with its block's settings
 * through the page's URL.
 *
 * Everything here is pure, so the bar and the start page only wire it up.
 * Imports are relative (not `$lib`) because vitest does not load
 * SvelteKit's alias config.
 */
import { PRESETS } from "../progressions.js";
import { STRING_SETS, INVERSIONS, cycleOfFourths } from "../triads/drills.js";

export const STORE = "fretwise.routine";

export const BLOCKS = [
  { id: "legato", title: "Legato", path: "/practice/legato" },
  { id: "triads", title: "Triads", path: "/practice/triads" },
  { id: "progressions", title: "Progressions", path: "/practice/progressions" },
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

/** Where the progression's tempo starts the first time. */
export const START_BPM = 80;

export const DEFAULT_SETTINGS = { scale: "minor", length: "short" };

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

const wrap = (n, size) => ((n % size) + size) % size;

/**
 * What a day practises when nothing's been changed: the key walks the
 * circle in fourths a day at a time, the string set moves down one each day
 * (shifting against the keys every twelve days so a key doesn't always land
 * on the same strings) and the inversion changes every four days. The
 * progression is a roll of the dice, the same all day.
 */
export function dailyPlan(key, scale = "minor") {
  const n = dayNumber(key);
  const round = Math.floor(n / 12);
  const presets = presetsFor(scale);
  return {
    key: cycleOfFourths("A")[wrap(n, 12)],
    scale,
    set: STRING_SETS[wrap(n + round, 4)].id,
    inversion: INVERSIONS[wrap(Math.floor(n / 4) + round, 3)].id,
    preset: presets[Math.floor(seeded(n, 1) * presets.length)].id,
  };
}

/** A different progression for the dice, in the same mode. */
export function rollPreset(current, scale, random = Math.random) {
  const options = presetsFor(scale).filter((p) => p.id !== current);
  return options.length ? options[Math.floor(random() * options.length)].id : current;
}

/** The short name a string set goes by in a link: "3-1". */
export const setParam = (id) => id.replace(/^Strings /, "").replace("–", "-");

/**
 * The link that opens a block's practice page with the day's settings:
 * legato in the day's key, the triads "Through the key" drill on the day's
 * string set and inversion, and the progression strummed with triads.
 */
export function blockUrl(index, plan, bpm = START_BPM) {
  const block = BLOCKS[index];
  const params = new URLSearchParams();
  if (block.id === "legato") {
    params.set("key", plan.key);
    params.set("scale", plan.scale);
  } else if (block.id === "triads") {
    params.set("drill", "key");
    params.set("root", plan.key);
    params.set("quality", plan.scale === "minor" ? "minor" : "major");
    params.set("strings", setParam(plan.set));
    params.set("inversion", plan.inversion);
  } else {
    params.set("key", plan.key);
    params.set("prog", plan.preset);
    params.set("voicing", "triads");
    params.set("play", "strum");
    params.set("bpm", String(bpm));
  }
  return `${block.path}?${params}`;
}

/** The block a practice page belongs to, by its path, or -1. */
export const blockForPath = (path) => BLOCKS.findIndex((b) => path.startsWith(b.path));

// ---- the log ----

/** An empty log. */
export const emptyLog = () => ({ settings: { ...DEFAULT_SETTINGS }, days: {}, run: null });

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
  if (raw.days && typeof raw.days === "object") {
    for (const [key, day] of Object.entries(raw.days)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(key) && day?.plan && Array.isArray(day.elapsed)) log.days[key] = readDay(day);
    }
  }
  const run = raw.run;
  if (run && typeof run === "object" && log.days[run.day]) {
    log.run = { day: run.day, running: Boolean(run.running), collapsed: Boolean(run.collapsed) };
  }
  return log;
}

const tempo = (...values) => values.find((v) => Number.isFinite(v)) ?? null;

/**
 * A saved day, filled out so every field the routine reads is there. Days
 * from the routine's first version kept each block's tempo under its own
 * name (`legato: { bpm, clean }`) instead of under `bpm`.
 */
function readDay(day) {
  const bpm = day.bpm && typeof day.bpm === "object" ? day.bpm : {};
  const block = Number.isInteger(day.block) ? Math.max(0, Math.min(BLOCKS.length, day.block)) : 0;
  return {
    plan: { ...day.plan, scale: SCALES.some((x) => x.id === day.plan.scale) ? day.plan.scale : "minor" },
    block,
    elapsed: BLOCKS.map((_, i) => (Number.isFinite(day.elapsed[i]) ? day.elapsed[i] : 0)),
    bpm: {
      legato: tempo(bpm.legato, day.legato?.clean, day.legato?.bpm),
      triads: tempo(bpm.triads, day.triads?.bpm),
      progressions: tempo(bpm.progressions, day.progressions?.bpm),
    },
  };
}

/** A day's entry, made from the daily plan the first time it's asked for. */
export function dayEntry(log, key) {
  if (log.days[key]) return log.days[key];
  return {
    plan: dailyPlan(key, log.settings.scale),
    block: 0,
    elapsed: [0, 0, 0],
    bpm: { legato: null, triads: null, progressions: lastTempo(log, "progressions", key) ?? START_BPM },
  };
}

/**
 * Today's entry started over: no time on any block and no tempos logged,
 * with the plan (key, strings and so on) kept as it was picked.
 */
export function resetDay(log, key) {
  const plan = log.days[key]?.plan;
  const { [key]: _, ...rest } = log.days;
  const fresh = dayEntry({ ...log, days: rest }, key);
  return plan ? { ...fresh, plan: { ...plan } } : fresh;
}

/** True once any time has gone on the day's blocks. */
export const started = (entry) => !!entry && (entry.block > 0 || entry.elapsed.some((s) => s > 0));

/** The last tempo a block was logged at before `key`, or null. */
export function lastTempo(log, block, key) {
  const days = Object.keys(log.days)
    .filter((k) => k < key)
    .sort()
    .reverse();
  for (const k of days) {
    const bpm = log.days[k]?.bpm?.[block];
    if (Number.isFinite(bpm)) return bpm;
  }
  return null;
}

/** Minutes practised on a day, all blocks together. */
export const minutesPractised = (entry) => Math.round((entry?.elapsed ?? []).reduce((a, b) => a + b, 0) / 60);

/** Whether a day counts as practised: a minute or more on the clock. */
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
 * on a day the block had less than a minute on the clock.
 */
export function history(log, key, block, count = 14) {
  const index = BLOCKS.findIndex((b) => b.id === block);
  return Array.from({ length: count }, (_, i) => {
    const day = shiftDay(key, i - count + 1);
    const entry = log.days[day];
    const bpm = entry?.bpm?.[block];
    return { day, bpm: Number.isFinite(bpm) && (entry.elapsed?.[index] ?? 0) >= 60 ? bpm : null };
  });
}
