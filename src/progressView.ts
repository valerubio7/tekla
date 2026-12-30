// Pure view model of the Progreso section: from (Progress, LESSONS) to what the panel shows.
import { LESSONS, MIN_EXERCISES, STAGE_LAST, STATS_WINDOW, minWpmFor, stageComplete, type Progress, type Stage } from "./curriculum";
import { PASS_ACCURACY } from "./engine/session";

export type LessonState = "done" | "cur" | "pend";
export type Part = { text: string; bold?: boolean };
export type Cond = { label: string; items: { text: string; ok: boolean }[] };
export type View = { stage: string; sentence: Part[]; conds: Cond[] };

export const plain = (parts: Part[]) => parts.map((p) => p.text).join("");

/** The stage Progreso shows: stage 2 from lesson 17, stage 3 from lesson 20 (it stays shown once complete, until stage 4 exists). */
export const currentStage = (p: Progress): Stage => (stageComplete(p, 2) ? 3 : stageComplete(p, 1) ? 2 : 1);

/** States of the current stage's lessons, in order. */
export const lessonStates = (p: Progress): LessonState[] => {
  const st = currentStage(p);
  return LESSONS.filter((l) => l.stage === st).map((l) => (stageComplete(p, st) || l.id < p.lesson ? "done" : l.id === p.lesson ? "cur" : "pend"));
};

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

const SHOWN = 3; // letters named one by one in Progreso before they are only counted
const STAGE: Record<Stage, string> = { 1: "Etapa 1 · Fundamentos", 2: "Etapa 2 · Fluidez", 3: "Etapa 3 · Símbolos" };
const CAPS = "mayúsculas";
const PASS_PCT = Math.round(PASS_ACCURACY * 100);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
// "la e" / "el 4" / "el espacio" / "@" as parts, the key itself in bold; symbols go bare (their Spanish names are long).
const ref = (c: string): Part[] =>
  c === " " ? [{ text: "el " }, { text: "espacio", bold: true }]
  : /\d/.test(c) ? [{ text: "el " }, { text: c, bold: true }]
  : /[a-z]/.test(c) ? [{ text: "la " }, { text: c, bold: true }]
  : [{ text: c, bold: true }];
const refDe = (c: string): Part[] => {
  const [art, ...rest] = ref(c);
  return art!.bold ? [{ text: " de " }, art!] : [{ text: art!.text === "el " ? " del " : " de la " }, ...rest];
};
const join = (items: Part[][]): Part[] =>
  items.flatMap((it, i) => [...(i === 0 ? [] : [{ text: i === items.length - 1 ? " y " : ", " }]), ...it]);

type KeyView = { key: string; n: number; pct: number; ok: boolean };

function keyView(outcomes: readonly boolean[], key: string): KeyView {
  const o = outcomes.slice(-STATS_WINDOW);
  const ratio = o.length ? o.filter(Boolean).length / o.length : 0;
  return { key, n: o.length, pct: Math.floor(ratio * 100), ok: o.length >= STATS_WINDOW && ratio >= PASS_ACCURACY };
}

export function progressView(p: Progress): View {
  const stage = currentStage(p);
  if (stageComplete(p, stage)) {
    return {
      stage: `${STAGE[stage]} · completa`,
      sentence: [{ text: `Etapa ${stage} completa.` }],
      conds: [
        { label: "Ejercicios", items: [{ text: `${MIN_EXERCISES}/${MIN_EXERCISES}`, ok: true }] },
        { label: stage === 2 ? "Acierto" : "Teclas", items: [{ text: `Todas ≥ ${PASS_PCT} %`, ok: true }] },
        { label: "Velocidad", items: [{ text: `≥ ${minWpmFor(STAGE_LAST[stage])} ppm`, ok: true }] },
      ],
    };
  }

  const lesson = LESSONS[p.lesson - 1]!;
  const letters = lesson.assesses === "letters";
  const capped = letters || lesson.stage === 3; // many keys: name at most SHOWN, count the rest
  // What the lesson's accuracy rule looks at: its keys, every letter (17), the capitals together (18) or nothing (19).
  const names = letters ? Array.from("abcdefghijklmnopqrstuvwxyz") : lesson.keys.map((k) => k.key);
  const keys =
    lesson.assesses === "capitals" ? [keyView(p.capsRing ?? [], CAPS)]
    : names.map((c) => keyView(p.keyStats[c] ?? [], c));
  const minWpm = minWpmFor(p.lesson);
  const wpm = p.recentWpm.length ? median(p.recentWpm) : null;
  const exercisesOk = p.passedInLesson >= MIN_EXERCISES;
  const speedOk = wpm !== null && wpm >= minWpm;
  const label = (k: KeyView) => (k.key === " " ? "espacio" : k.key);
  const value = (k: KeyView) => (k.n < STATS_WINDOW ? `${k.n}/${STATS_WINDOW}` : `${k.pct} %`);
  // One line for the keys already met, one for those still missing; stage 2's letters list only the missing ones.
  const keyItems = [true, false]
    .map((ok) => ({
      ok,
      list: keys.filter((k) => k.ok === ok).map((k) => (k.key === CAPS ? value(k) : `${label(k)} ${value(k)}`)),
    }))
    .filter((g) => g.list.length && !(letters && g.ok))
    // Terse: at most SHOWN keys are named, the rest are counted ("+2").
    .map((g) => ({ text: (capped && g.list.length > SHOWN ? [...g.list.slice(0, SHOWN), `+${g.list.length - SHOWN}`] : g.list).join(" · "), ok: g.ok }));
  if (letters && !keyItems.length) keyItems.push({ text: `Todas ≥ ${PASS_PCT} %`, ok: true });
  const conds: Cond[] = [{ label: "Ejercicios", items: [{ text: `${p.passedInLesson}/${MIN_EXERCISES}`, ok: exercisesOk }] }];
  if (keys.length) conds.push({ label: lesson.assesses === "capitals" ? "Mayúsculas" : letters ? "Letras" : "Teclas", items: keyItems });
  conds.push({ label: "Velocidad", items: [{ text: wpm === null ? "sin datos" : `${Math.floor(wpm)} ppm`, ok: speedOk }] });

  const short = keys.filter((k) => !k.ok);
  // Every key short by the same amount (lesson start) reads "de cada tecla".
  const same = short.length > 1 && short.length === keys.length && short.every((k) => k.n < STATS_WINDOW && k.n === short[0]!.n);
  const missing: Part[][] = [];
  if (!exercisesOk) missing.push([{ text: plural(MIN_EXERCISES - p.passedInLesson, "ejercicio", "ejercicios"), bold: true }]);
  if (capped && !same && short.length > SHOWN) missing.push([{ text: plural(short.length, letters ? "letra" : "tecla", letters ? "letras" : "teclas"), bold: true }, { text: " por mejorar" }]);
  else for (const k of same ? [short[0]!] : short) {
    const what = same ? [{ text: ` de cada ${letters ? "letra" : "tecla"}` }] : refDe(k.key);
    missing.push(
      k.key === CAPS
        ? k.n < STATS_WINDOW
          ? [{ text: plural(STATS_WINDOW - k.n, "mayúscula", CAPS), bold: true }]
          : [{ text: plural(PASS_PCT - k.pct, "punto", "puntos"), bold: true }, { text: " de acierto en las " }, { text: CAPS, bold: true }]
        : k.n < STATS_WINDOW
          ? [{ text: plural(STATS_WINDOW - k.n, "aparición", "apariciones"), bold: true }, ...what]
          : [{ text: plural(PASS_PCT - k.pct, "punto", "puntos"), bold: true }, { text: " de acierto en " }, ...ref(k.key)],
    );
  }
  if (!speedOk) missing.push([{ text: `${Math.ceil(minWpm - (wpm ?? 0))} ppm`, bold: true }]);

  const sentence: Part[] = missing.length ? [{ text: "Faltan " }, ...join(missing), { text: "." }] : [{ text: "Listo: el próximo ejercicio aprobado la cierra." }];
  return { stage: STAGE[stage], sentence, conds };
}
