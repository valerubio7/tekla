import { MAX_ATTEMPTS, type AttemptResult, type SessionState } from "./session";

/** Coach lines to show after a finished attempt (product voice: short, dry). */
export function coach(result: AttemptResult, state: SessionState): string[] {
  // floor, not round: 94.6% must not display as the passing 95%. The epsilon keeps 0.57 at 57, not 56.
  const pct = `${Math.floor(result.accuracy * 100 + 1e-9)}%`;
  if (state.outcome === "passed") return [`${pct}. Bien.`];
  if (state.outcome === "released") return [`${pct}. No alcanza.`, "Lo anoto. Vuelve más tarde."];
  return [`${pct}. No alcanza. Otra vez.`, `Intento ${result.attempt + 1} de ${MAX_ATTEMPTS}.`];
}
