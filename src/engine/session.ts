export const PASS_ACCURACY = 0.95;
export const MAX_ATTEMPTS = 3;

export type AttemptResult = {
  attempt: number; // 1..MAX_ATTEMPTS
  accuracy: number; // 0..1
  wpm: number;
  errors: number;
};

export type KeyOutcome = { expected: string; ok: boolean };

export type SessionState = {
  readonly text: string;
  readonly attempt: number; // current attempt, 1..MAX_ATTEMPTS
  readonly cursor: number; // characters typed correctly in the current attempt
  readonly errors: number; // wrong keystrokes in the current attempt
  readonly outcome: "passed" | "released" | null; // null while in progress
  readonly results: readonly AttemptResult[]; // finished attempts
  /** One entry per position typed right, across all attempts; ok=false if a wrong key hit that position first. */
  readonly keys: readonly KeyOutcome[];
};

export type Session = {
  readonly state: SessionState;
  /** Feed one committed character with its timestamp (ms). Ignored once the session ended. */
  feed(char: string, atMs: number): SessionState;
};

export function startSession(text: string): Session {
  const chars = Array.from(text); // code points: "ñ" is one char
  let attempt = 1;
  let cursor = 0;
  let errors = 0;
  let firstMs = 0;
  let outcome: SessionState["outcome"] = null;
  const results: AttemptResult[] = [];
  const keys: KeyOutcome[] = [];
  let missed = false; // a wrong key was typed on the current position

  const snapshot = (): SessionState => ({
    text,
    attempt,
    cursor,
    errors,
    outcome,
    results: results.map((r) => ({ ...r })),
    keys: keys.map((k) => ({ ...k })),
  });

  return {
    get state() {
      return snapshot();
    },
    feed(char, atMs) {
      if (outcome !== null) return snapshot();
      if (cursor === 0 && errors === 0) firstMs = atMs;

      if (char !== chars[cursor]) {
        errors++;
        missed = true;
        return snapshot();
      }
      keys.push({ expected: char, ok: !missed });
      missed = false;
      cursor++;
      if (cursor < chars.length) return snapshot();

      // Attempt finished.
      const minutes = (atMs - firstMs) / 60000;
      const accuracy = chars.length / (chars.length + errors);
      results.push({
        attempt,
        accuracy,
        // shortcut: zero elapsed time (1-char text) reports 0 wpm, not Infinity.
        wpm: minutes > 0 ? chars.length / 5 / minutes : 0,
        errors,
      });
      if (accuracy >= PASS_ACCURACY) outcome = "passed";
      else if (attempt >= MAX_ATTEMPTS) outcome = "released";
      else {
        attempt++;
        cursor = 0;
        errors = 0;
      }
      return snapshot();
    },
  };
}
