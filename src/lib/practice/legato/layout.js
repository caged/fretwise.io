import { LEFT } from "../tab/staff.js";

/** Space before the first note of a bar. */
export const PAD = 20;
/** Screen pixels per unit at full size, to match the jam page's tab. */
export const SCALE = 1.2;
/** The widest a row of tab gets before the next bar starts a new row: at SCALE it still fits the 1140px page. */
export const MAX_ROW = 950;

/**
 * Width of one beat: room for its notes at the speed of its fastest one
 * (a beat with a 16th-note triplet is as wide as a sextuplet), never
 * cramped for slow ones.
 */
export const beatWidth = (beat) => Math.max(Math.round(1 / Math.min(...beat.durs)) * 26, beat.count * 26, 72);

/** Where each beat of a bar starts, from the first note, and the bar's width. */
export function barLayout(bar) {
  const offsets = [];
  let x = 0;
  for (const beat of bar.beats) {
    offsets.push(x);
    x += beatWidth(beat);
  }
  return { offsets, width: PAD + x };
}

export const barWidth = (bar) => barLayout(bar).width;

/** Bars in rows no wider than `max`, so the tab keeps its size instead of shrinking to fit. */
export function splitRows(bars, max = MAX_ROW) {
  const rows = [];
  let row = [];
  let width = LEFT;
  for (const bar of bars) {
    const w = barWidth(bar);
    if (row.length && width + w > max) {
      rows.push(row);
      row = [];
      width = LEFT;
    }
    row.push(bar);
    width += w;
  }
  if (row.length) rows.push(row);
  return rows;
}
