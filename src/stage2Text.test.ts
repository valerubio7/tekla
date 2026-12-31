import { describe, expect, test } from "bun:test";
import { stage2Text } from "./stage2Text";
import { COMMON_WORDS, ENGLISH_WORDS } from "./words";

function mulberry32(a: number): () => number {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const LESSONS = [17, 18, 19] as const;
const seeds = Array.from({ length: 300 }, (_, i) => i + 1);
const BIGRAMS = ["th", "he", "in", "er", "an", "re", "on", "at"];

describe("stage2Text", () => {
  test("lengths 35-60, single spaces, trimmed, deterministic", () => {
    for (const lesson of LESSONS)
      for (const s of seeds) {
        const t = stage2Text({ lesson, weak: {}, rng: mulberry32(s) });
        expect(t.length).toBeGreaterThanOrEqual(35);
        expect(t.length).toBeLessThanOrEqual(60);
        expect(t).toBe(t.trim());
        expect(t).not.toContain("  ");
        expect(stage2Text({ lesson, weak: {}, rng: mulberry32(s) })).toBe(t);
      }
  });

  test("explicit length is respected as a lower bound within max 60", () => {
    for (const lesson of LESSONS) {
      const t = stage2Text({ lesson, weak: {}, rng: mulberry32(3), length: 40 });
      expect(t.length).toBeGreaterThanOrEqual(40);
      expect(t.length).toBeLessThanOrEqual(60);
    }
  });

  test("17: lowercase letters and spaces only", () => {
    for (const s of seeds) expect(stage2Text({ lesson: 17, weak: {}, rng: mulberry32(s) })).toMatch(/^[a-z]+( [a-z]+)*$/);
  });

  test("17: weak letters and frequent bigrams are over-represented", () => {
    const words = (weak: Record<string, number>) => {
      const out: string[] = [];
      for (const s of seeds) out.push(...stage2Text({ lesson: 17, weak, rng: mulberry32(s) }).split(" "));
      return out;
    };
    const share = (ws: string[], f: (w: string) => boolean) => ws.filter(f).length / ws.length;
    const hasW = (w: string) => w.includes("w");
    const hasBi = (w: string) => BIGRAMS.some((b) => w.includes(b));
    const base = words({});
    const weak = words({ w: 0.9 });
    const pool = [...new Set([...ENGLISH_WORDS, ...COMMON_WORDS])];
    const uniformBi = pool.filter(hasBi).length / pool.length;
    expect(share(weak, hasW)).toBeGreaterThan(share(base, hasW) * 1.3);
    expect(share(base, hasBi)).toBeGreaterThan(uniformBi * 1.15);
  });

  test("18: letters and spaces, roughly 1 in 3 capitalised, at least one capital", () => {
    let caps = 0, total = 0;
    for (const s of seeds) {
      const t = stage2Text({ lesson: 18, weak: {}, rng: mulberry32(s) });
      expect(t).toMatch(/^[A-Za-z]+( [A-Za-z]+)*$/);
      const ws = t.split(" ");
      const c = ws.filter((w) => /^[A-Z]/.test(w)).length;
      expect(c).toBeGreaterThanOrEqual(1);
      caps += c; total += ws.length;
      for (const w of ws) expect(w.slice(1)).not.toMatch(/[A-Z]/);
    }
    expect(caps / total).toBeGreaterThan(0.25);
    expect(caps / total).toBeLessThan(0.45);
  });

  test("19: full sentences with capital start and period end, allowed chars", () => {
    for (const s of seeds) {
      const t = stage2Text({ lesson: 19, weak: {}, rng: mulberry32(s) });
      expect(t).toMatch(/^[A-Za-z .,']+$/);
      expect(t).toMatch(/^[A-Z]/);
      expect(t).toMatch(/\.$/);
      for (const sentence of t.split(/(?<=\.) /)) {
        expect(sentence).toMatch(/^[A-Z][^.]*\.$/);
      }
    }
  });
});

test("stage2Text: a weak pair appears clearly more often", () => {
  const count = (weakPairs?: Record<string, number>) => {
    let n = 0;
    for (let s = 1; s <= 300; s++) n += stage2Text({ lesson: 17, rng: mulberry32(s), weakPairs }).split("ou").length - 1;
    return n;
  };
  expect(count({ ou: 1 })).toBeGreaterThan(count() * 1.3);
});
