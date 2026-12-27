import type { Settings } from "./settings";

export const SPANISH_TEXTS = [
  "El niño comió una manzana en el jardín.",
  "La canción del pingüino sonó mañana.",
];
export const ENGLISH_TEXTS = [
  "The quick brown fox jumps over the lazy dog.",
  "Typing without looking is a habit, not a talent.",
];
// Code and commands are language-neutral.
export const NEUTRAL_TEXTS = [
  "const total = items.reduce((a, b) => a + b, 0);",
  "if (user?.name !== undefined) { return user.name; }",
  'git commit -m "fix: corregir el año"',
  "ls -la | grep '.ts' | wc -l",
];
export const TEXTS = [...SPANISH_TEXTS, ...ENGLISH_TEXTS, ...NEUTRAL_TEXTS];

const ASCII = /^[\x20-\x7e]+$/;

export function pickText(hasCompose: boolean, language: Settings["language"] = "both") {
  const byLanguage = language === "en" ? [...ENGLISH_TEXTS, ...NEUTRAL_TEXTS] : language === "es" ? [...SPANISH_TEXTS, ...NEUTRAL_TEXTS] : TEXTS;
  // English has no ñ/accents, even in a command; without compose nothing non-ASCII can be typed.
  let pool = hasCompose && language !== "en" ? byLanguage : byLanguage.filter((t) => ASCII.test(t));
  if (pool.length === 0) pool = NEUTRAL_TEXTS.filter((t) => ASCII.test(t));
  return pool[Math.floor(Math.random() * pool.length)]!;
}
