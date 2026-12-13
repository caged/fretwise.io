/**
 * Page transitions for client-side navigations, using the View Transitions API
 * (document.startViewTransition). The look lives in index.css; this decides
 * which navigations get one.
 */

/**
 * Only fade between different pages. Changing a picker that rewrites the query
 * string, or moving between two pages of the same route (one chord to the
 * next), stays an in-place update.
 *
 * @param {import("@sveltejs/kit").OnNavigate} navigation
 * @param {{ supported: boolean, reduceMotion: boolean }} env
 */
export function shouldTransition(navigation, { supported, reduceMotion }) {
  if (!supported || reduceMotion) return false;
  const { from, to } = navigation;
  if (!from || !to) return false;
  if (from.url.pathname === to.url.pathname) return false;
  if (from.route.id && from.route.id === to.route.id) return false;
  return true;
}

/**
 * Hook for onNavigate in the root layout: hold the DOM update until the browser
 * has snapshotted the old page, then let SvelteKit render the new one inside the
 * transition.
 *
 * @param {import("@sveltejs/kit").OnNavigate} navigation
 */
export function startPageTransition(navigation) {
  const go = shouldTransition(navigation, {
    supported: typeof document !== "undefined" && typeof document.startViewTransition === "function",
    reduceMotion:
      typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches,
  });
  if (!go) return;

  return new Promise((resolve) => {
    document.startViewTransition(async () => {
      resolve();
      await navigation.complete;
    });
  });
}
