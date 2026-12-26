import { describe, expect, test } from "bun:test";
import {
  LESSONS,
  defaultProgress,
  markPresented,
  needsPresentation,
  recordExercise,
  stageDone,
  unlockedKeys,
  type Progress,
} from "./curriculum";

const newKeys = (n: number) => LESSONS[n - 1]!.keys.map((k) => k.key);

describe("catalog", () => {
  test("16 lessons, ids 1..16, new keys per lesson as in S1", () => {
    expect(LESSONS.map((l) => l.id)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    expect(LESSONS.map((l) => newKeys(l.id).filter((k) => k !== " "))).toEqual([
      ["f", "j"], ["d", "k"], ["s", "l"], ["a", ";"], ["g", "h"],
      ["e", "i"], ["r", "u"], ["t", "y"], ["w", "o"], ["q", "p"],
      ["v", "m"], ["c", ","], ["b", "n"], ["x", "."], ["z", "/"], ["'"],
    ]);
  });

  test("lesson 1 also introduces space", () => {
    expect(newKeys(1)).toEqual(["f", "j", " "]);
    expect(newKeys(2)).not.toContain(" ");
  });

  test("rows: guia 1-5 and 16, superior 6-10, inferior 11-15", () => {
    expect(LESSONS.map((l) => l.row)).toEqual([
      ...Array(5).fill("guia"), ...Array(5).fill("superior"), ...Array(5).fill("inferior"), "guia",
    ]);
  });

  test("every key has one finger name", () => {
    const f = (c: string) => LESSONS.flatMap((l) => l.keys).find((k) => k.key === c)?.finger;
    expect(f("f")).toBe("índice izquierdo");
    expect(f("j")).toBe("índice derecho");
    expect(f("a")).toBe("meñique izquierdo");
    expect(f(";")).toBe("meñique derecho");
    expect(f("e")).toBe("medio izquierdo");
    expect(f("o")).toBe("anular derecho");
    expect(f(" ")).toBe("pulgares");
    expect(f("'")).toBe("meñique derecho");
    expect(LESSONS.flatMap((l) => l.keys).every((k) => k.finger.length > 0)).toBe(true);
  });

  test("unlockedKeys: all keys of lessons <= n, including space", () => {
    expect(unlockedKeys(1)).toEqual(["f", "j", " "]);
    expect(unlockedKeys(3)).toEqual(["f", "j", " ", "d", "k", "s", "l"]);
    expect(unlockedKeys(16)).toHaveLength(32);
  });
});

const clean = () => ({ f: Array(30).fill(true), j: Array(30).fill(true), " ": Array(30).fill(true) });
// Lesson 1 with 7 passed, every key at 30 clean outcomes, fast: one pass away from unlocking.
const ready = (over: Partial<Progress> = {}): Progress => ({
  ...defaultProgress(),
  passedInLesson: 7,
  keyStats: clean(),
  recentWpm: [25, 25],
  ...over,
});
const pass = (p: Progress, wpm = 25) => recordExercise(p, { passed: true, keys: [], bestWpm: wpm });

describe("progress", () => {
  test("default: lesson 1, nothing passed, nothing presented", () => {
    expect(defaultProgress()).toEqual({ lesson: 1, passedInLesson: 0, keyStats: {}, recentWpm: [], presented: 0 });
  });

  test("7 passed does not unlock, the 8th does and resets the lesson counters", () => {
    expect(pass(ready({ passedInLesson: 6 })).lesson).toBe(1);
    const p = pass(ready());
    expect(p.lesson).toBe(2);
    expect(p.passedInLesson).toBe(0);
    expect(p.recentWpm).toEqual([]);
    expect(p.keyStats.f).toHaveLength(30); // stats survive the unlock
  });

  test("released exercises are not counted and do not touch speed", () => {
    const p = recordExercise(ready(), { passed: false, keys: [], bestWpm: 90 });
    expect(p.passedInLesson).toBe(7);
    expect(p.recentWpm).toEqual([25, 25]);
    expect(p.lesson).toBe(1);
  });

  test("outcomes of released exercises are still recorded per key", () => {
    const p = recordExercise(defaultProgress(), { passed: false, keys: [{ expected: "f", ok: false }], bestWpm: 0 });
    expect(p.keyStats.f).toEqual([false]);
  });

  test("29 outcomes block the unlock, 30 allow it", () => {
    expect(pass(ready({ keyStats: { ...clean(), f: Array(29).fill(true) } })).lesson).toBe(1);
    expect(pass(ready()).lesson).toBe(2);
  });

  test("accuracy below 95% blocks (28/30), 29/30 allows", () => {
    const stats = (good: number) => ({
      ...clean(),
      f: [...Array(30 - good).fill(false), ...Array(good).fill(true)],
    });
    expect(pass(ready({ keyStats: stats(28) })).lesson).toBe(1);
    expect(pass(ready({ keyStats: stats(29) })).lesson).toBe(2);
  });

  test("only the lesson's own new keys count for accuracy", () => {
    const p = ready({ lesson: 2, keyStats: { d: Array(30).fill(true), k: Array(30).fill(true), f: Array(30).fill(false) } });
    expect(pass(p).lesson).toBe(3);
  });

  test("median speed of the last 3 passed: 19.9 blocks, 20 allows", () => {
    expect(pass(ready({ recentWpm: [30, 10] }), 19.9).lesson).toBe(1); // median(30,10,19.9)=19.9
    expect(pass(ready({ recentWpm: [30, 10] }), 20).lesson).toBe(2);
  });

  test("median uses only the last 3 passed", () => {
    expect(pass(ready({ recentWpm: [5, 5, 25, 25] }), 25).lesson).toBe(2); // last 3 = 25,25,25
  });

  test("per-key outcomes are appended and capped at the last 30", () => {
    const keys = (n: number, ok: boolean) => Array.from({ length: n }, () => ({ expected: "f", ok }));
    const first = recordExercise(defaultProgress(), { passed: true, keys: keys(25, true), bestWpm: 10 });
    const p = recordExercise(first, { passed: true, keys: keys(10, false), bestWpm: 10 });
    expect(p.keyStats.f).toHaveLength(30);
    expect(p.keyStats.f!.slice(-10)).toEqual(Array(10).fill(false));
    expect(p.keyStats.f!.slice(0, 20)).toEqual(Array(20).fill(true));
  });

  test("does not mutate the input progress", () => {
    const p = ready();
    pass(p);
    expect(p).toEqual(ready());
  });

  test("lesson 16 completing ends stage 1 (lesson 17) and stays there", () => {
    const p16 = ready({ lesson: 16, keyStats: { "'": Array(30).fill(true) } });
    const done = pass(p16);
    expect(done.lesson).toBe(17);
    expect(stageDone(done)).toBe(true);
    expect(stageDone(p16)).toBe(false);
    expect(pass(done)).toEqual(done);
  });
});

describe("presentation", () => {
  test("needed until marked, again after the next lesson unlocks", () => {
    const p = defaultProgress();
    expect(needsPresentation(p)).toBe(true);
    const shown = markPresented(p);
    expect(shown.presented).toBe(1);
    expect(needsPresentation(shown)).toBe(false);
    expect(needsPresentation(pass(markPresented(ready())))).toBe(true);
  });
});
