// Vim buffer of the exercise card (design/ejercicio-vim/01-editor-en-la-tarjeta.html): model (pure) and DOM drawing.
import type { Mode, Pos, VimState } from "./engine";

export type Cell = { ch: string; cls: string };
export type Row = { num: string; cur: boolean; cells: Cell[] };

export const modeLabel = (m: Mode): string => ({ normal: "NORMAL", insert: "INSERT", visual: "VISUAL", "visual-line": "V-LINE" })[m];

const le = (a: Pos, b: Pos) => a.line < b.line || (a.line === b.line && a.col <= b.col);

/** One row per line, one cell per character plus one for the end of line (where the cursor can rest). */
export function bufferModel(s: VimState, target: Pos | null): Row[] {
  const a = s.anchor ?? s.cursor;
  const [from, to] = le(a, s.cursor) ? [a, s.cursor] : [s.cursor, a];
  return s.lines.map((text, i) => {
    const cells: Cell[] = [];
    for (let j = 0; j <= text.length; j++) {
      const here = { line: i, col: j };
      const cls: string[] = [];
      if (i === s.cursor.line && j === s.cursor.col) cls.push(s.mode === "insert" ? "ci" : "cn");
      if (s.mode === "visual-line" ? i >= from.line && i <= to.line : s.mode === "visual" && le(from, here) && le(here, to)) cls.unshift("sel");
      if (target && target.line === i && target.col === j) cls.push("tg");
      cells.push({ ch: text[j] ?? " ", cls: cls.join(" ") });
    }
    const cur = i === s.cursor.line;
    return { num: String(cur ? i + 1 : Math.abs(i - s.cursor.line)), cur, cells };
  });
}

const span = (cls: string, text: string) => Object.assign(document.createElement("span"), { className: cls, textContent: text });

/** Draws the rows into `el` (text only, never HTML); consecutive cells with the same class share a span. */
export function drawBuffer(el: HTMLElement, rows: Row[]) {
  el.replaceChildren(...rows.map((r) => {
    const line = document.createElement("div");
    line.className = r.cur ? "bl cl" : "bl";
    const cells = span("bc", "");
    for (let i = 0; i < r.cells.length;) {
      let j = i;
      let text = "";
      while (j < r.cells.length && r.cells[j]!.cls === r.cells[i]!.cls) text += r.cells[j++]!.ch;
      cells.append(r.cells[i]!.cls ? span(r.cells[i]!.cls, text) : text);
      i = j;
    }
    line.append(span("bn", r.num), cells);
    return line;
  }));
}
