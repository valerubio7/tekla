import { describe, expect, test } from "bun:test";
import { bufferModel, modeLabel } from "./card";
import { createVim, feed } from "./engine";

const vim = (lines: string[], line = 0, col = 0, keys: string[] = []) => keys.reduce(feed, createVim({ lines, cursor: { line, col } }));
const cls = (m: ReturnType<typeof bufferModel>, line: number) => m[line]!.cells.map((c) => c.cls);

describe("bufferModel", () => {
  test("relative line numbers: absolute on the cursor line, distance elsewhere", () => {
    expect(bufferModel(vim(["a", "b", "c", "d"], 2), null).map((r) => r.num)).toEqual(["2", "1", "3", "1"]);
  });
  test("the cursor line is marked and has one extra cell for the end of line", () => {
    const m = bufferModel(vim(["ab", "cd"], 1), null);
    expect(m.map((r) => r.cur)).toEqual([false, true]);
    expect(m[0]!.cells.map((c) => c.ch)).toEqual(["a", "b", " "]);
  });
  test("block cursor in normal mode, bar in insert", () => {
    expect(cls(bufferModel(vim(["ab"], 0, 1), null), 0)).toEqual(["", "cn", ""]);
    expect(cls(bufferModel(vim(["ab"], 0, 1, ["i"]), null), 0)).toEqual(["", "ci", ""]);
  });
  test("target mark, and the cursor on it keeps both", () => {
    const m = bufferModel(vim(["abc"]), { line: 0, col: 2 });
    expect(cls(m, 0)).toEqual(["cn", "", "tg", ""]);
    expect(cls(bufferModel(vim(["abc"], 0, 2), { line: 0, col: 2 }), 0)[2]).toBe("cn tg");
  });
  test("visual selection is inclusive of both ends; V selects the whole lines", () => {
    expect(cls(bufferModel(vim(["abcd"], 0, 1, ["v", "l"]), null), 0)).toEqual(["", "sel", "sel cn", "", ""]);
    const v = bufferModel(vim(["ab", "cd", "ef"], 0, 0, ["V", "j"]), null);
    expect(cls(v, 0).every((c) => c.includes("sel"))).toBe(true);
    expect(cls(v, 1).every((c) => c.includes("sel"))).toBe(true);
    expect(cls(v, 2).some((c) => c.includes("sel"))).toBe(false);
  });
  test("an empty line still shows the cursor", () => {
    expect(cls(bufferModel(vim([""]), null), 0)).toEqual(["cn"]);
  });
});

test("modeLabel", () => {
  expect(["normal", "insert", "visual", "visual-line"].map((m) => modeLabel(m as never))).toEqual(["NORMAL", "INSERT", "VISUAL", "V-LINE"]);
});
