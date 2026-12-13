/**
 * The routine that's running, shared by the routine bar over the practice
 * pages, the routine's start page and the pages themselves (which report
 * their tempo). It lives in one place so it carries on as the bar moves
 * from page to page, and it's saved to localStorage so a reload picks up
 * where it was.
 */
import { BLOCKS, STORE, blockUrl, dayEntry, dayKey, emptyLog, readLog, resetDay } from "./plan.js";

export const routine = $state({ log: emptyLog(), today: dayKey(), loaded: false });

/** Read the saved log, once. */
export function loadRoutine() {
  if (routine.loaded || typeof localStorage === "undefined") return;
  let text = null;
  try {
    text = localStorage.getItem(STORE);
  } catch {
    // storage is off; the routine still runs, it just isn't kept
  }
  routine.log = readLog(text);
  routine.today = dayKey();
  routine.loaded = true;
}

export function saveRoutine() {
  if (!routine.loaded) return;
  try {
    localStorage.setItem(STORE, JSON.stringify(routine.log));
  } catch {
    // storage is full or off
  }
}

/** Today's entry, made from the daily plan if there isn't one yet. */
export function today() {
  routine.today = dayKey();
  const key = routine.today;
  if (!routine.log.days[key]) routine.log.days[key] = dayEntry(routine.log, key);
  return routine.log.days[key];
}

/** The day being run, or null when no routine is running. */
export const running = () => (routine.log.run ? (routine.log.days[routine.log.run.day] ?? null) : null);

/** Where a block of the running routine lives, with its settings. */
export function urlFor(index) {
  const entry = running() ?? today();
  return blockUrl(index, entry.plan, entry.bpm.progressions);
}

/** Start (or carry on with) today's routine; returns the page to go to. */
export function startRoutine() {
  const entry = today();
  if (entry.block >= BLOCKS.length) entry.block = 0;
  routine.log.run = { day: routine.today, running: true, collapsed: false };
  saveRoutine();
  return urlFor(entry.block);
}

/** Stop running the routine: the bar goes away; what was done stays logged. */
export function endRoutine() {
  routine.log.run = null;
  saveRoutine();
}

/** Start today over: the bar goes away and today's time and tempos are cleared. */
export function resetToday() {
  routine.today = dayKey();
  routine.log.days[routine.today] = resetDay(routine.log, routine.today);
  if (routine.log.run?.day === routine.today) routine.log.run = null;
  saveRoutine();
}

/**
 * A practice page's tempo, logged against today's routine while that page's
 * block is the one running. Pages call this from an effect.
 */
export function reportTempo(blockId, bpm) {
  const entry = running();
  if (!entry || !Number.isFinite(bpm)) return;
  if (BLOCKS[entry.block]?.id !== blockId || entry.bpm[blockId] === bpm) return;
  entry.bpm[blockId] = bpm;
  saveRoutine();
}
