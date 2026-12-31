import { describe, expect, test } from "bun:test";
import { createVim, feed, type VimState } from "./engine";

const NAMES: Record<string, string> = { "<Esc>": "Escape", "<BS>": "Backspace", "<CR>": "Enter", "<C-r>": "Ctrl-r" };

/** "ciw<Esc>" -> ["c","i","w","Escape"] */
const keysOf = (spec: string): string[] => (spec.match(/<[^>]+>|[\s\S]/g) ?? []).map((t) => NAMES[t] ?? t);

const start = (lines: string[], at: [number, number] = [0, 0]): VimState =>
  createVim({ lines, cursor: { line: at[0], col: at[1] } });

const send = (s: VimState, spec: string): VimState => keysOf(spec).reduce((t, k) => feed(t, k), s);

const run = (lines: string[], at: [number, number], spec: string): VimState => send(start(lines, at), spec);

const cur = (s: VimState): [number, number] => [s.cursor.line, s.cursor.col];

describe("createVim and feed", () => {
  test("starts in normal mode with zero keys and the given buffer", () => {
    const s = start(["let x = 1;"], [0, 4]);
    expect(s.mode).toBe("normal");
    expect(s.keys).toBe(0);
    expect(s.lines).toEqual(["let x = 1;"]);
    expect(cur(s)).toEqual([0, 4]);
  });

  test("feeding does not mutate earlier snapshots", () => {
    const s0 = start(["let x = 1;"], [0, 4]);
    const s1 = send(s0, "xiab<Esc>");
    expect(s0.lines).toEqual(["let x = 1;"]);
    expect(cur(s0)).toEqual([0, 4]);
    expect(s0.keys).toBe(0);
    expect(s1.lines).not.toEqual(s0.lines);
  });

  test("every key counts, including Escape and aborted commands", () => {
    expect(run(["foo"], [0, 0], "ciwcount<Esc>").keys).toBe(9);
    expect(run(["foo"], [0, 0], "d<Esc>").keys).toBe(2);
    expect(run(["foo"], [0, 0], "<Esc><Esc>").keys).toBe(2);
    expect(run(["foo"], [0, 0], "dfz").keys).toBe(3);
    expect(run(["foo"], [0, 0], "ZqQ").keys).toBe(3);
  });

  test("unknown keys change nothing", () => {
    const s = run(["let x = 1;"], [0, 4], "Z<BS><CR><C-q>");
    expect(s.lines).toEqual(["let x = 1;"]);
    expect(cur(s)).toEqual([0, 4]);
    expect(s.mode).toBe("normal");
  });
});

describe("motions h j k l", () => {
  const code = ["fn main() {", "    let x = 5;", "}"];

  test("l and h move within the line without wrapping", () => {
    expect(cur(run(code, [0, 0], "lll"))).toEqual([0, 3]);
    expect(cur(run(code, [0, 3], "hh"))).toEqual([0, 1]);
    expect(cur(run(code, [0, 0], "h"))).toEqual([0, 0]);
    expect(cur(run(code, [0, 10], "l"))).toEqual([0, 10]);
    expect(cur(run(code, [0, 0], "50l"))).toEqual([0, 10]);
  });

  test("j and k move between lines and stop at the buffer edges", () => {
    expect(cur(run(code, [0, 3], "j"))).toEqual([1, 3]);
    expect(cur(run(code, [1, 3], "k"))).toEqual([0, 3]);
    expect(cur(run(code, [0, 3], "k"))).toEqual([0, 3]);
    expect(cur(run(code, [2, 0], "j"))).toEqual([2, 0]);
  });

  test("j and k clamp the column to the shorter line", () => {
    expect(cur(run(code, [1, 12], "j"))).toEqual([2, 0]);
  });

  test("j and k remember the desired column across short and empty lines", () => {
    const lines = ["const total = items.length;", "", "return total;"];
    expect(cur(run(lines, [0, 10], "j"))).toEqual([1, 0]);
    expect(cur(run(lines, [0, 10], "jj"))).toEqual([2, 10]);
    expect(cur(run(lines, [2, 10], "kk"))).toEqual([0, 10]);
  });

  test("the desired column resets after a horizontal move", () => {
    const lines = ["abcdefghij", "abc", "abcdefghij"];
    expect(cur(run(lines, [0, 8], "jhj"))).toEqual([2, 1]);
  });

  test("counts: 3j clamps to the last line, 5j on the last line stays, 2k", () => {
    expect(cur(run(code, [0, 0], "3j"))).toEqual([2, 0]);
    expect(cur(run(code, [0, 0], "2j"))).toEqual([2, 0]);
    expect(cur(run(code, [2, 0], "5j"))).toEqual([2, 0]);
    expect(cur(run(code, [2, 0], "2k"))).toEqual([0, 0]);
  });
});

describe("motions w b e", () => {
  const rust = ["let mut count = vec.len();"];

  test("w jumps over word and punctuation runs", () => {
    expect(cur(run(rust, [0, 0], "w"))).toEqual([0, 4]);
    expect(cur(run(rust, [0, 0], "ww"))).toEqual([0, 8]);
    expect(cur(run(rust, [0, 0], "3w"))).toEqual([0, 14]);
    expect(cur(run(rust, [0, 0], "5w"))).toEqual([0, 19]);
    expect(cur(run(rust, [0, 0], "6w"))).toEqual([0, 20]);
    expect(cur(run(rust, [0, 0], "7w"))).toEqual([0, 23]);
  });

  test("w on the last word of the buffer stops on the last character", () => {
    expect(cur(run(rust, [0, 0], "8w"))).toEqual([0, 25]);
    expect(cur(run(rust, [0, 0], "50w"))).toEqual([0, 25]);
    expect(cur(run(["}"], [0, 0], "w"))).toEqual([0, 0]);
  });

  test("e goes to the end of the word and then of the next", () => {
    expect(cur(run(rust, [0, 0], "e"))).toEqual([0, 2]);
    expect(cur(run(rust, [0, 0], "ee"))).toEqual([0, 6]);
    expect(cur(run(rust, [0, 0], "3e"))).toEqual([0, 12]);
    expect(cur(run(rust, [0, 0], "2e"))).toEqual([0, 6]);
  });

  test("b goes to the start of the word", () => {
    expect(cur(run(rust, [0, 14], "b"))).toEqual([0, 8]);
    expect(cur(run(rust, [0, 14], "2b"))).toEqual([0, 4]);
    expect(cur(run(rust, [0, 10], "b"))).toEqual([0, 8]);
    expect(cur(run(rust, [0, 8], "b"))).toEqual([0, 4]);
    expect(cur(run(rust, [0, 0], "b"))).toEqual([0, 0]);
  });

  test("w, b and e cross lines", () => {
    const go = ["fn add(a: i32) {", "    a + b", "}"];
    expect(cur(run(go, [0, 15], "w"))).toEqual([1, 4]);
    expect(cur(run(go, [0, 15], "ww"))).toEqual([1, 6]);
    expect(cur(run(go, [1, 4], "b"))).toEqual([0, 15]);
    expect(cur(run(go, [0, 13], "e"))).toEqual([0, 15]);
    expect(cur(run(go, [0, 15], "e"))).toEqual([1, 4]);
    expect(cur(run(["foo", "bar baz"], [0, 2], "e"))).toEqual([1, 2]);
  });

  test("an empty line counts as a word", () => {
    const py = ["x = 1", "", "y = 2"];
    expect(cur(run(py, [0, 4], "w"))).toEqual([1, 0]);
    expect(cur(run(py, [0, 4], "ww"))).toEqual([2, 0]);
    expect(cur(run(py, [2, 0], "b"))).toEqual([1, 0]);
    expect(cur(run(py, [2, 0], "bb"))).toEqual([0, 4]);
  });
});

describe("motions 0 ^ $", () => {
  const line = ["    return x;"];

  test("0 goes to column zero, ^ to the first non-blank, $ to the last character", () => {
    expect(cur(run(line, [0, 8], "0"))).toEqual([0, 0]);
    expect(cur(run(line, [0, 8], "^"))).toEqual([0, 4]);
    expect(cur(run(line, [0, 0], "$"))).toEqual([0, 12]);
  });

  test("0 is part of a count: 10l", () => {
    expect(cur(run(["abcdefghijklmnop"], [0, 0], "10l"))).toEqual([0, 10]);
  });

  test("$ keeps the end of line while moving vertically", () => {
    const lines = ["short", "a much longer line", "mid"];
    expect(cur(run(lines, [0, 0], "$j"))).toEqual([1, lines[1]!.length - 1]);
    expect(cur(run(lines, [0, 0], "$jj"))).toEqual([2, 2]);
  });

  test("$ on an empty line stays at column 0", () => {
    expect(cur(run([""], [0, 0], "$"))).toEqual([0, 0]);
  });
});

describe("motions gg G", () => {
  const lines = ["package main", "", "func main() {", "    run()", "}"];

  test("G goes to the last line, gg to the first, keeping the column (startofline is off)", () => {
    expect(cur(run(lines, [0, 3], "G"))).toEqual([4, 0]);
    expect(cur(run(lines, [3, 6], "gg"))).toEqual([0, 6]);
    expect(cur(run(lines, [0, 0], "4G"))).toEqual([3, 0]);
    expect(cur(run(lines, [4, 0], "4gg"))).toEqual([3, 0]);
    expect(cur(run(lines, [0, 8], "4G"))).toEqual([3, 8]);
  });

  test("a count past the end goes to the last line", () => {
    expect(cur(run(lines, [0, 0], "99G"))).toEqual([4, 0]);
  });

  test("a lone g waits for the next key and g followed by garbage is ignored", () => {
    expect(cur(run(lines, [3, 4], "g"))).toEqual([3, 4]);
    expect(cur(run(lines, [3, 4], "gz"))).toEqual([3, 4]);
    expect(cur(run(lines, [3, 4], "gzG"))).toEqual([4, 0]);
  });
});

describe("motions f F t T ; ,", () => {
  const call = ["foo(bar, baz)"];

  test("f and t go forward to / before the character", () => {
    expect(cur(run(call, [0, 0], "f("))).toEqual([0, 3]);
    expect(cur(run(call, [0, 0], "t,"))).toEqual([0, 6]);
    expect(cur(run(call, [0, 0], "2fa"))).toEqual([0, 10]);
  });

  test("F and T go backward to / after the character", () => {
    expect(cur(run(call, [0, 12], "Fa"))).toEqual([0, 10]);
    expect(cur(run(call, [0, 12], "Ta"))).toEqual([0, 11]);
  });

  test("; repeats and , reverses", () => {
    expect(cur(run(call, [0, 0], "fa;"))).toEqual([0, 10]);
    expect(cur(run(call, [0, 0], "fa;,"))).toEqual([0, 5]);
    expect(cur(run(call, [0, 12], "Fa;"))).toEqual([0, 5]);
  });

  test("; after t does not get stuck next to the character", () => {
    expect(cur(run(["a,b,c"], [0, 0], "t,"))).toEqual([0, 0]);
    expect(cur(run(["a,b,c"], [0, 0], "t,;"))).toEqual([0, 2]);
    expect(cur(run(call, [0, 12], "Ta;"))).toEqual([0, 6]);
  });

  test("a missing character leaves the cursor in place", () => {
    expect(cur(run(call, [0, 4], "fq"))).toEqual([0, 4]);
    expect(cur(run(call, [0, 4], "3fa"))).toEqual([0, 4]);
    expect(cur(run(call, [0, 4], ";"))).toEqual([0, 4]);
  });

  test("f stays on the line", () => {
    expect(cur(run(["a(", "b)"], [0, 0], "f)"))).toEqual([0, 0]);
  });
});

describe("insert: i a I A o O", () => {
  test("i inserts before the cursor; Escape moves left one", () => {
    const s = run(["let x = 1;"], [0, 4], "imut <Esc>");
    expect(s.lines).toEqual(["let mut x = 1;"]);
    expect(cur(s)).toEqual([0, 7]);
    expect(s.mode).toBe("normal");
  });

  test("the mode is insert until Escape", () => {
    expect(run(["foo"], [0, 0], "i").mode).toBe("insert");
    expect(run(["foo"], [0, 0], "ix").mode).toBe("insert");
    expect(run(["foo"], [0, 0], "ix<Esc>").mode).toBe("normal");
  });

  test("a inserts after the cursor", () => {
    const s = run(["foo"], [0, 2], "a!<Esc>");
    expect(s.lines).toEqual(["foo!"]);
    expect(cur(s)).toEqual([0, 3]);
    expect(run(["foo"], [0, 0], "ab<Esc>").lines).toEqual(["fboo"]);
  });

  test("a on an empty line inserts at column 0", () => {
    const s = run([""], [0, 0], "ax<Esc>");
    expect(s.lines).toEqual(["x"]);
    expect(cur(s)).toEqual([0, 0]);
  });

  test("I inserts at the first non-blank", () => {
    const s = run(["    return x;"], [0, 10], "I// <Esc>");
    expect(s.lines).toEqual(["    // return x;"]);
    expect(cur(s)).toEqual([0, 6]);
  });

  test("A appends at the end of the line", () => {
    const s = run(["let x = 1"], [0, 0], "A;<Esc>");
    expect(s.lines).toEqual(["let x = 1;"]);
    expect(cur(s)).toEqual([0, 9]);
  });

  test("o opens a line below keeping the indentation", () => {
    const lines = ["fn main() {", '    println!("hi");', "}"];
    const s = run(lines, [1, 0], "ox<Esc>");
    expect(s.lines).toEqual(["fn main() {", '    println!("hi");', "    x", "}"]);
    expect(cur(s)).toEqual([2, 4]);
  });

  test("O opens a line above keeping the indentation", () => {
    const lines = ["fn main() {", '    println!("hi");', "}"];
    const s = run(lines, [1, 0], "O// c<Esc>");
    expect(s.lines).toEqual(["fn main() {", "    // c", '    println!("hi");', "}"]);
    expect(cur(s)).toEqual([1, 7]);
  });

  test("o then Escape drops the unused indentation", () => {
    const s = run(["    a"], [0, 4], "o<Esc>");
    expect(s.lines).toEqual(["    a", ""]);
    expect(cur(s)).toEqual([1, 0]);
  });

  test("Escape at column 0 stays at column 0", () => {
    expect(cur(run(["foo"], [0, 0], "i<Esc>"))).toEqual([0, 0]);
  });

  test("Enter splits the line and copies the indentation", () => {
    const s = run(["foo(bar)"], [0, 4], "i<CR>");
    expect(s.lines).toEqual(["foo(", "bar)"]);
    expect(cur(s)).toEqual([1, 0]);
    const t = run(["    if x {"], [0, 9], "A<CR>y<Esc>");
    expect(t.lines).toEqual(["    if x {", "    y"]);
    expect(cur(t)).toEqual([1, 4]);
  });

  test("Backspace deletes within the inserted text only", () => {
    expect(run(["foo"], [0, 2], "Aab<BS>").lines).toEqual(["fooa"]);
    expect(run(["foo"], [0, 2], "Ax<BS><BS><BS>").lines).toEqual(["foo"]);
    expect(run(["foo"], [0, 0], "i<BS>").lines).toEqual(["foo"]);
  });

  test("Backspace joins a line created with Enter", () => {
    const s = run(["foo"], [0, 0], "A<CR><BS>");
    expect(s.lines).toEqual(["foo"]);
    expect(cur(s)).toEqual([0, 3]);
  });

  test("insert keys are counted; unsupported keys are ignored", () => {
    const s = run(["foo"], [0, 0], "ix<Tab>y<Esc>");
    expect(s.lines).toEqual(["xyfoo"]);
    expect(s.keys).toBe(5);
  });
});

describe("edit: x and r", () => {
  test("x deletes the character under the cursor", () => {
    const s = run(["let x = 1;"], [0, 0], "x");
    expect(s.lines).toEqual(["et x = 1;"]);
    expect(cur(s)).toEqual([0, 0]);
  });

  test("3x deletes three characters", () => {
    expect(run(["let x = 1;"], [0, 0], "3x").lines).toEqual([" x = 1;"]);
  });

  test("x past the end of the line deletes what is left; the cursor clamps", () => {
    expect(run(["ab"], [0, 1], "x")).toMatchObject({ lines: ["a"], cursor: { line: 0, col: 0 } });
    expect(run(["let x"], [0, 3], "9x").lines).toEqual(["let"]);
  });

  test("x on an empty line does nothing", () => {
    const s = run(["a", "", "b"], [1, 0], "x");
    expect(s.lines).toEqual(["a", "", "b"]);
  });

  test("xp swaps two characters", () => {
    const s = run(["teh"], [0, 1], "xp");
    expect(s.lines).toEqual(["the"]);
    expect(cur(s)).toEqual([0, 2]);
  });

  test("r replaces one character and keeps the cursor", () => {
    const s = run(["let x = 1;"], [0, 8], "r2");
    expect(s.lines).toEqual(["let x = 2;"]);
    expect(cur(s)).toEqual([0, 8]);
    expect(s.mode).toBe("normal");
  });

  test("3rx replaces three characters and lands on the last", () => {
    const s = run(["foo bar"], [0, 0], "3rx");
    expect(s.lines).toEqual(["xxx bar"]);
    expect(cur(s)).toEqual([0, 2]);
  });

  test("r with a count past the end of the line does nothing", () => {
    expect(run(["foo"], [0, 1], "5rx").lines).toEqual(["foo"]);
  });

  test("r then Escape cancels; r on an empty line does nothing", () => {
    expect(run(["foo"], [0, 0], "r<Esc>x").lines).toEqual(["oo"]);
    expect(run([""], [0, 0], "rx").lines).toEqual([""]);
  });
});

describe("operators d and c with motions", () => {
  test("dw deletes up to the next word", () => {
    const s = run(["let mut count = 0;"], [0, 4], "dw");
    expect(s.lines).toEqual(["let count = 0;"]);
    expect(cur(s)).toEqual([0, 4]);
  });

  test("dw on the last word of a line does not join the next line", () => {
    const s = run(["foo bar", "baz"], [0, 4], "dw");
    expect(s.lines).toEqual(["foo ", "baz"]);
    expect(cur(s)).toEqual([0, 3]);
  });

  test("d2w across a line end stops at the end of the line", () => {
    expect(run(["foo bar", "baz"], [0, 0], "d2w").lines).toEqual(["", "baz"]);
    expect(run(["foo", "bar baz"], [0, 0], "d2w").lines).toEqual(["baz"]);
  });

  test("dw on the last character of the buffer deletes it", () => {
    expect(run(["foo bar"], [0, 6], "dw").lines).toEqual(["foo ba"]);
  });

  test("de, db, d$, d0, d^", () => {
    expect(run(["foo bar"], [0, 0], "de").lines).toEqual([" bar"]);
    expect(run(["foo bar"], [0, 4], "db").lines).toEqual(["bar"]);
    expect(run(["foo bar"], [0, 3], "d$").lines).toEqual(["foo"]);
    expect(run(["foo bar"], [0, 3], "d0").lines).toEqual([" bar"]);
    expect(run(["    foo"], [0, 6], "d^").lines).toEqual(["    o"]);
  });

  test("dl and dh", () => {
    expect(run(["abc"], [0, 2], "dl").lines).toEqual(["ab"]);
    const s = run(["abc"], [0, 2], "dh");
    expect(s.lines).toEqual(["ac"]);
    expect(cur(s)).toEqual([0, 1]);
    expect(run(["abc"], [0, 0], "dh").lines).toEqual(["abc"]);
  });

  test("dj, dk, dG and dgg are linewise", () => {
    expect(run(["a", "b", "c"], [0, 0], "dj").lines).toEqual(["c"]);
    expect(run(["a", "b", "c"], [2, 0], "dk").lines).toEqual(["a"]);
    expect(run(["a", "b", "c"], [1, 0], "dG").lines).toEqual(["a"]);
    expect(run(["a", "b", "c"], [1, 0], "dgg").lines).toEqual(["c"]);
  });

  test("dj on the last line and dk on the first do nothing", () => {
    expect(run(["a", "b"], [1, 0], "dj").lines).toEqual(["a", "b"]);
    expect(run(["a", "b"], [0, 0], "dk").lines).toEqual(["a", "b"]);
  });

  test("df, dt, d; use the find motions", () => {
    expect(run(["foo(a, b)"], [0, 0], "df,").lines).toEqual([" b)"]);
    const s = run(["foo(a, b)"], [0, 4], "dt)");
    expect(s.lines).toEqual(["foo()"]);
    expect(cur(s)).toEqual([0, 4]);
    expect(run(["foo(a, b)"], [0, 8], "dF(").lines).toEqual(["foo)"]);
    expect(run(["a,b,c,d"], [0, 0], "f,d;").lines).toEqual(["ac,d"]);
  });

  test("a failing motion cancels the operator without changes", () => {
    const s = run(["foo(a, b)"], [0, 0], "dfzx");
    expect(s.lines).toEqual(["oo(a, b)"]);
  });

  test("cw changes the word without the following space", () => {
    const s = run(["let oldName = 1;"], [0, 4], "cwcount<Esc>");
    expect(s.lines).toEqual(["let count = 1;"]);
    expect(cur(s)).toEqual([0, 8]);
  });

  test("cw in the middle of a word changes up to its end", () => {
    expect(run(["let oldName = 1;"], [0, 7], "cwX<Esc>").lines).toEqual(["let oldX = 1;"]);
  });

  test("cw on the last character of a word changes only that character", () => {
    expect(run(["foo bar"], [0, 2], "cwX<Esc>").lines).toEqual(["foX bar"]);
  });

  test("c2w and cw on blanks", () => {
    expect(run(["a b c d"], [0, 0], "c2wX<Esc>").lines).toEqual(["X c d"]);
    expect(run(["a  b"], [0, 1], "cw-<Esc>").lines).toEqual(["a-b"]);
  });

  test("ce, c$, cb enter insert mode", () => {
    expect(run(["foo bar"], [0, 0], "ceX<Esc>").lines).toEqual(["X bar"]);
    expect(run(["foo bar"], [0, 3], "c$X<Esc>").lines).toEqual(["fooX"]);
    expect(run(["foo bar"], [0, 4], "cbX<Esc>").lines).toEqual(["Xbar"]);
    expect(run(["foo bar"], [0, 0], "cw").mode).toBe("insert");
  });
});

describe("linewise dd, cc, yy and registers", () => {
  const abc = ["a", "b", "c"];

  test("dd deletes the line; the cursor stays on the same index", () => {
    const s = run(abc, [1, 0], "dd");
    expect(s.lines).toEqual(["a", "c"]);
    expect(cur(s)).toEqual([1, 0]);
  });

  test("dd on the last line moves the cursor up; on the only line leaves an empty one", () => {
    expect(cur(run(abc, [2, 0], "dd"))).toEqual([1, 0]);
    expect(run(["x"], [0, 0], "dd").lines).toEqual([""]);
  });

  test("dd keeps the column on the next line (startofline is off)", () => {
    expect(cur(run(["a", "    b"], [0, 0], "dd"))).toEqual([0, 0]);
    expect(cur(run(["a", "    b"], [0, 0], "$dd"))).toEqual([0, 4]);
  });

  test("2dd and a count past the end", () => {
    expect(run(abc, [0, 0], "2dd").lines).toEqual(["c"]);
    expect(run(abc, [1, 0], "5dd").lines).toEqual(["a"]);
    expect(run(abc, [2, 0], "2dd").lines).toEqual(abc);
    expect(run(abc, [0, 0], "d2d").lines).toEqual(["c"]);
  });

  test("ddp swaps lines (linewise put below)", () => {
    const s = run(["one", "two"], [0, 0], "ddp");
    expect(s.lines).toEqual(["two", "one"]);
    expect(cur(s)).toEqual([1, 0]);
  });

  test("yyp duplicates below, yyP above", () => {
    const below = run(["a", "b"], [0, 0], "yyp");
    expect(below.lines).toEqual(["a", "a", "b"]);
    expect(cur(below)).toEqual([1, 0]);
    const above = run(["a", "b"], [1, 0], "yyP");
    expect(above.lines).toEqual(["a", "b", "b"]);
    expect(cur(above)).toEqual([1, 0]);
  });

  test("yy leaves the buffer and cursor alone; a count yanks several lines", () => {
    const s = run(["x = 1", "y = 2", "z = 3"], [0, 2], "yy");
    expect(s.lines).toEqual(["x = 1", "y = 2", "z = 3"]);
    expect(cur(s)).toEqual([0, 2]);
    expect(run(["a", "b", "c"], [0, 0], "2yyGp").lines).toEqual(["a", "b", "c", "a", "b"]);
    expect(run(["a", "b", "c"], [0, 0], "y2yGp").lines).toEqual(["a", "b", "c", "a", "b"]);
  });

  test("p with a count repeats the register", () => {
    expect(run(["a", "b"], [0, 0], "yy2p").lines).toEqual(["a", "a", "a", "b"]);
  });

  test("linewise put lands on the first non-blank of the new line", () => {
    expect(cur(run(["    a", "b"], [0, 4], "yyjp"))).toEqual([2, 4]);
  });

  test("cc replaces the line and keeps its indentation", () => {
    const s = run(["    let a = 1;", "b"], [0, 6], "ccx<Esc>");
    expect(s.lines).toEqual(["    x", "b"]);
    expect(cur(s)).toEqual([0, 4]);
    expect(run(abc, [1, 0], "cc").mode).toBe("insert");
  });

  test("cc then Escape without typing clears the indentation", () => {
    expect(run(["    a"], [0, 4], "cc<Esc>").lines).toEqual([""]);
  });

  test("2cc changes two lines into one", () => {
    expect(run(abc, [0, 0], "2ccX<Esc>").lines).toEqual(["X", "c"]);
  });

  test("dd fills the register; a later x replaces it", () => {
    expect(run(["a", "b"], [0, 0], "ddxp").lines).toEqual(["b"]);
  });

  test("put with an empty register does nothing", () => {
    expect(run(["a"], [0, 0], "pP").lines).toEqual(["a"]);
  });
});

describe("charwise yank and put", () => {
  test("dw then $p puts the deleted word after the cursor", () => {
    const s = run(["foo bar"], [0, 0], "dw$p");
    expect(s.lines).toEqual(["barfoo "]);
    expect(cur(s)).toEqual([0, 6]);
  });

  test("yw then P puts before the cursor and ends on the last pasted char", () => {
    const s = run(["foo bar"], [0, 4], "ywP");
    expect(s.lines).toEqual(["foo barbar"]);
    expect(cur(s)).toEqual([0, 6]);
  });

  test("yiw and P at another place", () => {
    const s = run(["a = foo;", "b = ;"], [0, 5], "yiwjP");
    expect(s.lines).toEqual(["a = foo;", "b = foo;"]);
    expect(cur(s)).toEqual([1, 6]);
  });

  test("y$ and yb move the cursor to the start of the yanked text only when it is before", () => {
    expect(cur(run(["foo bar"], [0, 4], "y$"))).toEqual([0, 4]);
    expect(cur(run(["foo bar"], [0, 4], "yb"))).toEqual([0, 0]);
  });

  test("3p repeats the text", () => {
    expect(run(["ab"], [0, 0], "yl3p").lines).toEqual(["aaaab"]);
  });

  test("multi-line charwise put splits the line around the text", () => {
    const s = run(["ab", "cd"], [0, 1], "vjy$p");
    expect(s.lines).toEqual(["abb", "cd", "cd"]);
    expect(cur(s)).toEqual([0, 2]);
  });
});

describe("text objects", () => {
  test("ciw replaces the word under the cursor", () => {
    const s = run(["const oldName = 1;"], [0, 8], "ciwcount<Esc>");
    expect(s.lines).toEqual(["const count = 1;"]);
    expect(cur(s)).toEqual([0, 10]);
  });

  test("ciw on punctuation and on whitespace", () => {
    expect(run(["a.b"], [0, 1], "ciwX<Esc>").lines).toEqual(["aXb"]);
    expect(run(["a   b"], [0, 2], "ciwX<Esc>").lines).toEqual(["aXb"]);
  });

  test("diw deletes the word only", () => {
    const s = run(["foo bar baz"], [0, 5], "diw");
    expect(s.lines).toEqual(["foo  baz"]);
    expect(cur(s)).toEqual([0, 4]);
  });

  test("daw deletes the word and the space after it", () => {
    const s = run(["foo bar baz"], [0, 5], "daw");
    expect(s.lines).toEqual(["foo baz"]);
    expect(cur(s)).toEqual([0, 4]);
  });

  test("daw on the last word takes the space before it", () => {
    const s = run(["foo bar"], [0, 5], "daw");
    expect(s.lines).toEqual(["foo"]);
    expect(cur(s)).toEqual([0, 2]);
  });

  test("daw on whitespace takes the blanks and the next word", () => {
    expect(run(["foo   bar baz"], [0, 4], "daw").lines).toEqual(["foo baz"]);
  });

  test('di" deletes inside the quotes', () => {
    const s = run(['println!("hello world");'], [0, 12], 'di"');
    expect(s.lines).toEqual(['println!("");']);
    expect(cur(s)).toEqual([0, 10]);
  });

  test('di" finds the next string when the cursor is before it', () => {
    expect(run(['let s = "abc" + x;'], [0, 0], 'di"').lines).toEqual(['let s = "" + x;']);
  });

  test('di" works with the cursor on a quote and picks the right pair', () => {
    const line = ['a = "one" + "two"'];
    expect(run(line, [0, 4], 'di"').lines).toEqual(['a = "" + "two"']);
    expect(run(line, [0, 8], 'di"').lines).toEqual(['a = "" + "two"']);
    expect(run(line, [0, 14], 'di"').lines).toEqual(['a = "one" + ""']);
  });

  test('da" takes the trailing space, or the leading one at the end', () => {
    expect(run(['let s = "abc" + x;'], [0, 10], 'da"').lines).toEqual(["let s = + x;"]);
    expect(run(['f("abc")'], [0, 4], 'da"').lines).toEqual(["f()"]);
    expect(run(['x = "abc"'], [0, 6], 'da"').lines).toEqual(["x ="]);
  });

  test('ci" on an empty string enters insert', () => {
    const s = run(['s = ""'], [0, 4], 'ci"x<Esc>');
    expect(s.lines).toEqual(['s = "x"']);
  });

  test("di\" and ci\" without quotes on the line do nothing and stay in normal mode", () => {
    for (const keys of ['di"', 'ci"']) {
      const s = run(["foo"], [0, 1], keys);
      expect(s.lines).toEqual(["foo"]);
      expect(s.mode).toBe("normal");
    }
  });

  test("ci( with nested parentheses takes the innermost pair", () => {
    const s = run(["foo(bar(1, 2), baz)"], [0, 8], "ci(x<Esc>");
    expect(s.lines).toEqual(["foo(bar(x), baz)"]);
    expect(cur(s)).toEqual([0, 8]);
  });

  test("di( outside the inner pair takes the outer one", () => {
    expect(run(["foo(bar(1, 2), baz)"], [0, 16], "di(").lines).toEqual(["foo()"]);
  });

  test("di( with the cursor on either parenthesis", () => {
    expect(run(["foo(bar(1, 2), baz)"], [0, 7], "di(").lines).toEqual(["foo(bar(), baz)"]);
    expect(run(["foo(bar(1, 2), baz)"], [0, 12], "di(").lines).toEqual(["foo(bar(), baz)"]);
  });

  test("da( deletes the parentheses too; ib and ab are aliases", () => {
    expect(run(["foo(bar(1, 2), baz)"], [0, 8], "da(").lines).toEqual(["foo(bar, baz)"]);
    expect(run(["f(a)"], [0, 2], "dib").lines).toEqual(["f()"]);
    expect(run(["f(a)"], [0, 2], "dab").lines).toEqual(["f"]);
    expect(run(["f(a)"], [0, 2], "di)").lines).toEqual(["f()"]);
  });

  test("i{ and a{ on a single line", () => {
    expect(run(["let m = { a: 1 };"], [0, 12], "di{").lines).toEqual(["let m = {};"]);
    expect(run(["let m = { a: 1 };"], [0, 12], "da{").lines).toEqual(["let m = ;"]);
    expect(run(["let m = { a: 1 };"], [0, 12], "diB").lines).toEqual(["let m = {};"]);
  });

  test("di{ on a block deletes the lines between the braces", () => {
    const go = ["fn main() {", "    run()", "    stop()", "}"];
    const s = run(go, [1, 4], "di{");
    expect(s.lines).toEqual(["fn main() {", "}"]);
    expect(cur(s)).toEqual([1, 0]);
  });

  test("ci{ on a block leaves an indented empty line in insert mode", () => {
    const go = ["fn main() {", "    run()", "}"];
    const s = run(go, [1, 4], "ci{x<Esc>");
    expect(s.lines).toEqual(["fn main() {", "    x", "}"]);
  });

  test("no enclosing pair: nothing happens, no insert mode", () => {
    const s = run(["foo bar"], [0, 1], "ci(");
    expect(s.lines).toEqual(["foo bar"]);
    expect(s.mode).toBe("normal");
    expect(run(["a (b) c"], [0, 6], "di(").lines).toEqual(["a (b) c"]);
  });

  test("an unknown object key cancels the operator", () => {
    expect(run(["foo bar"], [0, 0], "diz").lines).toEqual(["foo bar"]);
    expect(run(["foo bar"], [0, 0], "dizx").lines).toEqual(["oo bar"]);
  });
});

describe("undo, redo", () => {
  test("u after ciw restores the line and Ctrl-r redoes it", () => {
    const s0 = start(["const oldName = 1;"], [0, 8]);
    const s1 = send(s0, "ciwcount<Esc>");
    const s2 = send(s1, "u");
    expect(s2.lines).toEqual(["const oldName = 1;"]);
    expect(cur(s2)).toEqual([0, 6]);
    const s3 = send(s2, "<C-r>");
    expect(s3.lines).toEqual(["const count = 1;"]);
    expect(cur(s3)).toEqual([0, 6]);
  });

  test("an insert session is one change", () => {
    const s = run(["foo"], [0, 0], "Aabc<CR>def<Esc>u");
    expect(s.lines).toEqual(["foo"]);
    expect(cur(s)).toEqual([0, 2]); // where the insert started, clamped
  });

  test("each change undoes separately", () => {
    expect(run(["abcd"], [0, 0], "xxu").lines).toEqual(["bcd"]);
    expect(run(["abcd"], [0, 0], "xxuu").lines).toEqual(["abcd"]);
    expect(run(["abcd"], [0, 0], "xxuuu").lines).toEqual(["abcd"]);
  });

  test("u with a count undoes several changes", () => {
    expect(run(["abcd"], [0, 0], "xxx2u").lines).toEqual(["bcd"]);
  });

  test("u restores the cursor where the change was", () => {
    expect(cur(run(["let x = 1;"], [0, 8], "r2u"))).toEqual([0, 8]);
    expect(cur(run(["a", "b", "c"], [1, 0], "ddu"))).toEqual([1, 0]);
    expect(cur(run(["a", "b", "c"], [1, 0], "ox<Esc>u"))).toEqual([1, 0]);
  });

  test("Ctrl-r redoes several undone changes in order", () => {
    expect(run(["abcd"], [0, 0], "xxuu<C-r>").lines).toEqual(["bcd"]);
    expect(run(["abcd"], [0, 0], "xxuu<C-r><C-r>").lines).toEqual(["cd"]);
    expect(run(["abcd"], [0, 0], "xxuu2<C-r>").lines).toEqual(["cd"]);
  });

  test("a new change clears the redo history", () => {
    expect(run(["abcd"], [0, 0], "xux<C-r>").lines).toEqual(["bcd"]);
  });

  test("u and Ctrl-r with nothing to do are no-ops", () => {
    expect(run(["abc"], [0, 1], "u<C-r>").lines).toEqual(["abc"]);
    expect(cur(run(["abc"], [0, 1], "u<C-r>"))).toEqual([0, 1]);
  });

  test("motions, yanks and no-op inserts are not changes", () => {
    expect(run(["abc", "def"], [0, 0], "xjyyu").lines).toEqual(["abc", "def"]);
    expect(run(["abc"], [0, 0], "xi<Esc>u").lines).toEqual(["abc"]);
    expect(run(["abc"], [0, 0], "xwyyu").lines).toEqual(["abc"]);
  });

  test("undo of dd and p", () => {
    expect(run(["a", "b", "c"], [1, 0], "ddu").lines).toEqual(["a", "b", "c"]);
    expect(run(["a", "b"], [0, 0], "yypu").lines).toEqual(["a", "b"]);
  });

  test("undo does not alter earlier snapshots", () => {
    const s1 = run(["abc"], [0, 0], "x");
    const s2 = send(s1, "u");
    expect(s1.lines).toEqual(["bc"]);
    expect(s2.lines).toEqual(["abc"]);
  });
});

describe("repeat with .", () => {
  test(". after ciw repeats the change with the typed text", () => {
    const s = run(["let oldA = oldB;"], [0, 4], "ciwx<Esc>ww.");
    expect(s.lines).toEqual(["let x = x;"]);
    expect(cur(s)).toEqual([0, 8]);
  });

  test(". after dw, x, dd", () => {
    expect(run(["a b c d"], [0, 0], "dw.").lines).toEqual(["c d"]);
    expect(run(["abcd"], [0, 0], "x.").lines).toEqual(["cd"]);
    expect(run(["a", "b", "c"], [0, 0], "dd.").lines).toEqual(["c"]);
  });

  test(". after A repeats the insert on another line", () => {
    const s = run(["a", "b"], [0, 0], "A;<Esc>j.");
    expect(s.lines).toEqual(["a;", "b;"]);
  });

  test(". after o, r and p", () => {
    expect(run(["a"], [0, 0], "ox<Esc>.").lines).toEqual(["a", "x", "x"]);
    expect(run(["abcd"], [0, 0], "rxl.").lines).toEqual(["xxcd"]);
    expect(run(["a", "b"], [0, 0], "yyp.").lines).toEqual(["a", "a", "a", "b"]);
  });

  test(". is a single undo step", () => {
    const s = run(["let oldA = oldB;"], [0, 4], "ciwx<Esc>ww.u");
    expect(s.lines).toEqual(["let x = oldB;"]);
  });

  test(". does not repeat a yank, nor does a motion replace the change", () => {
    expect(run(["abcd", "ef"], [0, 0], "xjyy0k.").lines).toEqual(["cd", "ef"]);
  });

  test(". with no previous change does nothing", () => {
    const s = run(["abc"], [0, 1], ".");
    expect(s.lines).toEqual(["abc"]);
    expect(s.keys).toBe(1);
  });

  test(". counts as one key", () => {
    expect(run(["a b c d"], [0, 0], "dw.").keys).toBe(3);
  });
});

describe("visual mode", () => {
  test("v enters visual and Escape leaves it keeping the cursor", () => {
    expect(run(["foo bar"], [0, 0], "v").mode).toBe("visual");
    const s = run(["foo bar"], [0, 0], "ve<Esc>");
    expect(s.mode).toBe("normal");
    expect(cur(s)).toEqual([0, 2]);
  });

  test("v pressed twice leaves; v then V switches to line mode", () => {
    expect(run(["foo"], [0, 0], "vv").mode).toBe("normal");
    expect(run(["foo"], [0, 0], "vV").mode).toBe("visual-line");
    expect(run(["foo"], [0, 0], "VV").mode).toBe("normal");
    expect(run(["foo"], [0, 0], "Vv").mode).toBe("visual");
  });

  test("motions extend the selection; d deletes it inclusively", () => {
    const s = run(["let x = 1;"], [0, 0], "vlld");
    expect(s.lines).toEqual([" x = 1;"]);
    expect(cur(s)).toEqual([0, 0]);
    expect(s.mode).toBe("normal");
  });

  test("v with word motions and counts", () => {
    expect(run(["foo bar baz"], [0, 0], "v2ed").lines).toEqual([" baz"]);
  });

  test("selecting backwards", () => {
    const s = run(["foo bar"], [0, 6], "vbd");
    expect(s.lines).toEqual(["foo "]);
    expect(cur(s)).toEqual([0, 3]);
  });

  test("y yanks and returns to the start of the selection", () => {
    const s = run(["let x = 1;"], [0, 0], "veyA <Esc>p");
    expect(s.lines[0]).toBe("let x = 1; let");
    expect(run(["foo bar"], [0, 6], "vby").mode).toBe("normal");
    expect(cur(run(["foo bar"], [0, 6], "vby"))).toEqual([0, 4]);
  });

  test("c deletes the selection and starts insert", () => {
    const s = run(["let x = 1;"], [0, 0], "vecvar<Esc>");
    expect(s.lines).toEqual(["var x = 1;"]);
    expect(run(["let x"], [0, 0], "vec").mode).toBe("insert");
  });

  test("v and f/t motions", () => {
    expect(run(["foo(a, b)"], [0, 4], "vf,d").lines).toEqual(["foo( b)"]);
  });

  test("V j d deletes whole lines", () => {
    const s = run(["a", "b", "c", "d"], [1, 0], "Vjd");
    expect(s.lines).toEqual(["a", "d"]);
    expect(cur(s)).toEqual([1, 0]);
    expect(s.mode).toBe("normal");
  });

  test("V extends upward too, y then p", () => {
    expect(run(["a", "b", "c"], [2, 0], "Vkd").lines).toEqual(["a"]);
    expect(run(["a", "b", "c"], [0, 0], "VjyGp").lines).toEqual(["a", "b", "c", "a", "b"]);
  });

  test("V c changes the lines into one, keeping the indent", () => {
    const s = run(["    foo", "    bar"], [0, 0], "Vjcx<Esc>");
    expect(s.lines).toEqual(["    x"]);
  });

  test("a visual delete is one undo step", () => {
    expect(run(["abcdef"], [0, 0], "vlldu").lines).toEqual(["abcdef"]);
  });

  test("visual: keys that are not motions or operators are ignored", () => {
    const s = run(["foo"], [0, 0], "vZ");
    expect(s.mode).toBe("visual");
    expect(s.keys).toBe(2);
  });
});
