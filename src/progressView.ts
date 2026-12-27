// Pure view model of the Progreso section: from (Progress, LESSONS) to what the panel shows.
import { LESSONS, MIN_EXERCISES, MIN_WPM, STATS_WINDOW, stageDone, type Progress } from "./curriculum";
import { PASS_ACCURACY } from "./engine/session";

export type LessonState = "done" | "cur" | "pend";
export type Part = { text: string; bold?: boolean };
export type Cond = { label: string; items: { text: string; ok: boolean }[] };
export type View = { stage: string; sentence: Part[]; conds: Cond[] };

export const plain = (parts: Part[]) => parts.map((p) => p.text).join("");

export const lessonStates = (p: Progress): LessonState[] =>
  LESSONS.map((l) => (stageDone(p) || l.id < p.lesson ? "done" : l.id === p.lesson ? "cur" : "pend"));

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

const STAGE = "Etapa 1 · Fundamentos";
const PASS_PCT = Math.round(PASS_ACCURACY * 100);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
// "la e" / "el espacio" as parts, the key itself in bold; `de` gives "de la e" / "del espacio".
const ref = (c: string, lead = ""): Part[] =>
  c === " " ? [{ text: `${lead}el ` }, { text: "espacio", bold: true }] : [{ text: `${lead}la ` }, { text: c, bold: true }];
const refDe = (c: string): Part[] => (c === " " ? [{ text: " del " }, { text: "espacio", bold: true }] : [{ text: " de la " }, { text: c, bold: true }]);
const join = (items: Part[][]): Part[] =>
  items.flatMap((it, i) => [...(i === 0 ? [] : [{ text: i === items.length - 1 ? " y " : ", " }]), ...it]);

type KeyView = { key: string; n: number; pct: number; ok: boolean };

function keyView(p: Progress, key: string): KeyView {
  const o = (p.keyStats[key] ?? []).slice(-STATS_WINDOW);
  const ratio = o.length ? o.filter(Boolean).length / o.length : 0;
  return { key, n: o.length, pct: Math.floor(ratio * 100), ok: o.length >= STATS_WINDOW && ratio >= PASS_ACCURACY };
}

export function progressView(p: Progress): View {
  if (stageDone(p)) {
    return {
      stage: `${STAGE} · completa`,
      sentence: [
        { text: "Completaste la " }, { text: "etapa 1", bold: true },
        { text: `: las ${LESSONS.length} lecciones están aprobadas. Lo que sigue son palabras reales.` },
      ],
      conds: [
        { label: "Ejercicios aprobados", items: [{ text: `${MIN_EXERCISES} de ${MIN_EXERCISES}`, ok: true }] },
        { label: "Teclas nuevas", items: [{ text: `Todas con ${PASS_PCT} % o más`, ok: true }] },
        { label: "Velocidad", items: [{ text: `${MIN_WPM} ppm o más`, ok: true }] },
      ],
    };
  }

  const keys = LESSONS[p.lesson - 1]!.keys.map(({ key }) => keyView(p, key));
  const wpm = p.recentWpm.length ? median(p.recentWpm) : null;
  const exercisesOk = p.passedInLesson >= MIN_EXERCISES;
  const speedOk = wpm !== null && wpm >= MIN_WPM;
  const label = (k: KeyView) => (k.key === " " ? "espacio" : k.key);
  const conds: Cond[] = [
    { label: "Ejercicios aprobados", items: [{ text: `${p.passedInLesson} de ${MIN_EXERCISES}`, ok: exercisesOk }] },
    {
      label: "Teclas nuevas",
      items: keys.map((k) => ({
        text: k.n < STATS_WINDOW ? `${label(k)} ${k.n} de ${STATS_WINDOW} apariciones` : `${label(k)} ${k.pct} % en ${STATS_WINDOW} apariciones`,
        ok: k.ok,
      })),
    },
    { label: "Velocidad", items: [{ text: wpm === null ? "sin datos" : `${Math.floor(wpm)} de ${MIN_WPM} ppm`, ok: speedOk }] },
  ];

  if (p.passedInLesson === 0 && wpm === null && keys.every((k) => k.n === 0)) {
    return {
      stage: STAGE,
      conds,
      sentence: [
        { text: "Empezás con " }, ...join(keys.map((k) => ref(k.key))), { text: ". Te faltan " },
        { text: plural(MIN_EXERCISES, "ejercicio", "ejercicios"), bold: true }, { text: ", " },
        { text: plural(STATS_WINDOW, "aparición", "apariciones"), bold: true },
        { text: keys.length > 1 ? " de cada una y " : " y " },
        { text: `${MIN_WPM} ppm`, bold: true }, { text: "." },
      ],
    };
  }

  const have = keys.filter((k) => k.ok);
  const missing: Part[][] = [];
  if (!exercisesOk) missing.push([{ text: plural(MIN_EXERCISES - p.passedInLesson, "ejercicio", "ejercicios"), bold: true }]);
  for (const k of keys.filter((x) => !x.ok)) {
    missing.push(
      k.n < STATS_WINDOW
        ? [{ text: plural(STATS_WINDOW - k.n, "aparición", "apariciones"), bold: true }, ...refDe(k.key)]
        : [{ text: plural(PASS_PCT - k.pct, "punto", "puntos"), bold: true }, { text: " de acierto en " }, ...ref(k.key)],
    );
  }
  if (!speedOk) missing.push([{ text: `${Math.ceil(MIN_WPM - (wpm ?? 0))} ppm`, bold: true }]);

  const sentence: Part[] = [];
  if (have.length) {
    sentence.push({ text: "Ya tenés " });
    sentence.push(...join(have.map((k) => [...ref(k.key), { text: ` al ${k.pct} %` }])), { text: ". " });
  }
  sentence.push(...(missing.length ? [{ text: "Te faltan " }, ...join(missing), { text: "." }] : [{ text: "Cumplís todo: falta terminar el ejercicio en curso." }]));
  return { stage: STAGE, sentence, conds };
}
