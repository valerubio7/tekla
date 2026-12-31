import type { Pos } from "./engine";

// Vim course (docs/product.md "Curso de Vim"): lessons V1–V18 in 5 stages.
export type VimStage = 1 | 2 | 3 | 4 | 5;
export const VIM_STAGE_NAMES: Record<VimStage, string> = { 1: "Moverse", 2: "Escribir", 3: "Editar", 4: "Visual", 5: "LazyVim" };

/** Slide of a lesson presentation; `mark` are the keys the keyboard marks. */
export type VimSlide = { title: string; body: string; mark: string };

export type VimLesson = {
  id: number;
  stage: VimStage;
  /** Keys as the product table shows them. */
  keys: string;
  title: string;
  /** The lesson's own commands in the notation of `keysOf` ("<Esc>", "<C-r>", "iw"); a solution must use one. Empty for typing lessons. */
  own: string[];
  slides: VimSlide[];
};

/** Exercise in the simulator: reach `target` (edit: the buffer, move: the cursor) in at most 2 × solution.length keys. */
export type VimExercise = {
  lines: string[];
  cursor: Pos;
  task: string;
} & (
  | { kind: "edit"; target: string[]; solution: string[] }
  | { kind: "move"; target: Pos; solution: string[] }
);
/** LazyVim lessons: type `text` (the leader is a space). */
export type VimTyping = { kind: "typing"; task: string; text: string };
export type VimItem = VimExercise | VimTyping;

const NAMES: Record<string, string> = { "<Esc>": "Escape", "<C-r>": "Ctrl-r" };
/** "ciw<Esc>" -> ["c","i","w","Escape"]: Vim key names as the engine reads them. */
export const keysOf = (spec: string): string[] => (spec.match(/<[^>]+>|[\s\S]/g) ?? []).map((t) => NAMES[t] ?? t);
/** Inverse of keysOf, for matching a solution against `own`. */
export const specOf = (keys: readonly string[]): string => keys.map((k) => (k === "Escape" ? "<Esc>" : k === "Ctrl-r" ? "<C-r>" : k)).join("");

/** Most keys allowed for an exercise: twice the ideal. */
export const maxKeys = (ex: VimExercise): number => 2 * ex.solution.length;

const L = (id: number, stage: VimStage, keys: string, title: string, own: string[], slides: [string, string, string][]): VimLesson => ({
  id, stage, keys, title, own, slides: slides.map(([title, body, mark]) => ({ title, body, mark })),
});

export const VIM_LESSONS: readonly VimLesson[] = [
  L(1, 1, "h j k l", "Llevá el cursor a la letra marcada", ["h", "j", "k", "l"], [
    ["En Vim te movés con la fila del medio.", "h va a la izquierda, l a la derecha, j baja y k sube. Las manos no dejan la fila.", "hjkl"],
    ["Cada tecla mueve un lugar.", "Probá h y l para ir por la línea, j y k para cambiar de línea.", "hjkl"],
  ]),
  L(2, 1, "w b e", "Saltá de palabra en palabra", ["w", "b", "e"], [
    ["w salta al principio de la palabra siguiente.", "Es como varias l de una vez.", "w"],
    ["b vuelve al principio de la palabra anterior.", "Si ya estás al principio, salta a la de antes.", "b"],
    ["e va al final de la palabra.", "Si ya estás al final, salta al final de la siguiente.", "e"],
  ]),
  L(3, 1, "0 ^ $", "Principio y fin de línea", ["0", "^", "$"], [
    ["0 va a la primera columna de la línea.", "Aunque haya espacios de sangría.", "0"],
    ["^ va al primer carácter que no es espacio.", "Es el principio del código, después de la sangría.", "^"],
    ["$ va al final de la línea.", "Se escribe con Shift + 4.", "$"],
  ]),
  L(4, 1, "gg G y conteos (5j, 3w)", "Saltos largos", ["gg", "G", "1", "2", "3", "4", "5", "6", "7", "8", "9"], [
    ["gg va a la primera línea. G va a la última.", "Dos g seguidas, o G con Shift.", "gG"],
    ["Un número antes repite el movimiento.", "5j baja cinco líneas. 3w salta tres palabras.", "j3w"],
    ["Un número y G va a esa línea.", "4G te lleva a la línea cuatro.", "G4"],
  ]),
  L(5, 1, "f F t T ; ,", "Saltá directo a un carácter", ["f", "F", "t", "T", ";", ","], [
    ["f + carácter salta a ese carácter.", "fx va a la próxima x de la línea. F busca hacia atrás.", "fF"],
    ["t se queda justo antes del carácter.", "tx para antes de la x. T hace lo mismo hacia atrás.", "tT"],
    ["; repite la última búsqueda. , la repite al revés.", "Sirve para llegar a la tercera coma sin tipear fx tres veces.", ";,"],
  ]),
  L(6, 2, "i a y Esc", "Insertá antes o después del cursor", ["i", "a"], [
    ["i empieza a escribir antes del cursor.", "Es el modo insertar: lo que tipeás se escribe en el texto.", "i"],
    ["a empieza a escribir después del cursor.", "Es la misma idea, un lugar más a la derecha.", "a"],
    ["Esc vuelve al modo normal.", "Siempre se termina de escribir con Esc.", "Escape"],
  ]),
  L(7, 2, "I A", "Agregá al principio o al final de la línea", ["I", "A"], [
    ["I escribe al principio de la línea.", "Antes del primer carácter que no es espacio. Se escribe con Shift + i.", "I"],
    ["A escribe al final de la línea.", "Ideal para agregar un punto y coma. Se escribe con Shift + a.", "A"],
  ]),
  L(8, 2, "o O", "Abrí una línea abajo o arriba", ["o", "O"], [
    ["o abre una línea nueva abajo.", "Y te deja escribiendo en ella.", "o"],
    ["O abre una línea nueva arriba.", "Se escribe con Shift + o.", "O"],
  ]),
  L(9, 3, "x r", "Borrá o reemplazá un carácter", ["x", "r"], [
    ["x borra el carácter bajo el cursor.", "Con un número, borra varios: 3x.", "x"],
    ["r + carácter reemplaza el carácter bajo el cursor.", "rx lo cambia por una x y seguís en modo normal.", "r"],
  ]),
  L(10, 3, "d + movimiento, dd", "Borrá una palabra, hasta el final, una línea", ["d"], [
    ["d espera un movimiento y borra hasta ahí.", "dw borra una palabra. d$ borra hasta el final de la línea.", "dw$"],
    ["dd borra la línea entera.", "Un número antes borra varias: 3dd.", "d"],
  ]),
  L(11, 3, "c + movimiento, cc", "Cambiá una palabra o una línea", ["c"], [
    ["c es como d, pero te deja escribiendo.", "cw borra la palabra y pasa a modo insertar. Terminás con Esc.", "cw"],
    ["cc cambia la línea entera.", "Borra su contenido y escribís la nueva.", "c"],
  ]),
  L(12, 3, "iw aw i\" i( i{", "Objetos de texto (ciw, di\", ci()", ["iw", "aw", "i\"", "i(", "i{"], [
    ["iw es la palabra donde estás, sin importar el cursor.", "ciw cambia la palabra entera. daw la borra con su espacio.", "iw"],
    ["i\" es lo de adentro de las comillas.", "ci\" cambia el texto entre comillas. di\" lo borra.", "\""],
    ["i( e i{ son lo de adentro de paréntesis y llaves.", "ci( cambia los argumentos. di{ vacía el bloque.", "({"],
  ]),
  L(13, 3, "y p P", "Copiá y pegá", ["y", "p", "P"], [
    ["y copia, como d pero sin borrar.", "yw copia una palabra. yy copia la línea.", "y"],
    ["p pega después del cursor. P pega antes.", "Si copiaste una línea, p la pega abajo y P arriba.", "pP"],
  ]),
  L(14, 3, "u Ctrl-r .", "Deshacé, rehacé, repetí", ["u", "<C-r>", "."], [
    ["u deshace el último cambio.", "Todo lo que escribiste en un solo modo insertar cuenta como uno.", "u"],
    ["Ctrl-r rehace lo que deshiciste.", "u y Ctrl-r van y vienen por tus cambios.", "r"],
    [". repite el último cambio.", "Hacé ciw una vez y con . lo repetís en otra palabra.", "."],
  ]),
  L(15, 4, "v + movimiento + operador", "Seleccioná y operá", ["v"], [
    ["v empieza a seleccionar.", "Movete con cualquier movimiento: la selección crece.", "v"],
    ["Después, un operador actúa sobre lo seleccionado.", "d borra, c cambia, y copia. Esc cancela.", "dcy"],
  ]),
  L(16, 4, "V", "Seleccioná líneas enteras", ["V"], [
    ["V selecciona líneas enteras.", "Se escribe con Shift + v. Con j y k sumás líneas.", "V"],
    ["Con V el operador actúa sobre las líneas completas.", "Vjd borra dos líneas. Vjy las copia.", "dy"],
  ]),
  L(17, 5, "<espacio><espacio>, <espacio>/, <espacio>e", "Atajos de LazyVim como tipeo", [], [
    ["LazyVim usa la barra espaciadora como líder.", "Es Neovim con plugins: los atajos empiezan con espacio. Acá los practicás como tipeo.", " "],
    ["Espacio dos veces busca archivos.", "<espacio>/ busca texto en el proyecto. <espacio>e abre el explorador.", " /e"],
  ]),
  L(18, 5, "gcc, <espacio>bd, <espacio>gg", "Comentar, cerrar buffer, lazygit", [], [
    ["gcc comenta la línea.", "Si ya está comentada, la descomenta.", "gc"],
    ["<espacio>bd cierra el buffer. <espacio>gg abre lazygit.", "Otra vez con la tecla líder: espacio primero.", " bdg"],
  ]),
];

export const vimLesson = (n: number): VimLesson => VIM_LESSONS[n - 1]!;
