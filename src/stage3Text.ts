import { pairWeight } from "./curriculum";
import { COMMAND_SAMPLES, CODE_SAMPLES } from "./codeSamples";
import { COMMON_WORDS, ENGLISH_WORDS } from "./words";

export interface Stage3TextOptions {
  lesson: number; // 20..27
  /** Stage-3 keys unlocked so far; letters, space and . , ' are always allowed. */
  keys: string;
  /** The lesson's new keys. */
  focus: string;
  /** Key -> error rate 0..1. */
  weak?: Record<string, number>;
  /** Pair of consecutive letters -> error rate 0..1. */
  weakPairs?: Record<string, number>;
  rng: () => number;
  /** Target length; default 30–60 chars chosen from rng. */
  length?: number;
}

const MIN_LEN = 30;
const MAX_LEN = 60;
const FOCUS_WEIGHT = 6;
const WEAK_WEIGHT = 4;
const TOKEN_CHANCE = 0.5;
const ALWAYS = /[A-Za-z .,']/;
const WORDS = [...new Set([...COMMON_WORDS, ...ENGLISH_WORDS])];
const LANGS = Object.values(CODE_SAMPLES);

const TOKENS = [
  "2026", "404", "8080", "3.14", "1960", "42", "153", "7.5", "100", "365", "9000", "10.0.1",
  '"hello"', "ok?", "wait!", "key: value", "x - y", "why?", '"yes"', "stop!", "re-run", "a: 1", "no!",
  "fn(a[0])", "{ ok }", "<div>", "(1 + 2)", "[1, 2]", "list[i]", "{ a: 1 }", "</p>", "f(x)", "<b>", "arr[0]",
  "a == b", "x += 1", "a && b", "snake_case", "C:\\temp", "a | b", "x * y", "n = 5", "a != b", "i++", "x -= 2", "max_len", "a || b",
  "~/.config", "$HOME", "#tag", "user@host", "50%", "^C", "`ls`", "@home", "$PATH", "#1", "100%", "~/bin", "mail@site.com",
];

function pick<T>(items: T[], weights: number[], rng: () => number): T {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i] ?? 0;
    if (r < 0) return items[i] as T;
  }
  return items[items.length - 1] as T;
}

export function stage3Text({ lesson, keys, focus, weak = {}, weakPairs = {}, rng, length }: Stage3TextOptions): string {
  if (lesson === 26) {
    const list = LANGS[Math.floor(rng() * LANGS.length)]!;
    return list[Math.floor(rng() * list.length)]!;
  }
  if (lesson === 27) return COMMAND_SAMPLES[Math.floor(rng() * COMMAND_SAMPLES.length)]!;

  const target = Math.min(MAX_LEN, length ?? MIN_LEN + Math.floor(rng() * (MAX_LEN - MIN_LEN + 1)));
  const allowed = (s: string) => [...s].every((c) => ALWAYS.test(c) || keys.includes(c));
  const weight = (s: string) => {
    let w = 1;
    for (const c of s) w += (focus.includes(c) ? FOCUS_WEIGHT : 0) + (weak[c] ?? weak[c.toLowerCase()] ?? 0) * WEAK_WEIGHT;
    return w + pairWeight(s, weakPairs);
  };

  const digits = [...keys].filter((c) => c >= "0" && c <= "9");
  const number = () => {
    const n = 2 + Math.floor(rng() * 3);
    let s = "";
    for (let i = 0; i < n; i++) s += pick(digits, digits.map(weight), rng);
    return s;
  };
  const tokens = TOKENS.filter(allowed);
  const hasFocus = (s: string) => [...s].some((c) => focus.includes(c));
  const token = (max: number) => {
    const fit = tokens.filter((t) => t.length <= max);
    if (digits.length && rng() < 1 / (fit.length / 6 + 1)) {
      const n = number();
      if (n.length <= max) return n;
    }
    return fit.length ? pick(fit, fit.map(weight), rng) : undefined;
  };
  const word = (max: number) => {
    const fit = WORDS.filter((w) => w.length <= max);
    return pick(fit, fit.map(weight), rng);
  };

  const parts: string[] = [];
  let len = 0;
  while (len < target) {
    const room = MAX_LEN - len - (len ? 1 : 0);
    if (room < 1) break;
    const first = parts.length === 0;
    let w = first || rng() < TOKEN_CHANCE ? token(room) : undefined;
    w ??= word(room);
    parts.push(w);
    len += w.length + (len ? 1 : 0);
  }
  // guarantee one focus key per line when a token can carry it
  if (focus && !parts.some(hasFocus)) {
    // same-or-longer, so the line never drops below its length
    const old = parts[0]!.length;
    const fit = tokens.filter((t) => hasFocus(t) && t.length >= old && t.length <= old + MAX_LEN - len);
    if (fit.length) parts[0] = pick(fit, fit.map(weight), rng);
  }
  return parts.join(" ");
}
