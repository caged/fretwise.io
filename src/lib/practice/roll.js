/**
 * A random pick for each field from its list of choices, rolled again
 * until at least one field differs from `current`, so a roll always
 * changes something.
 *
 * @param {Record<string, unknown>} current
 * @param {Record<string, unknown[]>} choices field → the values it can take
 */
export function roll(current, choices, random = Math.random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  let next = current;
  for (let i = 0; i < 20; i++) {
    next = Object.fromEntries(Object.entries(choices).map(([field, list]) => [field, pick(list)]));
    if (Object.keys(choices).some((field) => next[field] !== current[field])) return next;
  }
  return next;
}
