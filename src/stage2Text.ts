import { pairWeight } from "./curriculum";
import { CAPITAL_WORDS, COMMON_WORDS, ENGLISH_WORDS, SENTENCES } from "./words";

export interface Stage2TextOptions {
  lesson: 17 | 18 | 19;
  /** Letter -> error rate 0..1. */
  weak?: Record<string, number>;
  /** Pair of consecutive letters -> error rate 0..1. */
  weakPairs?: Record<string, number>;
  rng: () => number;
  /** Target length; default 35–60 chars chosen from rng. */
  length?: number;
}

const MIN_LEN = 35;
const MAX_LEN = 60;
const WEAK_WEIGHT = 4;
const BIGRAM_WEIGHT = 1;
const CAPITAL_CHANCE = 1 / 3;
const BIGRAMS = ["th", "he", "in", "er", "an", "re", "on", "at"];
const WORDS = [...new Set([...COMMON_WORDS, ...ENGLISH_WORDS])];

function pick<T>(items: T[], weights: number[], rng: () => number): T {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i] ?? 0;
    if (r < 0) return items[i] as T;
  }
  return items[items.length - 1] as T;
}

export function stage2Text({ lesson, weak = {}, weakPairs = {}, rng, length }: Stage2TextOptions): string {
  const target = Math.min(MAX_LEN, length ?? MIN_LEN + Math.floor(rng() * (MAX_LEN - MIN_LEN + 1)));

  const weight = (w: string) => {
    const lower = w.toLowerCase();
    let s = 1;
    for (const c of lower) s += (weak[c] ?? 0) * WEAK_WEIGHT;
    for (const b of BIGRAMS) if (lower.includes(b)) s += BIGRAM_WEIGHT;
    return s + pairWeight(w, weakPairs);
  };
  const choose = (pool: string[], max: number) => {
    const fit = pool.filter((w) => w.length <= max);
    if (fit.length === 0) return choose(WORDS, max); // a capital that no longer fits
    return pick(fit, fit.map(weight), rng);
  };

  if (lesson === 19) {
    const parts: string[] = [];
    let len = 0;
    while (len < target) {
      const room = MAX_LEN - len - (len ? 1 : 0);
      const fit = SENTENCES.filter((s) => s.length <= room);
      if (fit.length === 0) break;
      const s = fit[Math.floor(rng() * fit.length)]!;
      parts.push(s);
      len += s.length + (len ? 1 : 0);
    }
    return parts.join(" ");
  }

  const words: string[] = [];
  let len = 0;
  while (len < target) {
    const room = MAX_LEN - len - (len ? 1 : 0);
    if (room < 1) break;
    const capital = lesson === 18 && rng() < CAPITAL_CHANCE;
    const w = choose(capital ? CAPITAL_WORDS : WORDS, room);
    words.push(w);
    len += w.length + (len ? 1 : 0);
  }
  if (lesson === 18 && !words.some((w) => /^[A-Z]/.test(w))) {
    words[0] = words[0]![0]!.toUpperCase() + words[0]!.slice(1);
  }
  return words.join(" ");
}
