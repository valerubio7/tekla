import { describe, expect, test } from "bun:test";
import { SENTENCES } from "./words";
import { compareLine, transferDue, transferResult, transferText, TRANSFER_KEEP, TRANSFER_SECONDS, transferLimitMinutes } from "./transfer";
import { parseSettings } from "./settings";

const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

test("transferDue: false below 20 recorded exercises, true from 20", () => {
  expect(transferDue(0)).toBe(false);
  expect(transferDue(19)).toBe(false);
  expect(transferDue(20)).toBe(true);
  expect(transferDue(25)).toBe(true); // a postponed test stays due
});

test("transferText: 400-500 chars of SENTENCES, deterministic per rng, no repeated sentence", () => {
  for (let s = 1; s < 50; s++) {
    const t = transferText(seeded(s));
    expect(t.length).toBeGreaterThanOrEqual(400);
    expect(t.length).toBeLessThanOrEqual(500);
    const parts = t.split(/(?<=[.,]) /); // sentences end with "." in the pool
    expect(t).toMatch(/^[\x20-\x7e]+$/);
    expect(parts.length).toBeGreaterThan(8);
    expect(transferText(seeded(s))).toBe(t);
  }
  expect(new Set(Array.from({ length: 30 }, (_, s) => transferText(seeded(s + 1)))).size).toBeGreaterThan(20);
  const t = transferText(seeded(3));
  const used = SENTENCES.filter((x) => t.includes(x));
  expect(used.join(" ").length).toBeGreaterThan(300);
});

test("transferResult: wpm = correct chars / 5 per minute, accuracy = correct / (correct + errors)", () => {
  expect(transferResult(7, 190, 10, 60_000)).toEqual({ at: 7, wpm: 38, accuracy: 0.95 });
  expect(transferResult(7, 100, 0, 30_000)).toEqual({ at: 7, wpm: 40, accuracy: 1 });
  expect(transferResult(7, 0, 0, 60_000)).toEqual({ at: 7, wpm: 0, accuracy: 0 });
  expect(transferResult(7, 10, 0, 0).wpm).toBe(0);
});

test("compareLine: first test, gain, loss, same", () => {
  const cur = { at: 2, wpm: 38.4, accuracy: 0.97 };
  expect(compareLine(undefined, cur)).toBe("38 ppm · 97 %. Primera prueba.");
  expect(compareLine({ at: 1, wpm: 34, accuracy: 0.9 }, cur)).toBe("38 ppm · 97 %. +4 ppm desde la última prueba.");
  expect(compareLine({ at: 1, wpm: 41, accuracy: 0.9 }, cur)).toBe("38 ppm · 97 %. -3 ppm desde la última prueba.");
  expect(compareLine({ at: 1, wpm: 38, accuracy: 0.9 }, cur)).toBe("38 ppm · 97 %. ±0 ppm desde la última prueba.");
});

test("TRANSFER_KEEP is 20", () => expect(TRANSFER_KEEP).toBe(20));

describe("transferLimitMinutes (emergency limit during a transfer test)", () => {
  test("never below 2 minutes so the 60 s test and its result fit, never above the configured limit otherwise", () => {
    expect(transferLimitMinutes(1)).toBe(2);
    expect(transferLimitMinutes(2)).toBe(2);
    expect(transferLimitMinutes(3)).toBe(3);
    expect(transferLimitMinutes(10)).toBe(10);
  });
});

test("transferLimitMinutes stays inside Rust's 1..10 clamp and fits the 60 s run for every legal cardMinutes", () => {
  for (let c = 1; c <= 10; c++) {
    const m = transferLimitMinutes(parseSettings(JSON.stringify({ cardMinutes: c })).cardMinutes);
    expect(m).toBe(Math.max(c, 2));
    expect(m).toBeLessThanOrEqual(10);
    expect(m * 60).toBeGreaterThan(TRANSFER_SECONDS + 1 + 3);
  }
});
