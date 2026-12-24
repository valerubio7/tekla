export type Attempt = { accuracy: number; wpm: number; errors: number };
export type HistoryEntry = { at: number; text: string; outcome: "passed" | "released"; attempts: Attempt[] };
export type State = { lastFinishedAt: number; postponesUsed: number; postponedUntil: number; history: HistoryEntry[] };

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
      return { state: v as State, corrupt: false };
    }
  } catch {
    // invalid JSON: falls through to corrupt
  }
  return { state: fresh(now), corrupt: true };
}

export const serializeState = (state: State) => JSON.stringify(state, null, 2);
