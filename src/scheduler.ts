export const INTERVAL_MS = 60 * 60_000;
export const POSTPONE_MS = 15 * 60_000;
export const MAX_POSTPONES = 2;

// Pure time logic: callers pass `now` (ms), so it compares timestamps and survives suspend.
// `restored` brings back persisted postpone fields; `snapshot()` reads all three back for saving.
export function createScheduler(
  startMs: number,
  intervalMs = INTERVAL_MS,
  postponeMs = POSTPONE_MS,
  restored: { postponesUsed?: number; postponedUntil?: number } = {},
) {
  let lastFinished = startMs;
  let postponesUsed = restored.postponesUsed ?? 0;
  let postponedUntil = restored.postponedUntil ?? 0;

  return {
    isDue: (now: number) => now - lastFinished >= intervalMs && now >= postponedUntil,
    get postponesLeft() {
      return MAX_POSTPONES - postponesUsed;
    },
    snapshot: () => ({ lastFinishedAt: lastFinished, postponesUsed, postponedUntil }),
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
