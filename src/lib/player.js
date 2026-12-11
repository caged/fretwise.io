import { createGuitar } from "./audio/guitar.js";

/**
 * The app's note player. Notes are synthesised as a plucked steel-string
 * guitar, so any MIDI note plays, whatever the tuning.
 *
 * `player.play(midi, delay)` keeps its old shape: a short delay (15 ms) is a
 * strum, a long one (280 ms) picks the notes one at a time. Pass
 * `{ ring: true }` to let picked notes sustain, as in an arpeggiated chord.
 *
 * `player.onNote(fn)` subscribes to note-ons. `fn` gets
 * `{ midi, index, source, at }` once per note when it is scheduled, where
 * `at` is the `performance.now()` time the note will sound and `source` is
 * whatever the caller passed to `play`. It returns an unsubscribe function.
 */
export default function player() {
  const guitar = createGuitar();
  const listeners = new Set();

  function player() {}

  player.volume = (vol) => guitar.volume(vol);
  player.stop = () => guitar.stop();

  player.onNote = (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  };

  player.play = async function (midi, delay = 0, { source, ring = false } = {}) {
    guitar.play(midi, {
      gap: delay,
      ring,
      onNote: (note) => listeners.forEach((fn) => fn({ ...note, source })),
    });
  };

  return player;
}
