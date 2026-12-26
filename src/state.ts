import { defaultProgress, LESSONS, type Progress } from "./curriculum";

export type Attempt = { accuracy: number; wpm: number; errors: number };
export type HistoryEntry = { at: number; text: string; outcome: "passed" | "released"; attempts: Attempt[] };
export type State = {
  lastFinishedAt: number;
  postponesUsed: number;
  postponedUntil: number;
  history: HistoryEntry[];
  version?: number; // absent in files written before the lessons
  progress?: Progress; // absent = default progress, see progressOf
};

export const progressOf = (s: State): Progress => s.progress ?? defaultProgress();

const fresh = (now: number): State => ({ lastFinishedAt: now, postponesUsed: 0, postponedUntil: 0, history: [] });

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

const isAttempt = (v: unknown) => isObj(v) && isNum(v.accuracy) && isNum(v.wpm) && isNum(v.errors);
const isEntry = (v: unknown) =>
  isObj(v) &&
  isNum(v.at) &&
  typeof v.text === "string" &&
  (v.outcome === "passed" || v.outcome === "released") &&
  Array.isArray(v.attempts) &&
  v.attempts.every(isAttempt);

const isProgress = (v: unknown): v is Progress =>
  isObj(v) &&
  Number.isInteger(v.lesson) &&
  (v.lesson as number) >= 1 &&
  (v.lesson as number) <= LESSONS.length + 1 &&
  isNum(v.passedInLesson) &&
  isNum(v.presented) &&
  Array.isArray(v.recentWpm) &&
  v.recentWpm.every(isNum) &&
  isObj(v.keyStats) &&
  Object.values(v.keyStats).every((o) => Array.isArray(o) && o.every((b) => typeof b === "boolean"));

// Trust boundary: the file can be hand-edited or truncated, so every field is checked.
export function parseState(raw: string | null, now: number): { state: State; corrupt: boolean } {
  if (raw === null) return { state: fresh(now), corrupt: false };
  try {
    const v: unknown = JSON.parse(raw);
    if (
      isObj(v) &&
      isNum(v.lastFinishedAt) &&
      isNum(v.postponesUsed) &&
      isNum(v.postponedUntil) &&
      Array.isArray(v.history) &&
      v.history.every(isEntry)
    ) {
      // Lesson fields are optional: invalid ones are dropped (default progress), never quarantining the history.
      const { version, progress, ...base } = v;
      const state = { ...base } as State;
      if (isNum(version)) state.version = version;
      if (isProgress(progress)) state.progress = progress;
      return { state, corrupt: false };
    }
  } catch {
    // invalid JSON: falls through to corrupt
  }
  return { state: fresh(now), corrupt: true };
}

export const serializeState = (state: State) => JSON.stringify(state, null, 2);
