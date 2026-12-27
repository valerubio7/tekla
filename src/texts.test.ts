import { expect, test } from "bun:test";
import { TEXTS, pickText } from "./texts";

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
