import { describe, expect, it } from "vitest";
import { isPlayToggle } from "./keys.js";

function press(target, init = {}) {
  const event = new KeyboardEvent("keydown", { key: " ", code: "Space", bubbles: true, ...init });
  Object.defineProperty(event, "target", { value: target });
  return event;
}

const make = (html) => {
  document.body.innerHTML = html;
  return document.body.firstElementChild;
};

describe("isPlayToggle", () => {
  it("is the space bar on the page or on a focused button", () => {
    expect(isPlayToggle(press(document.body))).toBe(true);
    expect(isPlayToggle(press(make("<button>Legato</button>")))).toBe(true);
    expect(isPlayToggle(press(make('<input type="range">')))).toBe(true);
  });

  it("leaves typing fields, selects and switches alone", () => {
    expect(isPlayToggle(press(make('<input type="text">')))).toBe(false);
    expect(isPlayToggle(press(make("<select><option>A</option></select>")))).toBe(false);
    expect(isPlayToggle(press(make("<textarea></textarea>")))).toBe(false);
    expect(isPlayToggle(press(make('<input type="checkbox" role="switch">')))).toBe(false);
  });

  it("ignores other keys, held repeats and modifiers", () => {
    expect(isPlayToggle(press(document.body, { key: "Enter", code: "Enter" }))).toBe(false);
    expect(isPlayToggle(press(document.body, { repeat: true }))).toBe(false);
    expect(isPlayToggle(press(document.body, { shiftKey: true }))).toBe(false);
  });
});
