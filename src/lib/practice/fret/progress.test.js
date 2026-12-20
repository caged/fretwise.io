import { describe, expect, it } from "vitest";
import {
  accuracy,
  best,
  dueCards,
  empty,
  known,
  load,
  overall,
  record,
  requeue,
  save,
  schedule,
  streak,
  weakest,
} from "./progress.js";

const DAY = 24 * 60 * 60 * 1000;

describe("record and accuracy", () => {
  it("counts answers per key and marks the day played", () => {
    let p = empty();
    p = record(p, "G major", true, "2026-12-19");
    p = record(p, "G major", false, "2026-12-19");
    expect(accuracy(p, "G major")).toBe(0.5);
    expect(accuracy(p, "A minor")).toBeNull();
    expect(p.days).toEqual(["2026-12-19"]);
    expect(overall(p)).toBe(0.5);
  });

  it("lists the weakest keys, worst first, once they've been asked enough", () => {
    let p = empty();
    const answer = (key, rights, misses) => {
      for (let i = 0; i < rights; i++) p = record(p, key, true);
      for (let i = 0; i < misses; i++) p = record(p, key, false);
    };
    answer("Db major", 1, 3);
    answer("B major", 2, 2);
    answer("C major", 9, 0);
    answer("F# major", 0, 2); // too few answers to judge
    expect(weakest(p)).toEqual(["Db major", "B major"]);
  });
});

describe("streak", () => {
  it("counts days in a row up to today or yesterday", () => {
    const p = { ...empty(), days: ["2026-12-15", "2026-12-17", "2026-12-18", "2026-12-19"] };
    expect(streak(p, "2026-12-19")).toBe(3);
    expect(streak(p, "2026-12-20")).toBe(3);
    expect(streak(p, "2026-12-21")).toBe(0);
  });
});

describe("best", () => {
  it("keeps the top BPM and the fastest time", () => {
    let p = best(empty(), "click", 90);
    p = best(p, "click", 80);
    expect(p.best.click).toBe(90);
    p = best(p, "match", 52, false);
    p = best(p, "match", 48, false);
    p = best(p, "match", 60, false);
    expect(p.best.match).toBe(48);
  });
});

describe("flashcard scheduling", () => {
  const now = 1_000_000;
  const cards = [{ id: "a" }, { id: "b" }, { id: "c" }];

  it("waits 1, 3 then 7 days after right answers and resets on a miss", () => {
    let p = schedule(empty(), "a", true, now);
    expect(p.cards.a).toEqual({ box: 1, due: now + DAY });
    p = schedule(p, "a", true, now);
    expect(p.cards.a).toEqual({ box: 2, due: now + 3 * DAY });
    p = schedule(p, "a", true, now);
    p = schedule(p, "a", true, now);
    expect(p.cards.a).toEqual({ box: 3, due: now + 7 * DAY });
    p = schedule(p, "a", false, now);
    expect(p.cards.a).toEqual({ box: 0, due: now });
  });

  it("finds due cards and how much of a deck is known", () => {
    let p = schedule(empty(), "a", true, now);
    p = schedule(p, "a", true, now);
    expect(dueCards(p, cards, now).map((c) => c.id)).toEqual(["b", "c"]);
    expect(known(p, cards)).toBeCloseTo(1 / 3);
  });

  it("puts a missed card back after three others", () => {
    expect(requeue(["a", "b", "c", "d", "e"], false)).toEqual(["b", "c", "d", "a", "e"]);
    expect(requeue(["a", "b"], false)).toEqual(["b", "a"]);
    expect(requeue(["a", "b"], true)).toEqual(["b"]);
  });
});

describe("load and save", () => {
  it("round-trips through storage and survives bad data", () => {
    const store = new Map();
    const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
    const p = record(empty(), "C major", true, "2026-12-19");
    save(p, storage);
    expect(load(storage)).toEqual(p);
    store.set("fretwise.fretaboutit", "{nope");
    expect(load(storage)).toEqual(empty());
  });
});
