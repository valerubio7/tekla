import { expect, test } from "bun:test";
import { TEXTS, maintenanceText, pickText } from "./texts";

test("every text is ASCII", () => {
  for (const t of TEXTS) expect(t).toMatch(/^[\x20-\x7e]+$/);
});

test("no Spanish sentence remains", () => {
  for (const t of TEXTS) expect(t).not.toMatch(/\b(el|una|del|corregir|manzana|año)\b/i);
});

test("pickText can return every text", () => {
  const seen = new Set<string>();
  for (let i = 0; i < 2000; i++) seen.add(pickText());
  expect(seen.size).toBe(TEXTS.length);
});

// Maintenance (after the course): mixes sentences, symbol text, code and commands instead of the 6 fixed texts.
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

test("maintenanceText mixes every kind and goes well beyond the fixed texts", () => {
  const rng = seeded(7);
  const out = Array.from({ length: 400 }, () => maintenanceText({ weak: {}, rng }));
  for (const t of out) {
    expect(t).toMatch(/^[\x20-\x7e]+$/);
    expect(t).toBe(t.trim());
  }
  expect(new Set(out).size).toBeGreaterThan(100);
  expect(out.some((t) => /^[A-Z][^|$]*\.$/.test(t))).toBe(true); // a sentence
  expect(out.some((t) => /\b(git|ls|grep|cd)\b/.test(t))).toBe(true); // a command
  expect(out.some((t) => /=>|fn |def |:=/.test(t))).toBe(true); // a code line
  expect(out.some((t) => /[0-9]/.test(t) && /[~$#@%^]/.test(t))).toBe(true); // symbol text
});

test("maintenanceText is deterministic for a given rng and favours weak keys", () => {
  const a = Array.from({ length: 20 }, ((r) => () => maintenanceText({ weak: {}, rng: r }))(seeded(3)));
  const b = Array.from({ length: 20 }, ((r) => () => maintenanceText({ weak: {}, rng: r }))(seeded(3)));
  expect(a).toEqual(b);
  const count = (weak: Record<string, number>) => {
    const rng = seeded(11);
    return Array.from({ length: 600 }, () => maintenanceText({ weak, rng })).join("").split("@").length - 1;
  };
  expect(count({ "@": 0.5 })).toBeGreaterThan(count({}) * 1.3);
});

test("maintenanceText favours weak pairs", () => {
  const count = (weakPairs?: Record<string, number>) => {
    let n = 0;
    for (let s = 1; s <= 300; s++) { let a = s * 7919; const rng = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; n += maintenanceText({ weak: {}, weakPairs, rng }).split("ou").length - 1; }
    return n;
  };
  expect(count({ ou: 1 })).toBeGreaterThan(count() * 1.2);
});
