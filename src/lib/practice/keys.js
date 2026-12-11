/**
 * Whether a keydown is the practice pages' play/stop shortcut: the space bar,
 * pressed anywhere on the page except where it types or picks something (a
 * text field, a select, a checkbox or switch, an editable region). On a focused button the space
 * bar still plays or stops instead of pressing that button, so it works
 * right after you've clicked an exercise, a key or a toggle.
 *
 * @param {KeyboardEvent} event
 * @returns {boolean}
 */
export function isPlayToggle(event) {
  if (event.key !== " " && event.code !== "Space") return false;
  if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return false;
  const target = event.target;
  if (!(target instanceof Element)) return true;
  if (target.closest("select, textarea, [contenteditable=''], [contenteditable='true']")) return false;
  const input = target.closest("input");
  return !input || ["range", "button", "submit"].includes(input.type);
}
