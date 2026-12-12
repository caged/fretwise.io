/**
 * The tab rows on the jam page. At the start the first line is on top;
 * once the second line is reached, the line playing stays in the second
 * row with the one before it above. Each row has a key that only moves
 * forward, so when the music reaches the next line the top row leaves,
 * the rest move up one and a new row comes in at the bottom, even when
 * the session wraps back to its first line.
 */

/**
 * @param {number} shown rows on screen
 * @returns a function from (session, line playing) to
 *   { rows: [{ line, key }], active } where `active` is the playing row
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
    const first = Math.max(0, step - 1);
    const rows = Array.from({ length: shown }, (_, k) => ({
      line: current.lines[(first + k) % n],
      key: `${generation}:${first + k}`,
    }));
    return { rows, active: step - first };
  };
}
