// Text objects: iw aw i" a" i( a( i{ a{ (and the b / B / [ / < variants).
// Deviation: counts on text objects are ignored (always one object).

import { charClass, indentLen, type Pos, type Region } from "./motions";

type Lines = readonly string[];

const charRegion = (line: number, from: number, to: number, inclusive = false): Region => ({
  start: { line, col: from },
  end: { line, col: to },
  linewise: false,
  inclusive,
});

const blank = (c: string | undefined): boolean => c === " " || c === "\t";
const kind = (c: string): number => charClass(c);

function wordObject(l: Lines, p: Pos, around: boolean): Region | null {
  const line = l[p.line]!;
  if (line.length === 0) {
    if (around) return blanksAndNextLineWord(l, p.line, 0);
    // Neovim quirk: iw on an empty last line reaches back over the line break
    const prev = l[p.line - 1];
    if (p.line === l.length - 1 && prev !== undefined) return { start: { line: p.line - 1, col: Math.max(prev.length - 1, 0) }, end: { line: p.line, col: 0 }, linewise: false };
    return charRegion(p.line, 0, 0, true);
  }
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
      if (blank(line[end])) end = runEnd(end); // trailing blanks
      else if (blank(line[start - 1])) {
        // no trailing blanks: take the leading ones, but never a line's indent
        const lead = runStart(start - 1);
        if (lead > 0) start = lead;
      }
    } else if (end < line.length) end = runEnd(end); // blanks plus the next word
    else return blanksAndNextLineWord(l, p.line, start);
  }
  return charRegion(p.line, start, end);
}

/** `aw` on blanks that reach the end of the line: those blanks plus the first word of the next line (or an empty next line); fails when there is none. */
function blanksAndNextLineWord(l: Lines, line: number, start: number): Region | null {
  for (let i = line + 1; i < l.length; i++) {
    const next = l[i]!;
    const at = indentLen(next);
    if (next !== "" && at >= next.length) continue; // blank-only lines are skipped, an empty line stops the word search
    let end = next === "" ? 0 : at;
    while (end < next.length && kind(next[end]!) === kind(next[at]!)) end++;
    return { start: { line, col: start }, end: { line: i, col: end }, linewise: false };
  }
  return null;
}

// Quote objects follow Vim's current_quote(): the quote pair is looked for on the cursor's line only.
// A backslash escapes the next character (quoteescape) when looking for a closing quote.
function nextQuote(line: string, from: number, q: string, escape: boolean): number {
  for (let i = from; i < line.length; i++) {
    if (escape && line[i] === "\\") i++;
    else if (line[i] === q) return i;
  }
  return -1;
}

/** The quote before `col`, skipping escaped ones; 0 when there is none. */
function prevQuote(line: string, col: number, q: string): number {
  while (col > 0) {
    col--;
    let n = 0;
    while (col - n > 0 && line[col - n - 1] === "\\") n++;
    if (n % 2 === 1) col -= n;
    else if (line[col] === q) break;
  }
  return col;
}

function quoteObject(l: Lines, p: Pos, around: boolean, q: string): Region | null {
  const line = l[p.line]!;
  let a: number;
  let b: number;
  if (line[p.col] === q) {
    // On a quote: pair the quotes from the start of the line to see whether it opens or closes.
    for (a = 0; ; a = b + 1) {
      a = nextQuote(line, a, q, false);
      if (a < 0 || a > p.col) return null;
      b = nextQuote(line, a + 1, q, true);
      if (b < 0) return null;
      if (a <= p.col && p.col <= b) break;
    }
  } else {
    a = prevQuote(line, p.col, q);
    if (line[a] !== q) a = nextQuote(line, a, q, false); // none before the cursor: the next one
    if (a < 0) return null;
    b = nextQuote(line, a + 1, q, true);
    if (b < 0) return null;
  }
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
  if (o < 0) {
    // Not inside a block: Neovim 0.12 takes the next bracket of this kind after the cursor, if that is an opening one.
    for (let j = off + 1; j < text.length && o < 0; j++) {
      if (text[j] === close) break;
      if (text[j] === open) o = j;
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
    if (cl.line === op.line + 1) return charRegion(cl.line, 0, 0); // nothing in between: an empty region at the start of the closing line
    return { start: { line: op.line + 1, col: 0 }, end: { line: cl.line - 1, col: 0 }, linewise: true, adjusted: true };
  }
  const start = openAtEol ? { line: op.line + 1, col: 0 } : { line: op.line, col: op.col + 1 };
  // A closing bracket alone on its line leaves the line break before it out of the region.
  const end = closeAlone ? { line: cl.line - 1, col: l[cl.line - 1]!.length } : cl;
  return { start, end, linewise: false };
}

export const OBJECT_KEYS = new Set(["w", '"', "'", "`", ...Object.keys(BRACKETS)]);

export function textObject(l: Lines, p: Pos, around: boolean, key: string): Region | null {
  if (key === "w") return wordObject(l, p, around);
  if (BRACKETS[key]) return bracketObject(l, p, around, key);
  return quoteObject(l, p, around, key);
}
