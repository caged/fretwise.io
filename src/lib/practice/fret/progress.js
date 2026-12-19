/**
 * Fret About It progress, kept in the browser (localStorage), with no sign-in:
 * accuracy per key, the days played (for the streak), best scores and each
 * flashcard's spaced-repetition box.
 *
 * The functions are pure: each takes a progress object and returns a new
 * one, so they can be unit-tested. `load` and `save` touch localStorage.
 */

export const STORE = "fretwise.fretaboutit";

/** Days a card waits after each right answer in a row: 1, 3, then 7. */
export const BOX_DAYS = [1, 3, 7];
/** A missed card comes back after this many other cards. */
export const MISSED_GAP = 3;

const DAY = 24 * 60 * 60 * 1000;

export const empty = () => ({ keys: {}, days: [], best: {}, cards: {} });

/** Today's local date as YYYY-MM-DD (not toISOString, which is UTC). */
export function today(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function load(storage = globalThis.localStorage) {
  try {
    return { ...empty(), ...JSON.parse(storage?.getItem(STORE) ?? "{}") };
  } catch {
    return empty();
  }
}

export function save(progress, storage = globalThis.localStorage) {
  try {
    storage?.setItem(STORE, JSON.stringify(progress));
  } catch {
    // Private mode or a full store: progress just isn't kept.
  }
}

/** Marks a day as played (keeps the last 60). */
export function played(progress, day = today()) {
  if (progress.days.includes(day)) return progress;
  return { ...progress, days: [...progress.days, day].sort().slice(-60) };
}

/** Records one answer for a key and marks today as played. */
export function record(progress, keyId, right, day = today()) {
  const was = progress.keys[keyId] ?? { right: 0, total: 0 };
  const keys = { ...progress.keys, [keyId]: { right: was.right + (right ? 1 : 0), total: was.total + 1 } };
  return played({ ...progress, keys }, day);
}

/** Share of right answers for a key (0–1), or null before it's been asked. */
export function accuracy(progress, keyId) {
  const k = progress.keys[keyId];
  return k?.total ? k.right / k.total : null;
}

/** Share of right answers over every key, or null. */
export function overall(progress) {
  const all = Object.values(progress.keys);
  const total = all.reduce((sum, k) => sum + k.total, 0);
  return total ? all.reduce((sum, k) => sum + k.right, 0) / total : null;
}

/** The weakest keys answered at least `min` times, worst first. */
export function weakest(progress, count = 6, min = 3) {
  return Object.entries(progress.keys)
    .filter(([, k]) => k.total >= min && k.right / k.total < 0.85)
    .sort(([, a], [, b]) => a.right / a.total - b.right / b.total)
    .slice(0, count)
    .map(([id]) => id);
}

/** Days in a row played, ending today (or yesterday, so a streak survives until tonight). */
export function streak(progress, day = today()) {
  const days = new Set(progress.days);
  const step = (d, n) => today(new Date(new Date(`${d}T12:00:00`).getTime() + n * DAY));
  let cursor = days.has(day) ? day : step(day, -1);
  let count = 0;
  while (days.has(cursor)) {
    count++;
    cursor = step(cursor, -1);
  }
  return count;
}

/** Keeps the better of two scores: `higher` for a top BPM, otherwise lower wins (a time). */
export function best(progress, name, value, higher = true) {
  const was = progress.best[name];
  const better = was == null || (higher ? value > was : value < was);
  return better ? { ...progress, best: { ...progress.best, [name]: value } } : progress;
}

/**
 * Moves a flashcard after an answer: right moves it up a box and waits
 * 1, 3 or 7 days; a miss sends it back to the first box, due now.
 */
export function schedule(progress, cardId, right, now = Date.now()) {
  const was = progress.cards[cardId] ?? { box: 0, due: 0 };
  const box = right ? Math.min(was.box + 1, BOX_DAYS.length) : 0;
  const due = right ? now + BOX_DAYS[box - 1] * DAY : now;
  return { ...progress, cards: { ...progress.cards, [cardId]: { box, due } } };
}

/** Cards that are due: never seen, or past their wait. */
export function dueCards(progress, cards, now = Date.now()) {
  return cards.filter((card) => (progress.cards[card.id]?.due ?? 0) <= now);
}

/** Share of a deck's cards answered right at least twice in a row (box 2 or more). */
export function known(progress, cards) {
  if (!cards.length) return 0;
  return cards.filter((card) => (progress.cards[card.id]?.box ?? 0) >= 2).length / cards.length;
}

/**
 * The session queue after an answer: a missed card goes back in after
 * `MISSED_GAP` other cards; a right one leaves.
 */
export function requeue(queue, right) {
  const [card, ...rest] = queue;
  if (right) return rest;
  const at = Math.min(MISSED_GAP, rest.length);
  return [...rest.slice(0, at), card, ...rest.slice(at)];
}
