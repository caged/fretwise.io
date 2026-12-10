/**
 * Brief "this note is sounding" pulses, played with the Web Animations API so
 * a note struck again mid-pulse simply restarts. Colours come from the theme
 * (--accent), so light and dark both work. With reduced motion nothing
 * grows or pops: a fixed-size ring just fades.
 */

export const PULSE_MS = 700;

const reducedMotion = () =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

// Keyframes don't reliably resolve var() in every browser, so read the
// theme's colours off the element first.
const token = (el, name, fallback) => getComputedStyle(el).getPropertyValue(name).trim() || fallback;

function restart(el, keyframes, options) {
  if (typeof el?.animate !== "function") return;
  el.getAnimations?.().forEach((a) => a.id === "note-pulse" && a.cancel());
  const animation = el.animate(keyframes, { duration: PULSE_MS, easing: "cubic-bezier(.2,.7,.3,1)", ...options });
  animation.id = "note-pulse";
}

/** Pulse an HTML note dot (.fw-dot): a ring in the accent colour that grows
 * out and fades, with a small pop in size. `fill` also flashes the dot's
 * ground, for labels that have no fill of their own. */
export function pulseDot(el, { fill = false } = {}) {
  if (typeof el?.animate !== "function") return;
  const accent = token(el, "--accent", "#f15a22");
  const ring = `color-mix(in srgb, ${accent} 70%, transparent)`;
  const clear = `color-mix(in srgb, ${accent} 0%, transparent)`;
  // Reduced motion: a fixed ring that only fades, no pop and no growth.
  const still = reducedMotion();
  const frames = still
    ? [{ boxShadow: `0 0 0 4px ${ring}` }, { boxShadow: `0 0 0 4px ${clear}` }]
    : [
        { boxShadow: `0 0 0 0 ${ring}`, transform: "scale(1.28)" },
        { boxShadow: `0 0 0 12px ${clear}`, transform: "none" },
      ];
  if (fill) {
    frames[0].backgroundColor = accent;
    frames[0].color = token(el, "--on-accent", "#11141b");
  }
  restart(el, frames);
}

/** Pulse an SVG halo circle sitting behind a chord-diagram dot. */
export function pulseHalo(el) {
  // The halo sits behind an opaque dot of the same size, so with reduced
  // motion hold it at a fixed size that clears the dot (and a barre) and
  // only fade it.
  const frames = reducedMotion()
    ? [
        { opacity: 0.6, transform: "scale(1.7)" },
        { opacity: 0, transform: "scale(1.7)" },
      ]
    : [
        { opacity: 0.6, transform: "none" },
        { opacity: 0, transform: "scale(2.1)" },
      ];
  restart(el, frames);
}
