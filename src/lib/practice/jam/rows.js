/**
 * The tab rows on the jam page: the line playing plus the next few, each
 * with a key that only ever moves forward. When the music reaches the next
 * line the top row leaves, the rest move up and one new row comes in at the
 * bottom, even when the session wraps back to its first line.
 */

/**
 * @param {number} shown rows on screen
 * @returns a function from (session, line playing) to rows of { line, key }
 */
export function rowTracker(shown) {
  let session = null;
  let line = 0;
  let step = 0;
  let generation = 0;
  return (current, index) => {
    const n = current.lines.length;
    if (current !== session) {
      session = current;
      line = index;
      step = index;
      generation += 1;
    } else if (index !== line) {
      step += (index - line + n) % n;
      line = index;
    }
    return Array.from({ length: Math.min(shown, n) }, (_, k) => ({
      line: current.lines[(index + k) % n],
      key: `${generation}:${step + k}`,
    }));
  };
}
