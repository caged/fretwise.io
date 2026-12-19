/**
 * Gets Web Audio sounding on iPhone and iPad.
 *
 * iOS puts Web Audio on the "ambient" channel, which the ring/silent switch
 * mutes, so a phone on silent plays nothing even though the page works.
 * Safari 16.4+ lets a page ask for the "playback" channel (as a music app
 * or a video would) with `navigator.audioSession`. Older iOS has no such
 * switch, but playing any HTML media element moves the page onto the
 * playback channel too, so there we loop a silent one.
 *
 * Call `unlockAudio(ctx)` from inside a tap or click: iOS only starts audio
 * in response to one. It also resumes a context that iOS left "suspended"
 * or "interrupted" (after a call, or after the tab was in the background).
 */

let mediaStarted = false;

/** True on iPhone, iPad and iPod, including iPads that say they're Macs. */
export function isAppleTouch(nav = globalThis.navigator) {
  if (!nav) return false;
  if (/iP(hone|ad|od)/.test(nav.userAgent ?? "")) return true;
  return /Macintosh/.test(nav.userAgent ?? "") && (nav.maxTouchPoints ?? 0) > 1;
}

/** A tenth of a second of silence as a WAV data URL (8 kHz, 8-bit mono). */
export function silentWav(samples = 800) {
  const bytes = new Uint8Array(44 + samples);
  const view = new DataView(bytes.buffer);
  const text = (at, s) => [...s].forEach((c, i) => (bytes[at + i] = c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + samples, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true); // fmt chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, 8000, true); // sample rate
  view.setUint32(28, 8000, true); // byte rate
  view.setUint16(32, 1, true); // block align
  view.setUint16(34, 8, true); // bits per sample
  text(36, "data");
  view.setUint32(40, samples, true);
  bytes.fill(128, 44); // 8-bit silence sits at the midpoint
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return `data:audio/wav;base64,${btoa(binary)}`;
}

/**
 * @param {AudioContext} ctx
 * @param {{ navigator?: Navigator, Audio?: typeof Audio }} [env] - For tests
 */
export function unlockAudio(ctx, { navigator: nav = globalThis.navigator, Audio: Media = globalThis.Audio } = {}) {
  const session = nav?.audioSession;
  if (session) {
    if (session.type !== "playback") {
      try {
        session.type = "playback";
      } catch {
        // not allowed here; the media fallback below won't run, so carry on
      }
    }
  } else if (!mediaStarted && Media && isAppleTouch(nav)) {
    mediaStarted = true;
    const media = new Media(silentWav());
    media.loop = true;
    media.setAttribute?.("playsinline", "");
    media.play?.()?.catch?.(() => (mediaStarted = false));
  }

  if (ctx.state !== "running") ctx.resume?.()?.catch?.(() => {});
}
