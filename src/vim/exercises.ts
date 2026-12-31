import { keysOf, type VimExercise, type VimItem, type VimTyping } from "./curriculum";
import type { Pos } from "./engine";

// Exercise bank: lessons 1–16 are simulator exercises, 17–18 typing items. Buffers use spaces only.
// Solutions are the ideal key sequences; exercises.test.ts feeds each one to the engine and checks it reaches the target.

type Cur = [line: number, needle: string, offset?: number];
type Op = [line: number, from: string, to: string] | ["-", number] | ["+", number, string];

/** Column of `needle` in the line (first occurrence) plus offset; "" is column 0. */
const pos = (lines: string[], [line, needle, off = 0]: Cur): Pos => {
  const col = lines[line]!.indexOf(needle);
  if (col < 0) throw new Error(`"${needle}" not in line ${line}: ${lines[line]}`);
  return { line, col: col + off };
};

/** Lines after the ops: replace the first `from` in a line, delete line n, insert text before line n. */
const apply = (lines: string[], ops: Op[]): string[] => {
  const out = [...lines];
  for (const op of ops) {
    if (op[0] === "-") out.splice(op[1], 1);
    else if (op[0] === "+") out.splice(op[1], 0, op[2]);
    else {
      if (!out[op[0]]!.includes(op[1])) throw new Error(`"${op[1]}" not in line ${op[0]}: ${out[op[0]]}`);
      out[op[0]] = out[op[0]]!.replace(op[1], () => op[2]);
    }
  }
  return out;
};

const M = (lines: string[], from: Cur, to: Cur, task: string, keys: string): VimExercise =>
  ({ kind: "move", lines, cursor: pos(lines, from), task, target: pos(lines, to), solution: keysOf(keys) });
const E = (lines: string[], from: Cur, task: string, keys: string, ...ops: Op[]): VimExercise =>
  ({ kind: "edit", lines, cursor: pos(lines, from), task, target: apply(lines, ops), solution: keysOf(keys) });
const T = (task: string, text: string): VimTyping => ({ kind: "typing", task, text });

const TS1 = ["function total(items: number[]) {", "  let sum = 0;", "  for (const n of items) sum += n;", "  return sum;", "}"];
const TS2 = ["const oldName = fetchUser(id);", "if (!oldName) {", "  throw new Error(\"missing user\");", "}", "console.log(oldName.name);"];
const TS3 = ["export interface Point {", "  x: number;", "  y: number;", "}", "const origin: Point = { x: 0, y: 0 };"];
const RS1 = ["fn main() {", "    let mut count = 0;", "    while count < 10 {", "        count += 1;", "    }", "    println!(\"{}\", count);"];
const RS2 = ["use std::collections::HashMap;", "", "fn build(names: Vec<String>) -> HashMap<String, usize> {", "    names.into_iter().enumerate().map(|(i, n)| (n, i)).collect()", "}"];
const RS3 = ["struct Config {", "    name: String,", "    retries: u32,", "}", "let cfg = Config { name: \"tekla\".to_string(), retries: 3 };"];
const PY1 = ["def greet(name):", "    message = \"hello \" + name", "    print(message)", "    return message"];
const PY2 = ["items = [1, 2, 3, 4]", "total = 0", "for item in items:", "    total += item", "print(total)"];
const PY3 = ["class Timer:", "    def __init__(self, seconds):", "        self.seconds = seconds", "        self.running = False"];
const GO1 = ["func add(a int, b int) int {", "    result := a + b", "    return result", "}"];
const GO2 = ["package main", "import \"fmt\"", "", "func main() {", "    fmt.Println(\"hello\")", "}"];
const GO3 = ["type User struct {", "    Name string", "    Age  int", "}", "var users = []User{{\"ana\", 30}}"];

const BANK: Record<number, VimItem[]> = {
  1: [
    M(TS1, [0, ""], [3, "return"], "Llevá el cursor a la `r` de `return`.", "jjjll"),
    M(TS2, [4, ""], [1, "!"], "Llevá el cursor al `!` de `!oldName`.", "kkkllll"),
    M(TS3, [0, ""], [2, "y"], "Llevá el cursor a la `y` de `y: number;`.", "jjll"),
    M(RS1, [5, "println"], [1, "mut"], "Llevá el cursor a la `m` de `mut`.", "kkkkllll"),
    M(RS2, [2, ""], [3, "names"], "Llevá el cursor a la `n` de `names`.", "jllll"),
    M(RS3, [4, "let"], [1, "name"], "Llevá el cursor a la `n` de `name`.", "kkkllll"),
    M(PY1, [3, "return"], [0, "greet"], "Llevá el cursor a la `g` de `greet`.", "kkk"),
    M(PY2, [0, ""], [3, "total"], "Llevá el cursor a la `t` de `total`.", "jjjllll"),
    M(PY3, [0, ""], [2, "self"], "Llevá el cursor a la `s` de `self`.", "jjllllllll"),
    M(GO1, [2, "return"], [1, ":="], "Llevá el cursor a la `:` de `:=`.", "klllllll"),
    M(GO2, [0, ""], [4, "fmt"], "Llevá el cursor a la `f` de `fmt`.", "jjjjllll"),
    M(GO3, [4, "var"], [1, "Name"], "Llevá el cursor a la `N` de `Name`.", "kkkllll"),
  ],
  2: [
    M(TS1, [0, ""], [0, "total"], "Llevá el cursor a la `t` de `total`.", "w"),
    M(TS1, [1, "let"], [1, "0"], "Llevá el cursor al `0`.", "www"),
    M(TS2, [0, "const"], [0, "fetchUser"], "Llevá el cursor a la `f` de `fetchUser`.", "www"),
    M(TS2, [4, "oldName"], [4, "name"], "Llevá el cursor a la `n` de `name`.", "ww"),
    M(TS3, [4, "origin"], [4, "Point"], "Llevá el cursor a la `P` de `Point`.", "ww"),
    M(TS3, [4, "Point"], [4, "const"], "Llevá el cursor a la `c` de `const`.", "bbb"),
    M(RS1, [5, "println"], [5, "count"], "Llevá el cursor a la `c` de `count`.", "ww"),
    M(RS2, [3, "into_iter"], [3, "into_iter", 8], "Llevá el cursor a la `r` final de `into_iter`.", "e"),
    M(PY1, [2, "message"], [2, "print"], "Llevá el cursor a la `p` de `print`.", "bb"),
    M(PY2, [2, "for"], [2, "items"], "Llevá el cursor a la `i` de `items`.", "www"),
    M(PY3, [1, "def"], [1, "self"], "Llevá el cursor a la `s` de `self`.", "www"),
    M(GO1, [0, "func"], [0, "add", 2], "Llevá el cursor a la `d` final de `add`.", "ee"),
    M(GO3, [4, "users"], [4, "User{"], "Llevá el cursor a la `U` de `User`.", "www"),
  ],
  3: [
    M(TS1, [2, "sum"], [2, "for"], "Llevá el cursor a la `f` de `for`.", "^"),
    M(TS1, [2, "sum"], [2, ";"], "Llevá el cursor al `;` del final.", "$"),
    M(TS2, [2, "throw"], [2, ""], "Llevá el cursor a la primera columna de la línea.", "0"),
    M(TS3, [1, "x"], [2, ";"], "Llevá el cursor al `;` de la línea de abajo.", "j$"),
    M(RS1, [3, ";"], [3, "count"], "Llevá el cursor a la `c` de `count`.", "^"),
    M(RS2, [2, "fn"], [2, "{"], "Llevá el cursor a la `{` del final.", "$"),
    M(RS3, [2, "u32"], [2, ""], "Llevá el cursor a la primera columna de la línea.", "0"),
    M(PY1, [1, "hello"], [1, "message"], "Llevá el cursor a la `m` de `message`.", "^"),
    M(PY2, [3, "total"], [3, "item", 3], "Llevá el cursor a la `m` final de `item`.", "$"),
    M(PY3, [2, "seconds"], [2, "self"], "Llevá el cursor a la `s` de `self`.", "^"),
    M(GO1, [1, "result"], [1, "b"], "Llevá el cursor a la `b` del final.", "$"),
    M(GO2, [4, "fmt"], [4, ""], "Llevá el cursor a la primera columna de la línea.", "0"),
    M(GO3, [4, "users"], [4, "}}", 1], "Llevá el cursor a la última `}`.", "$"),
  ],
  4: [
    M(TS1, [2, ""], [0, ""], "Llevá el cursor a la primera línea.", "gg"),
    M(TS1, [0, ""], [4, ""], "Llevá el cursor a la última línea.", "G"),
    M(TS2, [0, ""], [2, ""], "Llevá el cursor a la línea de `throw`.", "3G"),
    M(TS3, [0, ""], [3, ""], "Llevá el cursor a la `}` de la línea 4.", "3j"),
    M(RS1, [0, ""], [0, "{"], "Llevá el cursor a la `{` en tres palabras.", "3w"),
    M(RS2, [0, "use"], [2, ""], "Llevá el cursor a la línea de `fn build`.", "3G"),
    M(RS3, [0, ""], [4, ""], "Llevá el cursor a la línea de `let cfg`.", "5G"),
    M(PY1, [0, ""], [3, ""], "Llevá el cursor a la línea de `return`.", "G"),
    M(PY2, [4, "print"], [0, ""], "Llevá el cursor a la primera línea.", "gg"),
    M(PY3, [0, ""], [3, ""], "Llevá el cursor a la línea de `self.running`.", "G"),
    M(GO1, [0, ""], [0, "a int"], "Llevá el cursor a la `a` de `a int`.", "3w"),
    M(GO2, [3, "func"], [3, "main", 3], "Llevá el cursor a la `n` de `main`.", "2e"),
    M(GO3, [1, "Name"], [1, "Name", 3], "Llevá el cursor a la `e` de `Name`.", "3l"),
  ],
  5: [
    M(TS1, [0, ""], [0, "("], "Llevá el cursor al `(`.", "f("),
    M(TS1, [2, "for"], [2, "+="], "Llevá el cursor al `+` de `+=`.", "f+"),
    M(TS2, [0, "const"], [0, "("], "Llevá el cursor al `(` de `fetchUser(`.", "f("),
    M(TS2, [2, "throw"], [2, "\""], "Llevá el cursor a la primera comilla.", "f\""),
    M(RS1, [5, "println"], [5, "(", -1], "Llevá el cursor a la `!` de `println!`.", "t("),
    M(RS2, [3, ""], [3, ".enumerate"], "Llevá el cursor al `.` de `.enumerate`.", "f.;"),
    M(RS3, [4, "let"], [4, ",", -1], "Llevá el cursor al `)` antes de la coma.", "t,"),
    M(PY1, [1, "name"], [1, "\" +"], "Llevá el cursor a la comilla que cierra `\"hello \"`.", "F\""),
    M(PY2, [0, ""], [0, ", 4"], "Llevá el cursor a la tercera coma.", "f,;;"),
    M(PY3, [1, "def"], [1, ", seconds", -1], "Llevá el cursor a la `f` de `self`.", "t,"),
    M(GO1, [0, ""], [0, "("], "Llevá el cursor al `(` pasando por la coma.", "f,F("),
    M(GO2, [4, "hello"], [4, "(", 1], "Llevá el cursor a la comilla después del `(`.", "T("),
    M(GO3, [4, "var"], [4, "{\"ana\""], "Llevá el cursor a la segunda `{`.", "f{;"),
  ],
  6: [
    E(TS1, [0, "function"], "Escribí `export ` antes de `function`.", "iexport <Esc>", [0, "function", "export function"]),
    E(TS1, [1, "0"], "Poné un `-` antes del `0`.", "i-<Esc>", [1, "0", "-0"]),
    E(TS2, [0, "fetchUser"], "Escribí `await ` antes de `fetchUser`.", "iawait <Esc>", [0, "fetchUser", "await fetchUser"]),
    E(TS2, [1, "Name", 3], "Agregá `.id` después de `oldName`.", "a.id<Esc>", [1, "oldName", "oldName.id"]),
    E(TS3, [4, "y: 0"], "Agregá `z: 0, ` antes de `y`.", "iz: 0, <Esc>", [4, "y: 0", "z: 0, y: 0"]),
    E(RS1, [3, "1"], "Agregá un `0` después del `1`.", "a0<Esc>", [3, "1", "10"]),
    E(RS1, [0, "{"], "Agregá `-> i32 ` antes de la `{`.", "i-> i32 <Esc>", [0, "{", "-> i32 {"]),
    E(RS2, [2, "fn"], "Escribí `pub ` antes de `fn`.", "ipub <Esc>", [2, "fn", "pub fn"]),
    E(PY1, [0, "name", 3], "Agregá `, x` después de `name`.", "a, x<Esc>", [0, "name", "name, x"]),
    E(PY2, [3, "item"], "Escribí `2 * ` antes de `item`.", "i2 * <Esc>", [3, "item", "2 * item"]),
    E(GO1, [1, "b"], "Agregá ` + 1` después de la `b`.", "a + 1<Esc>", [1, "b", "b + 1"]),
    E(GO3, [2, "int"], "Escribí `*` antes de `int`.", "i*<Esc>", [2, "int", "*int"]),
  ],
  7: [
    E(TS1, [3, "sum"], "Comentá `return sum;` con `// ` al principio.", "I// <Esc>", [3, "return", "// return"]),
    E(["const a = 1", "const b = 2", "const c = a + b", "console.log(c)"], [0, "const"], "Poné el `;` que falta al final de la primera línea.", "A;<Esc>", [0, "1", "1;"]),
    E(["const a = 1;", "const b = 2;", "const c = a + b", "console.log(c);"], [2, "a + b"], "Poné el `;` que falta al final de `const c = a + b`.", "A;<Esc>", [2, "b", "b;"]),
    E(["const a = 1;", "const b = 2;", "const c = a + b;", "console.log(c)"], [3, "log"], "Poné el `;` al final de `console.log(c)`.", "A;<Esc>", [3, "(c)", "(c);"]),
    E(["let a = 1;", "let b = 2;", "let c = a + b", "println!(\"{}\", c);"], [0, ""], "Poné `;` al final de `let c = a + b`.", "jjA;<Esc>", [2, "b", "b;"]),
    E(PY2, [3, "item"], "Comentá `total += item` con `# `.", "I# <Esc>", [3, "total", "# total"]),
    E(["x := 1", "y := 2", "sum := x + y", "fmt.Println(sum)"], [2, "sum"], "Agregá ` // suma` al final de `sum := x + y`.", "A // suma<Esc>", [2, "y", "y // suma"]),
    E(RS3, [2, "retries"], "Comentá `retries: u32,` con `// `.", "I// <Esc>", [2, "retries", "// retries"]),
    E(["fn main() {", "    let mut n = 0;", "    n += 1", "}"], [1, "let"], "Poné `;` al final de `n += 1`.", "jA;<Esc>", [2, "1", "1;"]),
    E(["def add(a, b):", "return a + b", "", "print(add(1, 2))"], [1, "return"], "Sangrá `return a + b` con 4 espacios.", "I    <Esc>", [1, "return", "    return"]),
    E(["func main() {", "fmt.Println(\"hi\")", "}"], [0, "func"], "Sangrá `fmt.Println(\"hi\")` con 4 espacios.", "jI    <Esc>", [1, "fmt", "    fmt"]),
    E(TS1, [0, "function"], "Agregá ` // sum` al final de la primera línea.", "A // sum<Esc>", [0, "{", "{ // sum"]),
  ],
  8: [
    E(TS1, [1, "let"], "Abrí una línea abajo con `sum += 1;`.", "osum += 1;<Esc>", ["+", 2, "  sum += 1;"]),
    E(TS1, [3, "return"], "Abrí una línea arriba con `// listo`.", "O// listo<Esc>", ["+", 3, "  // listo"]),
    E(TS2, [0, "const"], "Abrí abajo `let n = 1;`.", "olet n = 1;<Esc>", ["+", 1, "let n = 1;"]),
    E(RS1, [2, "while"], "Abrí arriba `// loop`.", "O// loop<Esc>", ["+", 2, "    // loop"]),
    E(RS1, [4, "}"], "Abrí abajo `n += 1;`.", "on += 1;<Esc>", ["+", 5, "    n += 1;"]),
    E(RS2, [0, "use"], "Abrí arriba `// deps`.", "O// deps<Esc>", ["+", 0, "// deps"]),
    E(PY1, [1, "message"], "Abrí abajo `print(name)`.", "oprint(name)<Esc>", ["+", 2, "    print(name)"]),
    E(PY1, [0, "def"], "Abrí arriba `# saludo`.", "O# saludo<Esc>", ["+", 0, "# saludo"]),
    E(PY2, [4, "print"], "Abrí arriba `# suma`.", "O# suma<Esc>", ["+", 4, "# suma"]),
    E(PY3, [2, "self.seconds"], "Abrí abajo `self.n = 0`.", "oself.n = 0<Esc>", ["+", 3, "        self.n = 0"]),
    E(GO1, [1, "result"], "Abrí arriba `// sumar`.", "O// sumar<Esc>", ["+", 1, "    // sumar"]),
    E(GO3, [1, "Name"], "Abrí abajo `ID int`.", "oID int<Esc>", ["+", 2, "    ID int"]),
  ],
  9: [
    E(TS1, [1, "0"], "Cambiá el `0` por `1`.", "r1", [1, "0", "1"]),
    E(["function sumn(a: number, b: number) {", "  return a + b;", "}"], [0, "sumn"], "Borrá la `n` de más en `sumn`.", "3lx", [0, "sumn", "sum"]),
    E(RS1, [3, "+="], "Cambiá `+=` por `-=`.", "r-", [3, "+=", "-="]),
    E(RS1, [2, "<"], "Cambiá `<` por `>`.", "r>", [2, "<", ">"]),
    E(RS3, [2, "u32"], "Cambiá `u32` por `i32`.", "ri", [2, "u32", "i32"]),
    E(RS3, [4, "3"], "Cambiá el `3` por `5`.", "r5", [4, "3", "5"]),
    E(PY1, [1, "hello"], "Poné `H` mayúscula en `hello`.", "rH", [1, "hello", "Hello"]),
    E(PY2, [0, "items"], "Cambiá el `3` por `9`.", "f3r9", [0, "3", "9"]),
    E(["class Timer:", "    def __init__(self, secondss):", "        self.seconds = seconds", "        self.running = False"], [1, "def"], "Borrá la `s` de más en `secondss`.", "f)hx", [1, "secondss", "seconds"]),
    E(["func add(a int, b int) int {", "    reesult := a + b", "    return result", "}"], [1, "reesult"], "Borrá la `e` de más en `reesult`.", "lx", [1, "reesult", "result"]),
    E(GO2, [3, "func"], "Poné `H` mayúscula en `hello`.", "jfhrH", [4, "hello", "Hello"]),
    E(GO3, [2, "Age"], "Borrá un espacio de más antes de `int`.", "3lx", [2, "  int", " int"]),
  ],
  10: [
    E(TS1, [1, "let"], "Borrá la línea `let sum = 0;`.", "dd", ["-", 1]),
    E(TS1, [0, "total"], "Borrá la palabra `total`.", "dw", [0, "total", ""]),
    E(TS2, [2, "new"], "Borrá desde `new` hasta el final de la línea.", "d$", [2, "new Error(\"missing user\");", ""]),
    E(TS2, [4, "console"], "Borrá la última línea.", "dd", ["-", 4]),
    E(RS1, [1, "mut"], "Borrá `mut `.", "dw", [1, "mut ", ""]),
    E(RS2, [3, ".collect"], "Borrá `.collect()` hasta el final.", "d$", [3, ".collect()", ""]),
    E(PY1, [2, "print"], "Borrá la línea `print(message)`.", "dd", ["-", 2]),
    E(PY1, [1, " + name"], "Borrá ` + name` hasta el final.", "d$", [1, " + name", ""]),
    E(PY2, [1, "total"], "Borrá esta línea y la de abajo.", "dj", ["-", 1], ["-", 1]),
    E(PY3, [3, "="], "Borrá `= False` hasta el final.", "d$", [3, "= False", ""]),
    E(GO1, [0, "int {"], "Borrá el tipo de retorno `int`.", "dw", [0, "int {", "{"]),
    E(GO3, [1, "Name"], "Borrá los dos campos.", "2dd", ["-", 1], ["-", 1]),
    E(GO2, [4, "fmt"], "Borrá la línea de `fmt.Println`.", "dd", ["-", 4]),
  ],
  11: [
    E(TS1, [0, "total"], "Cambiá `total` por `sum`.", "cwsum<Esc>", [0, "total", "sum"]),
    E(TS2, [0, "oldName"], "Cambiá `oldName` por `user` en la primera línea.", "cwuser<Esc>", [0, "oldName", "user"]),
    E(TS2, [2, "throw"], "Reescribí la línea como `return null;`.", "ccreturn null;<Esc>", [2, "throw new Error(\"missing user\");", "return null;"]),
    E(RS1, [2, "count"], "Cambiá `count` por `i` en el `while`.", "cwi<Esc>", [2, "count", "i"]),
    E(RS2, [2, "build"], "Cambiá `build` por `make`.", "cwmake<Esc>", [2, "build", "make"]),
    E(RS3, [1, "name"], "Cambiá `name` por `title`.", "cwtitle<Esc>", [1, "name", "title"]),
    E(PY1, [0, "greet"], "Cambiá `greet` por `hello`.", "cwhello<Esc>", [0, "greet", "hello"]),
    E(PY1, [1, "+ name"], "Cambiá `+ name` hasta el final por `+ who`.", "c$+ who<Esc>", [1, "+ name", "+ who"]),
    E(PY2, [4, "print"], "Reescribí la línea como `print(total * 2)`.", "ccprint(total * 2)<Esc>", [4, "print(total)", "print(total * 2)"]),
    E(GO1, [1, "result"], "Cambiá `result` por `sum`.", "cwsum<Esc>", [1, "result", "sum"]),
    E(GO3, [2, "int"], "Cambiá `int` por `string`.", "cwstring<Esc>", [2, "int", "string"]),
    E(GO2, [0, "package"], "Reescribí la línea como `package tekla`.", "ccpackage tekla<Esc>", [0, "main", "tekla"]),
  ],
  12: [
    E(TS1, [0, "total", 2], "Cambiá `total` por `sum`.", "ciwsum<Esc>", [0, "total", "sum"]),
    E(TS2, [2, "missing", 3], "Cambiá el texto entre comillas por `gone`.", "ci\"gone<Esc>", [2, "missing user", "gone"]),
    E(TS2, [4, "oldName", 3], "Cambiá `oldName` por `user`.", "ciwuser<Esc>", [4, "oldName", "user"]),
    E(TS3, [1, "x"], "Vaciá el cuerpo de `Point`.", "di{", ["-", 1], ["-", 1]),
    E(RS1, [5, "{}"], "Vaciá el texto entre comillas.", "di\"", [5, "{}", ""]),
    E(RS2, [3, "i, n"], "Vaciá los paréntesis de `(i, n)`.", "di(", [3, "(i, n)", "()"]),
    E(RS3, [4, "tekla"], "Cambiá `tekla` por `app`.", "ci\"app<Esc>", [4, "tekla", "app"]),
    E(PY1, [0, "name"], "Cambiá `name` por `who`.", "ci(who<Esc>", [0, "name", "who"]),
    E(PY2, [4, "total"], "Cambiá `total` por `sum(items)`.", "ci(sum(items)<Esc>", [4, "total", "sum(items)"]),
    E(PY3, [3, "False"], "Borrá `False` junto con el espacio que lo precede.", "daw", [3, " False", ""]),
    E(GO1, [0, "a int"], "Vaciá los parámetros de `add`.", "di(", [0, "(a int, b int)", "()"]),
    E(GO2, [4, "hello"], "Cambiá `hello` por `bye`.", "ci\"bye<Esc>", [4, "hello", "bye"]),
    E(GO3, [4, "ana"], "Cambiá `ana` por `bob`.", "ci\"bob<Esc>", [4, "ana", "bob"]),
  ],
  13: [
    E(TS1, [1, "let"], "Duplicá la línea `let sum = 0;`.", "yyp", ["+", 2, "  let sum = 0;"]),
    E(TS1, [3, "return"], "Duplicá `return sum;` arriba.", "yyP", ["+", 3, "  return sum;"]),
    E(TS2, [0, "const"], "Copiá la primera línea y pegala debajo de `throw`.", "yyjjp", ["+", 3, "const oldName = fetchUser(id);"]),
    E(TS3, [1, "x"], "Duplicá `x: number;`.", "yyp", ["+", 2, "  x: number;"]),
    E(RS1, [1, "let"], "Copiá `let mut count = 0;` y pegala al final.", "yyGp", ["+", 6, "    let mut count = 0;"]),
    E(["const price = 42;", "const total = ;", "console.log(total);"], [0, "42"], "Copiá `42` y pegalo antes del `;` de la línea de abajo.", "yiwj$P", [1, ";", "42;"]),
    E(PY2, [3, "total"], "Duplicá `total += item`.", "yyp", ["+", 4, "    total += item"]),
    E(PY3, [2, "self.seconds"], "Copiá las líneas 3 y 4 y pegalas al final.", "2yyGp", ["+", 4, "        self.seconds = seconds"], ["+", 5, "        self.running = False"]),
    E(PY1, [2, "print"], "Copiá `print(message)` y pegala debajo de `return`.", "yyjp", ["+", 4, "    print(message)"]),
    E(GO1, [1, "result"], "Copiá `result := a + b` y pegala arriba de todo.", "yykP", ["+", 0, "    result := a + b"]),
    E(GO2, [4, "fmt"], "Duplicá `fmt.Println` arriba.", "yyP", ["+", 4, "    fmt.Println(\"hello\")"]),
    E(GO3, [4, "var"], "Duplicá la línea de `var users`.", "yyp", ["+", 5, "var users = []User{{\"ana\", 30}}"]),
    E(["a = 3", "b = 4", "c = "], [0, "3"], "Copiá `3` y pegalo después de `c = `.", "yiwjj$p", [2, "c = ", "c = 3"]),
  ],
  14: [
    E(["const a = 1", "const b = 2", "const c = 3"], [0, ""], "Poné `;` al final de las tres líneas (usá `.`).", "A;<Esc>j.j.", [0, "1", "1;"], [1, "2", "2;"], [2, "3", "3;"]),
    E(["let a = 1", "let b = 2", "let c = 3", "let d = 4"], [0, ""], "Poné `;` al final de las cuatro líneas (usá `.`).", "A;<Esc>j.j.j.", [0, "1", "1;"], [1, "2", "2;"], [2, "3", "3;"], [3, "4", "4;"]),
    E(["foo.x = 1", "foo.y = 2", "foo.z = 3"], [0, ""], "Cambiá `foo` por `bar` en las tres líneas (usá `.`).", "ciwbar<Esc>j.j.", [0, "foo", "bar"], [1, "foo", "bar"], [2, "foo", "bar"]),
    E(["fmt.Println(a)", "fmt.Println(b)", "fmt.Println(c)"], [0, "Println"], "Cambiá `Println` por `Print` en las tres líneas.", "ciwPrint<Esc>j.j.", [0, "Println", "Print"], [1, "Println", "Print"], [2, "Println", "Print"]),
    E(["// a", "// b", "// c", "fn main() {}"], [0, ""], "Borrá los tres comentarios (usá `.`).", "dd..", ["-", 0], ["-", 0], ["-", 0]),
    E(TS1, [3, "return"], "Borrá `return sum;` y la llave de abajo; recuperá la llave con `u`.", "ddddu", ["-", 3]),
    E(PY1, [0, "greet"], "Borrá la `g` de `greet`; si borrás de más, `u`.", "xxu", [0, "greet", "reet"]),
    E(GO1, [1, "result"], "Borrá la línea, deshacé y rehacé: tiene que quedar borrada.", "ddu<C-r>", ["-", 1]),
    E(RS1, [1, "let"], "Borrá las líneas de `let` y `while`, deshacé una y rehacé.", "ddddu<C-r>", ["-", 1], ["-", 1]),
    E(["x = 1", "y = 2", "z = 3"], [0, ""], "Agregá ` # ok` al final de las tres líneas.", "A # ok<Esc>j.j.", [0, "1", "1 # ok"], [1, "2", "2 # ok"], [2, "3", "3 # ok"]),
    E(["a := 1", "b := 2", "c := 3"], [0, ""], "Comentá las tres líneas con `// `.", "I// <Esc>j.j.", [0, "a", "// a"], [1, "b", "// b"], [2, "c", "// c"]),
    E(["const x = foo + foo;", "const y = 2;", "console.log(x, y);"], [0, "foo"], "Cambiá los dos `foo` por `bar`.", "ciwbar<Esc>ww.", [0, "foo + foo", "bar + bar"]),
  ],
  15: [
    E(TS1, [0, "total"], "Seleccioná `total` y borralo.", "ved", [0, "total", ""]),
    E(TS2, [0, "oldName"], "Seleccioná `oldName` y cambialo por `count`.", "veccount<Esc>", [0, "oldName", "count"]),
    E(TS2, [2, "missing"], "Seleccioná el texto entre comillas y borralo.", "vt\"d", [2, "missing user", ""]),
    E(RS1, [2, "count"], "Seleccioná `count` y cambialo por `i`.", "veci<Esc>", [2, "count", "i"]),
    E(RS2, [2, "Vec"], "Seleccioná `Vec<String>` y borralo.", "vf>d", [2, "Vec<String>", ""]),
    E(RS3, [4, "cfg"], "Seleccioná `cfg` y cambialo por `app`.", "vecapp<Esc>", [4, "cfg", "app"]),
    E(PY1, [1, "hello"], "Seleccioná `hello ` y borralo.", "vt\"d", [1, "hello ", ""]),
    E(PY2, [0, "["], "Seleccioná la lista `[1, 2, 3, 4]` y borrala.", "vf]d", [0, "[1, 2, 3, 4]", ""]),
    E(PY3, [3, "False"], "Seleccioná `False` y cambialo por `True`.", "vecTrue<Esc>", [3, "False", "True"]),
    E(GO1, [1, "a + b"], "Seleccioná `a + b` y borralo.", "veed", [1, "a + b", ""]),
    E(GO2, [4, "hello"], "Seleccioná `hello` y cambialo por `bye`.", "vt\"cbye<Esc>", [4, "hello", "bye"]),
    E(GO3, [1, "Name"], "Seleccioná `Name` y cambialo por `Title`.", "vecTitle<Esc>", [1, "Name", "Title"]),
  ],
  16: [
    E(TS1, [1, "let"], "Seleccioná la línea `let sum = 0;` y borrala.", "Vd", ["-", 1]),
    E(TS1, [1, "let"], "Borrá `let sum = 0;` y la línea del `for`.", "Vjd", ["-", 1], ["-", 1]),
    E(TS2, [1, "if"], "Seleccioná el bloque `if` (3 líneas) y borralo.", "Vjjd", ["-", 1], ["-", 1], ["-", 1]),
    E(TS3, [1, "x"], "Copiá `x` e `y` y pegalos al final.", "VjyGp", ["+", 5, "  x: number;"], ["+", 6, "  y: number;"]),
    E(RS1, [2, "while"], "Borrá el `while` completo (3 líneas).", "Vjjd", ["-", 2], ["-", 2], ["-", 2]),
    E(RS1, [3, "count"], "Reescribí la línea como `count += 2;`.", "Vccount += 2;<Esc>", [3, "1", "2"]),
    E(PY1, [1, "message"], "Intercambiá las líneas `message =` y `print`.", "Vdp", ["-", 1], ["+", 2, "    message = \"hello \" + name"]),
    E(PY1, [2, "print"], "Borrá las líneas `print` y `return`.", "Vjd", ["-", 2], ["-", 2]),
    E(PY2, [2, "for"], "Borrá el `for` y su cuerpo.", "Vjd", ["-", 2], ["-", 2]),
    E(PY3, [2, "self.seconds"], "Duplicá `self.seconds = seconds`.", "Vyp", ["+", 3, "        self.seconds = seconds"]),
    E(GO1, [1, "result"], "Vaciá el cuerpo de la función.", "Vjd", ["-", 1], ["-", 1]),
    E(GO2, [3, "func"], "Borrá la función entera.", "Vjjd", ["-", 3], ["-", 3], ["-", 3]),
    E(GO3, [0, "type"], "Borrá el `struct` completo.", "Vjjjd", ["-", 0], ["-", 0], ["-", 0], ["-", 0]),
  ],
  17: [
    T("Buscá archivos: <espacio><espacio>", "  "),
    T("Buscá texto en el proyecto: <espacio>/", " /"),
    T("Abrí el explorador: <espacio>e", " e"),
    T("Abrí el explorador y después buscá archivos: <espacio>e <espacio><espacio>", " e  "),
    T("Buscá texto y después abrí el explorador: <espacio>/ <espacio>e", " / e"),
    T("Buscá archivos dos veces: <espacio><espacio> <espacio><espacio>", "    "),
    T("Buscá texto en el proyecto otra vez: <espacio>/", " /"),
    T("Buscá archivos y después texto: <espacio><espacio> <espacio>/", "   /"),
    T("Abrí el explorador otra vez: <espacio>e", " e"),
    T("Explorador, texto y archivos: <espacio>e <espacio>/ <espacio><espacio>", " e /  "),
  ],
  18: [
    T("Comentá la línea: gcc", "gcc"),
    T("Cerrá el buffer: <espacio>bd", " bd"),
    T("Abrí lazygit: <espacio>gg", " gg"),
    T("Comentá la línea y cerrá el buffer: gcc <espacio>bd", "gcc bd"),
    T("Abrí lazygit y después cerrá el buffer: <espacio>gg <espacio>bd", " gg bd"),
    T("Cerrá el buffer y abrí lazygit: <espacio>bd <espacio>gg", " bd gg"),
    T("Cerrá el buffer otra vez: <espacio>bd", " bd"),
    T("Abrí lazygit otra vez: <espacio>gg", " gg"),
    T("Comentá y abrí lazygit: gcc <espacio>gg", "gcc gg"),
    T("Cerrá el buffer, comentá y abrí lazygit: <espacio>bd gcc <espacio>gg", " bdgcc gg"),
  ],
};

export const VIM_BANK: Readonly<Record<number, readonly VimItem[]>> = BANK;
