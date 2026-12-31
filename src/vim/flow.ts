// Pure decisions of the Vim card: alternation, key names, pass/over, texts. The DOM wiring is in main.ts and card.ts.
import { newIds } from "../keyboard";
import type { Slide } from "../presentation";
import { maxKeys, vimLesson, VIM_STAGE_NAMES, type VimExercise } from "./curriculum";
import type { VimState } from "./engine";
import { VIM_DONE, type VimProgress } from "./progress";

export type Kind = "typing" | "vim";

/** S6: with the setting on and the course not done, interruptions alternate typing and Vim; `last` = kind of the previous finished exercise. */
export const nextKind = (vimOn: boolean, vim: VimProgress, last: Kind | null): Kind =>
  vimOn && vim.lesson < VIM_DONE && last === "typing" ? "vim" : "typing";

/** Engine key name of a keydown, or null when the key is not a Vim key (pure modifiers, other chords, arrows, Tab, dead keys). */
export function vimKeyName(ev: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean }): string | null {
  const { key } = ev;
  if (ev.metaKey || ev.altKey) return null;
  if (ev.ctrlKey) return key === "r" ? "Ctrl-r" : null;
  if (key === "Escape" || key === "Backspace" || key === "Enter") return key;
  return [...key].length === 1 ? key : null;
}

/** "passed" when the target is reached (edit: lines equal and normal mode; move: cursor on it); "over" at the key maximum without it. */
export function judge(ex: VimExercise, s: VimState): "passed" | "over" | "play" {
  const done = ex.kind === "move"
    ? s.cursor.line === ex.target.line && s.cursor.col === ex.target.col
    : s.mode === "normal" && s.lines.length === ex.target.length && s.lines.every((l, i) => l === ex.target[i]);
  return done ? "passed" : s.keys >= maxKeys(ex) ? "over" : "play";
}

/** Keys typed, as the design shows them: typed insert text is one run, every other key a token. */
export type KeyTok = { t: string; run: boolean };
const LABEL: Record<string, string> = { Escape: "Esc", " ": "␣", Backspace: "⌫", Enter: "⏎" };
export function pushKey(toks: readonly KeyTok[], key: string, wasInsert: boolean): KeyTok[] {
  const label = LABEL[key] ?? key;
  const run = wasInsert && [...key].length === 1;
  const last = toks[toks.length - 1];
  return run && last?.run ? [...toks.slice(0, -1), { t: last.t + label, run }] : [...toks, { t: label, run }];
}
export function keysText(toks: readonly KeyTok[]): string {
  return toks.length ? `${toks.length > 12 ? "… " : ""}${toks.slice(-12).map((k) => k.t).join(" ")}` : "—";
}

export const counterText = (n: number, ideal: number, max: number, attempt: number): string =>
  `${n} ${n === 1 ? "tecla" : "teclas"} · ideal ${ideal} · máx. ${max}${attempt > 1 ? ` · intento ${attempt} de 3` : ""}`;

/** Task line split at `code` marks. */
export const taskParts = (task: string): { text: string; code: boolean }[] =>
  task.split("`").map((text, i) => ({ text, code: i % 2 === 1 })).filter((p) => p.text);

export const vimTag = (lesson: number): string => `Vim · V${lesson} de 18 · ${VIM_STAGE_NAMES[vimLesson(lesson).stage]}`;

// shortcut: language guessed from the text (the bank has no file names); tune the patterns when a language is added.
export function fileOf(lines: readonly string[]): string {
  const t = lines.join("\n");
  const ts = /\b(const|function|interface)\b/.test(t);
  if (!ts && /\b(fn|let mut|struct|use std)\b|println!/.test(t)) return "main.rs";
  if (/\b(func|package)\b|:= /.test(t)) return "main.go";
  if (!ts && /^\s*(def|class|for|print)\b|^items =/m.test(t)) return "main.py";
  return "main.ts";
}

/** S5: the lesson's slides as Enter-advanced explanation slides; the keyboard marks the keys of the slide (Esc is not drawn). */
export function vimSlides(lesson: number): Slide[] {
  return vimLesson(lesson).slides.map(({ title, body, mark }) => ({
    title, body, wait: null,
    keys: { hlKeys: mark === "Escape" ? [] : [...new Set([...mark].flatMap((c) => newIds(c)))] },
  }));
}
