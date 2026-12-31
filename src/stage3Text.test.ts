import { describe, expect, test } from "bun:test";
import { COMMAND_SAMPLES, CODE_SAMPLES } from "./codeSamples";
import { stage3Text } from "./stage3Text";

function mulberry32(a: number): () => number {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const seeds = Array.from({ length: 300 }, (_, i) => i + 1);
const DIGITS = "1234567890";
const ALL = DIGITS + ':"-?!' + "()[]{}<>" + "=+*|&_\\" + "~$#@%^`";

// [lesson, unlocked keys, focus]
const CASES: [number, string, string][] = [
  [20, "12345", "12345"],
  [21, DIGITS, "67890"],
  [22, DIGITS + ':"-?!', ':"-?!'],
  [23, DIGITS + ':"-?!' + "()[]{}<>", "()[]{}<>"],
  [24, DIGITS + ':"-?!' + "()[]{}<>" + "=+*|&_\\", "=+*|&_\\"],
  [25, ALL, "~$#@%^`"],
];

describe("stage3Text lessons 20-25", () => {
  test("only unlocked keys, letters, space and .,'; length, spacing, determinism", () => {
    for (const [lesson, keys, focus] of CASES)
      for (const s of seeds) {
        const t = stage3Text({ lesson, keys, focus, weak: {}, rng: mulberry32(s) });
        for (const c of t) expect(/[A-Za-z .,']/.test(c) || keys.includes(c)).toBe(true);
        expect(t.length).toBeGreaterThanOrEqual(30);
        expect(t.length).toBeLessThanOrEqual(60);
        expect(t).toBe(t.trim());
        expect(t).not.toContain("  ");
        expect(stage3Text({ lesson, keys, focus, weak: {}, rng: mulberry32(s) })).toBe(t);
      }
  });

  test("lesson 20 with 12345 shows digits", () => {
    const all = seeds.map((s) => stage3Text({ lesson: 20, keys: "12345", focus: "12345", weak: {}, rng: mulberry32(s) }));
    expect(all.every((t) => /[1-5]/.test(t))).toBe(true);
  });

  test("honours an explicit length", () => {
    for (const s of seeds.slice(0, 50)) {
      const t = stage3Text({ lesson: 25, keys: ALL, focus: "~$#@%^`", weak: {}, rng: mulberry32(s), length: 40 });
      expect(t.length).toBeGreaterThanOrEqual(30);
      expect(t.length).toBeLessThanOrEqual(60);
    }
  });

  test("focus keys appear clearly more often than other symbols", () => {
    const count = (t: string, set: string) => [...t].filter((c) => set.includes(c)).length;
    const texts = seeds.map((s) => stage3Text({ lesson: 24, keys: DIGITS + ':"-?!' + "()[]{}<>" + "=+*|&_\\", focus: "=+*|&_\\", weak: {}, rng: mulberry32(s) }));
    const focus = texts.reduce((n, t) => n + count(t, "=+*|&_\\"), 0) / 7;
    const older = texts.reduce((n, t) => n + count(t, ':"-?!()[]{}<>'), 0) / 13;
    expect(focus).toBeGreaterThan(older * 1.5);
  });

  test("weak keys weigh more", () => {
    const keys = ALL;
    const n = (weak: Record<string, number>) =>
      seeds.reduce((a, s) => a + [...stage3Text({ lesson: 25, keys, focus: "~$#@%^`", weak, rng: mulberry32(s) })].filter((c) => c === "%").length, 0);
    expect(n({ "%": 1 })).toBeGreaterThan(n({}) * 1.3);
  });
});

describe("stage3Text lesson 26 (code)", () => {
  const texts = seeds.map((s) => stage3Text({ lesson: 26, keys: ALL, focus: "", weak: {}, rng: mulberry32(s) }));
  const samples = Object.values(CODE_SAMPLES);

  test("ASCII, one line, trimmed, within 60 chars, deterministic", () => {
    for (const [i, t] of texts.entries()) {
      expect(/^[\x20-\x7e]+$/.test(t)).toBe(true);
      expect(t).toBe(t.trim());
      expect(t.length).toBeLessThanOrEqual(60);
      expect(t).not.toContain("  ");
      expect(stage3Text({ lesson: 26, keys: ALL, focus: "", weak: {}, rng: mulberry32(i + 1) })).toBe(t);
    }
    for (const list of samples) for (const l of list) expect(l.length).toBeLessThanOrEqual(60);
  });

  test("every language appears, roughly evenly", () => {
    for (const list of samples) {
      const hits = texts.filter((t) => list.includes(t)).length;
      expect(hits).toBeGreaterThan(40);
    }
    expect(texts.every((t) => samples.some((l) => l.includes(t)))).toBe(true);
  });

  test("lists hold the lesson's examples", () => {
    expect(CODE_SAMPLES.ts).toContain("const total = items.reduce((a, b) => a + b, 0);");
    expect(CODE_SAMPLES.rust).toContain('fn main() { println!("{}", x); }');
    expect(CODE_SAMPLES.python).toContain("def add(a, b): return a + b");
    expect(CODE_SAMPLES.go).toContain("if err != nil { return err }");
  });
});

describe("stage3Text lesson 27 (commands)", () => {
  const texts = seeds.map((s) => stage3Text({ lesson: 27, keys: ALL, focus: "", weak: {}, rng: mulberry32(s) }));

  test("ASCII, from the command list, trimmed, deterministic", () => {
    for (const [i, t] of texts.entries()) {
      expect(/^[\x20-\x7e]+$/.test(t)).toBe(true);
      expect(COMMAND_SAMPLES).toContain(t);
      expect(t).toBe(t.trim());
      expect(t.length).toBeLessThanOrEqual(60);
      expect(stage3Text({ lesson: 27, keys: ALL, focus: "", weak: {}, rng: mulberry32(i + 1) })).toBe(t);
    }
  });

  test("includes git, pipes and redirections", () => {
    expect(texts.some((t) => t.startsWith("git "))).toBe(true);
    expect(texts.some((t) => t.includes(" | "))).toBe(true);
    expect(texts.some((t) => / 2?>>? /.test(t))).toBe(true);
    expect(COMMAND_SAMPLES).toContain("git log --oneline | head -5");
    expect(COMMAND_SAMPLES).toContain('grep -rn "TODO" src/');
    expect(COMMAND_SAMPLES).toContain("ls -la > out.txt");
    expect(COMMAND_SAMPLES).toContain("cd ~/Projects && git status");
  });
});

test("stage3Text: a weak pair appears clearly more often", () => {
  const keys = "1234567890";
  const count = (weakPairs?: Record<string, number>) => {
    let n = 0;
    for (let s = 1; s <= 300; s++) n += stage3Text({ lesson: 21, keys, focus: "67890", rng: mulberry32(s), weakPairs }).split("ou").length - 1;
    return n;
  };
  expect(count({ ou: 1 })).toBeGreaterThan(count() * 1.3);
});
