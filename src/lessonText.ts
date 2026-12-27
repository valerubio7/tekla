import type { Settings } from "./settings";
import { ENGLISH_WORDS, SPANISH_WORDS } from "./words";

export interface LessonTextOptions {
  /** Unlocked keys: letters, `; , . / '` and space. */
  keys: string;
  /** The lesson's new keys. */
  focus: string;
  /** Key -> error rate 0..1. */
  weak?: Record<string, number>;
  rng: () => number;
  /** Target length; default 30–45 chars chosen from rng. */
  length?: number;
  /** Which word list the real words come from; default both. */
  language?: Settings["language"];
}

const MIN_LEN = 30;
const MAX_LEN = 45;
const VOWELS = "aeiou";
const PUNCT = ";,./'";
const FOCUS_WEIGHT = 3;
const WEAK_WEIGHT = 4;
const CONTRACTION_CHANCE = 0.4;
const CONTRACTIONS = ["don't", "it's", "i'm", "can't", "isn't", "let's", "we're", "that's", "you're", "won't", "didn't", "he's", "she's", "i'll", "i've", "they're"];

function pick<T>(items: T[], weights: number[], rng: () => number): T {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i] ?? 0;
    if (r < 0) return items[i] as T;
  }
  return items[items.length - 1] as T;
}

export function lessonText({ keys, focus, weak = {}, rng, length, language = "both" }: LessonTextOptions): string {
  const letters = [...new Set(keys)].filter((c) => c >= "a" && c <= "z");
  const punct = [...new Set(keys)].filter((c) => PUNCT.includes(c));
  const weight = (c: string) => (focus.includes(c) ? FOCUS_WEIGHT : 1) + (weak[c] ?? 0) * WEAK_WEIGHT;
  const vowels = letters.filter((c) => VOWELS.includes(c));
  const consonants = letters.filter((c) => !VOWELS.includes(c));
  const letter = (pool: string[]) => pick(pool, pool.map(weight), rng);
  const span = (min: number, max: number) => min + Math.floor(rng() * (max - min + 1));

  const real = [...new Set([...(language === "en" ? [] : SPANISH_WORDS), ...(language === "es" ? [] : ENGLISH_WORDS)])].filter(
    (w) => w.length >= 2 && [...w].every((c) => letters.includes(c)),
  );
  const realWeights = real.map((w) => [...w].reduce((s, c) => s + weight(c) - 1, 1));

  const group = (max: number) => {
    let s = "";
    for (let n = span(2, Math.min(4, max)); n > 0; n--) s += letter(letters);
    return s;
  };

  const pseudo = (max: number) => {
    if (vowels.length === 0 || consonants.length === 0) return group(max);
    let s = "";
    const target = span(2, Math.min(6, max));
    while (s.length < target) {
      s += letter(consonants) + letter(vowels);
      if (s.length < target && rng() < 0.3) s += letter(consonants);
    }
    return s.slice(0, target);
  };

  // The apostrophe only attaches after a word, so as the focus it needs real words that contain it.
  const contractions = language !== "es" && focus.includes("'") && punct.includes("'")
    ? CONTRACTIONS.filter((w) => [...w].every((c) => c === "'" || letters.includes(c)))
    : [];

  const word = (max: number) => {
    if (vowels.length === 0) return group(max);
    const fitting = contractions.filter((w) => w.length <= max);
    if (fitting.length > 0 && rng() < CONTRACTION_CHANCE) return fitting[Math.floor(rng() * fitting.length)]!;
    const fit = real.map((w, i) => (w.length <= max ? (realWeights[i] ?? 0) : 0));
    if (fit.some((w) => w > 0) && rng() < 0.6) return pick(real, fit, rng);
    return pseudo(max);
  };

  if (letters.length === 0) return "";
  const target = Math.min(MAX_LEN, length ?? span(MIN_LEN, MAX_LEN));
  let text = "";
  while (text.length < target) {
    const room = MAX_LEN - text.length - (text ? 1 : 0);
    if (room < 2) break;
    const mark = text && room >= 3 && vowels.length > 0 && punct.length > 0 && rng() < 0.12;
    let w = word(mark ? room - 1 : room);
    if (mark) w += punct[Math.floor(rng() * punct.length)];
    text += (text ? " " : "") + w;
  }
  return text;
}
