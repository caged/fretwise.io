/**
 * The full-screen progression page's state: what the pickers in its top bar
 * choose, how that maps to a practice session, and how it reads from and
 * writes to the URL so any setup can be shared as a link.
 *
 * Imports are relative (not `$lib`) because vitest does not load SvelteKit's
 * alias config.
 */
import { ROOTS } from "../../theory.js";
import { PRESETS } from "../progressions.js";
import { VOICING_STYLES } from "../voicings.js";
import { STAGES, STRUM_PATTERNS, ARPEGGIO_PATTERNS } from "../session.js";

export const PLAY_MODES = [
  { id: "routine", title: "Full routine" },
  { id: "strum", title: "Strum" },
  { id: "arpeggio", title: "Arpeggio" },
  { id: "mixed", title: "Strum + arpeggio" },
];

/** Passes of each stage when the whole routine plays. */
const ROUTINE_PASSES = 2;
/**
 * Passes before one technique on its own starts over: enough for every
 * voicing cycle to come round (triads move through four string sets,
 * inversions and mixed voicings through three).
 */
const SOLO_PASSES = 12;

export const MIN_BPM = 40;
export const MAX_BPM = 200;
export const DEFAULT_BPM = 80;

export const DEFAULTS = {
  key: "A",
  preset: "minor-rock",
  style: "open",
  play: "routine",
  strum: STRUM_PATTERNS[0].id,
  arpeggio: ARPEGGIO_PATTERNS[0].id,
  bpm: DEFAULT_BPM,
};

/** Query parameter for each field, kept short so links stay readable. */
const PARAMS = {
  key: "key",
  preset: "prog",
  style: "voicing",
  play: "play",
  strum: "strum",
  arpeggio: "arp",
  bpm: "bpm",
};

const ids = (list) => list.map((item) => item.id);
const CHOICES = {
  key: ROOTS,
  preset: ids(PRESETS),
  style: ids(VOICING_STYLES),
  play: ids(PLAY_MODES),
  strum: ids(STRUM_PATTERNS),
  arpeggio: ids(ARPEGGIO_PATTERNS),
};

export const clampBpm = (bpm) => Math.max(MIN_BPM, Math.min(MAX_BPM, Math.round(bpm)));

/** A random key and progression, everything else at its default. */
export function randomState(random = Math.random) {
  const pick = (list) => list[Math.floor(random() * list.length) % list.length];
  return { ...DEFAULTS, key: pick(ROOTS), preset: pick(PRESETS).id };
}

/** A new random key and progression, different from the current pair. */
export function reroll(state, random = Math.random) {
  for (let i = 0; i < 20; i++) {
    const next = randomState(random);
    if (next.key !== state.key || next.preset !== state.preset) return { ...state, key: next.key, preset: next.preset };
  }
  return state;
}

/**
 * The state a link describes, or null when it names no key and progression
 * (so the page should pick a random one). Unknown values fall back to defaults.
 *
 * @param {URLSearchParams} params
 */
export function fromParams(params) {
  if (!params.has(PARAMS.key) && !params.has(PARAMS.preset)) return null;
  const state = { ...DEFAULTS };
  for (const [field, list] of Object.entries(CHOICES)) {
    const value = params.get(PARAMS[field]);
    if (value !== null && list.includes(value)) state[field] = value;
  }
  const bpm = Number(params.get(PARAMS.bpm));
  if (params.has(PARAMS.bpm) && Number.isFinite(bpm) && bpm > 0) state.bpm = clampBpm(bpm);
  return state;
}

/**
 * The query string for a state. Key and progression always appear, so the
 * link is a permalink; the rest only when they differ from the defaults.
 */
export function toParams(state) {
  const params = new URLSearchParams();
  params.set(PARAMS.key, state.key);
  params.set(PARAMS.preset, state.preset);
  for (const field of ["style", "play", "strum", "arpeggio", "bpm"]) {
    if (state[field] !== DEFAULTS[field]) params.set(PARAMS[field], String(state[field]));
  }
  return params;
}

/**
 * Settings for buildSession (session.js). The routine plays each stage
 * twice; one technique plays on its own. Either way the page loops it.
 */
export function sessionSettings(state) {
  const stages = {};
  for (const stage of STAGES) {
    const on = state.play === "routine" || state.play === stage.id;
    const pattern = stage.id === "strum" ? state.strum : stage.id === "arpeggio" ? state.arpeggio : "alternate";
    stages[stage.id] = { on, pattern, passes: state.play === "routine" ? ROUTINE_PASSES : SOLO_PASSES };
  }
  return { key: state.key, preset: state.preset, style: state.style, stages };
}
