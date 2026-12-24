import { describe, expect, test } from "bun:test";
import { parseState, serializeState, type State } from "./state";

const NOW = 5_000;
const valid: State = {
  lastFinishedAt: 1000,
  postponesUsed: 1,
  postponedUntil: 2000,
  history: [{ at: 1500, text: "hola", outcome: "passed", attempts: [{ accuracy: 0.97, wpm: 40, errors: 1 }] }],
};

describe("parseState", () => {
  test("null is a fresh start: last finished = now, not corrupt", () => {
    expect(parseState(null, NOW)).toEqual({
      state: { lastFinishedAt: NOW, postponesUsed: 0, postponedUntil: 0, history: [] },
      corrupt: false,
    });
  });

  test("valid state round-trips through serializeState", () => {
    expect(parseState(serializeState(valid), NOW)).toEqual({ state: valid, corrupt: false });
  });

  test("truncated JSON is corrupt and yields a fresh state", () => {
    const raw = serializeState(valid).slice(0, 30);
    const r = parseState(raw, NOW);
    expect(r.corrupt).toBe(true);
    expect(r.state).toEqual({ lastFinishedAt: NOW, postponesUsed: 0, postponedUntil: 0, history: [] });
  });

  test("wrong field type is corrupt", () => {
    const r = parseState(JSON.stringify({ ...valid, postponesUsed: "1" }), NOW);
    expect(r.corrupt).toBe(true);
    expect(r.state.lastFinishedAt).toBe(NOW);
  });

  test("missing field is corrupt", () => {
    const { history: _, ...rest } = valid;
    expect(parseState(JSON.stringify(rest), NOW).corrupt).toBe(true);
  });

  test("bad history entry (outcome or attempt field) is corrupt", () => {
    const bad = (e: unknown) => parseState(JSON.stringify({ ...valid, history: [e] }), NOW).corrupt;
    expect(bad({ ...valid.history[0], outcome: "won" })).toBe(true);
    expect(bad({ ...valid.history[0], attempts: [{ accuracy: 1, wpm: 1 }] })).toBe(true);
  });

  test("non-object JSON is corrupt", () => {
    expect(parseState("null", NOW).corrupt).toBe(true);
    expect(parseState("[]", NOW).corrupt).toBe(true);
  });
});
