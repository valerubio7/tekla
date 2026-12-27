import { expect, test } from "bun:test";
import { ENGLISH_TEXTS, NEUTRAL_TEXTS, SPANISH_TEXTS, TEXTS, pickText } from "./texts";

const ASCII = /^[\x20-\x7e]+$/;
const seen = (compose: boolean, lang: "en" | "es" | "both") => {
  const s = new Set<string>();
  for (let i = 0; i < 3000; i++) s.add(pickText(compose, lang));
  return s;
};

test("without compose only ASCII texts are picked", () => {
  for (let i = 0; i < 200; i++) expect(pickText(false)).toMatch(ASCII);
});

test("with compose every text can be picked, including non-ASCII", () => {
  expect(seen(true, "both").size).toBe(TEXTS.length);
  expect(pickText(true)).toBeDefined();
});

test("en: English texts and ASCII code/commands only, never Spanish or ñ/accents", () => {
  const s = seen(true, "en");
  for (const t of s) expect(t).toMatch(ASCII);
  for (const t of ENGLISH_TEXTS) expect(s.has(t)).toBe(true);
  for (const t of SPANISH_TEXTS) expect(s.has(t)).toBe(false);
});

test("es: Spanish texts plus code/commands, never English prose", () => {
  const s = seen(true, "es");
  for (const t of [...SPANISH_TEXTS, ...NEUTRAL_TEXTS]) expect(s.has(t)).toBe(true);
  for (const t of ENGLISH_TEXTS) expect(s.has(t)).toBe(false);
});

test("es without compose: no Spanish prose (needs ñ/accents), falls back to ASCII code/commands", () => {
  const s = seen(false, "es");
  expect(s.size).toBeGreaterThan(0);
  for (const t of s) {
    expect(t).toMatch(ASCII);
    expect(NEUTRAL_TEXTS).toContain(t);
  }
});

test("en without compose: English texts and ASCII code", () => {
  const s = seen(false, "en");
  for (const t of s) expect(t).toMatch(ASCII);
  for (const t of ENGLISH_TEXTS) expect(s.has(t)).toBe(true);
});
