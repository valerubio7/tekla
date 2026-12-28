import { describe, expect, test } from "bun:test";
import { defaultProgress, LESSONS, MIN_EXERCISES, MIN_WPM, STATS_WINDOW, type Progress, STAGE_LAST } from "./curriculum";
import { lessonStates, plain, progressView } from "./progressView";

const rep = (n: number, ok: boolean) => Array<boolean>(n).fill(ok);
const at = (lesson: number, extra: Partial<Progress> = {}): Progress => ({ ...defaultProgress(), lesson, presented: lesson, ...extra });

describe("lessonStates", () => {
  test("done before the current lesson, pending after", () => {
    const s = lessonStates(at(6));
    expect(s.slice(0, 5)).toEqual(Array(5).fill("done"));
    expect(s[5]).toBe("cur");
    expect(s.slice(6)).toEqual(Array(10).fill("pend"));
    expect(s).toHaveLength(STAGE_LAST[1]);
  });
  test("stage complete = all done", () => {
    expect(lessonStates(at(STAGE_LAST[1] + 1))).toEqual(Array(STAGE_LAST[1]).fill("done"));
  });
});

describe("sentence", () => {
  const e29 = [...rep(29, true), false]; // 29 of 30 = 96 %
  const e28 = [...rep(28, true), false, false]; // 28 of 30 = 93 %

  test("lesson 1 just started", () => {
    expect(plain(progressView(defaultProgress()).sentence)).toBe(
      `Faltan ${MIN_EXERCISES} ejercicios, ${STATS_WINDOW} apariciones de cada tecla y ${MIN_WPM} ppm.`,
    );
  });
  test("in progress (lesson 6)", () => {
    const p = at(6, { passedInLesson: 5, recentWpm: [17], keyStats: { e: e29, i: rep(22, true) } });
    expect(plain(progressView(p).sentence)).toBe("Faltan 3 ejercicios, 8 apariciones de la i y 3 ppm.");
  });
  test("a full window under 95 % is missing, with its accuracy", () => {
    const p = at(6, { passedInLesson: MIN_EXERCISES, recentWpm: [MIN_WPM], keyStats: { e: e28, i: rep(STATS_WINDOW, true) } });
    expect(plain(progressView(p).sentence)).toBe("Faltan 2 puntos de acierto en la e.");
  });
  test("exactly 8 exercises, 30 appearances, 95 %+ and 20 ppm: nothing missing", () => {
    const p = at(6, { passedInLesson: MIN_EXERCISES, recentWpm: [MIN_WPM], keyStats: { e: e29, i: rep(STATS_WINDOW, true) } });
    const v = progressView(p);
    expect(v.conds.every((c) => c.items.every((i) => i.ok))).toBe(true);
    expect(plain(v.sentence)).toBe("Listo: el próximo ejercicio aprobado la cierra.");
  });
  test("one short of each boundary is missing", () => {
    const p = at(6, { passedInLesson: MIN_EXERCISES - 1, recentWpm: [MIN_WPM - 1], keyStats: { e: rep(STATS_WINDOW - 1, true), i: rep(STATS_WINDOW, true) } });
    expect(plain(progressView(p).sentence)).toBe("Faltan 1 ejercicio, 1 aparición de la e y 1 ppm.");
  });
  test("95 % over fewer than 30 appearances does not count", () => {
    const v = progressView(at(6, { keyStats: { e: [...rep(19, true), false], i: [] } }));
    expect(v.conds[1]!.items[0]).toEqual({ text: "e 20/30 · i 0/30", ok: false });
  });
  test("stage complete", () => {
    const v = progressView(at(LESSONS.length + 1));
    expect(plain(v.sentence)).toBe("Etapa 1 completa.");
    expect(v.stage).toBe("Etapa 1 · Fundamentos · completa");
    expect(v.conds.every((c) => c.items.every((i) => i.ok))).toBe(true);
  });
});

describe("conditions", () => {
  test("passed X/8, per new key and median speed", () => {
    const v = progressView(at(6, { passedInLesson: 5, recentWpm: [10, 17, 30], keyStats: { e: rep(30, true), i: rep(22, true) } }));
    expect(v.conds.map((c) => c.items)).toEqual([
      [{ text: "5/8", ok: false }],
      [{ text: "e 100 %", ok: true }, { text: "i 22/30", ok: false }],
      [{ text: "17 ppm", ok: false }],
    ]);
  });
  test("done keys share one line; a full window under 95 % shows its percentage", () => {
    const v = progressView(at(1, { keyStats: { f: rep(30, true), j: rep(30, true), " ": [...rep(28, true), false, false] } }));
    expect(v.conds[1]!.items).toEqual([{ text: "f 100 % · j 100 %", ok: true }, { text: "espacio 93 %", ok: false }]);
  });
  test("speed without data", () => {
    expect(progressView(defaultProgress()).conds[2]!.items).toEqual([{ text: "sin datos", ok: false }]);
  });
  test("speed at exactly 20 ppm is met", () => {
    expect(progressView(at(2, { recentWpm: [20] })).conds[2]!.items[0]).toEqual({ text: "20 ppm", ok: true });
  });
});
