/**
 * A small synthesised backing band (drums, bass and a pad) that plays on the
 * guitar's audio context, so it shares the guitar's clock and every hit can
 * be scheduled ahead with the same `when` times.
 *
 * Nothing here loads samples: the kick is a falling sine, the snare and
 * hi-hat are filtered noise, the bass a filtered sawtooth and the pad a pair
 * of detuned sawtooths per note under a low-pass.
 */

const midiToHz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

/**
 * @param {{ ctx: AudioContext, master: AudioNode, room: AudioNode }} output - From guitar.output()
 * @param {Object} [options]
 * @param {number} [options.volume=0.3]
 */
export function createBand({ ctx, master, room }, { volume = 0.3 } = {}) {
  const bus = ctx.createGain();
  bus.gain.value = volume;
  bus.connect(master);
  // The pad sits a little back, in the guitar's room. The room send follows
  // the band's volume too, so turning the band down turns all of it down.
  const ROOM_SEND = 2;
  const padBus = ctx.createGain();
  padBus.gain.value = 0.35;
  const roomSend = ctx.createGain();
  roomSend.gain.value = volume * ROOM_SEND;
  padBus.connect(roomSend).connect(room);
  padBus.connect(bus);

  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  /** Everything scheduled and not yet finished, so `stop()` can silence it. */
  let voices = new Set();

  function track(source, gain) {
    const voice = { source, gain };
    voices.add(voice);
    source.onended = () => voices.delete(voice);
    return voice;
  }

  const at = (when) => Math.max(when ?? ctx.currentTime, ctx.currentTime);

  function kick(when) {
    const t = at(when);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.setValueAtTime(130, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.9, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    osc.connect(gain).connect(bus);
    osc.start(t);
    osc.stop(t + 0.4);
    track(osc, gain);
  }

  function noiseHit(t, { type, freq, q = 0.7, level, decay }) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(level, t + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    src.connect(filter).connect(gain).connect(bus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + decay + 0.05);
    track(src, gain);
  }

  function snare(when) {
    const t = at(when);
    noiseHit(t, { type: "bandpass", freq: 1800, q: 0.6, level: 0.55, decay: 0.2 });
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(160, t + 0.08);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.35, t + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    osc.connect(gain).connect(bus);
    osc.start(t);
    osc.stop(t + 0.15);
    track(osc, gain);
  }

  function hat(when, accent = false) {
    noiseHit(at(when), { type: "highpass", freq: 7500, level: accent ? 0.16 : 0.09, decay: 0.05 });
  }

  function bass(midi, when, seconds) {
    const t = at(when);
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = midiToHz(midi);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 2;
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.exponentialRampToValueAtTime(260, t + 0.12);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.42, t + 0.006);
    gain.gain.setTargetAtTime(0.25, t + 0.02, 0.08);
    gain.gain.setTargetAtTime(0.0001, t + seconds, 0.03);
    osc.connect(filter).connect(gain).connect(bus);
    osc.start(t);
    osc.stop(t + seconds + 0.2);
    track(osc, gain);
  }

  function pad(notes, when, seconds) {
    const t = at(when);
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1100;
    filter.Q.value = 0.3;
    const level = 0.07 / Math.max(1, notes.length / 3);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(level, t + 0.25);
    gain.gain.setTargetAtTime(0.0001, t + seconds - 0.08, 0.08);
    filter.connect(gain).connect(padBus);
    notes.forEach((midi) => {
      [-6, 6].forEach((cents) => {
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.value = midiToHz(midi);
        osc.detune.value = cents;
        osc.connect(filter);
        osc.start(t);
        osc.stop(t + seconds + 0.6);
        track(osc, gain);
      });
    });
  }

  /**
   * Plays one event from `backingBar` (practice/legato/exercises.js).
   *
   * @param {{ part: string, midi?: number|number[], dur?: number, accent?: boolean }} event
   * @param {number} when - AudioContext time
   * @param {number} beatSeconds - Length of a beat, to turn `dur` into seconds
   */
  function play(event, when, beatSeconds) {
    if (event.part === "kick") kick(when);
    else if (event.part === "snare") snare(when);
    else if (event.part === "hat") hat(when, event.accent);
    else if (event.part === "bass") bass(event.midi, when, event.dur * beatSeconds);
    else if (event.part === "pad") pad(event.midi, when, event.dur * beatSeconds);
  }

  /** Silences everything, including hits already scheduled ahead. */
  function stop() {
    const now = ctx.currentTime;
    voices.forEach(({ source, gain }) => {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0, now, 0.02);
      try {
        source.stop(now + 0.15);
      } catch {
        // already stopped
      }
    });
    voices = new Set();
  }

  function setVolume(value) {
    bus.gain.setTargetAtTime(value, ctx.currentTime, 0.02);
    roomSend.gain.setTargetAtTime(value * ROOM_SEND, ctx.currentTime, 0.02);
  }

  return { play, stop, volume: setVolume };
}
