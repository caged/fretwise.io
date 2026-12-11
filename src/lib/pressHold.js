/**
 * Svelte action for a button that does one thing on a tap and another when
 * held, like the chord play button: tap to strum, hold to arpeggiate.
 *
 * - Mouse and touch: `onHold` fires once the press has lasted `ms`; letting
 *   go sooner fires `onTap`. The click that follows a hold is swallowed.
 * - Keyboard: Enter or Space behave the same way, timed from keydown.
 * - A bare click with no press before it (screen readers, `el.click()`)
 *   is a tap.
 * - Sliding off the button or a cancelled touch does nothing.
 *
 * @param {HTMLElement} node
 * @param {{ onTap: () => void, onHold: () => void, ms?: number }} params
 */
export function pressHold(node, params) {
  let { onTap, onHold, ms = 350 } = params;
  let timer = null;
  let held = false;
  let pressing = false;
  let skipClick = false;

  function start() {
    clearTimeout(timer);
    pressing = true;
    held = false;
    node.classList.add("is-pressing");
    timer = setTimeout(() => {
      held = true;
      node.classList.remove("is-pressing");
      onHold?.();
    }, ms);
  }

  // Returns true when the press ended as a tap.
  function finish() {
    clearTimeout(timer);
    node.classList.remove("is-pressing");
    const tapped = pressing && !held;
    pressing = false;
    held = false;
    return tapped;
  }

  // No click follows a cancelled touch or a press released off the button.
  function cancel() {
    if (!pressing) return;
    clearTimeout(timer);
    node.classList.remove("is-pressing");
    pressing = false;
    held = false;
  }

  function onPointerDown(event) {
    if (event.button !== 0) return;
    skipClick = false;
    start();
  }

  function onPointerUp() {
    if (!pressing) return;
    if (finish()) onTap?.();
    // Either way the browser's own click is next; we've handled it.
    skipClick = true;
  }

  function onClick(event) {
    if (skipClick) {
      skipClick = false;
      event.preventDefault();
      return;
    }
    onTap?.();
  }

  const isKey = (event) => event.key === "Enter" || event.key === " ";

  function onKeyDown(event) {
    if (!isKey(event)) return;
    // Stop the button's native click; we decide tap or hold on keyup.
    event.preventDefault();
    if (event.repeat || pressing) return;
    start();
  }

  function onKeyUp(event) {
    if (!isKey(event)) return;
    event.preventDefault();
    if (!pressing) return;
    if (finish()) onTap?.();
  }

  // A long touch would otherwise open the browser's context menu.
  const onContextMenu = (event) => event.preventDefault();

  node.addEventListener("pointerdown", onPointerDown);
  node.addEventListener("pointerup", onPointerUp);
  node.addEventListener("pointerleave", cancel);
  node.addEventListener("pointercancel", cancel);
  node.addEventListener("click", onClick);
  node.addEventListener("keydown", onKeyDown);
  node.addEventListener("keyup", onKeyUp);
  node.addEventListener("blur", cancel);
  node.addEventListener("contextmenu", onContextMenu);

  return {
    update(next) {
      ({ onTap, onHold, ms = 350 } = next);
    },
    destroy() {
      clearTimeout(timer);
      node.removeEventListener("pointerdown", onPointerDown);
      node.removeEventListener("pointerup", onPointerUp);
      node.removeEventListener("pointerleave", cancel);
      node.removeEventListener("pointercancel", cancel);
      node.removeEventListener("blur", cancel);
      node.removeEventListener("click", onClick);
      node.removeEventListener("keydown", onKeyDown);
      node.removeEventListener("keyup", onKeyUp);
      node.removeEventListener("contextmenu", onContextMenu);
    },
  };
}
