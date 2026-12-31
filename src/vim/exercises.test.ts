import { describe, expect, test } from "bun:test";
import { keysOf, maxKeys, specOf, VIM_LESSONS, VIM_STAGE_NAMES, type VimExercise } from "./curriculum";
import { createVim, feed } from "./engine";
import { VIM_BANK } from "./exercises";

const run = (ex: VimExercise) => ex.solution.reduce((s, k) => feed(s, k), createVim({ lines: ex.lines, cursor: ex.cursor }));
const sims = (lesson: number) => VIM_BANK[lesson]!.filter((i): i is VimExercise => i.kind !== "typing");
const LANG: Record<string, RegExp> = {
  typescript: /\b(const|function|interface|export)\b/,
  rust: /\b(fn|let mut|struct|use std)\b|println!/,
  python: /^\s*(def|class|for|print)\b|^items =/m,
  go: /\b(func|package|type \w+ struct)\b|:= /,
};

describe("lessons table", () => {
  test("V1–V18 per docs/product.md", () => {
    expect(VIM_LESSONS.map((l) => [l.id, l.stage])).toEqual([
      [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 2], [7, 2], [8, 2], [9, 3], [10, 3], [11, 3], [12, 3], [13, 3], [14, 3], [15, 4], [16, 4], [17, 5], [18, 5],
    ]);
    expect(Object.values(VIM_STAGE_NAMES)).toEqual(["Moverse", "Escribir", "Editar", "Visual", "LazyVim"]);
    expect(VIM_LESSONS.map((l) => l.keys)).toEqual([
      "h j k l", "w b e", "0 ^ $", "gg G y conteos (5j, 3w)", "f F t T ; ,", "i a y Esc", "I A", "o O", "x r", "d + movimiento, dd", "c + movimiento, cc",
      "iw aw i\" i( i{", "y p P", "u Ctrl-r .", "v + movimiento + operador", "V",
      "<espacio><espacio>, <espacio>/, <espacio>e", "gcc, <espacio>bd, <espacio>gg",
    ]);
  });

  test("every lesson has titles and 1–3 slides", () => {
    for (const l of VIM_LESSONS) {
      expect(l.title.length).toBeGreaterThan(0);
      expect(l.slides.length).toBeGreaterThanOrEqual(1);
      expect(l.slides.length).toBeLessThanOrEqual(3);
      for (const s of l.slides) expect(s.title.length * s.body.length * s.mark.length).toBeGreaterThan(0);
    }
  });

  test("keysOf names keys as the engine does", () => {
    expect(keysOf("ci(x<Esc><C-r>")).toEqual(["c", "i", "(", "x", "Escape", "Ctrl-r"]);
    expect(specOf(keysOf("ci(x<Esc><C-r>"))).toBe("ci(x<Esc><C-r>");
  });
});

describe("exercise bank", () => {
  for (const l of VIM_LESSONS) {
    const bank = VIM_BANK[l.id]!;
    test(`V${l.id}: size, kind and task text`, () => {
      expect(bank.length).toBeGreaterThanOrEqual(l.stage === 5 ? 8 : 12);
      for (const it of bank) {
        expect(it.task.trim().length).toBeGreaterThan(0);
        if (l.stage === 5) expect(it.kind).toBe("typing");
        else expect(it.kind).toBe(l.id <= 5 ? "move" : "edit");
        if (it.kind === "typing") expect(it.text.length).toBeGreaterThan(0);
      }
    });
  }

  test("every simulator exercise: 3–6 spaces-only lines, a task, a solution within the key limit", () => {
    for (const l of VIM_LESSONS.filter((x) => x.stage < 5)) {
      for (const ex of sims(l.id)) {
        expect(ex.lines.length).toBeGreaterThanOrEqual(3);
        expect(ex.lines.length).toBeLessThanOrEqual(6);
        for (const line of ex.lines) expect(line).not.toContain("\t");
        expect(ex.solution.length).toBeGreaterThanOrEqual(1);
        expect(maxKeys(ex)).toBeGreaterThanOrEqual(2);
        expect(maxKeys(ex)).toBe(2 * ex.solution.length);
      }
    }
  });

  test("every solution reaches the target (lines or cursor) and ends in normal mode", () => {
    for (const l of VIM_LESSONS.filter((x) => x.stage < 5)) {
      sims(l.id).forEach((ex, i) => {
        const s = run(ex);
        const id = `V${l.id}#${i} ${ex.task}`;
        expect([id, s.mode]).toEqual([id, "normal"]);
        if (ex.kind === "edit") expect([id, s.lines]).toEqual([id, ex.target]);
        else expect([id, s.cursor]).toEqual([id, ex.target]);
        expect([id, s.keys]).toEqual([id, ex.solution.length]);
      });
    }
  });

  test("an exercise is not already solved before the first key", () => {
    for (const l of VIM_LESSONS.filter((x) => x.stage < 5)) {
      for (const ex of sims(l.id)) {
        if (ex.kind === "edit") expect(ex.lines).not.toEqual(ex.target);
        else expect(ex.cursor).not.toEqual(ex.target);
      }
    }
  });

  test("each solution uses one of its lesson's own keys", () => {
    for (const l of VIM_LESSONS.filter((x) => x.stage < 5)) {
      for (const ex of sims(l.id)) {
        const spec = specOf(ex.solution);
        expect([l.id, ex.task, l.own.some((k) => spec.includes(k))]).toEqual([l.id, ex.task, true]);
      }
    }
  });

  test("TypeScript, Rust, Python and Go all appear", () => {
    const all = Object.keys(VIM_BANK).flatMap((k) => sims(Number(k)));
    for (const [name, re] of Object.entries(LANG)) expect([name, all.some((ex) => re.test(ex.lines.join("\n")))]).toEqual([name, true]);
  });

  test("typing items stay in the lesson's shortcuts", () => {
    for (const [id, allowed] of [[17, /^[ /e]+$/], [18, /^[ gcbd]+$/]] as const) {
      for (const it of VIM_BANK[id]!) if (it.kind === "typing") expect(allowed.test(it.text)).toBe(true);
    }
  });
});
