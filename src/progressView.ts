// Pure view model of the Progreso section: from (Progress, LESSONS) to what the panel shows.
import { LESSONS, MIN_EXERCISES, MIN_WPM, STATS_WINDOW, stageDone, type Progress } from "./curriculum";
import { PASS_ACCURACY } from "./engine/session";

export type LessonState = "done" | "cur" | "pend";
export type Part = { text: string; bold?: boolean };
export type Cond = { label: string; items: { text: string; ok: boolean }[] };
export type View = { stage: string; sentence: Part[]; conds: Cond[] };

export const plain = (parts: Part[]) => parts.map((p) => p.text).join("");

export const lessonStates = (p: Progress): LessonState[] =>
  LESSONS.filter((l) => l.stage === 1).map((l) => (stageDone(p) || l.id < p.lesson ? "done" : l.id === p.lesson ? "cur" : "pend"));

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

const STAGE = "Etapa 1 · Fundamentos";
const PASS_PCT = Math.round(PASS_ACCURACY * 100);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
// "la e" / "el espacio" as parts, the key itself in bold.
const ref = (c: string): Part[] => (c === " " ? [{ text: "el " }, { text: "espacio", bold: true }] : [{ text: "la " }, { text: c, bold: true }]);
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
      sentence: [{ text: "Etapa 1 completa." }],
      conds: [
        { label: "Ejercicios", items: [{ text: `${MIN_EXERCISES}/${MIN_EXERCISES}`, ok: true }] },
        { label: "Teclas", items: [{ text: `Todas ≥ ${PASS_PCT} %`, ok: true }] },
        { label: "Velocidad", items: [{ text: `≥ ${MIN_WPM} ppm`, ok: true }] },
      ],
    };
  }

  const keys = LESSONS[p.lesson - 1]!.keys.map(({ key }) => keyView(p, key));
  const wpm = p.recentWpm.length ? median(p.recentWpm) : null;
  const exercisesOk = p.passedInLesson >= MIN_EXERCISES;
  const speedOk = wpm !== null && wpm >= MIN_WPM;
  const label = (k: KeyView) => (k.key === " " ? "espacio" : k.key);
  // One line for the keys already met, one for those still missing.
  const keyItems = [true, false]
    .map((ok) => ({
      ok,
      list: keys.filter((k) => k.ok === ok).map((k) => (k.n < STATS_WINDOW ? `${label(k)} ${k.n}/${STATS_WINDOW}` : `${label(k)} ${k.pct} %`)),
    }))
    .filter((g) => g.list.length)
    .map((g) => ({ text: g.list.join(" · "), ok: g.ok }));
  const conds: Cond[] = [
    { label: "Ejercicios", items: [{ text: `${p.passedInLesson}/${MIN_EXERCISES}`, ok: exercisesOk }] },
    { label: "Teclas", items: keyItems },
    { label: "Velocidad", items: [{ text: wpm === null ? "sin datos" : `${Math.floor(wpm)} ppm`, ok: speedOk }] },
  ];

  const short = keys.filter((k) => !k.ok);
  // Several keys with the same shortfall (lesson start) read "de cada tecla".
  const same = short.length > 1 && short.every((k) => k.n < STATS_WINDOW && k.n === short[0]!.n);
  const missing: Part[][] = [];
  if (!exercisesOk) missing.push([{ text: plural(MIN_EXERCISES - p.passedInLesson, "ejercicio", "ejercicios"), bold: true }]);
  for (const k of same ? [short[0]!] : short) {
    const what = same ? [{ text: " de cada tecla" }] : k.key === " " ? [{ text: " del " }, { text: "espacio", bold: true }] : [{ text: " de la " }, { text: k.key, bold: true }];
    missing.push(
      k.n < STATS_WINDOW
        ? [{ text: plural(STATS_WINDOW - k.n, "aparición", "apariciones"), bold: true }, ...what]
        : [{ text: plural(PASS_PCT - k.pct, "punto", "puntos"), bold: true }, { text: " de acierto en " }, ...ref(k.key)],
    );
  }
  if (!speedOk) missing.push([{ text: `${Math.ceil(MIN_WPM - (wpm ?? 0))} ppm`, bold: true }]);

  const sentence: Part[] = missing.length ? [{ text: "Faltan " }, ...join(missing), { text: "." }] : [{ text: "Listo: el próximo ejercicio aprobado la cierra." }];
  return { stage: STAGE, sentence, conds };
}
