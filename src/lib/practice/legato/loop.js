/**
 * Plays a legato exercise on repeat, with the backing band and an optional
 * click, scheduled a little ahead on the audio clock (a Web Audio
 * look-ahead scheduler, like practice/transport.js, but timed in beats so a
 * bar can hold eighths, triplets, sixteenths or sextuplets).
 *
 * A tempo change waits for the next bar line, so the bar that's playing
 * never stretches halfway through.
 *
 * Bars are BEATS long unless a bar says otherwise (`length`, in beats), so
 * a lick can start on a pickup and end on a short bar. A page can pass its
 * own `events` (what a bar plays) and `countIn` (how many beats to count).
 *
 * The loop only knows an `audio` object with `time()`, `play()`, `click()`,
 * `stop()` and optionally `prepare()`, `band()` and `lead()` (the electric
 * lead that plays real slurs; without it notes go to `play()`), so tests can
 * drive it with a fake clock.
 */
import { BEATS, backingBar } from "./exercises.js";

const LOOKAHEAD = 0.12;
const INTERVAL = 25;
const LEAD_IN = 0.08;

/** How loud and how dark each way of sounding a note is. */
export const SOUND = {
  pick: { level: 1 },
  finger: { level: 0.85, tone: 3800 },
  hammer: { level: 0.62, tone: 2600 },
  pull: { level: 0.66, tone: 2900 },
};

/** Every event of a bar, sorted by beat: notes, clicks and the band. */
export function barEvents(bar, { click = false, backing = true, bpm = 80 } = {}) {
  const events = bar.notes.map((note) => ({ beat: note.beat, kind: "note", note }));
  if (click) for (let b = 0; b < BEATS; b++) events.push({ beat: b, kind: "click", accent: b === 0 });
  if (backing) backingBar(bar.chord, { bpm }).forEach((event) => events.push({ beat: event.beat, kind: "band", event }));
  return events.sort((a, b) => a.beat - b.beat);
}

/** The clicks of a count-in `beats` long. */
const countInEvents = (beats) => Array.from({ length: Math.ceil(beats) }, (_, b) => ({ beat: b, kind: "click", accent: b === 0 }));

/**
 * @param {Object} options
 * @param {Object} options.audio - The app's player (lib/player.js)
 * @param {(bar: Object, options: { click: boolean, backing: boolean, bpm: number, index: number, first: boolean }) => Object[]} [options.events]
 *   What a bar plays, as barEvents() returns it; `first` is true for the first bar after play()
 * @param {number|((bar: number) => number)} [options.countIn] - Beats of count-in before
 *   starting at a bar (BEATS by default): shorter when the bar is a pickup
 * @param {(event: { midi: number, at: number, note: Object }) => void} [options.onNote]
 * @param {(round: number) => boolean|void} [options.onRound] - Called as the
 *   bars come round to the start again (round 1, 2…), before the first bar
 *   of the new round is timed, so a tempo set here applies to it. Return
 *   false to finish instead.
 * @param {() => void} [options.onEnd] - When a finished run has sounded out
 * @param {() => number} [options.perfNow]
 * @param {(fn: () => void, ms: number) => any} [options.setTimer]
 * @param {(id: any) => void} [options.clearTimer]
 */
export function createLoop({
  audio,
  events: eventsFor = barEvents,
  countIn: countInOption = BEATS,
  onNote = () => {},
  onRound = () => {},
  onEnd = () => {},
  perfNow = () => performance.now(),
  setTimer = (fn, ms) => setInterval(fn, ms),
  clearTimer = (id) => clearInterval(id),
}) {
  let bars = [];
  let bpm = 60;
  let clickOn = false;
  let backingOn = true;
  let countIn = true;

  let timer = null;
  let playing = false;
  /** The bar being scheduled: -1 for the count-in. */
  let barIndex = 0;
  let barStart = 0;
  let barBpm = 60;
  let events = [];
  /** How long the bar being scheduled is, in beats. */
  let barLength = BEATS;
  /** Whether the bar being scheduled is the first one after play(). */
  let firstBar = false;
  let next = 0;
  /** Bar starts already scheduled, for the playhead: { when, bar, bpm }. */
  let starts = [];
  let round = 0;
  /** The bar play() starts on: 0, or where pause() left off. */
  let startBar = 0;
  /** When the last bar of a finished run ends, or null while it carries on. */
  let endAt = null;

  let bandRef = null;
  const band = () => (backingOn && audio.band ? (bandRef ??= audio.band()) : null);
  let leadRef = null;
  const lead = () => (audio.lead ? (leadRef ??= audio.lead()) : null);

  function prepare(index) {
    const bar = bars[index];
    if (!bar) return;
    const midi = [...new Set(bar.notes.map((n) => n.midi))];
    if (lead()) lead().prepare(midi);
    else audio.prepare?.(midi);
  }

  function enterBar(index, when) {
    barIndex = index;
    barStart = when;
    barBpm = bpm;
    next = 0;
    const countInBeats = typeof countInOption === "function" ? countInOption(startBar) : countInOption;
    barLength = index < 0 ? countInBeats : (bars[index].length ?? BEATS);
    events =
      index < 0
        ? countInEvents(countInBeats)
        : eventsFor(bars[index], { click: clickOn, backing: backingOn, bpm: barBpm, index, first: firstBar });
    firstBar = index < 0;
    starts.push({ when, bar: index, bpm: barBpm, length: barLength });
    prepare(index < 0 ? startBar : (index + 1) % bars.length);
  }

  function schedule(event, when) {
    const beatSeconds = 60 / barBpm;
    if (event.kind === "click") {
      audio.click({ when, accent: event.accent });
    } else if (event.kind === "band") {
      band()?.play(event.event, when, beatSeconds);
    } else {
      const { note } = event;
      if (lead()) {
        lead().play(note.bendBeats ? { ...note, bendTime: note.bendBeats * beatSeconds } : note, when);
      } else {
        const sound = SOUND[note.how] ?? SOUND.pick;
        audio.play([note.midi], 0, { when, damp: "all", strings: [note.string], level: sound.level, tone: sound.tone });
      }
      onNote({ midi: note.midi, note, at: perfNow() + (when - audio.time()) * 1000 });
    }
  }

  function tick() {
    if (!playing) return;
    if (endAt !== null) {
      if (audio.time() >= endAt) {
        halt();
        starts = [];
        onEnd();
      }
      return;
    }
    const horizon = audio.time() + LOOKAHEAD;
    for (;;) {
      const beatSeconds = 60 / barBpm;
      if (next >= events.length) {
        const end = barStart + barLength * beatSeconds;
        if (end >= horizon) break;
        const following = barIndex < 0 ? startBar : (barIndex + 1) % bars.length;
        if (following === 0 && barIndex >= 0 && onRound(++round) === false) {
          endAt = end;
          break;
        }
        enterBar(following, end);
        continue;
      }
      const when = barStart + events[next].beat * beatSeconds;
      if (when >= horizon) break;
      schedule(events[next], when);
      next++;
    }
    const now = audio.time();
    const current = starts.findLastIndex((s) => s.when <= now);
    if (current > 0) starts = starts.slice(current);
  }

  function halt() {
    playing = false;
    if (timer !== null) clearTimer(timer);
    timer = null;
    audio.stop();
    bandRef?.stop();
    leadRef?.stop();
  }

  /** Start at `bar` (where pause() left off, unless told), after the count-in if it's on. */
  function play(bar = startBar) {
    halt();
    if (!bars.length) return;
    startBar = Math.max(0, Math.min(bar, bars.length - 1));
    starts = [];
    round = 0;
    endAt = null;
    prepare(startBar);
    firstBar = true;
    enterBar(countIn ? -1 : startBar, audio.time() + LEAD_IN);
    playing = true;
    tick();
    timer = setTimer(tick, INTERVAL);
  }

  /** Stop where we are; play() picks up at the start of this bar. */
  function pause() {
    const at = position();
    halt();
    starts = [];
    if (at && !at.countIn) startBar = at.bar;
  }

  /** Stop and go back to the first bar. */
  function stop() {
    halt();
    starts = [];
    startBar = 0;
  }

  /**
   * Where the music is: the bar, the beat within it (fractional) and
   * whether it is the count-in. Null before the first beat sounds.
   */
  function position() {
    if (!playing) return null;
    const now = audio.time();
    const start = starts.findLast((s) => s.when <= now);
    if (!start) return null;
    const beat = Math.min(start.length - 1e-6, ((now - start.when) * start.bpm) / 60);
    return { bar: Math.max(0, start.bar), beat, countIn: start.bar < 0, bpm: start.bpm };
  }

  return {
    play,
    pause,
    stop,
    tick,
    position,
    get playing() {
      return playing;
    },
    setBars(value) {
      const restart = playing;
      bars = value;
      startBar = 0;
      if (restart) play();
    },
    setTempo(value) {
      bpm = value;
    },
    setClick(value) {
      clickOn = value;
    },
    setBacking(value) {
      if (backingOn && !value) bandRef?.stop();
      backingOn = value;
    },
    setCountIn(value) {
      countIn = value;
    },
  };
}
