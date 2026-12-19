/**
 * Licks: short phrases written out as tab, with their bends, slides and
 * grace notes, that move to any key. Each lick is written once, at the
 * frets it was taught in (`key`), and `buildLick` slides the whole shape up
 * or down the neck to the key you pick, keeping every fret on the neck.
 *
 * Times are in beats. A slow blues is in 12/8, so a beat is a dotted
 * quarter: an eighth is 1/3 of a beat and a sixteenth 1/6.
 */
import { Note } from "tonal";
import { OPEN_STRINGS, backingBar, chordVoicing } from "../legato/exercises.js";

export const BEATS = 4;
/** A grace note's length: it sounds on the beat and the note it leads to follows this soon after. */
export const GRACE = 1 / 9;
/** The highest fret a moved lick may reach. */
export const TOP_FRET = 22;

const [LOW_E, A, D, G, B, HIGH_E] = [0, 1, 2, 3, 4, 5];

/** One note: when it starts (beats into the bar), string (0 = low E), fret, and how it's played. */
const n = (beat, string, fret, more = {}) => ({ beat, string, fret, ...more });
/** Several notes struck together. */
const chord = (beat, frets, more = {}) => frets.map(([string, fret]) => n(beat, string, fret, more));

const E8 = 1 / 3;
const S16 = 1 / 6;

export const LICKS = [
  {
    id: "slow-blues-intro",
    title: "Slow blues intro",
    blurb: "A pickup, then I, IV, I and a double stop sliding into the V. 12/8.",
    key: "C",
    bpm: 45,
    feel: "slow-blues",
    meter: "12/8",
    bars: [
      // Pickup: the last four eighths of a bar of the V.
      {
        pickup: true,
        offset: 8 / 3,
        length: 4 / 3,
        degree: 5,
        notes: [n(0, D, 10), n(E8, G, 8, { grace: true }), n(E8 + GRACE, G, 9, { how: "hammer" }), n(2 * E8, B, 8), n(3 * E8, B, 10)],
      },
      {
        degree: 1,
        notes: [
          n(0, HIGH_E, 8),
          n(S16, B, 11, { grace: true }),
          n(S16 + GRACE, B, 13, { how: "slide" }),
          ...chord(5 * E8, [[D, 8], [G, 7], [B, 8]], { grace: true }),
          ...chord(5 * E8 + GRACE, [[D, 10], [G, 9], [B, 10]], { how: "slide" }),
          ...chord(6 * E8, [[D, 8], [G, 7], [B, 8]]),
          n(11 * E8, G, 14),
          n(11 * E8 + S16, B, 13),
        ],
      },
      {
        degree: 4,
        notes: [
          n(0, B, 16, { bend: 2, bendBeats: 0.4 }),
          n(5 * E8, HIGH_E, 13),
          n(5 * E8 + S16, HIGH_E, 15),
          n(6 * E8, HIGH_E, 11, { bend: 1, bendBeats: 0.2 }),
          n(7 * E8, B, 13),
          n(9 * E8, B, 10, { bend: 1, bendBeats: 0.12 }),
          n(10.5 * E8, B, 10, { how: "release" }),
          n(11 * E8, B, 8),
          n(11 * E8 + S16, G, 10),
        ],
      },
      {
        degree: 1,
        notes: [
          n(0, G, 8, { grace: true }),
          n(GRACE, G, 9, { how: "slide" }),
          n(E8, D, 10),
          n(E8 + S16, D, 8),
          n(5 * E8, D, 8, { grace: true }),
          n(5 * E8 + GRACE, D, 10, { how: "slide" }),
          n(6 * E8, B, 10),
          n(6 * E8, D, 10, { tie: true }),
        ],
      },
      // Both notes slide down a whole step into the V, and ring until the pickup comes round again.
      { degree: 5, length: 8 / 3, notes: [n(0, B, 8, { how: "slide", glide: 0.12 }), n(0, D, 8, { how: "slide", glide: 0.12 })] },
    ],
  },
];

/** Sixteenths in a bar of 4/4, for writing a bar a note per sixteenth. */
const sixteenths = (...notes) => notes.map(([string, fret, how], i) => n(i / 4, string, fret, how ? { how } : {}));

LICKS.push({
  id: "open-strings",
  title: "Open-string A7 lick",
  blurb: "Slides and pull-offs against the open A, then down to the open low E. In A the zeros are open strings; in other keys your first finger holds them.",
  key: "A",
  bpm: 60,
  feel: "straight",
  meter: "4/4",
  bars: [
    {
      degree: 1,
      notes: sixteenths(
        [LOW_E, 4], [LOW_E, 5, "slide"], [A, 0],
        [LOW_E, 4], [LOW_E, 5, "slide"], [A, 0],
        [LOW_E, 4], [LOW_E, 5, "slide"], [A, 0],
        [LOW_E, 4], [LOW_E, 5, "slide"], [A, 0],
        [A, 5], [A, 0, "pull"], [A, 3], [A, 4, "slide"],
      ),
    },
    {
      degree: 1,
      notes: [
        ...sixteenths(
          [A, 0, "pull"], [A, 6], [A, 7, "slide"], [A, 0, "pull"],
          [A, 6], [A, 0, "pull"], [A, 5], [A, 0, "pull"],
          [A, 3], [A, 4, "slide"], [B, 2], [A, 4],
          [B, 0], [D, 2], [D, 1, "pull"], [A, 3],
        ),
        n(10 / 4, G, 2),
        n(12 / 4, G, 0),
      ],
    },
    {
      degree: 1,
      length: 3,
      meter: "3/4",
      notes: [
        ...sixteenths([D, 0], [A, 3], [A, 4, "slide"], [D, 0], [A, 3], [A, 2, "pull"], [A, 0, "pull"], [LOW_E, 3]),
        n(2, LOW_E, 5, { how: "slide" }),
        n(2.5, LOW_E, 0),
      ],
    },
    { degree: 1, meter: "4/4", notes: chord(0, [[A, 0], [D, 2], [G, 2]]) },
  ],
});

export const lickById = (id) => LICKS.find((l) => l.id === id) ?? LICKS[0];

/** Every fret the lick uses. */
const fretsOf = (lick) => lick.bars.flatMap((bar) => bar.notes.map((note) => note.fret));

/**
 * How many frets to move a lick to put it in `tonic`: the nearest move up
 * or down that keeps it between the 1st fret and TOP_FRET (lower when both
 * are as near).
 *
 * @example shiftFor(lickById("slow-blues-intro"), "G") // -5: frets 2–11
 */
export function shiftFor(lick, tonic) {
  const up = (((Note.chroma(tonic) - Note.chroma(lick.key)) % 12) + 12) % 12;
  const frets = fretsOf(lick);
  const low = Math.min(...frets);
  const high = Math.max(...frets);
  const fits = (shift) => low + shift >= 1 && high + shift <= TOP_FRET;
  const options = [up - 12, up].filter(fits).sort((a, b) => Math.abs(a) - Math.abs(b) || a - b);
  return options[0] ?? up;
}

/** The dominant seventh on a degree (1, 4 or 5) of a key. */
export function degreeChord(tonic, degree) {
  const interval = { 1: "1P", 4: "4P", 5: "5P" }[degree] ?? "1P";
  return `${Note.simplify(Note.transpose(tonic, interval))}7`;
}

/**
 * A lick laid out in a key, ready to play and draw: each bar with its
 * chord, length and the notes with frets, pitches and how long each lasts
 * (`dur`, to the next note or the end of the bar). A picked note lists the
 * strings that keep ringing under it (`keep`): the rest of its chord and
 * any note tied over.
 *
 * @param {Object} options
 * @param {string} [options.lick] - Lick id
 * @param {string} [options.tonic] - Key, "C", "F#", "Bb"…
 */
export function buildLick({ lick: id, tonic } = {}) {
  const lick = lickById(id);
  const key = tonic ?? lick.key;
  const shift = shiftFor(lick, key);

  const bars = lick.bars.map((bar, index) => {
    const length = bar.length ?? BEATS;
    const notes = bar.notes
      .map((note) => {
        const fret = note.fret + shift;
        return { ...note, fret, midi: OPEN_STRINGS[note.string] + fret, how: note.how ?? (note.tie ? "tie" : "pick") };
      })
      .sort((a, b) => a.beat - b.beat || b.string - a.string);
    notes.forEach((note) => {
      const later = notes.filter((other) => other.beat > note.beat + 1e-6).map((other) => other.beat);
      note.dur = (later.length ? Math.min(...later) : length) - note.beat;
      note.keep = notes.filter((other) => other !== note && Math.abs(other.beat - note.beat) < 1e-6).map((other) => other.string);
      note.bar = index;
    });
    const meter = bar.meter ?? lick.meter;
    const previous = lick.bars[index - 1];
    return {
      index,
      length,
      offset: bar.offset ?? 0,
      pickup: Boolean(bar.pickup),
      chord: degreeChord(key, bar.degree),
      feel: lick.feel,
      meter,
      // The time signature shows at the start and wherever it changes.
      showMeter: index === 0 || meter !== (previous?.meter ?? lick.meter),
      notes,
    };
  });

  const frets = bars.flatMap((bar) => bar.notes.map((note) => note.fret));
  return { lick, tonic: key, shift, bars, low: Math.min(...frets), high: Math.max(...frets) };
}

/** How many beats to count in before starting at `bar`: up to the pickup's first note, or a whole bar. */
export function countInFor(bars, bar = 0) {
  const start = bars[bar];
  return start?.pickup ? start.offset : BEATS;
}

/**
 * The backing for a stretch of a slow blues bar, from `from` to `to`
 * beats: the band's 12/8 groove with the chord held on the pad, the bass
 * walking up the chord (root, third, fifth, sixth) with a triplet bump on
 * the last eighth of each beat, a hi-hat on every eighth, kick on 1 and 3
 * and snare on 2 and 4. Event beats are counted from `from`.
 *
 * @returns {{ beat: number, part: "kick"|"snare"|"hat"|"bass"|"pad", midi?: number|number[], dur?: number, accent?: boolean }[]}
 */
export function slowBluesBacking(chordName, from = 0, to = BEATS) {
  const { bass, pad } = chordVoicing(chordName);
  const walk = [0, 4, 7, 9].map((step) => bass + step);
  const events = [{ beat: from, part: "pad", midi: pad, dur: to - from }];
  for (let eighth = 0; eighth < BEATS * 3; eighth++) {
    const beat = eighth / 3;
    const whole = Math.floor(eighth / 3);
    const place = eighth % 3;
    events.push({ beat, part: "hat", accent: place === 0 });
    if (place === 0) events.push({ beat, part: "bass", midi: walk[whole], dur: 0.55 });
    if (place === 2) events.push({ beat, part: "bass", midi: walk[whole], dur: 0.25 });
    if (place === 0 && whole % 2 === 0) events.push({ beat, part: "kick" });
    if (place === 0 && whole % 2 === 1) events.push({ beat, part: "snare" });
  }
  return events
    .filter((event) => event.beat >= from - 1e-6 && event.beat < to - 1e-6)
    .map((event) => ({ ...event, beat: event.beat - from }))
    .sort((a, b) => a.beat - b.beat);
}

/**
 * Every event of a lick bar for the practice loop (legato/loop.js), sorted
 * by beat: the notes (a tie plays nothing), clicks on the bar's beats and
 * the band, in the lick's feel (a 12/8 slow blues or a straight 4/4). The band waits for the first full bar, so a pickup played
 * straight after the count-in is just the guitar.
 */
/**
 * The backing for a stretch of a straight 4/4 bar, from `from` to `to`
 * beats: the legato page's rock beat (exercises.js), with the chord held
 * for just the stretch.
 */
export function straightBacking(chordName, from = 0, to = BEATS, { bpm = 80 } = {}) {
  return backingBar(chordName, { bpm })
    .filter((event) => event.beat >= from - 1e-6 && event.beat < to - 1e-6)
    .map((event) => ({ ...event, beat: event.beat - from, ...(event.part === "pad" ? { dur: to - from } : {}) }));
}

export function lickBarEvents(bar, { click = false, backing = true, first = false, bpm = 80 } = {}) {
  const events = bar.notes.filter((note) => !note.tie).map((note) => ({ beat: note.beat, kind: "note", note }));
  const from = bar.offset;
  const to = bar.offset + bar.length;
  if (click) {
    for (let b = Math.max(0, Math.ceil(from - 1e-6)); b < to - 1e-6; b++) events.push({ beat: b - from, kind: "click", accent: b === 0 });
  }
  if (backing && !(first && bar.pickup)) {
    const band = bar.feel === "straight" ? straightBacking(bar.chord, from, to, { bpm }) : slowBluesBacking(bar.chord, from, to);
    band.forEach((event) => events.push({ beat: event.beat, kind: "band", event }));
  }
  return events.sort((a, b) => a.beat - b.beat);
}
