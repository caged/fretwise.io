/**
 * Keyboard shortcuts shared by the practice pages: Space starts and stops,
 * + and − change the tempo.
 *
 * Space works wherever focus is, buttons included (the keydown's default is
 * prevented, so a focused button isn't pressed as well), except where it
 * types or picks: text fields, selects and editable text.
 */

const TYPING =
  'input:not([type="range"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]), select, textarea, [contenteditable]:not([contenteditable="false"])';

/** Whether a key pressed on `target` belongs to the field it was typed in. */
export function isTyping(target) {
  return Boolean(target?.closest?.(TYPING));
}

/**
 * A keydown handler for `<svelte:window onkeydown>`.
 *
 * @param {{ toggle: () => void, faster?: () => void, slower?: () => void }} actions
 */
export function practiceKeys({ toggle, faster, slower }) {
  return (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    if (isTyping(event.target)) return;
    if (event.key === " " || event.code === "Space") {
      event.preventDefault();
      // Holding the bar down shouldn't flick it on and off.
      if (!event.repeat) toggle();
    } else if (faster && (event.key === "+" || event.key === "=")) {
      faster();
    } else if (slower && (event.key === "-" || event.key === "_")) {
      slower();
    }
  };
}
