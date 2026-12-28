import { describe, expect, test } from "bun:test";
import { startSession } from "./session";

// Types `text` char by char, 100 ms apart, starting at t0.
function typeAll(s: ReturnType<typeof startSession>, text: string, t0 = 0) {
  Array.from(text).forEach((c, i) => s.feed(c, t0 + i * 100));
}

describe("typing session", () => {
  test("correct char advances the cursor", () => {
    const s = startSession("abc");
    const st = s.feed("a", 0);
    expect(st.cursor).toBe(1);
    expect(st.errors).toBe(0);
    expect(st.attempt).toBe(1);
    expect(st.outcome).toBeNull();
  });

  test("wrong char counts an error and does not advance", () => {
    const s = startSession("abc");
    const st = s.feed("x", 0);
    expect(st.cursor).toBe(0);
    expect(st.errors).toBe(1);
    expect(s.feed("a", 10).cursor).toBe(1);
  });

  test("compose char counts as one character", () => {
    const s = startSession("año");
    s.feed("a", 0);
    const st = s.feed("ñ", 10);
    expect(st.cursor).toBe(2);
    expect(st.errors).toBe(0);
    expect(s.feed("o", 20).outcome).toBe("passed");
    expect(s.state.results[0]!.errors).toBe(0);
  });

  test("accuracy = text length / all keystrokes", () => {
    const s = startSession("abcd");
    s.feed("x", 0);
    typeAll(s, "abcd", 10);
    const r = s.state.results[0]!;
    expect(r.errors).toBe(1);
    expect(r.accuracy).toBe(4 / 5);
  });

  test("wpm = (length / 5) / minutes between first and last keystroke", () => {
    const s = startSession("abcde".repeat(2)); // 10 chars = 2 words
    s.feed("a", 0);
    "bcdeabcde".split("").forEach((c, i) => s.feed(c, (i + 1) * 6666));
    // last keystroke at 9 * 6666 = 59994 ms → ~1 minute
    const r = s.state.results[0]!;
    expect(r.wpm).toBeCloseTo(2 / (59994 / 60000), 10);
  });

  test("95% boundary: exactly 0.95 passes, below fails", () => {
    const text = "a".repeat(19);
    const ok = startSession(text);
    ok.feed("x", 0);
    typeAll(ok, text, 1);
    expect(ok.state.results[0]!.accuracy).toBe(0.95);
    expect(ok.state.outcome).toBe("passed");

    const bad = startSession(text);
    bad.feed("x", 0);
    bad.feed("x", 1);
    typeAll(bad, text, 2);
    expect(bad.state.results[0]!.accuracy).toBeLessThan(0.95);
    expect(bad.state.outcome).toBeNull();
    expect(bad.state.attempt).toBe(2);
  });

  test("passing on attempt 1 ends the session as passed", () => {
    const s = startSession("ab");
    typeAll(s, "ab");
    expect(s.state.outcome).toBe("passed");
    expect(s.state.attempt).toBe(1);
    expect(s.state.results).toHaveLength(1);
    expect(s.state.results[0]!.attempt).toBe(1);
    expect(s.state.results[0]!.accuracy).toBe(1);
  });

  test("failing then passing on attempt 2", () => {
    const s = startSession("ab");
    s.feed("x", 0);
    s.feed("x", 1);
    s.feed("a", 2);
    const mid = s.feed("b", 3);
    expect(mid.outcome).toBeNull();
    expect(mid.attempt).toBe(2);
    expect(mid.cursor).toBe(0);
    expect(mid.errors).toBe(0);
    typeAll(s, "ab", 100);
    expect(s.state.outcome).toBe("passed");
    expect(s.state.results.map((r) => r.attempt)).toEqual([1, 2]);
  });

  test("three failed attempts release the exercise", () => {
    const s = startSession("ab");
    for (let i = 0; i < 3; i++) {
      s.feed("x", 0);
      s.feed("x", 0);
      s.feed("a", 0);
      s.feed("b", 0);
    }
    expect(s.state.outcome).toBe("released");
    expect(s.state.results.map((r) => r.attempt)).toEqual([1, 2, 3]);
  });

  test("input after the session ended is ignored", () => {
    const s = startSession("ab");
    typeAll(s, "ab");
    const before = JSON.stringify(s.state);
    const st = s.feed("a", 999);
    expect(JSON.stringify(st)).toBe(before);
    expect(JSON.stringify(s.state)).toBe(before);
  });

  test("key log: one entry per position, ok=false when a wrong key came first", () => {
    const s = startSession("abc");
    s.feed("a", 0);
    s.feed("x", 10);
    s.feed("x", 20); // two errors on the same position count once
    s.feed("b", 30);
    const st = s.feed("c", 40);
    expect(st.keys).toEqual([
      { expected: "a", ok: true },
      { expected: "b", ok: false },
      { expected: "c", ok: true },
    ]);
  });

  test("key log accumulates across attempts of the same exercise", () => {
    const s = startSession("ab");
    s.feed("x", 0);
    s.feed("a", 10);
    s.feed("b", 20); // attempt 1 fails (accuracy 2/3)
    const st = s.feed("a", 30);
    expect(st.attempt).toBe(2);
    expect(st.keys).toEqual([
      { expected: "a", ok: false },
      { expected: "b", ok: true },
      { expected: "a", ok: true },
    ]);
  });
});
