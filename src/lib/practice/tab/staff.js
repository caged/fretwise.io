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
