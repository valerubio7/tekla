import { expect, test } from "bun:test";
import { TEXTS, pickText } from "./texts";

test("without compose only ASCII texts are picked", () => {
  for (let i = 0; i < 200; i++) expect(pickText(false)).toMatch(/^[\x20-\x7e]+$/);
});

test("with compose every text can be picked, including non-ASCII", () => {
  const seen = new Set<string>();
  for (let i = 0; i < 2000; i++) seen.add(pickText(true));
  expect(seen.size).toBe(TEXTS.length);
});
