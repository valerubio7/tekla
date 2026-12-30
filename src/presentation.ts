import { LESSONS, pendingClose, STAGE_LAST, unlockedKeys, type Progress, type Stage } from "./curriculum";

// Slides of a lesson presentation (design/presentacion-leccion/03-toca-para-seguir.html).
export type Slide = {
  title: string;
  body: string;
  /** Key the slide waits for; null = explanation slide, advanced with Enter. */
  wait: string | null;
  /** Keyboard states: learned (on), hl (hands rest), origin (finger starts here), nw (key to press). */
  keys: { learned?: string; hl?: string; origin?: string; nw?: string; hlKeys?: string[] };
  /** Show finger names on the highlighted keys. */
  fingers?: boolean;
};

const NAMES: Record<string, string> = {
  " ": "el espacio",
  ";": "el punto y coma",
  ",": "la coma",
  ".": "el punto",
  "/": "la barra",
  "'": "el apóstrofo",
  ..."el uno,el dos,el tres,el cuatro,el cinco,el seis,el siete,el ocho,el nueve".split(",").reduce((o, n, i) => ({ ...o, [i + 1]: n }), {}),
  "0": "el cero",
  ":": "los dos puntos", '"': "las comillas", "-": "el guion", "?": "el signo de pregunta", "!": "el signo de exclamación",
  "(": "el paréntesis de apertura", ")": "el paréntesis de cierre", "[": "el corchete de apertura", "]": "el corchete de cierre",
  "{": "la llave de apertura", "}": "la llave de cierre", "<": "el menor que", ">": "el mayor que",
  "=": "el igual", "+": "el más", "*": "el asterisco", "|": "la barra vertical", "&": "el ampersand", _: "el guion bajo", "\\": "la barra invertida",
  "~": "la virgulilla", $: "el signo pesos", "#": "el numeral", "@": "la arroba", "%": "el porcentaje", "^": "el acento circunflejo", "`": "el acento grave",
};

/** Key of the US layout that types each shifted symbol (with Shift). */
export const BASE: Record<string, string> = {
  "!": "1", "@": "2", "#": "3", $: "4", "%": "5", "^": "6", "&": "7", "*": "8", "(": "9", ")": "0",
  _: "-", "+": "=", "{": "[", "}": "]", "|": "\\", ":": ";", '"': "'", "<": ",", ">": ".", "?": "/", "~": "`",
};

/** Name with article, as used in slides and feedback: "la f", "el espacio", "la coma". */
export const keyName = (k: string) => NAMES[k] ?? (/^[A-Z]$/.test(k) ? `la ${k} mayúscula` : `la ${k}`);
const bare = (k: string) => (/^\d$/.test(k) ? k : NAMES[k] ? NAMES[k].replace(/^(el|la|los|las) /, "") : k);

export function feedback(pressed: string, wanted: string): { ok: boolean; text: string } {
  if (pressed === wanted) return { ok: true, text: "Bien." };
  return { ok: false, text: `Esa es ${keyName(pressed)}. Buscá ${keyName(wanted)} sin mirar.` };
}

const ROW_TAG = { guia: "Fila guía", superior: "Fila de arriba", inferior: "Fila de abajo" };
const STAGE2_TAG: Record<number, string> = { 17: "Palabras", 18: "Mayúsculas", 19: "Frases" };
const STAGE3_TAG: Record<number, string> = { 20: "Números", 21: "Números", 22: "Puntuación", 23: "Pares", 24: "Operadores", 25: "Terminal", 26: "Código", 27: "Comandos" };
export const tagOf = (lesson: number) =>
  lesson > STAGE_LAST[3] ? "Etapa 3 completa"
  : lesson > STAGE_LAST[2] ? `Lección ${lesson} de ${STAGE_LAST[3]} · ${STAGE3_TAG[lesson]}`
  : lesson > STAGE_LAST[1] ? `Lección ${lesson} de ${STAGE_LAST[2]} · ${STAGE2_TAG[lesson]}`
  : `Lección ${lesson} de ${STAGE_LAST[1]} · ${ROW_TAG[LESSONS[lesson - 1]!.row]}`;

// Shift hand (S3): the hand of a key comes from the finger table; a capital or a shifted symbol wants the opposite Shift.
const HAND: Record<string, "izquierdo" | "derecho"> = {};
for (const l of LESSONS) for (const k of l.keys) HAND[k.key] = k.finger.endsWith("izquierdo") ? "izquierdo" : "derecho";
/** Drawn id of the Shift a capital or shifted symbol should use (opposite hand); undefined for any other char. */
export const shiftFor = (c: string): "ls" | "rs" | undefined =>
  /^[A-Z]$/.test(c) || BASE[c] ? (HAND[c.toLowerCase()] === "izquierdo" ? "rs" : "ls") : undefined;
/** Coach notice when a capital or shifted symbol was typed with the Shift of its own hand; "" otherwise (or when no Shift was seen). */
export const shiftNotice = (c: string, used: "ls" | "rs" | null): string =>
  used !== null && shiftFor(c) !== undefined && shiftFor(c) !== used ? "Shift con la otra mano." : "";

const HOME8 = "asdfjkl;";
const ORIGIN: Record<string, string> = {
  ...Object.fromEntries([..."qwertyuiop"].map((k, i) => [k, "asdffjjkl;"[i]!])),
  ...Object.fromEntries([..."zxcvbnm,./"].map((k, i) => [k, "asdffjjkl;"[i]!])),
  g: "f", h: "j", "'": ";",
};
const RESTING = "dksla;";
const TOP = "qwertyuiop";

const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
// 03: "Dedo medio izquierdo." but "Índice izquierdo."
const fingerTitle = (f: string) => (f.startsWith("índice") ? cap(f) : `Dedo ${f}`);

function keySlide(n: number, i: number): Slide {
  const { key, finger } = LESSONS[n - 1]!.keys[i]!;
  const learned = [...unlockedKeys(n - 1), ...LESSONS[n - 1]!.keys.slice(0, i).map((k) => k.key)].join("");
  const origin = ORIGIN[key]!;
  const title = `Nueva: ${bare(key)}. ${fingerTitle(finger)}.`;
  const go = `tocá ${keyName(key)} y volvé.`;
  if (RESTING.includes(key)) {
    return { title, body: "Es donde descansa ese dedo. Tocala sin mirar.", wait: key, keys: { learned, hl: HOME8, nw: key }, fingers: true };
  }
  const how = TOP.includes(key) ? "Subí" : "Bajá";
  const body = "gh'".includes(key) ? `Estirá el ${finger} desde ${keyName(origin)}, ${go}` : `${how} desde ${keyName(origin)}, ${go}`;
  return { title, body, wait: key, keys: { learned, origin, nw: key }, fingers: true };
}

// Stage 3: the finger's resting key is where it starts.
const HOME_OF: Record<string, string> = {
  "meñique izquierdo": "a", "anular izquierdo": "s", "medio izquierdo": "d", "índice izquierdo": "f",
  "índice derecho": "j", "medio derecho": "k", "anular derecho": "l", "meñique derecho": ";",
};

function symbolSlide(n: number, i: number): Slide {
  const { key, finger, shifted } = LESSONS[n - 1]!.keys[i]!;
  const learned = [...unlockedKeys(n - 1), ...LESSONS[n - 1]!.keys.slice(0, i).map((k) => k.key)].join("");
  const name = /^\d$/.test(key) ? `el ${key}` : keyName(key);
  const title = `Nueva: ${bare(key)}. ${fingerTitle(finger)}.`;
  const origin = HOME_OF[finger]!;
  const body = shifted
    ? `Tocá ${name}: Shift ${shiftFor(key) === "ls" ? "izquierdo" : "derecho"} + ${BASE[key]}.`
    : `Subí desde ${keyName(origin)}${"[]\\".includes(key) ? " hasta la fila de arriba" : " hasta la fila de números"}, tocá ${name} y volvé.`;
  return { title, body, wait: key, keys: { learned, origin, nw: key }, fingers: true };
}

const LESSON_1: Slide[] = [
  { title: "Las manos van en la fila del medio.", body: "Los dedos descansan ahí: salen a buscar cada tecla y vuelven. No mires el teclado; mirá la pantalla.", wait: null, keys: { hl: HOME8 } },
  { title: "Un dedo para cada tecla.", body: "Cada dedo tiene su tecla en la fila del medio. Los pulgares van en el espacio.", wait: null, keys: { hl: HOME8 + " " }, fingers: true },
  { title: "Apoyá las manos en la fila del medio.", body: "Cuando estés, tocá espacio con un pulgar.", wait: " ", keys: { hl: HOME8, nw: " " } },
  { title: "Tocá la f con el índice izquierdo.", body: "Buscala por el relieve, sin mirar.", wait: "f", keys: { hl: HOME8, nw: "f" }, fingers: true },
  { title: "Ahora la j con el índice derecho.", body: "También tiene relieve.", wait: "j", keys: { hl: HOME8, learned: "f", nw: "j" }, fingers: true },
  { title: "Vas a ir lento al principio. Es normal.", body: "Tocá espacio para empezar.", wait: " ", keys: { learned: "fj", nw: " " } },
];

const LEARNED16 = unlockedKeys(STAGE_LAST[1]).join("");
const CLOSE: Record<Stage, Slide[]> = {
  1: [{ title: "Fundamentos completos.", body: "Ahora, palabras reales. Tocá espacio para seguir.", wait: " ", keys: { learned: LEARNED16 } }],
  2: [{ title: "Fluidez completa.", body: "Ahora, símbolos. Tocá espacio para seguir.", wait: " ", keys: { learned: LEARNED16 } }],
  3: [{ title: "Símbolos completos.", body: "Curso completo. Ahora, a mantenerlo. Tocá espacio para seguir.", wait: " ", keys: { learned: LEARNED16 } }],
};

const STAGE2: Record<17 | 18 | 19, Slide[]> = {
  17: [{ title: "Ya sabés todas las letras.", body: "Ahora, palabras reales. Leé la palabra entera antes de tipearla.", wait: null, keys: { learned: LEARNED16 } }],
  18: [
    { title: "Mayúsculas: Shift con la mano opuesta.", body: "Se tocan con el meñique de la mano contraria a la letra.", wait: null, keys: { learned: LEARNED16, hlKeys: ["ls", "rs"] }, fingers: true },
    { title: "Tocá la F mayúscula: Shift derecho + f.", body: "Shift con el meñique derecho; la f, con el índice izquierdo.", wait: "F", keys: { learned: LEARNED16, nw: "F" }, fingers: true },
    { title: "Ahora la J: Shift izquierdo + j.", body: "Shift con el meñique izquierdo; la j, con el índice derecho.", wait: "J", keys: { learned: LEARNED16, nw: "J" }, fingers: true },
  ],
  19: [{ title: "Frases completas: mayúscula al empezar y punto al terminar.", body: "Frases reales, con coma y apóstrofo donde van.", wait: null, keys: { learned: LEARNED16 } }],
};

/** Slides of lesson `n` (1..27). */
export function slidesFor(n: number): Slide[] {
  if (n === 26) return [{ title: "Código real.", body: "Leé la línea entera antes de tipearla; los símbolos ya los sabés.", wait: null, keys: { learned: unlockedKeys(25).join("") } }];
  if (n === 27) return [{ title: "Comandos reales.", body: "git y la terminal: pipes y redirecciones.", wait: null, keys: { learned: unlockedKeys(25).join("") } }];
  if (n > STAGE_LAST[2]) return LESSONS[n - 1]!.keys.map((_, i) => symbolSlide(n, i));
  if (n > STAGE_LAST[1]) return STAGE2[n as 17 | 18 | 19];
  if (n === 1) return LESSON_1;
  return LESSONS[n - 1]!.keys.map((_, i) => keySlide(n, i));
}

/** What to present now: a pending stage close, else the current lesson's slides (each set is shown once, see markPresented). */
export function presentationFor(p: Progress): { slides: Slide[]; tag: string } {
  const close = pendingClose(p);
  return close ? { slides: CLOSE[close], tag: `Etapa ${close} completa` } : { slides: slidesFor(p.lesson), tag: tagOf(p.lesson) };
}
