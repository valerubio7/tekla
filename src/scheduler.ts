export const INTERVAL_MS = 60 * 60_000;
export const POSTPONE_MS = 15 * 60_000;
export const DEFAULT_POSTPONES = 2;

// Pure time logic: callers pass `now` (ms), so it compares timestamps and survives suspend.
// `postponeLimit` can change later (setPostponeLimit) since settings are re-read before each exercise.
// `restored` brings back persisted postpone fields; `snapshot()` reads all three back for saving.
export function createScheduler(
  startMs: number,
  intervalMs = INTERVAL_MS,
  postponeMs = POSTPONE_MS,
  restored: { postponesUsed?: number; postponedUntil?: number } = {},
  postponeLimit: number | "unlimited" = DEFAULT_POSTPONES,
) {
  let lastFinished = startMs;
  let postponesUsed = restored.postponesUsed ?? 0;
  let postponedUntil = restored.postponedUntil ?? 0;

  return {
    isDue: (now: number) => now - lastFinished >= intervalMs && now >= postponedUntil,
    get postponesLeft() {
      // Infinity when unlimited; never negative when the limit is lowered below postponesUsed.
      return postponeLimit === "unlimited" ? Infinity : Math.max(0, postponeLimit - postponesUsed);
    },
    setPostponeLimit(limit: number | "unlimited") {
      postponeLimit = limit;
    },
    snapshot: () => ({ lastFinishedAt: lastFinished, postponesUsed, postponedUntil }),
    /** Returns false (state unchanged) when no postpones are left. */
    postpone(now: number) {
      if (postponeLimit !== "unlimited" && postponesUsed >= postponeLimit) return false;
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
