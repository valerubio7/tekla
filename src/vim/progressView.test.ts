import { describe, expect, test } from "bun:test";
import { VIM_DONE, VIM_PASS_COUNT, type VimProgress } from "./progress";
import { vimProgressView } from "./progressView";

const at = (lesson: number, passedInLesson = 0): VimProgress => ({ lesson, passedInLesson, presented: lesson });
const states = (v: ReturnType<typeof vimProgressView>) => v.lessons.map((l) => l.state);

describe("vimProgressView", () => {
  test("absent: Vim 1, nothing started", () => {
    const v = vimProgressView(undefined);
    expect(v.stage).toBe("Vim 1 · Moverse");
    expect(v.lessons.map((l) => l.id)).toEqual([1, 2, 3, 4, 5]);
    expect(states(v)).toEqual(Array(5).fill("pend"));
    expect(v.sentence).toBe("Sin empezar.");
  });
  test("mid-lesson: Vim 3, lesson 11, keycaps", () => {
    const v = vimProgressView(at(11, 5));
    expect(v.stage).toBe("Vim 3 · Editar");
    expect(v.lessons.map((l) => l.id)).toEqual([9, 10, 11, 12, 13, 14]);
    expect(v.lessons.map((l) => l.keys)).toEqual([["x", "r"], ["dw"], ["cw"], ["ciw"], ["yp"], ["u", "."]]);
    expect(states(v)).toEqual(["done", "done", "cur", "pend", "pend", "pend"]);
    expect(v.sentence).toBe(`Faltan ${VIM_PASS_COUNT - 5} ejercicios.`);
  });
  test("one exercise left reads in singular", () => {
    expect(vimProgressView(at(11, VIM_PASS_COUNT - 1)).sentence).toBe("Falta 1 ejercicio.");
  });
  test("lesson start asks for all of them", () => {
    expect(vimProgressView(at(1, 0)).sentence).toBe(`Faltan ${VIM_PASS_COUNT} ejercicios.`);
  });
  test("last lesson of a stage stays in its stage", () => {
    const v = vimProgressView(at(14, 2));
    expect(v.stage).toBe("Vim 3 · Editar");
    expect(states(v)).toEqual(["done", "done", "done", "done", "done", "cur"]);
  });
  test("first lesson of the next stage switches the map", () => {
    const v = vimProgressView(at(15));
    expect(v.stage).toBe("Vim 4 · Visual");
    expect(states(v)).toEqual(["cur", "pend"]);
  });
  test("done: last stage all done, course complete", () => {
    const v = vimProgressView(at(VIM_DONE));
    expect(v.stage).toBe("Vim 5 · LazyVim");
    expect(v.lessons.map((l) => l.id)).toEqual([17, 18]);
    expect(states(v)).toEqual(["done", "done"]);
    expect(v.sentence).toBe("Vim completo.");
  });
});
