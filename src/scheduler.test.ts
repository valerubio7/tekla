import { describe, expect, test } from "bun:test";
import { POSTPONE_MS, createScheduler } from "./scheduler";

const MIN = 60_000;
const T0 = 1_000_000;

describe("scheduler", () => {
  test("not due right after start", () => {
    expect(createScheduler(T0).isDue(T0)).toBe(false);
  });

  test("exactly 60 min after start is due, 59:59 is not", () => {
    const s = createScheduler(T0);
    expect(s.isDue(T0 + 60 * MIN - 1000)).toBe(false);
    expect(s.isDue(T0 + 60 * MIN)).toBe(true);
  });

  test("interval can be overridden", () => {
    const s = createScheduler(T0, 20_000);
    expect(s.isDue(T0 + 19_999)).toBe(false);
    expect(s.isDue(T0 + 20_000)).toBe(true);
  });

  test("postpone hides for 15 min, exactly over is due again", () => {
    const s = createScheduler(T0);
    const due = T0 + 60 * MIN;
    expect(s.postpone(due)).toBe(true);
    expect(POSTPONE_MS).toBe(15 * MIN);
    expect(s.isDue(due + 15 * MIN - 1)).toBe(false);
    expect(s.isDue(due + 15 * MIN)).toBe(true);
    expect(s.postponesLeft).toBe(1);
  });

  test("3rd postpone is rejected and leaves state unchanged", () => {
    const s = createScheduler(T0);
    const due = T0 + 60 * MIN;
    expect(s.postpone(due)).toBe(true);
    expect(s.postpone(due + 15 * MIN)).toBe(true);
    expect(s.postponesLeft).toBe(0);
    const later = due + 30 * MIN;
    expect(s.postpone(later)).toBe(false);
    expect(s.postponesLeft).toBe(0);
    expect(s.isDue(later)).toBe(true); // postponed-until was not moved
  });

  test("finish restarts the interval and resets postpones", () => {
    const s = createScheduler(T0);
    const due = T0 + 60 * MIN;
    s.postpone(due);
    s.finish(due + 20 * MIN);
    expect(s.postponesLeft).toBe(2);
    expect(s.isDue(due + 20 * MIN + 60 * MIN - 1)).toBe(false);
    expect(s.isDue(due + 20 * MIN + 60 * MIN)).toBe(true);
  });
});

describe("scheduler persistence", () => {
  test("restores persisted fields and reads them back", () => {
    const s = createScheduler(T0, undefined, undefined, { postponesUsed: 1, postponedUntil: T0 + 5 * MIN });
    expect(s.postponesLeft).toBe(1);
    expect(s.isDue(T0 + 60 * MIN)).toBe(true);
    expect(s.isDue(T0 + 4 * MIN)).toBe(false);
    expect(s.snapshot()).toEqual({ lastFinishedAt: T0, postponesUsed: 1, postponedUntil: T0 + 5 * MIN });
  });
});

describe("configurable postpone limit", () => {
  const due = T0 + 60 * MIN;
  const make = (limit: number | "unlimited") => createScheduler(T0, undefined, undefined, {}, limit);

  test("default limit is 2", () => {
    expect(createScheduler(T0).postponesLeft).toBe(2);
  });
  test("limit 0 rejects the first postpone and leaves state unchanged", () => {
    const s = make(0);
    expect(s.postponesLeft).toBe(0);
    expect(s.postpone(due)).toBe(false);
    expect(s.snapshot()).toEqual({ lastFinishedAt: T0, postponesUsed: 0, postponedUntil: 0 });
  });
  test("limit 5 allows five, rejects the sixth", () => {
    const s = make(5);
    for (let i = 0; i < 5; i++) expect(s.postpone(due + i * 15 * MIN)).toBe(true);
    expect(s.postponesLeft).toBe(0);
    expect(s.postpone(due + 90 * MIN)).toBe(false);
  });
  test("unlimited always allows and postponesLeft is Infinity", () => {
    const s = make("unlimited");
    expect(s.postponesLeft).toBe(Infinity);
    for (let i = 0; i < 20; i++) expect(s.postpone(due + i * 15 * MIN)).toBe(true);
    expect(s.postponesLeft).toBe(Infinity);
  });
  test("lowering the limit below the postpones used clamps postponesLeft at 0", () => {
    const s = make(5);
    for (let i = 0; i < 3; i++) s.postpone(due + i * 15 * MIN);
    s.setPostponeLimit(1);
    expect(s.postponesLeft).toBe(0);
    expect(s.postpone(due + 60 * MIN)).toBe(false);
  });
  test("changing the limit later applies to the current count", () => {
    const s = make(0);
    s.setPostponeLimit(2);
    expect(s.postponesLeft).toBe(2);
    expect(s.postpone(due)).toBe(true);
    s.setPostponeLimit("unlimited");
    expect(s.postponesLeft).toBe(Infinity);
  });
});
