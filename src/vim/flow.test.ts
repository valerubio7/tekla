import { describe, expect, test } from "bun:test";
import { VIM_LESSONS, type VimExercise } from "./curriculum";
import { createVim, feed } from "./engine";
import { VIM_BANK } from "./exercises";
import { counterText, fileOf, judge, keysText, nextKind, pushKey, taskParts, vimKeyName, vimSlides, vimTag, type KeyTok } from "./flow";
import { defaultVimProgress, VIM_DONE } from "./progress";

const ev = (key: string, mods: { ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean } = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, ...mods });
const play = (ex: VimExercise, keys: string[]) => keys.reduce(feed, createVim({ lines: ex.lines, cursor: ex.cursor }));
const edit: VimExercise = { kind: "edit", lines: ["let x = 1;"], cursor: { line: 0, col: 0 }, task: "t", target: ["x = 1;"], solution: ["d", "w"] };
const move: VimExercise = { kind: "move", lines: ["abc def"], cursor: { line: 0, col: 0 }, task: "t", target: { line: 0, col: 4 }, solution: ["w"] };

describe("nextKind (S6 alternation)", () => {
  const on = defaultVimProgress();
  test("setting on: one typing, one Vim, in turns", () => {
    expect(nextKind(true, on, null)).toBe("typing");
    expect(nextKind(true, on, "typing")).toBe("vim");
    expect(nextKind(true, on, "vim")).toBe("typing");
  });
  test("setting off: only typing", () => {
    expect(nextKind(false, on, "typing")).toBe("typing");
  });
  test("Vim course done: only typing", () => {
    expect(nextKind(true, { lesson: VIM_DONE, passedInLesson: 0, presented: VIM_DONE }, "typing")).toBe("typing");
  });
});

describe("vimKeyName", () => {
  test("printable characters, space, Escape, Backspace, Enter pass through", () => {
    for (const k of ["h", "G", "$", " ", "Escape", "Backspace", "Enter", "\""]) expect(vimKeyName(ev(k))).toBe(k);
  });
  test("Ctrl-r is the engine's name; other chords and pure modifiers are ignored", () => {
    expect(vimKeyName(ev("r", { ctrlKey: true }))).toBe("Ctrl-r");
    for (const e of [ev("c", { ctrlKey: true }), ev("a", { altKey: true }), ev("a", { metaKey: true }), ev("Shift"), ev("Control"), ev("CapsLock"), ev("Tab"), ev("ArrowLeft"), ev("Dead")]) expect(vimKeyName(e)).toBeNull();
  });
});

describe("judge", () => {
  test("edit passes when the lines equal the target and the mode is normal", () => {
    expect(judge(edit, play(edit, ["d", "w"]))).toBe("passed");
  });
  test("edit in insert mode is not a pass", () => {
    const ins: VimExercise = { ...edit, target: ["let x = 1;!"] };
    expect(judge(ins, play(ins, ["A", "!"]))).toBe("play");
    expect(judge(ins, play(ins, ["A", "!", "Escape"]))).toBe("passed");
  });
  test("move passes when the cursor is on the target", () => {
    expect(judge(move, play(move, ["w"]))).toBe("passed");
    expect(judge(move, play(move, ["l"]))).toBe("play");
  });
  test("reaching the target with exactly the maximum keys passes; unsolved at the maximum is over", () => {
    expect(judge(move, play(move, ["l", "w"]))).toBe("passed"); // max = 2 × 1
    expect(judge(move, play(move, ["l", "l"]))).toBe("over");
  });
});

describe("keys line and counter", () => {
  const typed = (keys: string[], insert: boolean[]) => keys.reduce<KeyTok[]>((t, k, i) => pushKey(t, k, insert[i]!), []);
  test("normal-mode keys are separate tokens, typed insert text is one run", () => {
    const t = typed(["c", "w", "a", "b", " ", "Escape"], [false, false, true, true, true, true]);
    expect(keysText(t)).toBe("c w ab␣ Esc"); // Escape is a command, not part of the run
  });
  test("labels and empty state", () => {
    expect(keysText([])).toBe("—");
    expect(keysText(typed(["Backspace", "Enter", "Ctrl-r"], [false, false, false]))).toBe("⌫ ⏎ Ctrl-r");
  });
  test("only the last 12 tokens, with an ellipsis", () => {
    expect(keysText(typed(Array.from({ length: 13 }, () => "j"), Array(13).fill(false)))).toBe(`… ${Array(12).fill("j").join(" ")}`);
  });
  test("counter text per the design", () => {
    expect(counterText(1, 9, 18, 1)).toBe("1 tecla · ideal 9 · máx. 18");
    expect(counterText(11, 9, 18, 2)).toBe("11 teclas · ideal 9 · máx. 18 · intento 2 de 3");
  });
});

describe("task line, tag, file", () => {
  test("backticks mark code", () => {
    expect(taskParts("Cambiá `oldName` por `count`.")).toEqual([
      { text: "Cambiá ", code: false }, { text: "oldName", code: true }, { text: " por ", code: false }, { text: "count", code: true }, { text: ".", code: false },
    ]);
  });
  test("tag", () => {
    expect(vimTag(2)).toBe("Vim · V2 de 18 · Moverse");
    expect(vimTag(18)).toBe("Vim · V18 de 18 · LazyVim");
  });
  test("file name by language, over the whole bank all four languages appear", () => {
    expect(fileOf(["fn main() {", "}"])).toBe("main.rs");
    expect(fileOf(["func add(a int) int {"])).toBe("main.go");
    expect(fileOf(["def f(x):", "    return x"])).toBe("main.py");
    expect(fileOf(["const a = 1;"])).toBe("main.ts");
    const seen = new Set(Object.values(VIM_BANK).flat().flatMap((i) => (i.kind === "typing" ? [] : [fileOf(i.lines)])));
    expect([...seen].sort()).toEqual(["main.go", "main.py", "main.rs", "main.ts"]);
  });
});

describe("vimSlides (S5)", () => {
  test("one explanation slide per lesson slide, advanced with Enter, keys marked", () => {
    for (const l of VIM_LESSONS) {
      const s = vimSlides(l.id);
      expect(s.map((x) => [x.title, x.body])).toEqual(l.slides.map((x) => [x.title, x.body]));
      for (const x of s) expect(x.wait).toBeNull();
    }
  });
  test("the keyboard marks where the keys are (capitals with the opposite Shift)", () => {
    expect(vimSlides(1)[0]!.keys.hlKeys).toEqual(["h", "j", "k", "l"]);
    expect(vimSlides(4)[0]!.keys.hlKeys).toEqual(["g", "rs"]);
    expect(vimSlides(6)[2]!.keys.hlKeys).toEqual([]); // Esc is not drawn
    expect(vimSlides(17)[0]!.keys.hlKeys).toEqual(["sp"]);
  });
});
