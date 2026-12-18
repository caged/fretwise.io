/** Space before the first note of a bar. */
export const PAD = 18;

/**
 * Width of one beat: room for its notes at the speed of its fastest one
 * (a beat with a 16th-note triplet is as wide as a sextuplet), never
 * cramped for slow ones.
 */
export const beatWidth = (beat) => Math.max(Math.round(1 / Math.min(...beat.durs)) * 22, beat.count * 22, 64);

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
