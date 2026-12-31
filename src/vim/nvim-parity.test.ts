// Differential parity with Neovim 0.12.6 (`nvim --headless --clean`). Every expected value below
// (lines, cursor, unnamed register) was produced by running the same keys in real Neovim.
// Accepted deviations are listed in the header of engine.ts.
import { describe, expect, test } from "bun:test";
import { createVim, feed, type VimState } from "./engine";

type At = [number, number];
const NAMES: Record<string, string> = { "<Esc>": "Escape", "<BS>": "Backspace", "<CR>": "Enter", "<C-r>": "Ctrl-r" };
const keysOf = (spec: string): string[] => (spec.match(/<[^>]+>|[\s\S]/g) ?? []).map((t) => NAMES[t] ?? t);
const run = (lines: string[], at: At, spec: string): VimState =>
  keysOf(spec).reduce(feed, createVim({ lines, cursor: { line: at[0], col: at[1] } }));

interface Expect { lines: string[]; cursor: At; reg: string[]; linewise?: boolean }
function check(lines: string[], at: At, keys: string, e: Expect): void {
  const s = run(lines, at, keys);
  expect(s.lines).toEqual(e.lines);
  expect([s.cursor.line, s.cursor.col]).toEqual(e.cursor);
  expect(s.mode).toBe("normal");
  expect(s.register ? { lines: s.register.lines, linewise: s.register.linewise } : null)
    .toEqual(e.reg.length ? { lines: e.reg, linewise: !!e.linewise } : null);
}

describe("nvim parity 1 startofline off: G gg NG dG dgg dd Ndd Vd Vjd keep the column", () => {
  test("0 G at 0,6 on [\"aaaa bbbb cccc\",\"xx\",\"yyyyyyyyyyyy\",\"z\"]", () => {
    check(["aaaa bbbb cccc","xx","yyyyyyyyyyyy","z"], [0,6], "G", {"lines":["aaaa bbbb cccc","xx","yyyyyyyyyyyy","z"],"cursor":[3,0],"reg":[]});
  });
  test("1 gg at 2,6 on [\"aaaa bbbb cccc\",\"xx\",\"yyyyyyyyyyyy\",\"z\"]", () => {
    check(["aaaa bbbb cccc","xx","yyyyyyyyyyyy","z"], [2,6], "gg", {"lines":["aaaa bbbb cccc","xx","yyyyyyyyyyyy","z"],"cursor":[0,6],"reg":[]});
  });
  test("2 2G at 0,6 on [\"aaaa bbbb cccc\",\"xx\",\"yyyyyyyyyyyy\",\"z\"]", () => {
    check(["aaaa bbbb cccc","xx","yyyyyyyyyyyy","z"], [0,6], "2G", {"lines":["aaaa bbbb cccc","xx","yyyyyyyyyyyy","z"],"cursor":[1,1],"reg":[]});
  });
  test("3 dG at 0,6 on [\"aaaa bbbb cccc\",\"xx\",\"yyyyyyyyyyyy\",\"z\"]", () => {
    check(["aaaa bbbb cccc","xx","yyyyyyyyyyyy","z"], [0,6], "dG", {"lines":[""],"cursor":[0,0],"reg":["aaaa bbbb cccc","xx","yyyyyyyyyyyy","z"],"linewise":true});
  });
  test("4 dgg at 2,6 on [\"aaaa bbbb cccc\",\"xx\",\"yyyyyyyyyyyy\",\"z\"]", () => {
    check(["aaaa bbbb cccc","xx","yyyyyyyyyyyy","z"], [2,6], "dgg", {"lines":["z"],"cursor":[0,0],"reg":["aaaa bbbb cccc","xx","yyyyyyyyyyyy"],"linewise":true});
  });
  test("5 dd at 0,6 on [\"aaaa bbbb cccc\",\"xx\",\"yyyyyyyyyyyy\",\"z\"]", () => {
    check(["aaaa bbbb cccc","xx","yyyyyyyyyyyy","z"], [0,6], "dd", {"lines":["xx","yyyyyyyyyyyy","z"],"cursor":[0,1],"reg":["aaaa bbbb cccc"],"linewise":true});
  });
  test("6 2dd at 0,6 on [\"aaaa bbbb cccc\",\"xx\",\"yyyyyyyyyyyy\",\"z\"]", () => {
    check(["aaaa bbbb cccc","xx","yyyyyyyyyyyy","z"], [0,6], "2dd", {"lines":["yyyyyyyyyyyy","z"],"cursor":[0,6],"reg":["aaaa bbbb cccc","xx"],"linewise":true});
  });
  test("7 Vd at 0,6 on [\"aaaa bbbb cccc\",\"xx\",\"yyyyyyyyyyyy\",\"z\"]", () => {
    check(["aaaa bbbb cccc","xx","yyyyyyyyyyyy","z"], [0,6], "Vd", {"lines":["xx","yyyyyyyyyyyy","z"],"cursor":[0,1],"reg":["aaaa bbbb cccc"],"linewise":true});
  });
  test("8 Vjd at 0,6 on [\"aaaa bbbb cccc\",\"xx\",\"yyyyyyyyyyyy\",\"z\"]", () => {
    check(["aaaa bbbb cccc","xx","yyyyyyyyyyyy","z"], [0,6], "Vjd", {"lines":["yyyyyyyyyyyy","z"],"cursor":[0,6],"reg":["aaaa bbbb cccc","xx"],"linewise":true});
  });
  test("9 dd at 2,6 on [\"aaaa bbbb cccc\",\"xx\",\"yyyyyyyyyyyy\",\"z\"]", () => {
    check(["aaaa bbbb cccc","xx","yyyyyyyyyyyy","z"], [2,6], "dd", {"lines":["aaaa bbbb cccc","xx","z"],"cursor":[2,0],"reg":["yyyyyyyyyyyy"],"linewise":true});
  });
  test("10 dd at 3,0 on [\"aaaa bbbb cccc\",\"xx\",\"yyyyyyyyyyyy\",\"z\"]", () => {
    check(["aaaa bbbb cccc","xx","yyyyyyyyyyyy","z"], [3,0], "dd", {"lines":["aaaa bbbb cccc","xx","yyyyyyyyyyyy"],"cursor":[2,0],"reg":["z"],"linewise":true});
  });
});

describe("nvim parity 2 linewise visual yank puts the cursor at the selection start", () => {
  test("11 Vjy at 1,0 on [\"a\",\"b\",\"c\",\"d\"]", () => {
    check(["a","b","c","d"], [1,0], "Vjy", {"lines":["a","b","c","d"],"cursor":[1,0],"reg":["b","c"],"linewise":true});
  });
  test("12 Vky at 2,5 on [\"aaaa bbbb cccc\",\"xx\",\"yyyyyyyyyyyy\",\"z\"]", () => {
    check(["aaaa bbbb cccc","xx","yyyyyyyyyyyy","z"], [2,5], "Vky", {"lines":["aaaa bbbb cccc","xx","yyyyyyyyyyyy","z"],"cursor":[1,1],"reg":["xx","yyyyyyyyyyyy"],"linewise":true});
  });
  test("13 kVjy at 2,14 on [\"a\",\"b\",\"cccccccccccccccc\"]", () => {
    check(["a","b","cccccccccccccccc"], [2,14], "kVjy", {"lines":["a","b","cccccccccccccccc"],"cursor":[1,0],"reg":["b","cccccccccccccccc"],"linewise":true});
  });
  test("14 Vjy at 0,14 on [\"aaaa bbbb cccc\",\"xx\",\"yyyyyyyyyyyy\",\"z\"]", () => {
    check(["aaaa bbbb cccc","xx","yyyyyyyyyyyy","z"], [0,14], "Vjy", {"lines":["aaaa bbbb cccc","xx","yyyyyyyyyyyy","z"],"cursor":[0,0],"reg":["aaaa bbbb cccc","xx"],"linewise":true});
  });
  test("15 Vy at 2,10 on [\"aaaa bbbb cccc\",\"xx\",\"yyyyyyyyyyyy\",\"z\"]", () => {
    check(["aaaa bbbb cccc","xx","yyyyyyyyyyyy","z"], [2,10], "Vy", {"lines":["aaaa bbbb cccc","xx","yyyyyyyyyyyy","z"],"cursor":[2,0],"reg":["yyyyyyyyyyyy"],"linewise":true});
  });
});

describe("nvim parity 3 visual over line ends and empty lines", () => {
  test("16 vld at 0,1 on [\"a}\",\"\",\"b\"]", () => {
    check(["a}","","b"], [0,1], "vld", {"lines":["a","b"],"cursor":[0,0],"reg":["}",""]});
  });
  test("17 vd at 1,0 on [\"a\",\"\",\"b\"]", () => {
    check(["a","","b"], [1,0], "vd", {"lines":["a","b"],"cursor":[1,0],"reg":["",""]});
  });
  test("18 vjd at 0,4 on [\"ab cd\",\"e\",\"fg\"]", () => {
    check(["ab cd","e","fg"], [0,4], "vjd", {"lines":["ab cfg"],"cursor":[0,4],"reg":["d","e",""]});
  });
  test("19 vly at 0,0 on [\"}\"]", () => {
    check(["}"], [0,0], "vly", {"lines":["}"],"cursor":[0,0],"reg":["}"]});
  });
  test("20 vly at 0,0 on [\"}\",\"x\"]", () => {
    check(["}","x"], [0,0], "vly", {"lines":["}","x"],"cursor":[0,0],"reg":["}",""]});
  });
});

describe("nvim parity 4 bracket objects look forward (and fail on unmatched multi-line brackets)", () => {
  test("21 di( at 0,0 on [\"f(a)\",\"  g(b, c)\"]", () => {
    check(["f(a)","  g(b, c)"], [0,0], "di(", {"lines":["f()","  g(b, c)"],"cursor":[0,2],"reg":["a"]});
  });
  test("22 da( at 0,0 on [\"f(a)\",\"  g(b, c)\"]", () => {
    check(["f(a)","  g(b, c)"], [0,0], "da(", {"lines":["f","  g(b, c)"],"cursor":[0,0],"reg":["(a)"]});
  });
  test("23 ci(X<Esc> at 0,0 on [\"f(a)\",\"  g(b, c)\"]", () => {
    check(["f(a)","  g(b, c)"], [0,0], "ci(X<Esc>", {"lines":["f(X)","  g(b, c)"],"cursor":[0,2],"reg":["a"]});
  });
  test("24 yi( at 0,0 on [\"f(a)\",\"  g(b, c)\"]", () => {
    check(["f(a)","  g(b, c)"], [0,0], "yi(", {"lines":["f(a)","  g(b, c)"],"cursor":[0,2],"reg":["a"]});
  });
  test("25 yi(P at 0,0 on [\"f(a)\",\"  g(b, c)\"]", () => {
    check(["f(a)","  g(b, c)"], [0,0], "yi(P", {"lines":["f(aa)","  g(b, c)"],"cursor":[0,2],"reg":["a"]});
  });
  test("26 dib at 0,0 on [\"f(a)\",\"  g(b, c)\"]", () => {
    check(["f(a)","  g(b, c)"], [0,0], "dib", {"lines":["f()","  g(b, c)"],"cursor":[0,2],"reg":["a"]});
  });
  test("27 di{ at 0,0 on [\"x\",\"fn f() {\",\"  a\",\"}\"]", () => {
    check(["x","fn f() {","  a","}"], [0,0], "di{", {"lines":["x","fn f() {","}"],"cursor":[2,0],"reg":["  a"],"linewise":true});
  });
  test("28 da{ at 0,0 on [\"x\",\"fn f() {\",\"  a\",\"}\"]", () => {
    check(["x","fn f() {","  a","}"], [0,0], "da{", {"lines":["x","fn f() "],"cursor":[1,6],"reg":["{","  a","}"]});
  });
  test("29 ci{Q<Esc> at 0,0 on [\"x\",\"fn f() {\",\"  a\",\"}\"]", () => {
    check(["x","fn f() {","  a","}"], [0,0], "ci{Q<Esc>", {"lines":["x","fn f() {","  Q","}"],"cursor":[2,2],"reg":["  a"],"linewise":true});
  });
  test("30 yi{ at 0,0 on [\"x\",\"fn f() {\",\"  a\",\"}\"]", () => {
    check(["x","fn f() {","  a","}"], [0,0], "yi{", {"lines":["x","fn f() {","  a","}"],"cursor":[2,0],"reg":["  a"],"linewise":true});
  });
  test("31 di[ at 0,0 on [\"x [a] y\"]", () => {
    check(["x [a] y"], [0,0], "di[", {"lines":["x [] y"],"cursor":[0,3],"reg":["a"]});
  });
  test("32 da[ at 0,0 on [\"x [a] y\"]", () => {
    check(["x [a] y"], [0,0], "da[", {"lines":["x  y"],"cursor":[0,2],"reg":["[a]"]});
  });
  test("33 di< at 0,0 on [\"x <a> y\"]", () => {
    check(["x <a> y"], [0,0], "di<", {"lines":["x <> y"],"cursor":[0,3],"reg":["a"]});
  });
  test("34 da< at 0,0 on [\"x <a> y\"]", () => {
    check(["x <a> y"], [0,0], "da<", {"lines":["x  y"],"cursor":[0,2],"reg":["<a>"]});
  });
  test("35 di< at 0,4 on [\"x <a> y\"]", () => {
    check(["x <a> y"], [0,4], "di<", {"lines":["x <> y"],"cursor":[0,3],"reg":["a"]});
  });
  test("36 di[ at 0,6 on [\"x [a] y\"]", () => {
    check(["x [a] y"], [0,6], "di[", {"lines":["x [a] y"],"cursor":[0,6],"reg":[]});
  });
  test("37 di( at 0,6 on [\"x (a) y\"]", () => {
    check(["x (a) y"], [0,6], "di(", {"lines":["x (a) y"],"cursor":[0,6],"reg":[]});
  });
  test("38 di( at 0,0 on [\"x (a (b) c) y\"]", () => {
    check(["x (a (b) c) y"], [0,0], "di(", {"lines":["x () y"],"cursor":[0,3],"reg":["a (b) c"]});
  });
  test("39 di( at 0,7 on [\"x (a (b) c) y\"]", () => {
    check(["x (a (b) c) y"], [0,7], "di(", {"lines":["x (a () c) y"],"cursor":[0,6],"reg":["b"]});
  });
  test("40 di( at 0,0 on [\"f(\",\"  a\",\"  b\"]", () => {
    check(["f(","  a","  b"], [0,0], "di(", {"lines":["f(","  a","  b"],"cursor":[0,0],"reg":[]});
  });
  test("41 di( at 1,0 on [\"f(\",\"  a\",\"  b\"]", () => {
    check(["f(","  a","  b"], [1,0], "di(", {"lines":["f(","  a","  b"],"cursor":[1,0],"reg":[]});
  });
  test("42 da( at 1,0 on [\"f(\",\"  a\",\"  b\"]", () => {
    check(["f(","  a","  b"], [1,0], "da(", {"lines":["f(","  a","  b"],"cursor":[1,0],"reg":[]});
  });
  test("43 di{ at 0,0 on [\"{\",\"a\"]", () => {
    check(["{","a"], [0,0], "di{", {"lines":["{","a"],"cursor":[0,0],"reg":[]});
  });
  test("44 di{ at 1,0 on [\"{\",\"a\"]", () => {
    check(["{","a"], [1,0], "di{", {"lines":["{","a"],"cursor":[1,0],"reg":[]});
  });
  test("45 da{ at 1,0 on [\"{a\",\"b\"]", () => {
    check(["{a","b"], [1,0], "da{", {"lines":["{a","b"],"cursor":[1,0],"reg":[]});
  });
});

describe("nvim parity 5 aw next to punctuation and on empty lines", () => {
  test("46 daw at 0,5 on [\"foo.bar(baz)\"]", () => {
    check(["foo.bar(baz)"], [0,5], "daw", {"lines":["foo.(baz)"],"cursor":[0,4],"reg":["bar"]});
  });
  test("47 daw at 0,0 on [\"\"]", () => {
    check([""], [0,0], "daw", {"lines":[""],"cursor":[0,0],"reg":[]});
  });
  test("48 daw at 1,0 on [\"a\",\"\",\"b\"]", () => {
    check(["a","","b"], [1,0], "daw", {"lines":["a"],"cursor":[0,0],"reg":["","b"],"linewise":true});
  });
  test("49 diw at 1,0 on [\"a\",\"\",\"b\"]", () => {
    check(["a","","b"], [1,0], "diw", {"lines":["a","","b"],"cursor":[1,0],"reg":[]});
  });
  test("50 yaw at 1,0 on [\"a\",\"\",\"b\"]", () => {
    check(["a","","b"], [1,0], "yaw", {"lines":["a","","b"],"cursor":[1,0],"reg":["","b"]});
  });
  test("51 cawX<Esc> at 1,0 on [\"a\",\"\",\"b\"]", () => {
    check(["a","","b"], [1,0], "cawX<Esc>", {"lines":["a","X"],"cursor":[1,0],"reg":["","b"]});
  });
});

describe("nvim parity 6 empty-region operators", () => {
  test("52 ywd0P at 0,0 on [\"ab cd\",\"ef\"]", () => {
    check(["ab cd","ef"], [0,0], "ywd0P", {"lines":["ab ab cd","ef"],"cursor":[0,2],"reg":["ab "]});
  });
  test("53 d0 at 0,0 on [\"ab cd\",\"ef\"]", () => {
    check(["ab cd","ef"], [0,0], "d0", {"lines":["ab cd","ef"],"cursor":[0,0],"reg":[]});
  });
  test("54 yld0 at 0,0 on [\"ab cd\",\"ef\"]", () => {
    check(["ab cd","ef"], [0,0], "yld0", {"lines":["ab cd","ef"],"cursor":[0,0],"reg":["a"]});
  });
  test("55 yyd0 at 0,0 on [\"ab cd\",\"ef\"]", () => {
    check(["ab cd","ef"], [0,0], "yyd0", {"lines":["ab cd","ef"],"cursor":[0,0],"reg":["ab cd"],"linewise":true});
  });
});

describe("nvim parity 7 ch/cl at a boundary", () => {
  test("56 chx<Esc> at 0,0 on [\"ab cd\"]", () => {
    check(["ab cd"], [0,0], "chx<Esc>", {"lines":["xab cd"],"cursor":[0,0],"reg":[]});
  });
  test("57 clx<Esc> at 0,0 on [\"ab cd\"]", () => {
    check(["ab cd"], [0,0], "clx<Esc>", {"lines":["xb cd"],"cursor":[0,0],"reg":["a"]});
  });
  test("58 clx<Esc> at 0,4 on [\"ab cd\"]", () => {
    check(["ab cd"], [0,4], "clx<Esc>", {"lines":["ab cx"],"cursor":[0,4],"reg":["d"]});
  });
  test("59 chx<Esc> at 0,4 on [\"ab cd\"]", () => {
    check(["ab cd"], [0,4], "chx<Esc>", {"lines":["ab xd"],"cursor":[0,3],"reg":["c"]});
  });
  test("60 chxyz<Esc>ix<Esc> at 0,0 on [\"ab cd\"]", () => {
    check(["ab cd"], [0,0], "chxyz<Esc>ix<Esc>", {"lines":["xyxzab cd"],"cursor":[0,2],"reg":[]});
  });
});

describe("nvim parity 8 w/e on a blank-only line", () => {
  test("61 dw at 1,0 on [\"ab cd\",\"  \",\"ef\"]", () => {
    check(["ab cd","  ","ef"], [1,0], "dw", {"lines":["ab cd","","ef"],"cursor":[1,0],"reg":["  "]});
  });
  test("62 cwX<Esc> at 1,0 on [\"ab cd\",\"  \",\"ef\"]", () => {
    check(["ab cd","  ","ef"], [1,0], "cwX<Esc>", {"lines":["ab cd","X","ef"],"cursor":[1,0],"reg":["  "]});
  });
  test("63 de at 1,0 on [\"ab cd\",\"  \",\"ef\"]", () => {
    check(["ab cd","  ","ef"], [1,0], "de", {"lines":["ab cd"],"cursor":[0,0],"reg":["  ","ef"],"linewise":true});
  });
  test("64 yw at 1,0 on [\"ab cd\",\"  \",\"ef\"]", () => {
    check(["ab cd","  ","ef"], [1,0], "yw", {"lines":["ab cd","  ","ef"],"cursor":[1,0],"reg":["  "]});
  });
  test("65 dw at 1,1 on [\"ab cd\",\"  \",\"ef\"]", () => {
    check(["ab cd","  ","ef"], [1,1], "dw", {"lines":["ab cd"," ","ef"],"cursor":[1,0],"reg":[" "]});
  });
  test("66 ywP at 1,0 on [\"ab cd\",\"  \",\"ef\"]", () => {
    check(["ab cd","  ","ef"], [1,0], "ywP", {"lines":["ab cd","    ","ef"],"cursor":[1,1],"reg":["  "]});
  });
});

describe("nvim parity 9 d3w over an indented line", () => {
  test("67 d3w at 0,0 on [\"ab cd\",\"    ef\",\"gh\"]", () => {
    check(["ab cd","    ef","gh"], [0,0], "d3w", {"lines":["gh"],"cursor":[0,0],"reg":["ab cd","    ef"],"linewise":true});
  });
});

describe("nvim parity 10 d12$ goes to the buffer end", () => {
  test("68 d12$ at 0,3 on [\"ab cd\",\"ef gh\",\"ij\"]", () => {
    check(["ab cd","ef gh","ij"], [0,3], "d12$", {"lines":["ab "],"cursor":[0,2],"reg":["cd","ef gh","ij"]});
  });
  test("69 d3$ at 0,3 on [\"ab cd\",\"ef gh\",\"ij\"]", () => {
    check(["ab cd","ef gh","ij"], [0,3], "d3$", {"lines":["ab "],"cursor":[0,2],"reg":["cd","ef gh","ij"]});
  });
  test("70 d2$ at 0,3 on [\"ab cd\",\"ef gh\",\"ij\"]", () => {
    check(["ab cd","ef gh","ij"], [0,3], "d2$", {"lines":["ab ","ij"],"cursor":[0,2],"reg":["cd","ef gh"]});
  });
});

describe("nvim parity 11 failed ci\" and dot", () => {
  test("71 ci\"x<Esc>j. at 0,0 on [\"a \\\"b\\\" c\",\"d\"]", () => {
    check(["a \"b\" c","d"], [0,0], "ci\"x<Esc>j.", {"lines":["a \"x\" c","d"],"cursor":[1,0],"reg":["b"]});
  });
  test("72 ci\"x<Esc> at 0,0 on [\"a \\\"b\\\" c\",\"d\"]", () => {
    check(["a \"b\" c","d"], [0,0], "ci\"x<Esc>", {"lines":["a \"x\" c","d"],"cursor":[0,3],"reg":["b"]});
  });
});

describe("nvim parity 12 x on a lone brace and undo", () => {
  test("73 xxu at 1,0 on [\"a\",\"}\"]", () => {
    check(["a","}"], [1,0], "xxu", {"lines":["a",""],"cursor":[1,0],"reg":["}"]});
  });
  test("74 x at 1,0 on [\"a\",\"}\"]", () => {
    check(["a","}"], [1,0], "x", {"lines":["a",""],"cursor":[1,0],"reg":["}"]});
  });
});

describe("nvim parity 13 undo cursor", () => {
  test("75 xu at 0,0 on [\"aab\"]", () => {
    check(["aab"], [0,0], "xu", {"lines":["aab"],"cursor":[0,0],"reg":["a"]});
  });
  test("76 dwu at 0,2 on [\"a b c d e\"]", () => {
    check(["a b c d e"], [0,2], "dwu", {"lines":["a b c d e"],"cursor":[0,2],"reg":["b "]});
  });
  test("77 ixx<Esc>u at 0,2 on [\"a b c d e\"]", () => {
    check(["a b c d e"], [0,2], "ixx<Esc>u", {"lines":["a b c d e"],"cursor":[0,2],"reg":[]});
  });
});

describe("nvim parity R3 failed j/k keeps the desired column", () => {
  test("78 jjk at 0,8 on [\"abcdefghij\",\"abc\"]", () => {
    check(["abcdefghij","abc"], [0,8], "jjk", {"lines":["abcdefghij","abc"],"cursor":[0,8],"reg":[]});
  });
  test("79 jj at 0,8 on [\"abcdefghij\",\"abc\"]", () => {
    check(["abcdefghij","abc"], [0,8], "jj", {"lines":["abcdefghij","abc"],"cursor":[1,2],"reg":[]});
  });
  test("80 kj at 0,8 on [\"abcdefghij\",\"abc\"]", () => {
    check(["abcdefghij","abc"], [0,8], "kj", {"lines":["abcdefghij","abc"],"cursor":[1,2],"reg":[]});
  });
});

describe("nvim parity R3 counts", () => {
  test("82 xp3p at 0,0 on [\"ab\"]", () => {
    check(["ab"], [0,0], "xp3p", {"lines":["baaaa"],"cursor":[0,4],"reg":["a"]});
  });
  test("83 999999999x at 0,0 on [\"ab\"]", () => {
    check(["ab"], [0,0], "999999999x", {"lines":[""],"cursor":[0,0],"reg":["ab"]});
  });
  test("84 999999999l at 0,0 on [\"ab\"]", () => {
    check(["ab"], [0,0], "999999999l", {"lines":["ab"],"cursor":[0,1],"reg":[]});
  });
});

describe("nvim parity R3 counts", () => {
  test("86 999999999w at 0,0 on [\"a b c d\"]", () => {
    check(["a b c d"], [0,0], "999999999w", {"lines":["a b c d"],"cursor":[0,6],"reg":[]});
  });
});

describe("nvim parity R3 objects: quotes, backtick, [], <>, escaped quotes, unmatched brackets", () => {
  test("87 di' at 0,0 on [\"it's 'a b' c\"]", () => {
    check(["it's 'a b' c"], [0,0], "di'", {"lines":["it''a b' c"],"cursor":[0,3],"reg":["s "]});
  });
  test("88 da' at 0,6 on [\"it's 'a b' c\"]", () => {
    check(["it's 'a b' c"], [0,6], "da'", {"lines":["it's c"],"cursor":[0,5],"reg":["'a b' "]});
  });
  test("89 di` at 0,0 on [\"x `a b` c\"]", () => {
    check(["x `a b` c"], [0,0], "di`", {"lines":["x `` c"],"cursor":[0,3],"reg":["a b"]});
  });
  test("90 da` at 0,3 on [\"x `a b` c\"]", () => {
    check(["x `a b` c"], [0,3], "da`", {"lines":["x c"],"cursor":[0,2],"reg":["`a b` "]});
  });
  test("91 di\" at 0,4 on [\"x \\\"a \\\\\\\" b\\\" c\"]", () => {
    check(["x \"a \\\" b\" c"], [0,4], "di\"", {"lines":["x \"\" c"],"cursor":[0,3],"reg":["a \\\" b"]});
  });
  test("92 da\" at 0,0 on [\"x \\\"a \\\\\\\" b\\\" c\"]", () => {
    check(["x \"a \\\" b\" c"], [0,0], "da\"", {"lines":["x c"],"cursor":[0,2],"reg":["\"a \\\" b\" "]});
  });
  test("93 da( at 0,0 on [\"f(\",\"  a\",\"  b\"]", () => {
    check(["f(","  a","  b"], [0,0], "da(", {"lines":["f(","  a","  b"],"cursor":[0,0],"reg":[]});
  });
  test("94 di[ at 0,3 on [\"a [\",\"b\"]", () => {
    check(["a [","b"], [0,3], "di[", {"lines":["a [","b"],"cursor":[0,2],"reg":[]});
  });
  test("95 di[ at 0,0 on [\"a [\",\"b\"]", () => {
    check(["a [","b"], [0,0], "di[", {"lines":["a [","b"],"cursor":[0,0],"reg":[]});
  });
  test("96 di< at 0,0 on [\"a <\",\"b\"]", () => {
    check(["a <","b"], [0,0], "di<", {"lines":["a <","b"],"cursor":[0,0],"reg":[]});
  });
  test("97 di{ at 0,0 on [\"a {\",\"b\"]", () => {
    check(["a {","b"], [0,0], "di{", {"lines":["a {","b"],"cursor":[0,0],"reg":[]});
  });
});

describe("nvim parity: more cases from the broad differential", () => {
  test("failed l keeps the desired column: jlj at 0,8", () => {
    check(["abcdefghij","abc","xxxxxxxxxxx"], [0,8], "jlj", {"lines":["abcdefghij","abc","xxxxxxxxxxx"],"cursor":[2,8],"reg":[]});
  });
  test("a successful h resets it: jhj at 0,8", () => {
    check(["abcdefghij","abc","xxxxxxxxxxx"], [0,8], "jhj", {"lines":["abcdefghij","abc","xxxxxxxxxxx"],"cursor":[2,1],"reg":[]});
  });
  test("failed f keeps it: jfzj at 0,8", () => {
    check(["abcdefghij","abc","xxxxxxxxxxx"], [0,8], "jfzj", {"lines":["abcdefghij","abc","xxxxxxxxxxx"],"cursor":[2,8],"reg":[]});
  });
  test("failed 2$ asks for the end of the line: 2$k at 1,0", () => {
    check(["ab","cdef"], [1,0], "2$k", {"lines":["ab","cdef"],"cursor":[0,1],"reg":[]});
  });
  test("a failed text object resets it: 2Gci'4k at 3,3", () => {
    check(["  abcde  ","","  ","b.c(d)"], [3,3], "2Gci'4k", {"lines":["  abcde  ","","  ","b.c(d)"],"cursor":[0,0],"reg":[]});
  });
  test("Visual mode keeps it: VjjV<Esc> at 0,8", () => {
    check(["abcdefghij","abc","xxxxxxxxxxx"], [0,8], "VjjV<Esc>", {"lines":["abcdefghij","abc","xxxxxxxxxxx"],"cursor":[2,8],"reg":[]});
  });
  test("cc then undo lands at the first column: ccX<Esc>u at 0,1", () => {
    check(["ab","cd"], [0,1], "ccX<Esc>u", {"lines":["ab","cd"],"cursor":[0,0],"reg":["ab"],"linewise":true});
  });
  test("dd then undo lands where it started: ddu at 0,1", () => {
    check(["ab","cd"], [0,1], "ddu", {"lines":["ab","cd"],"cursor":[0,1],"reg":["ab"],"linewise":true});
  });
  test("Vd then undo lands at column 0: Vdu at 0,1", () => {
    check(["ab","cd"], [0,1], "Vdu", {"lines":["ab","cd"],"cursor":[0,0],"reg":["ab"],"linewise":true});
  });
  test("cj then undo lands on the second line: cjX<Esc>u at 1,3", () => {
    check(["f {","    a","  b","}"], [1,3], "cjX<Esc>u", {"lines":["f {","    a","  b","}"],"cursor":[2,2],"reg":["    a","  b"],"linewise":true});
  });
  test("a motion made linewise yanks from its start: Gy3b at 0,13", () => {
    check(["function add(a: number, b: number) {","    const sum = a + b;","    return sum;","}"], [0,13], "Gy3b", {"lines":["function add(a: number, b: number) {","    const sum = a + b;","    return sum;","}"],"cursor":[2,4],"reg":["    return sum;"],"linewise":true});
  });
  test("yi{ leaves the cursor at the object's start: yi{ at 1,1", () => {
    check(["f {","  a","}"], [1,1], "yi{", {"lines":["f {","  a","}"],"cursor":[1,0],"reg":["  a"],"linewise":true});
  });
  test("di{ puts the cursor on the first non-blank: di{ at 1,3", () => {
    check(["f {","    a","  b","    }"], [1,3], "di{", {"lines":["f {","    }"],"cursor":[1,4],"reg":["    a","  b"],"linewise":true});
  });
  test("di{ with nothing between the braces leaves the buffer alone: di{ at 0,0", () => {
    check(["f {","}"], [0,0], "di{", {"lines":["f {","}"],"cursor":[1,0],"reg":[]});
  });
  test("a closing brace alone on its line stays out of the region: di( at 0,0", () => {
    check(["f(a,","  b","  )"], [0,0], "di(", {"lines":["f(","  )"],"cursor":[0,1],"reg":["a,","  b"]});
  });
  test("daw on blanks and the next line's word: daw at 0,1", () => {
    check(["a  ","  b"], [0,1], "daw", {"lines":["a"],"cursor":[0,0],"reg":["  ","  b"]});
  });
  test("daw on an empty line before an empty line takes both: daw at 1,0", () => {
    check(["a","",""], [1,0], "daw", {"lines":["a"],"cursor":[0,0],"reg":["",""],"linewise":true});
  });
  test("caw on an empty last line fails: cawX<Esc> at 1,0", () => {
    check(["a",""], [1,0], "cawX<Esc>", {"lines":["a",""],"cursor":[1,0],"reg":[]});
  });
  test("daw on trailing blanks of the last line fails: daw at 0,2", () => {
    check(["a  "], [0,2], "daw", {"lines":["a  "],"cursor":[0,2],"reg":[]});
  });
  test("daw skips blank-only lines to the next word: yaw at 1,0", () => {
    check(["a","","  ","b.c","d"], [1,0], "yaw", {"lines":["a","","  ","b.c","d"],"cursor":[1,0],"reg":["","  ","b"]});
  });
  test("ciw on an empty line yanks an empty string: ciwX<Esc> at 0,0", () => {
    check(["","ef"], [0,0], "ciwX<Esc>", {"lines":["X","ef"],"cursor":[0,0],"reg":[""]});
  });
  test("ci( on empty parentheses leaves the register alone: ci(X<Esc> at 0,0", () => {
    check(["f()"], [0,0], "ci(X<Esc>", {"lines":["f(X)"],"cursor":[0,2],"reg":[]});
  });
  test("dw on an empty line deletes the line, cursor on the first non-blank: dw at 1,0", () => {
    check(["ab","","   x y   "], [1,0], "dw", {"lines":["ab","   x y   "],"cursor":[1,3],"reg":[""],"linewise":true});
  });
  test("dw on trailing blanks stops at the end of the line: dw at 0,0", () => {
    check(["ab  ","cd"], [0,0], "dw", {"lines":["","cd"],"cursor":[0,0],"reg":["ab  "]});
  });
  test("dw on trailing blanks after a word start: dw at 0,2", () => {
    check(["ab  ","cd"], [0,2], "dw", {"lines":["ab","cd"],"cursor":[0,1],"reg":["  "]});
  });
  test("b at the start of the buffer fails (c does nothing, text is typed as commands): cbQ<Esc> at 0,0", () => {
    check(["ab cd"], [0,0], "cbQ<Esc>", {"lines":["ab cd"],"cursor":[0,0],"reg":[]});
  });
  test("a failing b after a partial move still fails with an operator: y3b at 0,1", () => {
    check(["ab"], [0,1], "y3b", {"lines":["ab"],"cursor":[0,0],"reg":["a"]});
  });
  test("bracket object before a stray closing bracket fails: di( at 0,0", () => {
    check(["a ) b(c)"], [0,0], "di(", {"lines":["a ) b(c)"],"cursor":[0,0],"reg":[]});
  });
  test("bracket object after another kind of bracket: di( at 0,0", () => {
    check(["a ] b(c)"], [0,0], "di(", {"lines":["a ] b()"],"cursor":[0,6],"reg":["c"]});
  });
  test("x on an empty line is an undo step: xxu at 1,0", () => {
    check(["a","}"], [1,0], "xxu", {"lines":["a",""],"cursor":[1,0],"reg":["}"]});
  });
  test("r with the same character is an undo step: rarbu at 0,0", () => {
    check(["abc"], [0,0], "rarbu", {"lines":["abc"],"cursor":[0,0],"reg":[]});
  });
  test("failed p is an undo step: 4Pggu at 1,2", () => {
    check(["abc","def"], [1,2], "4Pggu", {"lines":["abc","def"],"cursor":[1,2],"reg":[]});
  });
  test("an insert that ends up unchanged is an undo step: xAq<BS><Esc>u at 0,0", () => {
    check(["abc","def"], [0,0], "xAq<BS><Esc>u", {"lines":["bc","def"],"cursor":[0,1],"reg":["a"]});
  });
  test("quote object with the cursor between two strings: ci'X<Esc> at 0,6", () => {
    check(["it's 'a b' c"], [0,6], "ci'X<Esc>", {"lines":["it's 'X' c"],"cursor":[0,6],"reg":["a b"]});
  });
  test("quote object on the closing quote: di\" at 0,4", () => {
    check(["a \"b\" \"c\""], [0,4], "di\"", {"lines":["a \"\" \"c\""],"cursor":[0,3],"reg":["b"]});
  });
  test("escaped quote inside a string: di\" at 0,12", () => {
    check(["x \"a \\\" b\" c"], [0,12], "di\"", {"lines":["x \"a \\\" b\" c"],"cursor":[0,11],"reg":[]});
  });
  test("dd on the only line: ddx at 0,1", () => {
    check(["abc"], [0,1], "ddx", {"lines":[""],"cursor":[0,0],"reg":["abc"],"linewise":true});
  });
  test("deleting every line leaves the buffer empty; x then u undoes the delete: dGxu at 0,0", () => {
    check(["a","b"], [0,0], "dGxu", {"lines":["a","b"],"cursor":[0,0],"reg":["a","b"],"linewise":true});
  });
  test("dd then dd on the emptied buffer leaves the register alone: dGdd at 0,0", () => {
    check(["a","b"], [0,0], "dGdd", {"lines":[""],"cursor":[0,0],"reg":["a","b"],"linewise":true});
  });
  test("cc on the emptied buffer leaves the register alone: dGccX<Esc> at 0,0", () => {
    check(["a","b"], [0,0], "dGccX<Esc>", {"lines":["X"],"cursor":[0,0],"reg":["a","b"],"linewise":true});
  });
  test("dot repeats dw: dw. at 0,0", () => {
    check(["a b c d"], [0,0], "dw.", {"lines":["c d"],"cursor":[0,0],"reg":["b "]});
  });
  test("a backward motion over a line break stays charwise: d2b at 1,1", () => {
    check(["  ab cd","ef"], [1,1], "d2b", {"lines":["  ab f"],"cursor":[0,5],"reg":["cd","e"]});
  });
});

describe("counts are capped, feed is total", () => {
  test("a huge count on put neither hangs nor throws (Neovim itself hangs here)", () => {
    const s = run(["a b"], [0, 0], "yw99999999999p");
    expect(s.mode).toBe("normal");
    expect(s.lines[0]!.length).toBeLessThan(10_000);
    expect(run(["ab"], [0, 0], "99999999999p").lines).toEqual(["ab"]);
  });
  test("huge counts on other commands stay total", () => {
    for (const k of ["99999999999x", "99999999999dd", "99999999999w", "99999999999j", "99999999999ia<Esc>", "99999999999rx", "99999999999.", "99999999999u"]) {
      expect(() => run(["ab cd", "ef"], [0, 0], k)).not.toThrow();
    }
  });
});
