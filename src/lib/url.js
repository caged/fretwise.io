import { goto } from "$app/navigation";

/**
 * Mirror page state into the query string without adding history entries.
 * Reads the current URL from `location` rather than SvelteKit's reactive page
 * state, so calling it from an $effect doesn't make the effect depend on the
 * URL it is writing (which would loop). Skips the navigation when nothing
 * changed.
 *
 * @param {Record<string, string|number|null|undefined>} values - empty values are dropped
 */
export function replaceQuery(values) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== null && value !== undefined && value !== "" && value !== 0) params.set(key, String(value));
  }
  const search = params.toString();
  const next = search ? `?${search}` : "";
  if (next === location.search) return;
  goto(`${location.pathname}${next}`, { replaceState: true, noScroll: true, keepFocus: true });
}
