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
  test("stage 1 complete = stage 2 map: lessons 17-19, first current", () => {
    expect(lessonStates(at(STAGE_LAST[1] + 1))).toEqual(["cur", "pend", "pend"]);
    expect(lessonStates(at(18))).toEqual(["done", "cur", "pend"]);
  });
  test("stage 2 complete = stage 3 map: lessons 20-27, first current", () => {
    expect(lessonStates(at(STAGE_LAST[2] + 1))).toEqual(["cur", ...Array(7).fill("pend")]);
    expect(lessonStates(at(23))).toEqual(["done", "done", "done", "cur", "pend", "pend", "pend", "pend"]);
  });
  test("stage 3 complete = all eight done", () => {
    expect(lessonStates(at(STAGE_LAST[3] + 1))).toEqual(Array(8).fill("done"));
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
  test("stage 1 view up to lesson 16", () => {
    expect(progressView(at(16)).stage).toBe("Etapa 1 · Fundamentos");
  });
});

const ALPHA = Array.from("abcdefghijklmnopqrstuvwxyz");
const letters = (extra: Record<string, boolean[]> = {}) => ({ ...Object.fromEntries(ALPHA.map((c) => [c, rep(STATS_WINDOW, true)])), ...extra });

describe("stage 2", () => {
  test("lesson 17: only the letters short of 95 % or 30 appearances", () => {
    const p = at(17, { passedInLesson: 5, recentWpm: [22], keyStats: letters({ q: rep(21, true), z: [...rep(27, true), false, false, false] }) });
    const v = progressView(p);
    expect(v.stage).toBe("Etapa 2 · Fluidez");
    expect(v.conds.map((c) => [c.label, c.items])).toEqual([
      ["Ejercicios", [{ text: "5/8", ok: false }]],
      ["Letras", [{ text: "q 21/30 · z 90 %", ok: false }]],
      ["Velocidad", [{ text: "22 ppm", ok: false }]],
    ]);
    expect(plain(v.sentence)).toBe("Faltan 3 ejercicios, 9 apariciones de la q, 5 puntos de acierto en la z y 3 ppm.");
  });
  test("lesson 17: more than 3 short letters are counted, not listed (terse)", () => {
    const short = rep(20, true);
    const p = at(17, { passedInLesson: 5, recentWpm: [22], keyStats: letters({ q: short, v: short, x: short, y: short, z: short }) });
    const v = progressView(p);
    expect(v.conds[1]!.items).toEqual([{ text: "q 20/30 · v 20/30 · x 20/30 · +2", ok: false }]);
    expect(plain(v.sentence)).toBe("Faltan 3 ejercicios, 5 letras por mejorar y 3 ppm.");
  });
  test("lesson 17: all letters met", () => {
    const p = at(17, { passedInLesson: MIN_EXERCISES, recentWpm: [25], keyStats: letters() });
    const v = progressView(p);
    expect(v.conds[1]!.items).toEqual([{ text: "Todas ≥ 95 %", ok: true }]);
    expect(plain(v.sentence)).toBe("Listo: el próximo ejercicio aprobado la cierra.");
  });
  test("lesson 17: letters short by the same amount read de cada letra", () => {
    expect(plain(progressView(at(17, { passedInLesson: MIN_EXERCISES, recentWpm: [25] })).sentence)).toBe("Faltan 30 apariciones de cada letra.");
  });
  test("lesson 18: capitals count and accuracy", () => {
    const base = { passedInLesson: MIN_EXERCISES, recentWpm: [25] };
    const few = progressView(at(18, { ...base, capsRing: rep(26, true) }));
    expect(few.conds.map((c) => [c.label, c.items])).toEqual([
      ["Ejercicios", [{ text: "8/8", ok: true }]],
      ["Mayúsculas", [{ text: "26/30", ok: false }]],
      ["Velocidad", [{ text: "25 ppm", ok: true }]],
    ]);
    expect(plain(few.sentence)).toBe("Faltan 4 mayúsculas.");
    const low = progressView(at(18, { ...base, capsRing: [...rep(28, true), false, false] }));
    expect(low.conds[1]!.items).toEqual([{ text: "93 %", ok: false }]);
    expect(plain(low.sentence)).toBe("Faltan 2 puntos de acierto en las mayúsculas.");
  });
  test("lesson 19: no accuracy row, speed vs 25 ppm", () => {
    const v = progressView(at(19, { passedInLesson: 5, recentWpm: [22] }));
    expect(v.conds.map((c) => c.label)).toEqual(["Ejercicios", "Velocidad"]);
    expect(plain(v.sentence)).toBe("Faltan 3 ejercicios y 3 ppm.");
  });
  test("lesson 19 stays stage 2; lesson 20 is stage 3", () => {
    expect(progressView(at(19)).stage).toBe("Etapa 2 · Fluidez");
    expect(progressView(at(20)).stage).toBe("Etapa 3 · Símbolos");
  });
});

describe("stage 3", () => {
  const d = (k: string, n: number) => [k, rep(n, true)] as const;
  test("lesson 20 just started: every key short by the same amount", () => {
    const v = progressView(at(20));
    expect(v.stage).toBe("Etapa 3 · Símbolos");
    expect(plain(v.sentence)).toBe("Faltan 8 ejercicios, 30 apariciones de cada tecla y 25 ppm.");
    expect(v.conds.map((c) => [c.label, c.items])).toEqual([
      ["Ejercicios", [{ text: "0/8", ok: false }]],
      ["Teclas", [{ text: "1 0/30 · 2 0/30 · 3 0/30 · +2", ok: false }]],
      ["Velocidad", [{ text: "sin datos", ok: false }]],
    ]);
  });
  test("lesson 20 mid: done keys on one line, short ones named; a digit reads 'del 4'", () => {
    const keyStats = Object.fromEntries([d("1", 30), d("2", 30), d("3", 30), d("5", 30), d("4", 22)]);
    const v = progressView(at(20, { passedInLesson: 5, recentWpm: [22], keyStats }));
    expect(v.conds[1]!.items).toEqual([{ text: "1 100 % · 2 100 % · 3 100 % · +1", ok: true }, { text: "4 22/30", ok: false }]);
    expect(plain(v.sentence)).toBe("Faltan 3 ejercicios, 8 apariciones del 4 y 3 ppm.");
  });
  test("a symbol is named by its character", () => {
    const keyStats = Object.fromEntries([d(":", 30), d('"', 30), d("-", 30), d("?", 30), ["!", [...rep(27, true), false, false, false]]]);
    expect(plain(progressView(at(22, { passedInLesson: MIN_EXERCISES, recentWpm: [25], keyStats })).sentence)).toBe("Faltan 5 puntos de acierto en !.");
  });
  test("lesson 23: more than 3 short keys are counted", () => {
    const keyStats = Object.fromEntries(Array.from("()[]{}<>").map((k, i) => [k, rep(10 + i, true)]));
    const v = progressView(at(23, { passedInLesson: 5, recentWpm: [22], keyStats }));
    expect(plain(v.sentence)).toBe("Faltan 3 ejercicios, 8 teclas por mejorar y 3 ppm.");
  });
  test("lessons 26-27: no keys row, speed vs 25 ppm", () => {
    for (const n of [26, 27]) {
      const v = progressView(at(n, { passedInLesson: 5, recentWpm: [22] }));
      expect(v.conds.map((c) => c.label)).toEqual(["Ejercicios", "Velocidad"]);
      expect(plain(v.sentence)).toBe("Faltan 3 ejercicios y 3 ppm.");
    }
  });
  test("stage 3 complete", () => {
    const v = progressView(at(LESSONS.length + 1));
    expect(plain(v.sentence)).toBe("Etapa 3 completa.");
    expect(v.stage).toBe("Etapa 3 · Símbolos · completa");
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
