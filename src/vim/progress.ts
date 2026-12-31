import type { VimItem } from "./curriculum";
import { VIM_BANK } from "./exercises";

/** Own progress of the Vim course, separate from the typing Progress (state.json field `vim`; absent = not started). */
export type VimProgress = {
  lesson: number; // 1..18; 19 = course done
  passedInLesson: number;
  presented: number; // highest lesson whose presentation was shown
};

export const VIM_LAST_LESSON = 18;
export const VIM_DONE = VIM_LAST_LESSON + 1;
export const VIM_PASS_COUNT = 8; // "8, como el curso de tipeo"

export const defaultVimProgress = (): VimProgress => ({ lesson: 1, passedInLesson: 0, presented: 0 });

export function recordVimExercise(p: VimProgress, passed: boolean): VimProgress {
  if (p.lesson >= VIM_DONE || !passed) return p;
  return p.passedInLesson + 1 >= VIM_PASS_COUNT ? { ...p, lesson: p.lesson + 1, passedInLesson: 0 } : { ...p, passedInLesson: p.passedInLesson + 1 };
}

export const needsVimPresentation = (p: VimProgress) => p.lesson < VIM_DONE && p.presented < p.lesson;
export const markVimPresented = (p: VimProgress): VimProgress => ({ ...p, presented: p.lesson });

/** A random exercise of the lesson, never the previous one (`lastIndex`); null when the lesson has no bank (course done). rng returns [0, 1). */
export function pickExercise(lesson: number, rng: () => number, lastIndex?: number): { index: number; exercise: VimItem } | null {
  const bank = VIM_BANK[lesson];
  if (!bank?.length) return null;
  const others = bank.map((_, i) => i).filter((i) => i !== lastIndex);
  const pool = others.length ? others : [0]; // a one-exercise bank repeats it
  const index = pool[Math.min(Math.floor(rng() * pool.length), pool.length - 1)]!;
  return { index, exercise: bank[index]! };
}
