import { PASS_ACCURACY, type KeyOutcome } from "./engine/session";

export type Row = "guia" | "superior" | "inferior";
export type LessonKey = { key: string; finger: string };
export type Lesson = { id: number; row: Row; keys: LessonKey[] };

export const MIN_EXERCISES = 8;
export const MIN_WPM = 20;
export const STATS_WINDOW = 30;
const WPM_WINDOW = 3;

// One fixed finger per key (docs/product.md "Lecciones de la etapa 1").
const FINGER: Record<string, string> = {};
const fset = (keys: string, finger: string) => {
  for (const k of keys) FINGER[k] = finger;
};
fset("qaz", "meñique izquierdo");
fset("wsx", "anular izquierdo");
fset("edc", "medio izquierdo");
fset("rtfgvb", "índice izquierdo");
fset("yuhjnm", "índice derecho");
fset("ik,", "medio derecho");
fset("ol.", "anular derecho");
fset("p;/'", "meñique derecho");
FINGER[" "] = "pulgares";

const PLAN: [Row, string][] = [
  ["guia", "fj "], ["guia", "dk"], ["guia", "sl"], ["guia", "a;"], ["guia", "gh"],
  ["superior", "ei"], ["superior", "ru"], ["superior", "ty"], ["superior", "wo"], ["superior", "qp"],
  ["inferior", "vm"], ["inferior", "c,"], ["inferior", "bn"], ["inferior", "x."], ["inferior", "z/"],
  ["guia", "'"],
];

export const LESSONS: readonly Lesson[] = PLAN.map(([row, keys], i) => ({
  id: i + 1,
  row,
  keys: Array.from(keys).map((key) => ({ key, finger: FINGER[key]! })),
}));

/** All keys of lessons 1..n, space included. */
export const unlockedKeys = (n: number): string[] =>
  LESSONS.slice(0, n).flatMap((l) => l.keys.map((k) => k.key));

export type Progress = {
  lesson: number; // 1..16; 17 = stage 1 complete
  passedInLesson: number;
  keyStats: Record<string, boolean[]>; // last STATS_WINDOW outcomes per key, oldest first
  recentWpm: number[]; // best-attempt WPM of the last passed exercises in this lesson
  presented: number; // highest lesson whose presentation was shown
};

export const defaultProgress = (): Progress => ({ lesson: 1, passedInLesson: 0, keyStats: {}, recentWpm: [], presented: 0 });

export const stageDone = (p: Progress) => p.lesson > LESSONS.length;

export const needsPresentation = (p: Progress) => p.presented < p.lesson;
export const markPresented = (p: Progress): Progress => ({ ...p, presented: p.lesson });

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

function unlocks(p: Progress): boolean {
  if (p.passedInLesson < MIN_EXERCISES) return false;
  const keysOk = LESSONS[p.lesson - 1]!.keys.every(({ key }) => {
    const o = p.keyStats[key] ?? [];
    return o.length >= STATS_WINDOW && o.filter(Boolean).length / o.length >= PASS_ACCURACY;
  });
  return keysOk && p.recentWpm.length > 0 && median(p.recentWpm) >= MIN_WPM;
}

/** Records one finished exercise. `keys` is the session's per-position log; `bestWpm` the best attempt's WPM. */
export function recordExercise(p: Progress, ex: { passed: boolean; keys: readonly KeyOutcome[]; bestWpm: number }): Progress {
  if (stageDone(p)) return p;
  const keyStats: Record<string, boolean[]> = { ...p.keyStats };
  for (const { expected, ok } of ex.keys) keyStats[expected] = [...(keyStats[expected] ?? []), ok].slice(-STATS_WINDOW);

  let next: Progress = { ...p, keyStats };
  if (ex.passed) {
    next = {
      ...next,
      passedInLesson: p.passedInLesson + 1,
      recentWpm: [...p.recentWpm, ex.bestWpm].slice(-WPM_WINDOW),
    };
  }
  return unlocks(next) ? { ...next, lesson: p.lesson + 1, passedInLesson: 0, recentWpm: [] } : next;
}
