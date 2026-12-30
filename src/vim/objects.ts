// Text objects: iw aw i" a" i( a( i{ a{ (and the b / B / [ / < variants).
// Deviation: counts on text objects are ignored (always one object).

import { indentLen, type Pos, type Region } from "./motions";

type Lines = readonly string[];

const charRegion = (line: number, from: number, to: number): Region => ({
  start: { line, col: from },
  end: { line, col: to },
  linewise: false,
});

const blank = (c: string | undefined): boolean => c === " " || c === "\t";
const kind = (c: string): number => (blank(c) ? 0 : /\w/.test(c) ? 2 : 1);

function wordObject(l: Lines, p: Pos, around: boolean): Region {
  const line = l[p.line]!;
  if (line.length === 0) return charRegion(p.line, 0, 0);
  const runStart = (i: number): number => {
    while (i > 0 && kind(line[i - 1]!) === kind(line[i]!)) i--;
    return i;
  };
  const runEnd = (i: number): number => {
    const k = kind(line[i]!);
    while (i < line.length && kind(line[i]!) === k) i++;
    return i;
  };
  let start = runStart(p.col);
  let end = runEnd(p.col);
  if (around) {
    if (kind(line[p.col]!) !== 0) {
      if (end < line.length) end = runEnd(end); // trailing blanks (the next run is blank here)
      else if (start > 0) start = runStart(start - 1); // no trailing blanks: take the leading ones
    } else if (end < line.length) end = runEnd(end); // blanks plus the next word
  }
  return charRegion(p.line, start, end);
}

function quoteObject(l: Lines, p: Pos, around: boolean, q: string): Region | null {
  const line = l[p.line]!;
  const quotes: number[] = [];
  for (let i = 0; i < line.length; i++) if (line[i] === q && line[i - 1] !== "\\") quotes.push(i);
  let pair: [number, number] | null = null;
  for (let i = 0; i + 1 < quotes.length && !pair; i += 2) {
    const a = quotes[i]!;
    const b = quotes[i + 1]!;
    if (b >= p.col) pair = [a, b]; // contains the cursor, or is the first pair after it
  }
  if (!pair) return null;
  let [a, b] = pair;
  if (!around) return charRegion(p.line, a + 1, b);
  b++;
  if (blank(line[b])) while (blank(line[b])) b++;
  else while (a > 0 && blank(line[a - 1])) a--;
  return charRegion(p.line, a, b);
}

const BRACKETS: Record<string, [string, string]> = {
  "(": ["(", ")"], ")": ["(", ")"], b: ["(", ")"],
  "{": ["{", "}"], "}": ["{", "}"], B: ["{", "}"],
  "[": ["[", "]"], "]": ["[", "]"],
  "<": ["<", ">"], ">": ["<", ">"],
};

function bracketObject(l: Lines, p: Pos, around: boolean, key: string): Region | null {
  const [open, close] = BRACKETS[key]!;
  const text = l.join("\n");
  const starts: number[] = [];
  l.reduce((off, s) => (starts.push(off), off + s.length + 1), 0);
  const at = (o: number): Pos => {
    let line = starts.length - 1;
    while (starts[line]! > o) line--;
    return { line, col: o - starts[line]! };
  };
  const off = starts[p.line]! + p.col;

  let o = -1;
  if (text[off] === open) o = off;
  else {
    for (let j = off - 1, depth = 0; j >= 0; j--) {
      if (text[j] === close) depth++;
      else if (text[j] === open) {
        if (depth === 0) { o = j; break; }
        depth--;
      }
    }
  }
  if (o < 0) return null;
  let c = -1;
  for (let j = o + 1, depth = 0; j < text.length; j++) {
    if (text[j] === open) depth++;
    else if (text[j] === close) {
      if (depth === 0) { c = j; break; }
      depth--;
    }
  }
  if (c < 0) return null;

  const op = at(o);
  const cl = at(c);
  if (around) return { start: op, end: at(c + 1), linewise: false };
  const openAtEol = op.col === l[op.line]!.length - 1;
  const closeAlone = cl.line > op.line && indentLen(l[cl.line]!) === cl.col;
  if (openAtEol && closeAlone) {
    // Like Vim: the lines between the braces, as whole lines.
    if (cl.line === op.line + 1) return charRegion(op.line, op.col + 1, op.col + 1);
    return { start: { line: op.line + 1, col: 0 }, end: { line: cl.line - 1, col: 0 }, linewise: true };
  }
  return { start: openAtEol ? { line: op.line + 1, col: 0 } : { line: op.line, col: op.col + 1 }, end: cl, linewise: false };
}

export const OBJECT_KEYS = new Set(["w", '"', "'", "`", ...Object.keys(BRACKETS)]);

export function textObject(l: Lines, p: Pos, around: boolean, key: string): Region | null {
  if (key === "w") return wordObject(l, p, around);
  if (BRACKETS[key]) return bracketObject(l, p, around, key);
  return quoteObject(l, p, around, key);
}
