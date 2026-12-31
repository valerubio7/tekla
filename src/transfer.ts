import { SENTENCES } from "./words";

// Transfer test (S3): every 20 recorded exercises (typing or Vim, finished by the user), one visit is a 60 s long-text test.
export const TRANSFER_EVERY = 20;
export const TRANSFER_KEEP = 20; // results kept in state.json
export const TRANSFER_SECONDS = 60;

/** Emergency limit (minutes) for a transfer-test visit: at least 2 so the 60 s run and its result fit; the clock also restarts at the first key. */
export const transferLimitMinutes = (cardMinutes: number) => Math.max(cardMinutes, 2);

export type TransferResult = { at: number; wpm: number; accuracy: number };
export type TransferProgress = { since: number; results: TransferResult[] }; // since = exercises recorded since the last test

export const transferDue = (since: number) => since >= TRANSFER_EVERY;

/** Distinct real sentences from the pool, joined until the text reaches 400 chars (the longest sentence keeps it under 500). */
export function transferText(rng: () => number): string {
  const pool = [...SENTENCES];
  let text = "";
  while (text.length < 400 && pool.length > 0) {
    const s = pool.splice(Math.floor(rng() * pool.length), 1)[0]!;
    text = text ? `${text} ${s}` : s;
  }
  return text;
}

export const transferResult = (at: number, correct: number, errors: number, elapsedMs: number): TransferResult => ({
  at,
  wpm: elapsedMs > 0 ? correct / 5 / (elapsedMs / 60000) : 0,
  accuracy: correct + errors > 0 ? correct / (correct + errors) : 0,
});

export function compareLine(prev: TransferResult | undefined, cur: TransferResult): string {
  const head = `${Math.round(cur.wpm)} ppm · ${Math.round(cur.accuracy * 100)} %.`;
  if (!prev) return `${head} Primera prueba.`;
  const d = Math.round(cur.wpm) - Math.round(prev.wpm);
  return `${head} ${d > 0 ? "+" : d < 0 ? "-" : "±"}${Math.abs(d)} ppm desde la última prueba.`;
}
