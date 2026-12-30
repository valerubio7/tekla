// Pure text helpers: positions, word motions (ported from Vim's fwd_word,
// bck_word and end_word), and the character-find motion.

export interface Pos { line: number; col: number }

/** A span of text. Charwise: `end` is exclusive. Linewise: lines start.line..end.line inclusive. */
export interface Region { start: Pos; end: Pos; linewise: boolean }

type Lines = readonly string[];

const indentLen = (s: string): number => /^[ \t]*/.exec(s)![0].length;
export { indentLen };

export const before = (a: Pos, b: Pos): boolean => a.line < b.line || (a.line === b.line && a.col < b.col);

/** Keep the cursor on a character (or column 0 of an empty line). */
export function clampPos(l: Lines, p: Pos): Pos {
  const line = Math.min(Math.max(p.line, 0), l.length - 1);
  return { line, col: Math.min(Math.max(p.col, 0), Math.max(l[line]!.length - 1, 0)) };
}

/** First non-blank column; a blank line gives its last column (Vim's `^`). */
export function firstNonBlank(s: string): number {
  const n = indentLen(s);
  return n >= s.length ? Math.max(s.length - 1, 0) : n;
}

/** 0 blank (or end of line), 1 punctuation, 2 word character [A-Za-z0-9_]. */
function cls(l: Lines, p: Pos): 0 | 1 | 2 {
  const c = l[p.line]![p.col];
  if (c === undefined || c === " " || c === "\t") return 0;
  return /\w/.test(c) ? 2 : 1;
}

// Vim's inc()/dec(): the cursor may rest on the end-of-line position (col == length).
// inc: 0 moved in line, 2 moved onto end of line, 1 moved to next line, -1 end of buffer.
function inc(l: Lines, c: Pos): number {
  const len = l[c.line]!.length;
  if (c.col < len) {
    c.col++;
    return c.col < len ? 0 : 2;
  }
  if (c.line < l.length - 1) {
    c.line++;
    c.col = 0;
    return 1;
  }
  return -1;
}

function dec(l: Lines, c: Pos): number {
  if (c.col > 0) {
    c.col--;
    return 0;
  }
  if (c.line > 0) {
    c.line--;
    c.col = l[c.line]!.length;
    return 1;
  }
  return -1;
}

function skipChars(l: Lines, c: Pos, k: number, dir: 1 | -1): boolean {
  while (cls(l, c) === k) if ((dir > 0 ? inc(l, c) : dec(l, c)) === -1) return true;
  return false;
}

const isEmptyLine = (l: Lines, c: Pos): boolean => c.col === 0 && l[c.line]!.length === 0;

/** `w`. With `eol` (operator pending) the last word stops at the end of its line. */
export function fwdWord(l: Lines, p: Pos, count: number, eol: boolean): Pos {
  const c = { ...p };
  while (--count >= 0) {
    const sclass = cls(l, c);
    const last = c.line === l.length - 1;
    let i = inc(l, c);
    if (i === -1 || (i >= 1 && last)) return c;
    if (i >= 1 && eol && count === 0) return c;
    if (sclass !== 0) {
      while (cls(l, c) === sclass) {
        i = inc(l, c);
        if (i === -1 || (i >= 1 && eol && count === 0)) return c;
      }
    }
    while (cls(l, c) === 0) {
      if (isEmptyLine(l, c)) break;
      i = inc(l, c);
      if (i === -1 || (i >= 1 && last)) return c;
    }
  }
  return c;
}

/** `b`. */
export function bckWord(l: Lines, p: Pos, count: number): Pos {
  const c = { ...p };
  while (--count >= 0) {
    if (dec(l, c) === -1) return c;
    let onEmptyLine = false;
    while (cls(l, c) === 0) {
      if (isEmptyLine(l, c)) {
        onEmptyLine = true;
        break;
      }
      if (dec(l, c) === -1) return c;
    }
    if (onEmptyLine) continue;
    if (skipChars(l, c, cls(l, c), -1)) return c;
    inc(l, c); // overshot by one
  }
  return c;
}

/** `e`. With `stop` (used by `cw`) it stays on the end of the word the cursor is on. */
export function endWord(l: Lines, p: Pos, count: number, stop: boolean): Pos {
  const c = { ...p };
  while (--count >= 0) {
    const sclass = cls(l, c);
    if (inc(l, c) === -1) return c;
    if (cls(l, c) === sclass && sclass !== 0) {
      if (skipChars(l, c, sclass, 1)) return c;
    } else if (!stop || sclass === 0) {
      while (cls(l, c) === 0) if (inc(l, c) === -1) return c;
      if (skipChars(l, c, cls(l, c), 1)) return c;
    }
    dec(l, c); // overshot by one
    stop = false;
  }
  return c;
}

export type FindKind = "f" | "F" | "t" | "T";

/**
 * f F t T on one line. `repeat` (; and ,) makes t/T skip a match right next to
 * the cursor, so `;` does not get stuck. Returns the column or -1.
 */
export function findChar(line: string, col: number, kind: FindKind, ch: string, count: number, repeat: boolean): number {
  const step = kind === "f" || kind === "t" ? 1 : -1;
  const till = kind === "t" || kind === "T";
  let n = count;
  for (let i = col + step * (till && repeat ? 2 : 1); i >= 0 && i < line.length; i += step) {
    if (line[i] === ch && --n === 0) return till ? i - step : i;
  }
  return -1;
}
