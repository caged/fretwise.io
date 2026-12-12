/**
 * Builds a practice session: every bar the Practice page plays, in order,
 * with its chord, voicing and the notes struck on each eighth-note slot.
 * The tab, the chord cards and the transport all read from this one list.
 */
import { progressionBars, presetById } from "./progressions.js";
import { voicePass, styleForPass } from "./voicings.js";

/** Eighth notes in a bar of 4/4. */
export const SLOTS = 8;
export const BEATS = 4;

export const STRUM_PATTERNS = [
  { id: "d-du-udu", title: "D · DU · UDU", slots: ["D", null, "D", "U", null, "U", "D", "U"] },
  { id: "quarters", title: "Quarter notes", slots: ["D", null, "D", null, "D", null, "D", null] },
  { id: "d-d-du-d", title: "D · D · DU · D", slots: ["D", null, "D", null, "D", "U", "D", null] },
];

export const ARPEGGIO_PATTERNS = [
  { id: "updown", title: "Bass, up and back down (8ths)", short: "Bass, up and down" },
  { id: "up", title: "Up only (8ths)", short: "Up only" },
  { id: "travis", title: "Travis picking", short: "Travis picking" },
];

export const MIXED_PATTERNS = [
  { id: "alternate", title: "Alternate bars" },
  { id: "random", title: "Random bars" },
];

export const STAGES = [
  { id: "strum", title: "Strum", blurb: "Every string at once, in a strum pattern." },
  { id: "arpeggio", title: "Arpeggio", blurb: "One string at a time, bass note first." },
  { id: "mixed", title: "Mixed", blurb: "Strum and arpeggio swap from bar to bar." },
];

export function defaultSettings() {
  return {
    key: "A",
    preset: "minor-rock",
    style: "open",
    stages: {
      strum: { on: true, pattern: STRUM_PATTERNS[0].id, passes: 2 },
      arpeggio: { on: true, pattern: ARPEGGIO_PATTERNS[0].id, passes: 2 },
      mixed: { on: true, pattern: MIXED_PATTERNS[0].id, passes: 2 },
    },
  };
}

const byId = (list, id) => list.find((item) => item.id === id) ?? list[0];

/** Strings an upstroke catches: the top three, or all of a three-note voicing. */
const UPSTROKE_STRINGS = 3;

/**
 * The strokes of one strummed bar.
 *
 * @returns {{ slot: number, kind: "strum", dir: "down"|"up", notes: Object[] }[]}
 */
export function strumEvents(voicing, patternId) {
  const pattern = byId(STRUM_PATTERNS, patternId);
  const down = voicing.notes;
  const up = down.slice(-UPSTROKE_STRINGS).reverse();
  return pattern.slots
    .map((stroke, slot) =>
      stroke ? { slot, kind: "strum", dir: stroke === "D" ? "down" : "up", notes: stroke === "D" ? down : up } : null,
    )
    .filter(Boolean);
}

/** Note indexes, into a voicing's notes, for the eight picks of a bar. */
export function arpeggioOrder(count, patternId) {
  if (count < 2) return Array(SLOTS).fill(0);
  const top = count - 1;
  if (patternId === "travis") {
    const alt = Math.min(1, top);
    const mid = Math.max(alt, top - 1);
    return [0, top, alt, mid, 0, top, alt, mid];
  }
  // Strings above the bass: at most the top four, so runs stay in one hand position.
  const upper = [];
  for (let i = Math.max(1, count - 4); i < count; i++) upper.push(i);
  let cycle;
  if (patternId === "up") {
    cycle = upper;
  } else {
    // up and back down without repeating the turnaround notes
    cycle = upper.length > 1 ? [...upper, ...upper.slice(1, -1).reverse()] : upper;
  }
  const order = [0];
  for (let i = 0; order.length < SLOTS; i++) order.push(cycle[i % cycle.length]);
  return order;
}

/** The picks of one arpeggiated bar, one note per eighth. */
export function arpeggioEvents(voicing, patternId) {
  return arpeggioOrder(voicing.notes.length, patternId).map((i, slot) => ({
    slot,
    kind: "pick",
    dir: null,
    notes: [voicing.notes[i]],
  }));
}

/** A repeatable coin flip per bar, so "random bars" draws the same tab each time. */
function coin(seed) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x) < 0.5;
}

/**
 * Every bar of a session.
 *
 * @param {ReturnType<typeof defaultSettings>} settings
 * @returns {{ bars: Object[], lines: Object[], progression: string[] }}
 */
export function buildSession(settings) {
  const preset = presetById(settings.preset);
  const progression = progressionBars(settings.key, preset);
  const strum = settings.stages.strum;
  const arpeggio = settings.stages.arpeggio;
  const bars = [];
  const lines = [];
  let pass = 0;

  for (const stage of STAGES) {
    const config = settings.stages[stage.id];
    if (!config?.on) continue;
    for (let stagePass = 0; stagePass < config.passes; stagePass++, pass++) {
      const voicings = voicePass(progression, settings.style, pass);
      const passBars = progression.map((chord, i) => {
        let technique = stage.id === "arpeggio" ? "arpeggio" : "strum";
        if (stage.id === "mixed") {
          const strumFirst = config.pattern === "random" ? coin(bars.length + i) : i % 2 === 0;
          technique = strumFirst ? "strum" : "arpeggio";
        }
        const voicing = voicings[i];
        return {
          index: bars.length + i,
          chord,
          stage: stage.id,
          stagePass,
          stagePasses: config.passes,
          pass,
          barInPass: i,
          technique,
          voicing,
          concreteStyle: styleForPass(settings.style, pass),
          events:
            technique === "strum" ? strumEvents(voicing, strum.pattern) : arpeggioEvents(voicing, arpeggio.pattern),
        };
      });
      for (let i = 0; i < passBars.length; i += 4) {
        lines.push({
          stage: stage.id,
          stagePass,
          stagePasses: config.passes,
          part: i / 4,
          parts: Math.ceil(passBars.length / 4),
          bars: passBars.slice(i, i + 4),
        });
      }
      bars.push(...passBars);
    }
  }
  return { bars, lines, progression };
}

/** "1:12" for a number of seconds. */
export function clock(seconds) {
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Seconds a number of bars lasts at a tempo. */
export function barsDuration(barCount, bpm) {
  return (barCount * BEATS * 60) / bpm;
}
