import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pressHold } from "./pressHold.js";

// jsdom has no PointerEvent; a MouseEvent with the right type is enough.
const pointer = (type, init = {}) => new MouseEvent(type, { bubbles: true, button: 0, ...init });
const key = (type, k, init = {}) => new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true, ...init });

describe("pressHold", () => {
  let button, onTap, onHold, action;

  beforeEach(() => {
    vi.useFakeTimers();
    button = document.createElement("button");
    document.body.append(button);
    onTap = vi.fn();
    onHold = vi.fn();
    action = pressHold(button, { onTap, onHold, ms: 300 });
  });

  afterEach(() => {
    action.destroy();
    button.remove();
    vi.useRealTimers();
  });

  it("taps on a short press and swallows the click that follows", () => {
    button.dispatchEvent(pointer("pointerdown"));
    vi.advanceTimersByTime(100);
    button.dispatchEvent(pointer("pointerup"));
    button.dispatchEvent(pointer("click"));
    expect(onTap).toHaveBeenCalledTimes(1);
    expect(onHold).not.toHaveBeenCalled();
  });

  it("holds on a long press, without a tap on release", () => {
    button.dispatchEvent(pointer("pointerdown"));
    vi.advanceTimersByTime(300);
    expect(onHold).toHaveBeenCalledTimes(1);
    button.dispatchEvent(pointer("pointerup"));
    button.dispatchEvent(pointer("click"));
    expect(onTap).not.toHaveBeenCalled();
  });

  it("does nothing when the press slides off the button", () => {
    button.dispatchEvent(pointer("pointerdown"));
    button.dispatchEvent(pointer("pointerleave"));
    vi.advanceTimersByTime(500);
    expect(onHold).not.toHaveBeenCalled();
    expect(onTap).not.toHaveBeenCalled();
  });

  it("treats a bare click as a tap", () => {
    button.click();
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it("ignores buttons other than the main one", () => {
    button.dispatchEvent(pointer("pointerdown", { button: 2 }));
    vi.advanceTimersByTime(500);
    expect(onHold).not.toHaveBeenCalled();
  });

  it("taps and holds with Enter and Space", () => {
    button.dispatchEvent(key("keydown", "Enter"));
    button.dispatchEvent(key("keyup", "Enter"));
    expect(onTap).toHaveBeenCalledTimes(1);

    button.dispatchEvent(key("keydown", " "));
    button.dispatchEvent(key("keydown", " ", { repeat: true }));
    vi.advanceTimersByTime(300);
    button.dispatchEvent(key("keyup", " "));
    expect(onHold).toHaveBeenCalledTimes(1);
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it("stops the native click on Enter and Space", () => {
    const down = key("keydown", "Enter");
    button.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    const up = key("keyup", " ");
    button.dispatchEvent(up);
    expect(up.defaultPrevented).toBe(true);
  });
});
