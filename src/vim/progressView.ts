// Pure view model of the Vim block in Progreso: from (VimProgress | undefined, VIM_LESSONS) to what the panel shows.
import type { LessonState } from "../progressView";
import { VIM_LESSONS, VIM_STAGE_NAMES, vimLesson } from "./curriculum";
import { VIM_DONE, VIM_PASS_COUNT, type VimProgress } from "./progress";

export type VimLessonView = { id: number; keys: string[]; state: LessonState };
export type VimView = { stage: string; lessons: VimLessonView[]; sentence: string };

// Main keys of each lesson, one keycap per entry (the curriculum's `keys` are prose).
const CAPS: Record<number, string[]> = {
  1: ["h", "j", "k", "l"], 2: ["w", "b", "e"], 3: ["0", "^", "$"], 4: ["gg", "G"], 5: ["f", "t", ";"],
  6: ["i", "a"], 7: ["I", "A"], 8: ["o", "O"],
  9: ["x", "r"], 10: ["dw"], 11: ["cw"], 12: ["ciw"], 13: ["yp"], 14: ["u", "."],
  15: ["v"], 16: ["V"], 17: ["␣␣", "␣/"], 18: ["gcc", "␣bd"],
};

export function vimProgressView(p: VimProgress | undefined): VimView {
  const lesson = p ? Math.min(p.lesson, VIM_DONE) : 1;
  const stage = vimLesson(Math.min(lesson, VIM_DONE - 1)).stage;
  const lessons = VIM_LESSONS.filter((l) => l.stage === stage).map((l) => ({
    id: l.id,
    keys: CAPS[l.id]!,
    state: !p ? "pend" as const : l.id < lesson ? "done" as const : l.id === lesson ? "cur" as const : "pend" as const,
  }));
  const left = p ? VIM_PASS_COUNT - p.passedInLesson : 0;
  const sentence = !p ? "Sin empezar." : lesson >= VIM_DONE ? "Vim completo." : left === 1 ? "Falta 1 ejercicio." : `Faltan ${left} ejercicios.`;
  return { stage: `Vim ${stage} · ${VIM_STAGE_NAMES[stage]}`, lessons, sentence };
}
