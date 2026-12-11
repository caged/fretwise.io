/**
 * Plays a practice session in time: chords, metronome clicks and a count-in,
 * scheduled a little ahead on the audio clock so timing stays steady even
 * when the page is busy (the usual Web Audio look-ahead scheduler).
 *
 * The transport only knows an `audio` object with `time()`, `play()`,
 * `click()`, `stop()` and optionally `prepare()` (the app's player), so tests
 * can drive it with a fake clock.
 */
import { SLOTS } from "./session.js";

/** How far ahead notes are scheduled, in seconds. */
const LOOKAHEAD = 0.12;
/** How often the scheduler wakes, in milliseconds. */
const INTERVAL = 25;
/** Milliseconds between strings in a strum. */
const STRUM_GAP = 12;
/** Silence before the first note, so the first slot isn't clipped. */
const LEAD_IN = 0.08;

/**
 * @param {Object} options
 * @param {{ time(): number, play(midi: number[], gap: number, opts: Object): void, click(opts: Object): void, stop(): void }} options.audio
 * @param {(event: { midi: number, index: number, source: Object, at: number }) => void} [options.onNote]
 *   Called once per scheduled note; `index` is the note's place in its
 *   voicing (low string first) and `source` the voicing's diagram shape, so
 *   ChordDiagram can light the right dot. `at` is a performance.now() time.
 * @param {() => void} [options.onEnd] - When the last bar has finished
 * @param {() => number} [options.perfNow]
 * @param {(fn: () => void, ms: number) => any} [options.setTimer]
 * @param {(id: any) => void} [options.clearTimer]
 */
export function createTransport({
  audio,
  onNote = () => {},
  onEnd = () => {},
  perfNow = () => performance.now(),
  setTimer = (fn, ms) => setInterval(fn, ms),
  clearTimer = (id) => clearInterval(id),
}) {
  let bars = [];
  let bpm = 80;
  let clickOn = true;
  let countIn = true;
  let loop = false;

  let timer = null;
  let playing = false;
  let cursor = { bar: 0, slot: 0 };
  let countInLeft = 0;
  let nextTime = 0;
  let endTime = null;
  /** Slots already scheduled: { when, bar, slot, dur, countIn } */
  let timeline = [];

  const slotDuration = () => 60 / bpm / 2;

  /** Render a bar's notes before they are due, so scheduling never waits on synthesis. */
  function prepareBar(index) {
    const bar = bars[index];
    if (!bar || !audio.prepare) return;
    audio.prepare([...new Set(bar.events.flatMap((e) => e.notes.map((n) => n.midi)))]);
  }

  function toPerf(when) {
    return perfNow() + (when - audio.time()) * 1000;
  }

  function scheduleSlot(when) {
    const dur = slotDuration();
    if (countInLeft > 0) {
      const slot = SLOTS - countInLeft;
      if (slot % 2 === 0) audio.click({ when, accent: slot === 0 });
      timeline.push({ when, bar: cursor.bar, slot, dur, countIn: true });
      return;
    }

    const bar = bars[cursor.bar];
    const slot = cursor.slot;
    // Halfway through a bar, get the next one ready.
    if (slot === SLOTS / 2) prepareBar(loop && cursor.bar === bars.length - 1 ? 0 : cursor.bar + 1);
    if (clickOn && slot % 2 === 0) audio.click({ when, accent: slot === 0 });
    // A new chord stops everything the last one left ringing; within a chord
    // each stroke or pick only stops the strings it plays again.
    const previous = bars[cursor.bar - 1] ?? (loop ? bars.at(-1) : null);
    const newChord = slot === bar.events[0]?.slot && previous?.voicing !== bar.voicing;
    for (const event of bar.events) {
      if (event.slot !== slot) continue;
      const gap = event.kind === "strum" ? STRUM_GAP : 0;
      audio.play(
        event.notes.map((n) => n.midi),
        gap,
        {
          when,
          damp: newChord ? "all" : "strings",
          strings: event.notes.map((n) => n.string),
          ring: true,
        },
      );
      event.notes.forEach((note, i) => {
        onNote({
          midi: note.midi,
          index: bar.voicing.notes.indexOf(note),
          source: bar.voicing.shape,
          at: toPerf(when + (i * gap) / 1000),
        });
      });
    }
    timeline.push({ when, bar: cursor.bar, slot, dur, countIn: false });
  }

  function advance() {
    nextTime += slotDuration();
    if (countInLeft > 0) {
      countInLeft--;
      return;
    }
    cursor.slot++;
    if (cursor.slot < SLOTS) return;
    cursor.slot = 0;
    cursor.bar++;
    if (cursor.bar < bars.length) return;
    if (loop) {
      cursor.bar = 0;
    } else {
      endTime = nextTime;
    }
  }

  function tick() {
    if (!playing) return;
    const now = audio.time();
    if (endTime !== null) {
      if (now >= endTime) {
        halt();
        cursor = { bar: 0, slot: 0 };
        onEnd();
      }
      return;
    }
    while (nextTime < now + LOOKAHEAD && endTime === null) {
      scheduleSlot(nextTime);
      advance();
    }
    // Keep only what the playhead might still need.
    const current = timeline.findLastIndex((t) => t.when <= now);
    if (current > 0) timeline = timeline.slice(current);
  }

  function halt() {
    playing = false;
    if (timer !== null) clearTimer(timer);
    timer = null;
  }

  /** Start playing at the beginning of `bar`, with the count-in if it is on. */
  function play(bar = cursor.bar) {
    halt();
    if (!bars.length) return;
    audio.stop();
    cursor = { bar: Math.max(0, Math.min(bar, bars.length - 1)), slot: 0 };
    countInLeft = countIn ? SLOTS : 0;
    endTime = null;
    prepareBar(cursor.bar);
    prepareBar(cursor.bar + 1);
    timeline = [];
    nextTime = audio.time() + LEAD_IN;
    playing = true;
    tick();
    timer = setTimer(tick, INTERVAL);
  }

  /** Stop where we are; `play()` picks up at the start of this bar. */
  function pause() {
    const at = position();
    halt();
    audio.stop();
    cursor = { bar: at ? at.bar : cursor.bar, slot: 0 };
    timeline = [];
  }

  /** Stop and go back to the first bar. */
  function stop() {
    halt();
    audio.stop();
    cursor = { bar: 0, slot: 0 };
    timeline = [];
  }

  /** Jump to a bar; keeps playing if it was (without a count-in). */
  function seek(bar) {
    if (!playing) {
      cursor = { bar: Math.max(0, Math.min(bar, bars.length - 1)), slot: 0 };
      return;
    }
    const keepCountIn = countIn;
    countIn = false;
    play(bar);
    countIn = keepCountIn;
  }

  /**
   * Where the music is now: the bar and eighth-note slot that is sounding,
   * how far through that slot it is (0–1), and whether it is the count-in.
   * Null when nothing has sounded yet.
   */
  function position() {
    const now = audio.time();
    const current = timeline.findLast((t) => t.when <= now);
    if (!current) return playing ? null : { bar: cursor.bar, slot: 0, progress: 0, countIn: false, beat: 0 };
    const progress = Math.min(1, Math.max(0, (now - current.when) / current.dur));
    return {
      bar: current.bar,
      slot: current.slot,
      progress,
      countIn: current.countIn,
      beat: Math.floor(current.slot / 2),
    };
  }

  return {
    play,
    pause,
    stop,
    seek,
    tick,
    position,
    get playing() {
      return playing;
    },
    setBars(next) {
      bars = next;
      if (cursor.bar >= bars.length) cursor = { bar: 0, slot: 0 };
    },
    setTempo(value) {
      bpm = value;
    },
    setClick(value) {
      clickOn = value;
    },
    setCountIn(value) {
      countIn = value;
    },
    setLoop(value) {
      loop = value;
    },
  };
}
