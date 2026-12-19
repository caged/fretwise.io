/**
 * Where the notes of a lick sit on the tab. Time runs left to right at
 * UNIT per beat, but no two notes sit closer than MIN, a grace note gets
 * room before the note it leads to, and a bend gets room for its arrow, so
 * a run of sixteenths stays readable without stretching the held notes.
 */
import { GRACE } from "./licks.js";
import { LINE, LEFT } from "../tab/staff.js";

/** Space per beat. */
export const UNIT = 96;
/** The least space between two notes. */
export const MIN = 26;
/** Space before the first note of a bar. */
export const PAD = 18;
/** How far left of its note a grace note sits. */
export const GRACE_GAP = 20;
/** Room at the start of a bar for its time signature. */
export const METER_ROOM = 18;
/** Room after a bend for its arrow and label. */
const BEND_ROOM = 34;

const same = (a, b) => Math.abs(a - b) < 1e-6;

/** The note a grace note leads to: the next note on its string. */
export function graceTarget(bar, grace) {
  return bar.notes.find((note) => !note.grace && note.string === grace.string && same(note.beat, grace.beat + GRACE));
}

/**
 * The bar's anchors (beat → x, from the bar line), its width, and x(beat)
 * between them for the playhead.
 */
export function barLayout(bar) {
  const times = [...new Set(bar.notes.filter((n) => !n.grace).map((n) => +n.beat.toFixed(6)))].sort((a, b) => a - b);
  const anchors = [{ beat: 0, x: PAD + (bar.showMeter ? METER_ROOM : 0) }];
  let previous = null;
  times.forEach((beat) => {
    const here = bar.notes.filter((n) => !n.grace && same(n.beat, beat));
    const graced = bar.notes.some((n) => n.grace && same(n.beat + GRACE, beat));
    const last = anchors.at(-1);
    if (!previous && same(beat, 0) && !graced) {
      last.notes = here;
    } else {
      const bent = previous?.some((n) => n.bend);
      const room = (previous ? MIN : 0) + (graced ? GRACE_GAP : 0) + (bent ? BEND_ROOM - MIN : 0);
      anchors.push({ beat, x: last.x + Math.max((beat - last.beat) * UNIT, room), notes: here });
    }
    previous = here;
  });
  const last = anchors.at(-1);
  const tail = previous?.some((n) => n.bend) ? BEND_ROOM : MIN;
  const width = last.x + Math.max((bar.length - last.beat) * UNIT, tail);
  anchors.push({ beat: bar.length, x: width });
  return { anchors, width };
}

/** The x of a beat in a bar laid out by barLayout, between its anchors. */
export function xAt({ anchors }, beat) {
  const after = anchors.findIndex((a) => a.beat >= beat - 1e-9);
  if (after <= 0) return anchors[0].x;
  const a = anchors[after - 1];
  const b = anchors[after];
  return a.x + ((beat - a.beat) / (b.beat - a.beat || 1)) * (b.x - a.x);
}

/** The x of a note: its anchor, or for a grace note just before the note it leads to. */
export function noteX(bar, layout, note) {
  if (note.grace) {
    const target = graceTarget(bar, note);
    return (target ? noteX(bar, layout, target) : xAt(layout, note.beat)) - GRACE_GAP;
  }
  return layout.anchors.find((a) => a.notes?.includes(note) || (a.notes && same(a.beat, note.beat)))?.x ?? xAt(layout, note.beat);
}

/**
 * Splits bars into lines of tab no wider than a page (LINE units, after the
 * TAB margin): as many whole bars to a line as fit.
 *
 * @returns {{ bars: Object[], layouts: Object[] }[]}
 */
export function lines(bars, room = LINE - LEFT - 8) {
  const out = [];
  bars.forEach((bar) => {
    const layout = barLayout(bar);
    const line = out.at(-1);
    const used = line ? line.layouts.reduce((sum, l) => sum + l.width, 0) : Infinity;
    if (line && used + layout.width <= room) {
      line.bars.push(bar);
      line.layouts.push(layout);
    } else {
      out.push({ bars: [bar], layouts: [layout] });
    }
  });
  return out;
}
