import { PASS_ACCURACY, type KeyOutcome } from "./engine/session";

export type Row = "guia" | "superior" | "inferior";
export type LessonKey = { key: string; finger: string; shifted?: true };
export type Stage = 1 | 2 | 3;
/** What a stage-2/3 lesson assesses instead of new keys: 17 each lowercase letter, 18 the capitals together, 19 the exercise itself; 26 code, 27 commands. */
export type Assesses = "letters" | "capitals" | "sentences" | "code" | "commands";
export type Lesson = { id: number; stage: Stage; row: Row; keys: LessonKey[]; assesses?: Assesses };

export const MIN_EXERCISES = 8;
export const MIN_WPM = 20; // stage 1's threshold, kept for compatibility; use minWpmFor
const STAGE_MIN_WPM: Record<Stage, number> = { 1: 20, 2: 25, 3: 25 };
/** Last lesson id of each stage: a stage is complete when progress.lesson is past it. */
export const STAGE_LAST: Record<Stage, number> = { 1: 16, 2: 19, 3: 27 };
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
// Stage 3 (US layout; digits take the finger of the letter below, symbols the finger of their key).
fset("1`~!", "meñique izquierdo");
fset("2@", "anular izquierdo");
fset("3#", "medio izquierdo");
fset("45$%", "índice izquierdo");
fset("67^&", "índice derecho");
fset("8*<", "medio derecho");
fset("9(>", "anular derecho");
fset("0)-_=+[]{}\\|:\"?", "meñique derecho");
const SHIFTED = new Set(Array.from('!:"?(){}<>+*|&_~$#@%^'));
FINGER[" "] = "pulgares";

const PLAN: [Row, string][] = [
  ["guia", "fj "], ["guia", "dk"], ["guia", "sl"], ["guia", "a;"], ["guia", "gh"],
  ["superior", "ei"], ["superior", "ru"], ["superior", "ty"], ["superior", "wo"], ["superior", "qp"],
  ["inferior", "vm"], ["inferior", "c,"], ["inferior", "bn"], ["inferior", "x."], ["inferior", "z/"],
  ["guia", "'"],
];

const STAGE2: [Row, Assesses][] = [["guia", "letters"], ["guia", "capitals"], ["guia", "sentences"]];

const STAGE3: [Row, string][] = [
  ["superior", "12345"], ["superior", "67890"], ["guia", ':"-?!'],
  ["superior", "()[]{}<>"], ["guia", "=+*|&_\\"], ["superior", "~$#@%^`"],
];

export const LESSONS: readonly Lesson[] = [
  ...PLAN.map(([row, keys], i): Lesson => ({
    id: i + 1,
    stage: 1,
    row,
    keys: Array.from(keys).map((key) => ({ key, finger: FINGER[key]! })),
  })),
  // Stage 2 adds no keys (they are all unlocked); numbering stays global.
  ...STAGE2.map(([row, assesses], i): Lesson => ({ id: PLAN.length + i + 1, stage: 2, row, keys: [], assesses })),
  ...STAGE3.map(([row, keys], i): Lesson => ({
    id: PLAN.length + STAGE2.length + i + 1,
    stage: 3,
    row,
    keys: Array.from(keys).map((key) => ({ key, finger: FINGER[key]!, ...(SHIFTED.has(key) && { shifted: true as const }) })),
  })),
  // 26 and 27 add no keys; they assess real code and real commands.
  ...(["code", "commands"] as const).map((assesses, i): Lesson => ({ id: 26 + i, stage: 3, row: "guia", keys: [], assesses })),
];

// Lesson 28 (stage 3 complete) has no entry: it stays in the last stage.
export const stageOf = (lesson: number): Stage => LESSONS[Math.min(lesson, LESSONS.length) - 1]!.stage;
export const minWpmFor = (lesson: number): number => STAGE_MIN_WPM[stageOf(lesson)];
/** True once every lesson of `stage` is done (lesson 28 = stage 3 complete until stage 4 exists). */
export const stageComplete = (p: Progress, stage: Stage) => p.lesson > STAGE_LAST[stage];

/** All keys of lessons 1..n, space included. */
export const unlockedKeys = (n: number): string[] =>
  LESSONS.slice(0, n).flatMap((l) => l.keys.map((k) => k.key));

export type Progress = {
  lesson: number; // 1..28; 17 = stage 1 complete (start of stage 2); 20 = stage 2 complete (start of stage 3); 28 = stage 3 complete
  passedInLesson: number;
  keyStats: Record<string, boolean[]>; // last STATS_WINDOW outcomes per key, oldest first
  recentWpm: number[]; // best-attempt WPM of the last passed exercises in this lesson
  presented: number; // highest lesson whose presentation was shown (a stage-close slide does not count, see stageClosed)
  stageClosed?: Stage | 0; // highest stage whose close slide was shown; absent in files of the stage-1-only build
  pairStats?: Record<string, boolean[]>; // last STATS_WINDOW outcomes per pair of consecutive lowercase letters (ok = both typed right first time)
  capsRing?: boolean[]; // last STATS_WINDOW outcomes of all uppercase keys together, oldest first (lesson 18's rule)
};

const WEAK_PAIR_WEIGHT = 4;
/** Extra generator weight of `s` from its consecutive a–z pairs, by `weakPairs` (pair -> error rate 0..1). */
export const pairWeight = (s: string, weakPairs: Record<string, number>): number => {
  let w = 0;
  for (const _ in weakPairs) w = 1; // fast exit: no weak pairs, the common case, must not slow the generators
  if (!w) return 0;
  const l = s.toLowerCase();
  w = 0;
  for (let i = 0; i + 1 < l.length; i++) w += (weakPairs[l.slice(i, i + 2)] ?? 0) * WEAK_PAIR_WEIGHT;
  return w;
};

export const defaultProgress = (): Progress => ({ lesson: 1, passedInLesson: 0, keyStats: {}, recentWpm: [], presented: 0 });

/** Stage 1 complete. Kept with its stage-1 meaning (lesson > 16) for existing callers; for the whole curriculum use stageComplete(p, 2) / curriculumDone. */
export const stageDone = (p: Progress) => stageComplete(p, 1);
const curriculumDone = (p: Progress) => p.lesson > LESSONS.length;

/**
 * Close slide pending, if any: 1 = "Fundamentos completos" (entering lesson 17), 2 = stage-2 close (entering lesson 20),
 * 3 = stage-3 close (entering lesson 28).
 * Sequence: completing 16 -> close 1, then lesson 17's slides (presented < 17); completing 19 -> close 2, then lesson 20's slides;
 * completing 27 -> close 3, then fallback texts.
 * `stageClosed` is separate from `presented` so a stage-1-only file with presented 16 or 17 at lesson 17 still gets close 1
 * (parseState clamps its presented to 16 when stageClosed is absent).
 */
export const pendingClose = (p: Progress): Stage | null =>
  stageComplete(p, 1) && (p.stageClosed ?? 0) < 1 ? 1
  : stageComplete(p, 2) && (p.stageClosed ?? 0) < 2 ? 2
  : stageComplete(p, 3) && (p.stageClosed ?? 0) < 3 ? 3
  : null;

export const needsPresentation = (p: Progress) => pendingClose(p) !== null || (!curriculumDone(p) && p.presented < p.lesson);
export const markPresented = (p: Progress): Progress => {
  const close = pendingClose(p);
  if (close === 1) return { ...p, stageClosed: 1 };
  if (close === 2) return { ...p, stageClosed: 2 }; // lesson 20's slides follow
  if (close === 3) return { ...p, stageClosed: 3, presented: p.lesson };
  return { ...p, presented: p.lesson };
};

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

const accurate = (o: readonly boolean[]) => o.length >= STATS_WINDOW && o.filter(Boolean).length / o.length >= PASS_ACCURACY;

function accuracyOk(p: Progress): boolean {
  const lesson = LESSONS[p.lesson - 1]!;
  if (lesson.assesses === "letters") return Array.from("abcdefghijklmnopqrstuvwxyz").every((c) => accurate(p.keyStats[c] ?? []));
  if (lesson.assesses === "capitals") return accurate(p.capsRing ?? []);
  if (lesson.assesses === "sentences" || lesson.assesses === "code" || lesson.assesses === "commands") return true; // a passed exercise already needs PASS_ACCURACY
  return lesson.keys.every(({ key }) => accurate(p.keyStats[key] ?? []));
}

function unlocks(p: Progress): boolean {
  if (p.passedInLesson < MIN_EXERCISES) return false;
  return accuracyOk(p) && p.recentWpm.length > 0 && median(p.recentWpm) >= minWpmFor(p.lesson);
}

/** Records one finished exercise. `keys` is the session's per-position log; `bestWpm` the best attempt's WPM. */
export function recordExercise(p: Progress, ex: { passed: boolean; keys: readonly KeyOutcome[]; bestWpm: number }): Progress {
  if (curriculumDone(p)) return p;
  const keyStats: Record<string, boolean[]> = { ...p.keyStats };
  for (const { expected, ok } of ex.keys) keyStats[expected] = [...(keyStats[expected] ?? []), ok].slice(-STATS_WINDOW);

  let next: Progress = { ...p, keyStats };
  const pairStats: Record<string, boolean[]> = { ...p.pairStats };
  for (let i = 0; i + 1 < ex.keys.length; i++) {
    const [a, b] = [ex.keys[i]!, ex.keys[i + 1]!];
    if (!/^[a-z]$/.test(a.expected) || !/^[a-z]$/.test(b.expected)) continue;
    const pair = a.expected + b.expected;
    pairStats[pair] = [...(pairStats[pair] ?? []), a.ok && b.ok].slice(-STATS_WINDOW);
  }
  if (Object.keys(pairStats).length) next.pairStats = pairStats;
  const caps = ex.keys.filter(({ expected }) => /^[A-Z]$/.test(expected)).map(({ ok }) => ok);
  if (caps.length) next.capsRing = [...(p.capsRing ?? []), ...caps].slice(-STATS_WINDOW);
  if (ex.passed) {
    next = {
      ...next,
      passedInLesson: p.passedInLesson + 1,
      recentWpm: [...p.recentWpm, ex.bestWpm].slice(-WPM_WINDOW),
    };
  }
  return unlocks(next) ? { ...next, lesson: p.lesson + 1, passedInLesson: 0, recentWpm: [] } : next;
}
