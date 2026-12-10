/**
 * A tiny note-on bus between the audio engine and anything that wants to
 * show what's sounding. The engine calls `emitNoteOn` once per note as it
 * starts; views subscribe with `onNoteOn` and light the matching dot.
 *
 * Event shape:
 *   midi   – the MIDI number that sounds
 *   index  – its place in the call to player.play (0 for the first note)
 *   source – whatever the caller passed as `play(..., { source })`, so the
 *            view that asked for the sound can light its own dots
 *   at     – optional performance.now() time the note will sound; engines
 *            that schedule ahead can emit early and the bus waits until then
 */

const listeners = new Set();

const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

function dispatch(event) {
  for (const fn of listeners) {
    try {
      fn(event);
    } catch (error) {
      console.error(error);
    }
  }
}

export function emitNoteOn(event) {
  const wait = event.at == null ? 0 : event.at - now();
  if (wait > 1) setTimeout(() => dispatch(event), wait);
  else dispatch(event);
}

/** Subscribe to note-ons. Returns an unsubscribe function, so it can be
 * returned straight from a Svelte `$effect`. */
export function onNoteOn(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
