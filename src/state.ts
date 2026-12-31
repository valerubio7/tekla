import { VIM_DONE, VIM_PASS_COUNT, type VimProgress } from "./vim/progress";
import { TRANSFER_KEEP, type TransferProgress } from "./transfer";
import { defaultProgress, LESSONS, STATS_WINDOW, type Progress } from "./curriculum";

export type Attempt = { accuracy: number; wpm: number; errors: number };
export type HistoryEntry = { at: number; text: string; outcome: "passed" | "released"; attempts: Attempt[] };
export type State = {
  lastFinishedAt: number;
  postponesUsed: number;
  postponedUntil: number;
  history: HistoryEntry[];
  version?: number; // absent in files written before the lessons
  progress?: Progress; // absent = default progress, see progressOf
  vim?: VimProgress; // Vim course progress; absent = not started
  transfer?: TransferProgress; // transfer test counter and last results; absent = no exercise counted yet
};

export const progressOf = (s: State): Progress => s.progress ?? defaultProgress();

const fresh = (now: number): State => ({ lastFinishedAt: now, postponesUsed: 0, postponedUntil: 0, history: [] });

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isCount = (v: unknown, max = Infinity) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max;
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
  isCount(v.passedInLesson) &&
  isCount(v.presented, LESSONS.length + 1) &&
  (v.stageClosed === undefined || v.stageClosed === 0 || v.stageClosed === 1 || v.stageClosed === 2 || v.stageClosed === 3) &&
  (v.capsRing === undefined || (Array.isArray(v.capsRing) && v.capsRing.every((b) => typeof b === "boolean"))) &&
  Array.isArray(v.recentWpm) &&
  v.recentWpm.every((w) => isNum(w) && w >= 0) &&
  isObj(v.keyStats) &&
  Object.values(v.keyStats).every((o) => Array.isArray(o) && o.every((b) => typeof b === "boolean"));

const isVimProgress = (v: unknown): v is VimProgress =>
  isObj(v) &&
  Number.isInteger(v.lesson) && (v.lesson as number) >= 1 && (v.lesson as number) <= VIM_DONE &&
  isCount(v.passedInLesson, VIM_PASS_COUNT - 1) &&
  isCount(v.presented, VIM_DONE) &&
  // Cross-field: no presentation beyond the current lesson, and a finished course has nothing in progress.
  (v.presented as number) <= (v.lesson as number) &&
  (v.lesson !== VIM_DONE || v.passedInLesson === 0);

const isTransfer = (v: unknown): v is TransferProgress =>
  isObj(v) &&
  isCount(v.since) &&
  Array.isArray(v.results) &&
  v.results.every((r) => isObj(r) && isNum(r.at) && isNum(r.wpm) && r.wpm >= 0 && isNum(r.accuracy) && r.accuracy >= 0 && r.accuracy <= 1);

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
      const { version, progress, vim, transfer, ...base } = v;
      const state = { ...base } as State;
      if (isNum(version)) state.version = version;
      if (isProgress(progress)) {
        const keyStats = Object.fromEntries(Object.entries(progress.keyStats).map(([k, o]) => [k, o.slice(-STATS_WINDOW)]));
        const { pairStats, ...rest } = progress;
        state.progress = { ...rest, keyStats };
        // Optional: invalid is dropped alone, the rest of progress and the history stay.
        if (isObj(pairStats) && Object.values(pairStats).every((o) => Array.isArray(o) && o.every((b) => typeof b === "boolean"))) {
          state.progress.pairStats = Object.fromEntries(Object.entries(pairStats).map(([k, o]) => [k, o.slice(-STATS_WINDOW)]));
        }
        if (progress.capsRing) state.progress.capsRing = progress.capsRing.slice(-STATS_WINDOW);
        // Stage-1-only build: presented 16/17 at lesson 17 meant "stage 1 done" and the close slide was not tracked;
        // clamp so the stage-1 close is shown (then lesson 17's slides) instead of skipped.
        if (progress.stageClosed === undefined && progress.presented > 16) state.progress.presented = 16;
        // Stage-2 build (version < 2): it wrote presented 20 together with stageClosed 2 at its close, before lesson 20 had slides;
        // clamp so lesson 20's slides are shown. A version-2 file with the same values means they were shown.
        if ((version === undefined || (isNum(version) && version < 2)) && progress.lesson === 20 && progress.stageClosed === 2 && progress.presented === 20) state.progress.presented = 19;
      }
      if (isVimProgress(vim)) state.vim = { lesson: vim.lesson, passedInLesson: vim.passedInLesson, presented: vim.presented };
      if (isTransfer(transfer)) {
        state.transfer = { since: transfer.since, results: transfer.results.slice(-TRANSFER_KEEP).map(({ at, wpm, accuracy }) => ({ at, wpm, accuracy })) };
      }
      return { state, corrupt: false };
    }
  } catch {
    // invalid JSON: falls through to corrupt
  }
  return { state: fresh(now), corrupt: true };
}

export const serializeState = (state: State) => JSON.stringify(state, null, 2);
