/**
 * Plays a scale position's notes up and back down, one note per beat, at a
 * set tempo, and can keep going round. Notes are scheduled a little ahead on
 * the audio clock (the usual Web Audio look-ahead scheduler), so the timing
 * stays steady when the page is busy.
 *
 * The loop only knows an `audio` object with `time()`, `play()` and `stop()`
 * (the app's player), so tests can drive it with a fake clock.
 */

/** How far ahead notes are scheduled, in seconds. */
const LOOKAHEAD = 0.12;
/** How often the scheduler wakes, in milliseconds. */
const INTERVAL = 25;
/** Silence before the first note, so it isn't clipped. */
const LEAD_IN = 0.08;

/**
 * Indexes for one trip up and back down a run of `count` notes, ending just
 * before the bottom note so a loop doesn't play it twice in a row:
 * 4 → [0, 1, 2, 3, 2, 1]. A single trip adds the bottom note back at the end.
 *
 * @param {number} count
 * @param {{ loop?: boolean }} [options]
 * @returns {number[]}
 */
export function upAndDown(count, { loop = true } = {}) {
  if (count <= 0) return [];
  if (count === 1) return [0];
  const up = Array.from({ length: count }, (_, i) => i);
  const down = up.slice(1, -1).reverse();
  return loop ? [...up, ...down] : [...up, ...down, 0];
}

/**
 * @param {Object} options
 * @param {{ time(): number, play(midi: number[], gap: number, opts: Object): void, stop(): void }} options.audio
 * @param {(step: { index: number, at: number } | null) => void} [options.onStep]
 *   Called when each note sounds with its index into the notes, and with
 *   `null` once playing stops.
 * @param {() => void} [options.onEnd] - When a single trip has finished
 * @param {() => number} [options.perfNow]
 * @param {(fn: () => void, ms: number) => any} [options.setTimer]
 * @param {(id: any) => void} [options.clearTimer]
 * @param {(fn: () => void, ms: number) => any} [options.setTimeout]
 * @param {(id: any) => void} [options.clearTimeout]
 */
export function createPositionLoop({
  audio,
  onStep = () => {},
  onEnd = () => {},
  perfNow = () => performance.now(),
  setTimer = (fn, ms) => setInterval(fn, ms),
  clearTimer = (id) => clearInterval(id),
  setTimeout: later = (fn, ms) => setTimeout(fn, ms),
  clearTimeout: cancel = (id) => clearTimeout(id),
}) {
  let notes = [];
  let bpm = 80;
  let loop = true;

  let timer = null;
  let playing = false;
  let order = [];
  let step = 0;
  let nextTime = 0;
  const pending = new Set();

  const beat = () => 60 / bpm;

  function at(when, fn) {
    const id = later(() => {
      pending.delete(id);
      fn();
    }, Math.max(0, (when - audio.time()) * 1000));
    pending.add(id);
  }

  function scheduleNote(when) {
    const index = order[step];
    const note = notes[index];
    audio.play([note.midi], 0, { when, source: note.source });
    const perf = perfNow() + (when - audio.time()) * 1000;
    at(when, () => playing && onStep({ index, at: perf }));
  }

  function tick() {
    const horizon = audio.time() + LOOKAHEAD;
    while (playing && nextTime < horizon) {
      if (step >= order.length) {
        if (!loop) {
          // Let the last note have its beat, and ring, before calling it done.
          at(nextTime, () => {
            // Switched to looping in the last beat: setLoop picked it up.
            if (!playing || loop) return;
            stop({ silence: false });
            onEnd();
          });
          clearTimer(timer);
          timer = null;
          return;
        }
        step = 0;
      }
      scheduleNote(nextTime);
      step += 1;
      nextTime += beat();
    }
  }

  function start() {
    if (!notes.length) return;
    stop();
    playing = true;
    order = upAndDown(notes.length, { loop });
    step = 0;
    nextTime = audio.time() + LEAD_IN;
    tick();
    timer = setTimer(tick, INTERVAL);
  }

  function stop({ silence = true } = {}) {
    const was = playing;
    playing = false;
    if (timer != null) clearTimer(timer);
    timer = null;
    pending.forEach(cancel);
    pending.clear();
    if (was) {
      if (silence) audio.stop();
      onStep(null);
    }
  }

  return {
    /** @param {{ midi: number, source?: Object }[]} next - Notes low to high, in playing order */
    setNotes(next) {
      notes = next;
    },
    setBpm(next) {
      bpm = next;
    },
    /**
     * Switching mid-trip carries on from the note sounding: a single trip that
     * becomes a loop keeps going instead of ending, and a loop that becomes a
     * single trip ends on the bottom note.
     */
    setLoop(next) {
      loop = next;
      if (!playing) return;
      order = upAndDown(notes.length, { loop });
      if (!loop || !order.length) return;
      // A single trip already back on its bottom note carries on up from it
      // rather than playing it twice.
      if (step >= order.length) step %= order.length;
      if (timer == null) {
        // It had played its last note and was only waiting to end.
        timer = setTimer(tick, INTERVAL);
        tick();
      }
    },
    start,
    stop: () => stop(),
    get playing() {
      return playing;
    },
  };
}
