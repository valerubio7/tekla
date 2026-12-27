import { describe, expect, test } from "bun:test";
import { lessonText } from "./lessonText";
import { ENGLISH_WORDS, SPANISH_WORDS } from "./words";

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const L1 = "fj ";
const L3 = "fjdksl ";
const L4 = "fjdksla; ";
const L6 = "fjdksla;ghei ";
const FULL = "abcdefghijklmnopqrstuvwxyz;,./' ";

const gen = (keys: string, focus: string, seed: number, weak?: Record<string, number>) =>
  lessonText({ keys, focus, weak, rng: seeded(seed) });

describe("lessonText", () => {
  test("only unlocked characters, well-formed, bounded length", () => {
    for (const [keys, focus] of [[L1, "fj"], [L3, "sl"], [L4, "a;"], [L6, "ei"], [FULL, "'"]] as const) {
      for (let seed = 1; seed <= 300; seed++) {
        const t = gen(keys, focus, seed);
        for (const ch of t) expect(keys.includes(ch)).toBe(true);
        expect(t).not.toMatch(/ {2}/);
        expect(t).toBe(t.trim());
        expect(t).not.toMatch(/^[;,./']/);
        expect(t.length).toBeGreaterThanOrEqual(30);
        expect(t.length).toBeLessThanOrEqual(45);
      }
    }
  });

  test("no vowel: groups of 2-4 letters", () => {
    for (let seed = 1; seed <= 200; seed++) {
      for (const w of gen(L3, "sl", seed).split(" ")) {
        expect(w).toMatch(/^[fjdksl]{2,4}$/);
      }
    }
  });

  test("real words appear when available", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 500; seed++) {
      for (const w of gen(L6, "ei", seed).split(" ")) seen.add(w.replace(/[;,./']/g, ""));
    }
    expect(seen.has("sala")).toBe(true);
    expect(seen.has("idea")).toBe(true);
  });

  test("punctuation attaches to words once unlocked", () => {
    let attached = 0;
    for (let seed = 1; seed <= 200; seed++) {
      attached += (gen(L4, ";", seed).match(/[a-z];/g) ?? []).length;
    }
    expect(attached).toBeGreaterThan(0);
  });

  const share = (keys: string, focus: string, ch: string, weak?: Record<string, number>) => {
    let hit = 0;
    let total = 0;
    for (let seed = 1; seed <= 400; seed++) {
      for (const c of gen(keys, focus, seed, weak)) {
        if (c === " ") continue;
        total++;
        if (focus.includes(ch) && c === ch) hit++;
        else if (!focus.includes(ch) && c === ch) hit++;
      }
    }
    return hit / total;
  };

  test("focus keys appear more often (groups)", () => {
    expect(share(L3, "s", "s")).toBeGreaterThan(share(L3, "", "s") * 1.4);
  });

  test("focus keys appear more often (words)", () => {
    expect(share(L4, "k", "k")).toBeGreaterThan(share(L4, "", "k") * 1.3);
  });

  test("weak keys appear more often", () => {
    expect(share(L4, "", "d", { d: 1 })).toBeGreaterThan(share(L4, "", "d") * 1.3);
  });

  test("focus apostrophe: contractions give it real weight in lesson 16", () => {
    let withApostrophe = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const t = gen(FULL, "'", seed);
      if (t.includes("'")) withApostrophe++;
      for (const w of t.split(" ")) {
        // never a leading apostrophe; inside a word it joins letters (don't, it's)
        expect(w).not.toMatch(/^'/);
      }
    }
    expect(withApostrophe).toBeGreaterThan(300 * 0.7);
    const seen = new Set<string>();
    for (let seed = 1; seed <= 300; seed++) for (const w of gen(FULL, "'", seed).split(" ")) seen.add(w);
    expect([...seen].some((w) => /^[a-z]+'[a-z]+$/.test(w))).toBe(true);
  });

  test("no contractions when the apostrophe is not the focus", () => {
    for (let seed = 1; seed <= 200; seed++) expect(gen(FULL, "z", seed)).not.toMatch(/[a-z]'[a-z]/);
  });

  test("deterministic for the same rng sequence", () => {
    expect(gen(L6, "ei", 7)).toBe(gen(L6, "ei", 7));
    expect(gen(L6, "ei", 7)).not.toBe(gen(L6, "ei", 8));
  });
});

describe("lessonText language", () => {
  const only = (a: string[], b: string[]) => new Set(a.filter((w) => !b.includes(w) && w.length >= 6)); // shorter ones also come out of the random pseudo-words
  const spOnly = only(SPANISH_WORDS, ENGLISH_WORDS);
  const enOnly = only(ENGLISH_WORDS, SPANISH_WORDS);
  const words = (language: "en" | "es" | "both") => {
    const out = new Set<string>();
    for (let seed = 1; seed <= 400; seed++)
      for (const w of lessonText({ keys: FULL, focus: "e", rng: seeded(seed), language }).split(" ")) out.add(w);
    return out;
  };
  test("en never yields a Spanish-only word, and does yield English ones", () => {
    const w = words("en");
    for (const x of w) expect(spOnly.has(x)).toBe(false);
    expect([...w].some((x) => enOnly.has(x))).toBe(true);
  });
  test("es never yields an English-only word (nor contractions), and does yield Spanish ones", () => {
    const w = words("es");
    for (const x of w) expect(enOnly.has(x)).toBe(false);
    expect([...w].some((x) => spOnly.has(x))).toBe(true);
    const t = [...Array(300).keys()].map((s) => lessonText({ keys: FULL, focus: "'", rng: seeded(s + 1), language: "es" }));
    for (const x of t) expect(x).not.toMatch(/\w'\w/);
  });
  test("both yields words from both lists; omitted language = both", () => {
    const w = words("both");
    expect([...w].some((x) => spOnly.has(x))).toBe(true);
    expect([...w].some((x) => enOnly.has(x))).toBe(true);
    expect(lessonText({ keys: FULL, focus: "e", rng: seeded(7) })).toBe(lessonText({ keys: FULL, focus: "e", rng: seeded(7), language: "both" }));
  });
  test("deterministic per language and still only unlocked keys", () => {
    for (const language of ["en", "es"] as const) {
      const a = lessonText({ keys: L6, focus: "ei", rng: seeded(3), language });
      expect(a).toBe(lessonText({ keys: L6, focus: "ei", rng: seeded(3), language }));
      for (const ch of a) expect(L6.includes(ch)).toBe(true);
    }
  });
});
