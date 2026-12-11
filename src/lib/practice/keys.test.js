import { describe, expect, it, vi } from "vitest";
import { isTyping, practiceKeys } from "./keys.js";

const press = (key, target, extra = {}) => {
  const event = { key, code: key === " " ? "Space" : key, target, defaultPrevented: false, repeat: false, ...extra };
  event.preventDefault = vi.fn();
  return event;
};

const element = (html) => {
  document.body.innerHTML = html;
  return document.body.firstElementChild;
};

describe("practiceKeys", () => {
  it("starts and stops with Space, even from a focused button, without pressing it", () => {
    const toggle = vi.fn();
    const handle = practiceKeys({ toggle });
    const event = press(" ", element("<button>Major</button>"));
    handle(event);
    expect(toggle).toHaveBeenCalledOnce();
    expect(event.preventDefault).toHaveBeenCalled();
    handle(press(" ", document.body));
    expect(toggle).toHaveBeenCalledTimes(2);
  });

  it("leaves Space alone in text fields and selects", () => {
    const toggle = vi.fn();
    const handle = practiceKeys({ toggle });
    handle(press(" ", element('<input type="text">')));
    handle(press(" ", element("<select><option>C</option></select>")));
    handle(press(" ", element("<textarea></textarea>")));
    expect(toggle).not.toHaveBeenCalled();
  });

  it("ignores a held-down Space and shortcuts with modifier keys", () => {
    const toggle = vi.fn();
    const handle = practiceKeys({ toggle });
    const held = press(" ", document.body, { repeat: true });
    handle(held);
    handle(press(" ", document.body, { metaKey: true }));
    expect(toggle).not.toHaveBeenCalled();
    expect(held.preventDefault).toHaveBeenCalled();
  });

  it("changes the tempo with + and −", () => {
    const faster = vi.fn();
    const slower = vi.fn();
    const handle = practiceKeys({ toggle: () => {}, faster, slower });
    handle(press("=", document.body));
    handle(press("-", document.body));
    expect(faster).toHaveBeenCalledOnce();
    expect(slower).toHaveBeenCalledOnce();
  });
});

describe("isTyping", () => {
  it("counts text inputs but not sliders", () => {
    expect(isTyping(element('<input type="text">'))).toBe(true);
    expect(isTyping(element('<input type="range">'))).toBe(false);
    expect(isTyping(element("<button></button>"))).toBe(false);
  });
});
