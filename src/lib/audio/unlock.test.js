import { describe, expect, it, vi } from "vitest";
import { isAppleTouch, silentWav, unlockAudio } from "./unlock.js";

const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15";

function context(state = "suspended") {
  return { state, resume: vi.fn(() => Promise.resolve()) };
}

describe("unlockAudio", () => {
  it("asks iOS for the playback channel so the silent switch doesn't mute it", () => {
    const nav = { userAgent: iphone, audioSession: { type: "auto" } };
    const ctx = context();
    unlockAudio(ctx, { navigator: nav, Audio: vi.fn() });
    expect(nav.audioSession.type).toBe("playback");
    expect(ctx.resume).toHaveBeenCalled();
  });

  it("loops silent media on iOS without audioSession", () => {
    const play = vi.fn(() => Promise.resolve());
    const Media = vi.fn(function (src) {
      this.src = src;
      this.play = play;
    });
    unlockAudio(context(), { navigator: { userAgent: iphone }, Audio: Media });
    expect(Media).toHaveBeenCalledTimes(1);
    expect(Media.mock.instances[0].loop).toBe(true);
    expect(play).toHaveBeenCalled();
  });

  it("leaves desktop browsers alone", () => {
    const Media = vi.fn();
    unlockAudio(context(), { navigator: { userAgent: "Mozilla/5.0 (X11; Linux x86_64)" }, Audio: Media });
    expect(Media).not.toHaveBeenCalled();
  });

  it("resumes a context iOS interrupted, not one already running", () => {
    const interrupted = context("interrupted");
    unlockAudio(interrupted, { navigator: {} });
    expect(interrupted.resume).toHaveBeenCalled();
    const running = context("running");
    unlockAudio(running, { navigator: {} });
    expect(running.resume).not.toHaveBeenCalled();
  });
});

describe("isAppleTouch", () => {
  it("spots iPads that say they're Macs", () => {
    expect(isAppleTouch({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", maxTouchPoints: 5 })).toBe(true);
    expect(isAppleTouch({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", maxTouchPoints: 0 })).toBe(false);
  });
});

describe("silentWav", () => {
  it("is a valid WAV data URL", () => {
    const url = silentWav();
    expect(url.startsWith("data:audio/wav;base64,")).toBe(true);
    const bytes = atob(url.split(",")[1]);
    expect(bytes.slice(0, 4)).toBe("RIFF");
    expect(bytes.slice(8, 12)).toBe("WAVE");
    expect(bytes.length).toBe(44 + 800);
  });
});
