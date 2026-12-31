import { describe, expect, test } from "bun:test";
import { VIM_BANK } from "./exercises";
import { defaultVimProgress, markVimPresented, needsVimPresentation, pickExercise, recordVimExercise, VIM_DONE, VIM_PASS_COUNT } from "./progress";

const passN = (p = defaultVimProgress(), n: number) => Array.from({ length: n }).reduce<ReturnType<typeof defaultVimProgress>>((q) => recordVimExercise(q, true), p);

describe("vim progress", () => {
  test("starts at lesson 1, nothing passed or presented", () => {
    expect(defaultVimProgress()).toEqual({ lesson: 1, passedInLesson: 0, presented: 0 });
  });

  test("7 passed stay in the lesson, the 8th moves on and resets the count", () => {
    expect(passN(defaultVimProgress(), VIM_PASS_COUNT - 1)).toEqual({ lesson: 1, passedInLesson: 7, presented: 0 });
    expect(passN(defaultVimProgress(), VIM_PASS_COUNT)).toEqual({ lesson: 2, passedInLesson: 0, presented: 0 });
  });

  test("a failed exercise changes nothing", () => {
    const p = passN(defaultVimProgress(), 3);
    expect(recordVimExercise(p, false)).toEqual(p);
  });

  test("done (lesson 19) is terminal", () => {
    const done = { lesson: VIM_DONE, passedInLesson: 0, presented: 18 };
    expect(passN({ lesson: 18, passedInLesson: 0, presented: 18 }, 8).lesson).toBe(VIM_DONE);
    expect(recordVimExercise(done, true)).toEqual(done);
    expect(needsVimPresentation(done)).toBe(false);
  });

  test("each lesson is presented once", () => {
    const p = defaultVimProgress();
    expect(needsVimPresentation(p)).toBe(true);
    const shown = markVimPresented(p);
    expect(shown.presented).toBe(1);
    expect(needsVimPresentation(shown)).toBe(false);
    expect(needsVimPresentation(passN(shown, 8))).toBe(true);
  });
});

describe("pickExercise", () => {
  test("picks from the lesson's bank with the rng", () => {
    const n = VIM_BANK[3]!.length;
    expect(pickExercise(3, () => 0)!.index).toBe(0);
    expect(pickExercise(3, () => 0.999999)!.index).toBe(n - 1);
    expect(pickExercise(3, () => 0)!.exercise).toBe(VIM_BANK[3]![0]!);
  });

  test("never repeats the previous exercise", () => {
    for (const last of [0, 5, VIM_BANK[1]!.length - 1]) {
      for (let i = 0; i < 50; i++) expect(pickExercise(1, Math.random, last)!.index).not.toBe(last);
    }
    expect(pickExercise(1, () => 0, 0)!.index).toBe(1);
  });
});

describe("pickExercise bounds (review R3-pick-exercise-bounds)", () => {
  test("no exercise once the course is done or for a lesson without a bank", () => {
    expect(pickExercise(VIM_DONE, () => 0)).toBeNull();
    expect(pickExercise(0, () => 0)).toBeNull();
  });
  test("every lesson returns an exercise of its own bank for any rng edge and lastIndex", () => {
    for (let lesson = 1; lesson < VIM_DONE; lesson++)
      for (const r of [0, 0.5, 0.9999999])
        for (const last of [undefined, 0, 3]) {
          const got = pickExercise(lesson, () => r, last);
          expect(got).not.toBeNull();
          expect(got!.index).not.toBe(last);
        }
  });
});
