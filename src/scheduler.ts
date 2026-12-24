export const INTERVAL_MS = 60 * 60_000;
export const POSTPONE_MS = 15 * 60_000;
export const MAX_POSTPONES = 2;

// Pure time logic: callers pass `now` (ms), so it compares timestamps and survives suspend.
export function createScheduler(startMs: number, intervalMs = INTERVAL_MS, postponeMs = POSTPONE_MS) {
  let lastFinished = startMs;
  let postponesUsed = 0;
  let postponedUntil = 0;

  return {
    isDue: (now: number) => now - lastFinished >= intervalMs && now >= postponedUntil,
    get postponesLeft() {
      return MAX_POSTPONES - postponesUsed;
    },
    /** Returns false (state unchanged) when no postpones are left. */
    postpone(now: number) {
      if (postponesUsed >= MAX_POSTPONES) return false;
      postponesUsed++;
      postponedUntil = now + postponeMs;
      return true;
    },
    finish(now: number) {
      lastFinished = now;
      postponesUsed = 0;
      postponedUntil = 0;
    },
  };
}
