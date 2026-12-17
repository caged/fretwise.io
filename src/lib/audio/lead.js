import { renderPluck } from "./pluck.js";

/**
 * An electric lead guitar for legato and licks: a bare plucked string (pluck.js, no
 * acoustic body) through an overdriven amp, a speaker cabinet, a little
 * slapback delay and the room.
 *
 * Each string holds one ringing voice. A picked (or finger-plucked) note
 * starts a new voice and mutes the others, as a lead player's hands do. A
 * hammer-on or pull-off does not pluck again: it changes the pitch of the
 * voice that is already ringing on that string (its playback rate), so the
 * note carries on from the same vibration, the way a fretting finger does.
 * Slides, bends and releases work the same way, gliding the rate instead
 * of jumping it, and the notes of a chord ring together.
 * A hammer-on adds the soft knock of the finger landing on the fret; a
 * pull-off adds a quiet, dark flick, because pulling off does pluck the
 * string a little. A compressor before the overdrive holds the level up as
 * the string decays, which is most of what makes legato on an electric
 * sound smooth.
 */

const RENDER_RATE = 22050;
const CACHE_SIZE = 64;
/** The bare string: long sustain, slow high-frequency decay, picked near the bridge. */
const STRING = { body: false, sustain: 14, brightDecay: 1.6, maxSeconds: 7, pickPosition: 0.12 };

/** Soft-clipping curve for the overdrive, a touch asymmetric like a tube stage. */
function driveCurve(samples = 2048) {
  const curve = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    const x = (i / (samples - 1)) * 2 - 1;
    const y = x >= 0 ? Math.tanh(x * 1.0) : Math.tanh(x * 1.15) / 1.08;
    curve[i] = y;
  }
  return curve;
}

/**
 * Semitones as a playback-rate ratio: the same string, shortened by a fret.
 *
 * @example rateFor(57, 55) // ≈ 1.122, two frets up from G
 */
export function rateFor(midi, baseMidi) {
  return Math.pow(2, (midi - baseMidi) / 12);
}

/**
 * @param {{ ctx: AudioContext, master: AudioNode, room: AudioNode }} output - From guitar.output()
 * @param {Object} [options]
 * @param {number} [options.volume=0.5]
 */
export function createLead({ ctx, master, room }, { volume = 0.5 } = {}) {
  const cache = new Map();

  // ---- amp: tighten, drive, clip, then a speaker cabinet ----
  const input = ctx.createGain();
  const tighten = ctx.createBiquadFilter();
  tighten.type = "highpass";
  tighten.frequency.value = 120;
  // A compressor in front of the drive is the pedal-and-preamp sustain: the
  // string decays, but what reaches the clipper stays nearly level.
  const squeeze = ctx.createDynamicsCompressor();
  squeeze.threshold.value = -42;
  squeeze.knee.value = 6;
  squeeze.ratio.value = 12;
  squeeze.attack.value = 0.002;
  squeeze.release.value = 0.12;
  const drive = ctx.createGain();
  drive.gain.value = 28;
  const shaper = ctx.createWaveShaper();
  shaper.curve = driveCurve();
  shaper.oversample = "4x";
  const level = ctx.createGain();
  level.gain.value = 0.3;

  const cab = [
    ["highpass", 85, 0.7, 0],
    ["peaking", 900, 0.8, 2],
    ["peaking", 2400, 1.2, 3],
    ["lowpass", 4600, 0.9, 0],
    ["lowpass", 7000, 0.7, 0],
  ].map(([type, frequency, Q, gain]) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = Q;
    f.gain.value = gain;
    return f;
  });

  const out = ctx.createGain();
  out.gain.value = volume;

  input.connect(tighten).connect(squeeze).connect(drive).connect(shaper).connect(level);
  cab.reduce((node, f) => node.connect(f), level).connect(out);
  out.connect(master);

  // A short slapback delay and a send to the room, for a lead that sits in the mix.
  const delay = ctx.createDelay(1);
  delay.delayTime.value = 0.32;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.25;
  const delayTone = ctx.createBiquadFilter();
  delayTone.type = "lowpass";
  delayTone.frequency.value = 2400;
  const wet = ctx.createGain();
  wet.gain.value = 0.16;
  out.connect(delay).connect(delayTone).connect(feedback).connect(delay);
  delayTone.connect(wet).connect(master);
  const roomSend = ctx.createGain();
  roomSend.gain.value = 0.35;
  out.connect(roomSend).connect(room);

  const noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.05), ctx.sampleRate);
  const noiseData = noise.getChannelData(0);
  for (let i = 0; i < noiseData.length; i++) noiseData[i] = Math.random() * 2 - 1;

  /** string → { source, gain, base, layers } */
  const voices = new Map();
  /** Every source still sounding or scheduled, so stop() can reach it. */
  let all = new Set();

  function bufferFor(midi) {
    let buffer = cache.get(midi);
    if (buffer) {
      cache.delete(midi);
    } else {
      const samples = renderPluck({ midi, sampleRate: RENDER_RATE, velocity: 0.9, ...STRING });
      buffer = ctx.createBuffer(1, samples.length, RENDER_RATE);
      buffer.copyToChannel(samples, 0);
      if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value);
    }
    cache.set(midi, buffer);
    return buffer;
  }

  function damp(node, when, tc = 0.012) {
    node.gain.gain.cancelScheduledValues(when);
    node.gain.gain.setTargetAtTime(0, when, tc);
    try {
      node.source.stop(when + tc * 10);
    } catch {
      // already stopped
    }
  }

  function startSource(midi, when, gainValue, tone) {
    const source = ctx.createBufferSource();
    source.buffer = bufferFor(midi);
    const gain = ctx.createGain();
    gain.gain.value = gainValue;
    let head = source;
    if (tone) {
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = tone;
      head = source.connect(filter);
    }
    head.connect(gain).connect(input);
    source.start(when);
    const node = { source, gain };
    all.add(node);
    source.onended = () => all.delete(node);
    return node;
  }

  /** The knock of a fingertip landing on a fret. */
  function tap(when) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 1800;
    band.Q.value = 1.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(0.05, when + 0.0015);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.02);
    src.connect(band).connect(gain).connect(input);
    src.start(when);
    src.stop(when + 0.04);
  }

  /** Moves a ringing voice to a new pitch: at once, or gliding over `glide` seconds. */
  function retune(voice, midi, t, glide = 0) {
    const rate = rateFor(midi, voice.base);
    const param = voice.source.playbackRate;
    voice.used += (t - voice.since) * voice.rate;
    voice.since = t;
    param.cancelScheduledValues(t);
    param.setValueAtTime(voice.rate, t);
    if (glide > 0) param.linearRampToValueAtTime(rate, t + glide);
    else param.setValueAtTime(rate, t);
    voice.rate = rate;
  }

  /** Bends a voice up by `semitones`, reaching the top after `seconds`. */
  function bend(voice, midi, semitones, t, seconds) {
    const top = rateFor(midi + semitones, voice.base);
    const param = voice.source.playbackRate;
    // The finger takes a moment to push: the bend starts just after the attack.
    const from = t + Math.min(0.04, seconds / 4);
    param.setValueAtTime(voice.rate, from);
    param.linearRampToValueAtTime(top, from + seconds);
    voice.used += (from - voice.since) * voice.rate;
    voice.since = from;
    voice.rate = top;
  }

  /**
   * Plays one note of a line.
   *
   * `how` is how the note sounds: picked, plucked with a finger, hammered on,
   * pulled off, slid into from the note ringing on its string, or a bend
   * released back down. `bend` (semitones) bends it up after the attack,
   * over `bendTime` seconds. A picked note mutes the other strings unless
   * they are listed in `keep` (the other notes of a chord, or one held
   * under it); a `tie` only carries the note on and plays nothing.
   *
   * @param {{ midi: number, string: number, how?: "pick"|"finger"|"hammer"|"pull"|"slide"|"release",
   *   bend?: number, bendTime?: number, glide?: number, keep?: number[], tie?: boolean }} note
   * @param {number} [when] - AudioContext time
   */
  function play(note, when) {
    if (note.tie) return;
    const t = Math.max(when ?? ctx.currentTime, ctx.currentTime);
    const how = note.how ?? "pick";
    const voice = voices.get(note.string);

    if (how !== "pick" && how !== "finger" && voice && alive(voice, t)) {
      if (how === "slide" || how === "release") {
        // The finger travels along the string (or lets the bend down): a glide, no new attack.
        retune(voice, note.midi, t, note.glide ?? (how === "slide" ? 0.06 : 0.1));
      } else {
        // Same vibration, new length of string.
        retune(voice, note.midi, t);
        voice.layers.forEach((layer) => damp(layer, t, 0.02));
        voice.layers = [];
        if (how === "hammer") {
          tap(t);
        } else {
          // Pulling off flicks the string: a little fresh, dark energy at the new pitch.
          voice.layers.push(startSource(note.midi, t, 0.28, 2200));
        }
      }
      if (note.bend) bend(voice, note.midi, note.bend, t, note.bendTime ?? 0.2);
      return;
    }

    // A new pick (or a slur with nothing ringing to slur from) mutes everything
    // else, but the rest of a chord, and a note held under it, ring on.
    const keep = new Set(note.keep ?? []);
    voices.forEach((v, string) => {
      if (keep.has(string)) return;
      damp(v, t);
      v.layers.forEach((layer) => damp(layer, t));
      voices.delete(string);
    });
    if (voice && keep.has(note.string)) {
      damp(voice, t);
      voices.delete(note.string);
    }
    const gain = how === "pick" ? 1 : how === "finger" ? 0.9 : 0.7;
    const tone = how === "pick" ? null : how === "finger" ? 4200 : 2600;
    const node = startSource(note.midi, t, gain, tone);
    const fresh = {
      ...node,
      base: note.midi,
      layers: [],
      // How much of the buffer has played (in buffer seconds) by `since`, at `rate`.
      used: 0,
      since: t,
      rate: 1,
    };
    voices.set(note.string, fresh);
    if (note.bend) bend(fresh, note.midi, note.bend, t, note.bendTime ?? 0.2);
  }

  /**
   * Whether a voice still has string left to slur on at `when`: a higher
   * fret plays its buffer faster, so a long run of slurs can reach the end.
   * Near the end, the next slur starts a fresh (soft, dark) note instead.
   */
  function alive(voice, when) {
    const used = voice.used + (when - voice.since) * voice.rate;
    return used < voice.source.buffer.duration - 0.6;
  }

  /** Renders notes ahead of time so a later `play` doesn't wait on synthesis. */
  function prepare(midi) {
    midi.forEach((m) => {
      if (Number.isFinite(m) && !cache.has(m)) bufferFor(m);
    });
  }

  function stop() {
    const now = ctx.currentTime;
    all.forEach((node) => damp(node, now, 0.02));
    all = new Set();
    voices.clear();
  }

  function setVolume(value) {
    out.gain.setTargetAtTime(value, ctx.currentTime, 0.02);
  }

  return { play, prepare, stop, volume: setVolume };
}
