import { createGuitar } from "./audio/guitar.js";
import { createBand } from "./audio/band.js";
import { createLead } from "./audio/lead.js";

/**
 * The app's note player. Notes are synthesised as a plucked steel-string
 * guitar, so any MIDI note plays, whatever the tuning.
 *
 * `player.play(midi, delay)` keeps its old shape: a short delay (15 ms) is a
 * strum, a long one (280 ms) picks the notes one at a time. Pass
 * `{ ring: true }` to let picked notes sustain, as in an arpeggiated chord.
 *
 * For scheduling ahead (the Practice page), `player.time()` reads the audio
 * clock, `play` takes `{ when, damp, strings }` (see audio/guitar.js) and
 * `player.click({ when, accent })` sounds a metronome click and
 * `player.prepare(midi)` renders notes ahead of time. `play` also takes
 * `{ level, tone }` for softer, darker slurred notes, and `player.band()`
 * returns the backing band (audio/band.js) on the same clock.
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
  player.time = () => guitar.time();
  player.click = (options) => guitar.click(options);
  player.prepare = (midi) => guitar.prepare(midi);

  let band = null;
  /** The backing band (audio/band.js), made on first use on the guitar's audio clock. */
  player.band = () => (band ??= createBand(guitar.output()));

  let lead = null;
  /** An overdriven electric lead (audio/lead.js) with real slurs, on the same clock. */
  player.lead = () => (lead ??= createLead(guitar.output()));

  player.onNote = (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  };

  player.play = async function (midi, delay = 0, { source, ring = false, when, damp, strings, level, tone } = {}) {
    guitar.play(midi, {
      gap: delay,
      ring,
      when,
      damp,
      strings,
      level,
      tone,
      onNote: (note) => listeners.forEach((fn) => fn({ ...note, source })),
    });
  };

  return player;
}
