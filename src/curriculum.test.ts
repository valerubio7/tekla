import { describe, expect, test } from "bun:test";
import {
  LESSONS,
  MIN_WPM,
  STAGE_LAST,
  defaultProgress,
  markPresented,
  needsPresentation,
  recordExercise,
  stageDone,
  minWpmFor,
  pendingClose,
  stageComplete,
  stageOf,
  unlockedKeys,
  type Progress,
} from "./curriculum";

const newKeys = (n: number) => LESSONS[n - 1]!.keys.map((k) => k.key);

describe("pairStats", () => {
  const log = (s: string, bad: number[] = []) => Array.from(s).map((c, i) => ({ expected: c, ok: !bad.includes(i) }));
  test("records a pair as ok only when both positions were right; skips non-letter pairs", () => {
    const p = recordExercise(defaultProgress(), { passed: true, keys: log("th e1ab", [1]), bestWpm: 10 });
    expect(p.pairStats).toEqual({ th: [false], ab: [true] });
  });
  test("released exercises count too, and each pair keeps the last 30", () => {
    let p = defaultProgress();
    for (let i = 0; i < 35; i++) p = recordExercise(p, { passed: false, keys: log("ab", i === 0 ? [0] : []), bestWpm: 0 });
    expect(p.pairStats!.ab).toEqual(Array(30).fill(true));
  });
  test("repeated pair within one text appends each occurrence", () => {
    const p = recordExercise(defaultProgress(), { passed: true, keys: log("abab"), bestWpm: 0 });
    expect(p.pairStats).toEqual({ ab: [true, true], ba: [true] });
  });
});

describe("catalog", () => {
  test("27 lessons, ids 1..27, new keys per lesson as in S1", () => {
    expect(LESSONS.map((l) => l.id)).toEqual(Array.from({ length: 27 }, (_, i) => i + 1));
    expect(LESSONS.map((l) => newKeys(l.id).filter((k) => k !== " "))).toEqual([
      ["f", "j"], ["d", "k"], ["s", "l"], ["a", ";"], ["g", "h"],
      ["e", "i"], ["r", "u"], ["t", "y"], ["w", "o"], ["q", "p"],
      ["v", "m"], ["c", ","], ["b", "n"], ["x", "."], ["z", "/"], ["'"], [], [], [],
      ["1", "2", "3", "4", "5"], ["6", "7", "8", "9", "0"], [":", '"', "-", "?", "!"],
      ["(", ")", "[", "]", "{", "}", "<", ">"], ["=", "+", "*", "|", "&", "_", "\\"],
      ["~", "$", "#", "@", "%", "^", "`"], [], [],
    ]);
  });

  test("stage 3: lessons 20-27, fingers and shifted flags, 26/27 assess code/commands", () => {
    expect(LESSONS.slice(19).every((l) => l.stage === 3)).toBe(true);
    expect(LESSONS.slice(25).map((l) => l.assesses)).toEqual(["code", "commands"]);
    expect(stageOf(28)).toBe(3);
    const all = LESSONS.flatMap((l) => l.keys);
    const k = (c: string) => all.find((t) => t.key === c)!;
    const fingers: Record<string, string> = {
      "1": "meñique izquierdo", "2": "anular izquierdo", "3": "medio izquierdo", "4": "índice izquierdo", "5": "índice izquierdo",
      "6": "índice derecho", "7": "índice derecho", "8": "medio derecho", "9": "anular derecho", "0": "meñique derecho",
      ":": "meñique derecho", '"': "meñique derecho", "-": "meñique derecho", "?": "meñique derecho", "!": "meñique izquierdo",
      "(": "anular derecho", ")": "meñique derecho", "[": "meñique derecho", "]": "meñique derecho", "{": "meñique derecho", "}": "meñique derecho",
      "<": "medio derecho", ">": "anular derecho", "=": "meñique derecho", "+": "meñique derecho", "*": "medio derecho", "|": "meñique derecho",
      "&": "índice derecho", _: "meñique derecho", "\\": "meñique derecho", "~": "meñique izquierdo", $: "índice izquierdo", "#": "medio izquierdo",
      "@": "anular izquierdo", "%": "índice izquierdo", "^": "índice derecho", "`": "meñique izquierdo",
    };
    for (const [c, f] of Object.entries(fingers)) expect([c, k(c).finger]).toEqual([c, f]);
    const shifted = all.filter((t) => t.shifted).map((t) => t.key).sort();
    expect(shifted).toEqual(Array.from('!:"?(){}<>+*|&_~$#@%^').sort());
    expect(LESSONS.slice(0, 19).flatMap((l) => l.keys).some((t) => t.shifted)).toBe(false);
  });

  test("unlockedKeys: stage-1 keys up to 16 and 19, stage-3 keys from 20", () => {
    expect(unlockedKeys(20)).toEqual([...unlockedKeys(16), "1", "2", "3", "4", "5"]);
    expect(unlockedKeys(27)).toHaveLength(32 + 5 + 5 + 5 + 8 + 7 + 7);
  });

  test("stage field: 1-16 stage 1, 17-19 stage 2; stage 2 assesses letters, capitals, the exercise", () => {
    expect(LESSONS.map((l) => l.stage)).toEqual([...Array(16).fill(1), 2, 2, 2, ...Array(8).fill(3)]);
    expect(LESSONS.slice(16, 19).map((l) => l.assesses)).toEqual(["letters", "capitals", "sentences"]);
    expect(LESSONS.slice(0, 16).concat(LESSONS.slice(19, 25)).every((l) => l.assesses === undefined)).toBe(true);
    expect(stageOf(5)).toBe(1);
    expect(stageOf(17)).toBe(2);
  });

  test("speed threshold per stage: 20 / 25; MIN_WPM stays 20", () => {
    expect(minWpmFor(16)).toBe(20);
    expect(minWpmFor(17)).toBe(25);
    expect(minWpmFor(19)).toBe(25);
    expect(minWpmFor(20)).toBe(25);
    expect(minWpmFor(27)).toBe(25);
    expect(MIN_WPM).toBe(20);
  });

  test("stage 3 complete past 27 (lesson 28)", () => {
    const at = (lesson: number): Progress => ({ ...defaultProgress(), lesson });
    expect([27, 28].map((l) => stageComplete(at(l), 3))).toEqual([false, true]);
    expect(STAGE_LAST[3]).toBe(27);
  });

  test("stage boundaries: stage 1 complete past 16, stage 2 past 19", () => {
    const at = (lesson: number): Progress => ({ ...defaultProgress(), lesson });
    expect([16, 17, 19, 20].map((l) => stageComplete(at(l), 1))).toEqual([false, true, true, true]);
    expect([16, 17, 19, 20].map((l) => stageComplete(at(l), 2))).toEqual([false, false, false, true]);
  });

  test("lesson 1 also introduces space", () => {
    expect(newKeys(1)).toEqual(["f", "j", " "]);
    expect(newKeys(2)).not.toContain(" ");
  });

  test("rows: guia 1-5, 16-19, superior 6-10, inferior 11-15, stage 3 as listed", () => {
    expect(LESSONS.map((l) => l.row)).toEqual([
      ...Array(5).fill("guia"), ...Array(5).fill("superior"), ...Array(5).fill("inferior"), "guia", ...Array(3).fill("guia"),
      "superior", "superior", "guia", "superior", "guia", "superior", "guia", "guia",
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

  test("unlockedKeys: stage 2 adds no keys", () => {
    expect(unlockedKeys(19)).toEqual(unlockedKeys(16));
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

  test("lesson 16 completing ends stage 1 (lesson 17, stageDone) and continues into stage 2", () => {
    const p16 = ready({ lesson: 16, keyStats: { "'": Array(30).fill(true) } });
    const done = pass(p16);
    expect(done.lesson).toBe(17);
    expect(stageDone(done)).toBe(true);
    expect(stageDone(p16)).toBe(false);
    expect(pass(done).lesson).toBe(17);
    expect(pass(done).passedInLesson).toBe(1);
  });
});

const LETTERS = Array.from("abcdefghijklmnopqrstuvwxyz");
const lettersOk = (over: Record<string, boolean[]> = {}) => ({ ...Object.fromEntries(LETTERS.map((c) => [c, Array(30).fill(true)])), ...over });
const good = (n: number, of = 30) => [...Array(of - n).fill(false), ...Array(n).fill(true)];

describe("stage 2 unlock rule", () => {
  const s2 = (lesson: number, over: Partial<Progress> = {}) => ready({ lesson, recentWpm: [25, 25], keyStats: lettersOk(), capsRing: Array(30).fill(true), ...over });

  test("7 passed blocks, 8th unlocks (17, 18, 19)", () => {
    for (const l of [17, 18, 19]) {
      expect(pass(s2(l, { passedInLesson: 6 })).lesson).toBe(l);
      expect(pass(s2(l)).lesson).toBe(l + 1);
      expect(pass(s2(l)).passedInLesson).toBe(0);
    }
  });

  test("speed: 24.9 blocks, 25 allows (median of last 3); 20 is not enough in stage 2", () => {
    expect(pass(s2(17, { recentWpm: [30, 10] }), 24.9).lesson).toBe(17);
    expect(pass(s2(17, { recentWpm: [30, 10] }), 25).lesson).toBe(18);
    expect(pass(s2(19, { recentWpm: [20, 20] }), 20).lesson).toBe(19);
    expect(pass(s2(19, { recentWpm: [30, 10] }), 24.9).lesson).toBe(19);
  });

  test("17: a letter with 29 outcomes blocks; 28/30 blocks, 29/30 allows; a missing letter blocks", () => {
    expect(pass(s2(17, { keyStats: lettersOk({ q: Array(29).fill(true) }) })).lesson).toBe(17);
    expect(pass(s2(17, { keyStats: lettersOk({ q: good(28) }) })).lesson).toBe(17);
    expect(pass(s2(17, { keyStats: lettersOk({ q: good(29) }) })).lesson).toBe(18);
    const { z: _, ...noZ } = lettersOk();
    expect(pass(s2(17, { keyStats: noZ })).lesson).toBe(17);
  });

  test("17: capitals and punctuation do not count for the letters rule", () => {
    expect(pass(s2(17, { keyStats: { ...lettersOk(), F: Array(30).fill(false), ",": [false] } })).lesson).toBe(18);
  });

  test("18: aggregate of the last 30 capitals: 28/30 blocks, 29/30 allows, fewer than 30 blocks", () => {
    expect(pass(s2(18, { capsRing: good(28) })).lesson).toBe(18);
    expect(pass(s2(18, { capsRing: good(29) })).lesson).toBe(19);
    expect(pass(s2(18, { capsRing: Array(29).fill(true) })).lesson).toBe(18);
    expect(pass(s2(18, { capsRing: undefined })).lesson).toBe(18);
  });

  test("18: lowercase letters do not matter; per-key capital stats alone are not the rule", () => {
    expect(pass(s2(18, { keyStats: { F: Array(30).fill(true) }, capsRing: undefined })).lesson).toBe(18);
    expect(pass(s2(18, { keyStats: {} })).lesson).toBe(19);
  });

  test("recordExercise keeps capitals as their own keys and an ordered ring of the last 30", () => {
    const caps = (letters: string, ok: boolean) => Array.from(letters, (expected) => ({ expected, ok }));
    let p = recordExercise(defaultProgress(), { passed: false, keys: [...caps("F", true), { expected: "f", ok: true }, ...caps("J", false)], bestWpm: 0 });
    expect(p.keyStats.F).toEqual([true]);
    expect(p.keyStats.f).toEqual([true]);
    expect(p.capsRing).toEqual([true, false]);
    p = recordExercise(p, { passed: false, keys: [...caps("ABCDEFGHIJKLMNOPQRSTUVWXYZ", true), ...caps("QRST", false)], bestWpm: 0 });
    expect(p.capsRing).toHaveLength(30);
    expect(p.capsRing!.slice(-4)).toEqual([false, false, false, false]);
    expect(p.keyStats.A).toEqual([true]);
  });

  test("no capitals typed leaves capsRing absent (progress shape unchanged)", () => {
    expect(recordExercise(defaultProgress(), { passed: true, keys: [{ expected: "f", ok: true }], bestWpm: 1 })).not.toHaveProperty("capsRing");
  });

  test("19: no extra accuracy rule", () => {
    expect(pass(s2(19, { keyStats: {}, capsRing: undefined })).lesson).toBe(20);
  });

  test("stage 2 complete (lesson 20): stage 1 and 2 done, recording changes nothing", () => {
    const done = pass(s2(19));
    expect(done.lesson).toBe(20);
    expect(stageComplete(done, 2)).toBe(true);
    expect(stageComplete(done, 3)).toBe(false);
  });
});

const s3 = (lesson: number, over: Partial<Progress> = {}): Progress => ({
  ...defaultProgress(), lesson, presented: lesson, stageClosed: 2, passedInLesson: 7, recentWpm: [25, 25],
  keyStats: Object.fromEntries(unlockedKeys(lesson).map((c) => [c, Array(30).fill(true)])), ...over,
});

describe("stage 3 unlock rule", () => {
  test("20: a digit with 29 outcomes blocks; 28/30 blocks, 29/30 unlocks", () => {
    expect(pass(s3(20, { keyStats: { ...s3(20).keyStats, "3": Array(29).fill(true) } })).lesson).toBe(20);
    expect(pass(s3(20, { keyStats: { ...s3(20).keyStats, "3": good(28) } })).lesson).toBe(20);
    expect(pass(s3(20, { keyStats: { ...s3(20).keyStats, "3": good(29) } })).lesson).toBe(21);
  });

  test("20-25 need 8 passed and a median of 25 ppm", () => {
    expect(pass(s3(21, { passedInLesson: 6 })).lesson).toBe(21);
    expect(pass(s3(21, { recentWpm: [24.9, 24.9] }), 24.9).lesson).toBe(21);
    expect(pass(s3(25, { recentWpm: [24, 24] })).lesson).toBe(25);
    expect(pass(s3(25)).lesson).toBe(26);
  });

  test("26/27: 7 vs 8 passed, 24.9 vs 25 ppm, no key rule", () => {
    for (const l of [26, 27]) {
      expect(pass(s3(l, { passedInLesson: 6, keyStats: {} })).lesson).toBe(l);
      expect(pass(s3(l, { recentWpm: [24.9, 24.9], keyStats: {} }), 24.9).lesson).toBe(l);
      expect(pass(s3(l, { keyStats: {} })).lesson).toBe(l + 1);
    }
  });

  test("lesson 28: stage 3 complete, recording changes nothing", () => {
    const done = pass(s3(27, { keyStats: {} }));
    expect(done.lesson).toBe(28);
    expect(stageComplete(done, 3)).toBe(true);
    expect(pass(done)).toEqual(done);
  });
});

describe("stage 3 presentation sequence", () => {
  test("19 -> close 2 -> 20 slides ... 27 -> close 3 -> 28", () => {
    let p = pass({ ...s3(19, { stageClosed: 1 }), keyStats: lettersOk(), capsRing: Array(30).fill(true) });
    expect(p.lesson).toBe(20);
    expect(pendingClose(p)).toBe(2);
    p = markPresented(p);
    expect(pendingClose(p)).toBeNull();
    expect(p.stageClosed).toBe(2);
    for (let l = 20; l <= 27; l++) {
      expect(p.lesson).toBe(l);
      expect(needsPresentation(p)).toBe(true); // lesson l's slides
      p = markPresented(p);
      expect(p.presented).toBe(l);
      expect(needsPresentation(p)).toBe(false);
      p = pass({ ...p, passedInLesson: 7, recentWpm: [25, 25], keyStats: s3(l).keyStats });
    }
    expect(p.lesson).toBe(28);
    expect(pendingClose(p)).toBe(3);
    expect(needsPresentation(p)).toBe(true);
    p = markPresented(p);
    expect(p.stageClosed).toBe(3);
    expect(pendingClose(p)).toBeNull();
    expect(needsPresentation(p)).toBe(false);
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

  test("sequence: lesson 16 done -> stage-1 close, then lesson 17 slides, then 18 and 19, then stage-2 close, then lesson 20's slides", () => {
    let p = pass(markPresented(ready({ lesson: 16, keyStats: { "'": Array(30).fill(true) } })));
    expect(p.lesson).toBe(17);
    expect(p.presented).toBe(16);
    expect(pendingClose(p)).toBe(1);
    expect(needsPresentation(p)).toBe(true);
    p = markPresented(p); // stage-1 close
    expect(pendingClose(p)).toBeNull();
    expect(p.presented).toBe(16);
    expect(needsPresentation(p)).toBe(true); // lesson 17's own slides
    p = markPresented(p);
    expect(p.presented).toBe(17);
    expect(needsPresentation(p)).toBe(false);
    for (const l of [18, 19]) {
      p = recordExercise({ ...p, lesson: l - 1, passedInLesson: 7, recentWpm: [25, 25], keyStats: lettersOk(), capsRing: Array(30).fill(true) }, { passed: true, keys: [], bestWpm: 25 });
      expect(p.lesson).toBe(l);
      expect(pendingClose(p)).toBeNull();
      expect(needsPresentation(p)).toBe(true);
      p = markPresented(p);
      expect(needsPresentation(p)).toBe(false);
    }
    p = pass({ ...p, passedInLesson: 7, recentWpm: [25, 25] });
    expect(p.lesson).toBe(20);
    expect(pendingClose(p)).toBe(2);
    expect(needsPresentation(p)).toBe(true);
    p = markPresented(p);
    expect(pendingClose(p)).toBeNull();
    expect(needsPresentation(p)).toBe(true); // lesson 20's slides
  });
});
