import { describe, expect, test } from "bun:test";
import { defaultProgress, markPresented, needsPresentation, pendingClose, recordExercise, stageComplete, unlockedKeys, type Progress } from "./curriculum";
import { parseState, progressOf, serializeState, type State } from "./state";

const NOW = 5_000;
const valid: State = {
  lastFinishedAt: 1000,
  postponesUsed: 1,
  postponedUntil: 2000,
  history: [{ at: 1500, text: "hola", outcome: "passed", attempts: [{ accuracy: 0.97, wpm: 40, errors: 1 }] }],
};

describe("parseState", () => {
  test("null is a fresh start: last finished = now, not corrupt", () => {
    expect(parseState(null, NOW)).toEqual({
      state: { lastFinishedAt: NOW, postponesUsed: 0, postponedUntil: 0, history: [] },
      corrupt: false,
    });
  });

  test("valid state round-trips through serializeState", () => {
    expect(parseState(serializeState(valid), NOW)).toEqual({ state: valid, corrupt: false });
  });

  test("truncated JSON is corrupt and yields a fresh state", () => {
    const raw = serializeState(valid).slice(0, 30);
    const r = parseState(raw, NOW);
    expect(r.corrupt).toBe(true);
    expect(r.state).toEqual({ lastFinishedAt: NOW, postponesUsed: 0, postponedUntil: 0, history: [] });
  });

  test("wrong field type is corrupt", () => {
    const r = parseState(JSON.stringify({ ...valid, postponesUsed: "1" }), NOW);
    expect(r.corrupt).toBe(true);
    expect(r.state.lastFinishedAt).toBe(NOW);
  });

  test("missing field is corrupt", () => {
    const { history: _, ...rest } = valid;
    expect(parseState(JSON.stringify(rest), NOW).corrupt).toBe(true);
  });

  test("bad history entry (outcome or attempt field) is corrupt", () => {
    const bad = (e: unknown) => parseState(JSON.stringify({ ...valid, history: [e] }), NOW).corrupt;
    expect(bad({ ...valid.history[0], outcome: "won" })).toBe(true);
    expect(bad({ ...valid.history[0], attempts: [{ accuracy: 1, wpm: 1 }] })).toBe(true);
  });

  test("non-object JSON is corrupt", () => {
    expect(parseState("null", NOW).corrupt).toBe(true);
    expect(parseState("[]", NOW).corrupt).toBe(true);
  });

  test("legacy state.json without version/progress loads, not corrupt, with default progress", () => {
    const r = parseState(JSON.stringify(valid), NOW);
    expect(r.corrupt).toBe(false);
    expect(r.state).toEqual(valid);
    expect(progressOf(r.state)).toEqual(defaultProgress());
  });

  test("version and progress are written and read back", () => {
    const progress: Progress = { lesson: 4, passedInLesson: 2, keyStats: { f: [true, false] }, recentWpm: [22], presented: 4 };
    const withProgress: State = { ...valid, version: 2, progress };
    expect(JSON.parse(serializeState(withProgress))).toMatchObject({ version: 2, progress });
    expect(parseState(serializeState(withProgress), NOW)).toEqual({ state: withProgress, corrupt: false });
    expect(progressOf(withProgress)).toEqual(progress);
  });

  test("present-but-invalid progress falls back to default and keeps the history (not corrupt)", () => {
    for (const bad of [null, "x", { lesson: "2" }, { ...defaultProgress(), keyStats: { f: [1] } }, { ...defaultProgress(), lesson: 29 }, { ...defaultProgress(), passedInLesson: -3 }, { ...defaultProgress(), passedInLesson: 1.5 }, { ...defaultProgress(), presented: 2.5 }, { ...defaultProgress(), presented: 29 }, { ...defaultProgress(), stageClosed: 4 }, { ...defaultProgress(), capsRing: [1] }, { ...defaultProgress(), recentWpm: [-1] }]) {
      const r = parseState(JSON.stringify({ ...valid, version: 2, progress: bad }), NOW);
      expect(r.corrupt).toBe(false);
      expect(r.state.history).toEqual(valid.history);
      expect(progressOf(r.state)).toEqual(defaultProgress());
    }
  });

  test("keyStats longer than the window are cut to the last 30 outcomes", () => {
    const long = [...Array(170).fill(false), ...Array(30).fill(true)];
    const r = parseState(JSON.stringify({ ...valid, version: 2, progress: { ...defaultProgress(), keyStats: { f: long } } }), NOW);
    expect(r.corrupt).toBe(false);
    expect(progressOf(r.state).keyStats.f).toEqual(Array(30).fill(true));
  });

  test("progress produced by recordExercise/markPresented up to stage done survives a save/load", () => {
    let p = defaultProgress();
    let seed = 1; // seeded misses (~2%), so no key is hit by a fixed period and every lesson unlocks
    const miss = () => (seed = (seed * 16807) % 2147483647) % 100 < 2;
    while (!stageComplete(p, 2)) {
      while (needsPresentation(p)) {
        p = markPresented(p);
        expect(progressOf(parseState(serializeState({ ...valid, version: 2, progress: p }), NOW).state)).toEqual(p);
      }
      const lesson = p.lesson;
      while (p.lesson === lesson) {
        const ks = [...unlockedKeys(lesson), ...(lesson >= 18 ? "ABCDEFGHIJKLMNOPQRSTUVWXYZ" : "")];
        const keys = Array.from({ length: 40 }, (_, i) => ({ expected: ks[i % ks.length]!, ok: !miss() }));
        p = recordExercise(p, { passed: true, keys, bestWpm: 30.5 });
        const r = parseState(serializeState({ ...valid, version: 2, progress: p }), NOW);
        expect(r.corrupt).toBe(false);
        expect(progressOf(r.state)).toEqual(p);
      }
    }
    expect(p.lesson).toBe(20);
    expect(pendingClose(p)).toBe(2);
    p = markPresented(p);
    expect(needsPresentation(p)).toBe(true); // lesson 20's slides
    expect(progressOf(parseState(serializeState({ ...valid, version: 2, progress: p }), NOW).state)).toEqual(p);
  });

  test("S7: a stage-1-only file at lesson 17 (presented 16 or 17) loads and still shows the stage-1 close, then lesson 17", () => {
    for (const presented of [16, 17]) {
      const old = { lesson: 17, passedInLesson: 0, keyStats: { f: [true] }, recentWpm: [], presented };
      const r = parseState(JSON.stringify({ ...valid, version: 2, progress: old }), NOW);
      expect(r.corrupt).toBe(false);
      let p = progressOf(r.state);
      expect(p.keyStats).toEqual(old.keyStats);
      expect(pendingClose(p)).toBe(1);
      expect(needsPresentation(p)).toBe(true);
      p = markPresented(p);
      expect(needsPresentation(p)).toBe(true); // lesson 17's slides
      expect(markPresented(p).presented).toBe(17);
      expect(needsPresentation(markPresented(p))).toBe(false);
    }
  });

  test("old files below lesson 17 load unchanged", () => {
    const old = { lesson: 16, passedInLesson: 3, keyStats: { "'": [true] }, recentWpm: [21], presented: 16 };
    expect(progressOf(parseState(JSON.stringify({ ...valid, version: 2, progress: old }), NOW).state)).toEqual(old);
  });

  test("a new-build file at lesson 17 with the close already shown keeps presented 17", () => {
    const p: Progress = { ...defaultProgress(), lesson: 17, presented: 17, stageClosed: 1 };
    expect(progressOf(parseState(serializeState({ ...valid, version: 2, progress: p }), NOW).state)).toEqual(p);
  });

  test("pairStats round-trips; absent field loads unchanged; invalid is dropped alone; long arrays are trimmed", () => {
    const base = { ...defaultProgress(), lesson: 3, passedInLesson: 2 };
    const raw = (progress: unknown) => parseState(JSON.stringify({ ...valid, version: 2, progress }), NOW);
    const withPairs = { ...base, pairStats: { th: [true, false] } };
    expect(progressOf(parseState(serializeState({ ...valid, version: 2, progress: withPairs }), NOW).state)).toEqual(withPairs);
    expect(progressOf(raw(base).state)).toEqual(base);
    for (const bad of [[true], { th: [1] }, { th: "x" }, { th: [true, null] }, "x"]) {
      const r = raw({ ...base, pairStats: bad });
      expect(r.corrupt).toBe(false);
      expect(r.state.history).toEqual(valid.history);
      expect(progressOf(r.state)).toEqual(base);
      expect("pairStats" in progressOf(r.state)).toBe(false);
    }
    const long = [...Array(10).fill(false), ...Array(30).fill(true)];
    expect(progressOf(raw({ ...base, pairStats: { th: long } }).state).pairStats).toEqual({ th: Array(30).fill(true) });
  });

  test("capsRing longer than the window is cut to the last 30", () => {
    const capsRing = [...Array(10).fill(false), ...Array(30).fill(true)];
    const r = parseState(JSON.stringify({ ...valid, version: 2, progress: { ...defaultProgress(), capsRing } }), NOW);
    expect(progressOf(r.state).capsRing).toEqual(Array(30).fill(true));
  });

  test("S7: a stage-2-build file (version 1, lesson 20, stageClosed 2, presented 20) shows lesson 20's slides next", () => {
    const old = { ...defaultProgress(), lesson: 20, presented: 20, stageClosed: 2 };
    const p = progressOf(parseState(JSON.stringify({ ...valid, version: 1, progress: old }), NOW).state);
    expect(p.presented).toBe(19);
    expect(pendingClose(p)).toBeNull();
    expect(needsPresentation(p)).toBe(true);
    expect(markPresented(p).presented).toBe(20);
    const absent = progressOf(parseState(JSON.stringify({ ...valid, progress: old }), NOW).state);
    expect(absent.presented).toBe(19);
  });

  test("S7: a version-2 file at lesson 20 with presented 20 is not shown again", () => {
    const p: Progress = { ...defaultProgress(), lesson: 20, presented: 20, stageClosed: 2 };
    const r = progressOf(parseState(serializeState({ ...valid, version: 2, progress: p }), NOW).state);
    expect(r).toEqual(p);
    expect(needsPresentation(r)).toBe(false);
  });

  test("lesson/presented up to 28 and stageClosed 3 are valid; beyond is rejected", () => {
    const p: Progress = { ...defaultProgress(), lesson: 28, presented: 28, stageClosed: 3 };
    expect(progressOf(parseState(serializeState({ ...valid, version: 2, progress: p }), NOW).state)).toEqual(p);
    for (const bad of [{ lesson: 29 }, { presented: 29 }, { stageClosed: 4 }]) {
      const r = parseState(JSON.stringify({ ...valid, version: 2, progress: { ...p, ...bad } }), NOW);
      expect(r.corrupt).toBe(false);
      expect(r.state.progress).toBeUndefined();
    }
  });

  test("full drive 1 -> 28 survives serialize/parse at every step", () => {
    let p = defaultProgress();
    const check = () => {
      const r = parseState(serializeState({ ...valid, version: 2, progress: p }), NOW);
      expect(r.corrupt).toBe(false);
      expect(progressOf(r.state)).toEqual(p);
    };
    let n = 0; // rotating start, so every key is hit however long the key list is
    for (;;) {
      while (needsPresentation(p)) { p = markPresented(p); check(); }
      if (stageComplete(p, 3)) break;
      const lesson = p.lesson;
      while (p.lesson === lesson) {
        const ks = [...unlockedKeys(lesson), ...(lesson >= 18 ? "ABCDEFGHIJKLMNOPQRSTUVWXYZ" : "")];
        p = recordExercise(p, { passed: true, keys: Array.from({ length: 40 }, (_, i) => ({ expected: ks[(n * 40 + i) % ks.length]!, ok: true })), bestWpm: 30.5 });
        n++;
        check();
      }
    }
    expect(p.lesson).toBe(28);
    expect(p.stageClosed).toBe(3);
  });
});

describe("vim progress field", () => {
  const vim = { lesson: 4, passedInLesson: 3, presented: 4 };

  test("old files without vim load unchanged (no vim key added)", () => {
    const r = parseState(JSON.stringify({ ...valid, version: 2 }), NOW);
    expect(r.corrupt).toBe(false);
    expect("vim" in r.state).toBe(false);
  });

  test("valid vim round-trips", () => {
    const s = { ...valid, vim };
    expect(parseState(serializeState(s), NOW)).toEqual({ state: s, corrupt: false });
  });

  test("invalid vim is dropped without quarantining the file, history or progress", () => {
    const progress = { ...defaultProgress(), lesson: 5 };
    for (const bad of [{ lesson: 0, passedInLesson: 0, presented: 0 }, { lesson: 20, passedInLesson: 0, presented: 0 }, { lesson: 1.5, passedInLesson: 0, presented: 0 },
      { lesson: 1, passedInLesson: -1, presented: 0 }, { lesson: 1, passedInLesson: 8, presented: 0 }, { lesson: 1, passedInLesson: 0, presented: 20 }, { lesson: 1 }, "x", null, []]) {
      const r = parseState(JSON.stringify({ ...valid, progress, vim: bad }), NOW);
      expect(r.corrupt).toBe(false);
      expect("vim" in r.state).toBe(false);
      expect(r.state.history).toEqual(valid.history);
      expect(r.state.progress).toEqual(progress);
    }
  });

  test("course done (lesson 19) is valid", () => {
    expect(parseState(JSON.stringify({ ...valid, vim: { lesson: 19, passedInLesson: 0, presented: 19 } }), NOW).state.vim?.lesson).toBe(19);
  });

  test("vim progress with presented beyond the lesson, or a finished course with passed exercises, is dropped (review R3-vim-presented-exceeds-lesson)", () => {
    for (const vim of [{ lesson: 1, passedInLesson: 0, presented: 19 }, { lesson: 19, passedInLesson: 3, presented: 19 }]) {
      const r = parseState(JSON.stringify({ ...valid, vim }), NOW);
      expect(r.corrupt).toBe(false);
      expect(r.state.vim).toBeUndefined();
      expect(r.state.history).toEqual(valid.history);
    }
    const ok = parseState(JSON.stringify({ ...valid, vim: { lesson: 3, passedInLesson: 2, presented: 3 } }), NOW);
    expect(ok.state.vim).toEqual({ lesson: 3, passedInLesson: 2, presented: 3 });
  });
});

describe("transfer (optional field)", () => {
  const transfer = { since: 7, results: [{ at: 10, wpm: 38, accuracy: 0.97 }] };

  test("round-trips; an old file without it parses exactly as before", () => {
    expect(parseState(serializeState({ ...valid, transfer }), NOW)).toEqual({ state: { ...valid, transfer }, corrupt: false });
    expect(parseState(serializeState(valid), NOW).state).not.toHaveProperty("transfer");
  });

  test("invalid is dropped alone: no quarantine, the rest untouched", () => {
    const ok = { ...transfer.results[0]! };
    for (const bad of [null, "x", { since: -1, results: [] }, { since: 1.5, results: [] }, { since: 1 }, { since: 1, results: [{ ...ok, wpm: "3" }] }, { since: 1, results: [{ ...ok, accuracy: 2 }] }, { since: 1, results: [{ at: 1 }] }]) {
      expect(parseState(JSON.stringify({ ...valid, transfer: bad }), NOW)).toEqual({ state: valid, corrupt: false });
    }
  });

  test("results longer than 20 keep the last 20; unknown keys are dropped", () => {
    const results = Array.from({ length: 25 }, (_, i) => ({ at: i, wpm: 30, accuracy: 1 }));
    const r = parseState(JSON.stringify({ ...valid, transfer: { since: 0, results, extra: 1 } }), NOW);
    expect(r.state.transfer).toEqual({ since: 0, results: results.slice(-20) });
  });
});
