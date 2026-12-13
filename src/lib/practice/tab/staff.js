/**
 * The geometry every practice tab shares, so the progression jam, legato and
 * any later tab read as one style: six light strings 15 units apart, the TAB
 * letters in the margin, small fret numbers on knockouts.
 */
export const STRINGS = 6;
/** Space between strings. */
export const GAP = 15;
/** Where the first bar line sits; the TAB letters fill the margin before it. */
export const LEFT = 34;
/** Space under the staff before the next thing. */
export const FOOT = 14;

/** The y of a string (0 = low E) on a staff whose top string is at `top`. */
export const stringY = (top, string) => top + (STRINGS - 1 - string) * GAP;
/** The y of the low string. */
export const bottomOf = (top) => top + (STRINGS - 1) * GAP;
/** Width of the knockout behind a fret number. */
export const knockWidth = (fret) => (fret > 9 ? 15 : 9);

/**
 * Every tab is drawn at one scale, set by the width of a four-bar jam line
 * (LINE units fill the page): the same fret numbers and string gaps on every
 * page, whatever a line's own width. It grows to at most MAX_SCALE on a wide
 * screen and keeps a readable MIN_SCALE on a phone, where the line scrolls.
 */
export const LINE = 1140;
export const MAX_SCALE = 1.3;
export const MIN_SCALE = 600 / LINE;

/** The CSS width of a tab <svg> whose viewBox is `width` units wide. */
export const sizeOf = (width) =>
  `width: clamp(${(width * MIN_SCALE).toFixed(1)}px, ${((width / LINE) * 100).toFixed(3)}%, ${(width * MAX_SCALE).toFixed(1)}px)`;
