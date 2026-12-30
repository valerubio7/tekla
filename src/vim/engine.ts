// Pure Vim simulator: createVim() + feed(state, key) -> new state. No DOM.
// States are immutable snapshots (feed never mutates its input), so undo/redo
// can keep references to old `lines` arrays.
//
// Keys are KeyboardEvent-like: printable characters ("a", "$", " "), "Escape",
// "Backspace", "Enter", "Ctrl-r". Every fed key counts in `keys`; anything not
// supported is ignored (counted, no change).
//
// Supported (Neovim defaults):
//   motions  h j k l w b e 0 ^ $ gg G, counts, f F t T ; ,
//   insert   i a I A o O, typed characters, Backspace, Enter, Escape
//   edit     x r{c}, d c y + motion/text object, dd cc yy, p P, u Ctrl-r .
//   objects  iw aw i" a" i' a' i` a` i( a( ib ab i{ a{ iB aB i[ a[ i< a<
//   visual   v V, motions, d c y, Escape
//
// Documented deviations from Neovim:
//  - Backspace in insert mode never goes past where the insert started
//    (Neovim's default `backspace` also deletes before it).
//  - Counts are ignored for insert commands (3ix), text objects (d2aw) and `.`.
//  - Only the unnamed register; yanks and deletes both write to it.
//  - Visual mode: no text objects, no `o`, `$` selects up to the last character
//    (not the line break); `.` does not repeat visual operators.
//  - Undo restores the cursor to the first changed column (same line count)
//    or to the cursor before the change; Neovim's choice can differ in odd cases.
//  - Tab and other special keys are ignored; no auto-indent beyond copying the
//    previous line's leading whitespace (Neovim's `autoindent`, no smartindent).

import {
  before, bckWord, clampPos, endWord, findChar, firstNonBlank, fwdWord, indentLen,
  type FindKind, type Pos, type Region,
} from "./motions";
import { OBJECT_KEYS, textObject } from "./objects";

export type { Pos, Region } from "./motions";
export type Mode = "normal" | "insert" | "visual" | "visual-line";

export interface Register { readonly lines: readonly string[]; readonly linewise: boolean }
interface Snap { readonly lines: readonly string[]; readonly cursor: Pos }

export interface VimState {
  readonly lines: readonly string[];
  readonly cursor: Pos;
  readonly mode: Mode;
  /** Keystrokes fed so far. */
  readonly keys: number;
  /** Visual mode: the other end of the selection. */
  readonly anchor: Pos | null;
  /** Keys of an unfinished normal-mode command, e.g. ["d", "2"] (for display). */
  readonly pending: readonly string[];
  readonly register: Register | null;
  // internals
  readonly want: number | null; // desired column for j/k (Infinity after $)
  readonly lastFind: { kind: FindKind; ch: string } | null;
  readonly undoStack: readonly Snap[];
  readonly redoStack: readonly Snap[];
  readonly dot: readonly string[]; // keys of the last change
  readonly dotRec: readonly string[] | null; // being recorded (insert session open)
  readonly base: Snap | null; // state before the open insert session
  readonly insertStart: Pos | null;
  readonly autoIndent: boolean; // the current line holds only auto-copied indent
}

export function createVim(init: { lines: string[]; cursor: Pos }): VimState {
  const lines = init.lines.length ? [...init.lines] : [""];
  return {
    lines, cursor: clampPos(lines, init.cursor), mode: "normal", keys: 0, anchor: null, pending: [],
    register: null, want: null, lastFind: null, undoStack: [], redoStack: [], dot: [], dotRec: null,
    base: null, insertStart: null, autoIndent: false,
  };
}

export function feed(s: VimState, key: string): VimState {
  return step({ ...s, keys: s.keys + 1 }, key);
}

// ---------------------------------------------------------------- parsing

type Op = "d" | "c" | "y";
interface Motion { name: string; arg?: string }
type Target = { t: "motion"; m: Motion } | { t: "obj"; around: boolean; ch: string } | { t: "line" };
type Cmd =
  | { t: "motion"; m: Motion; count: number | null }
  | { t: "op"; op: Op; count: number | null; target: Target }
  | { t: "vop"; op: Op }
  | { t: "simple"; name: string; count: number | null; arg?: string };

const isChar = (k: string): boolean => [...k].length === 1;
const SIMPLE_MOTIONS = new Set(["h", "j", "k", "l", "w", "b", "e", "0", "^", "$", "G", ";", ","]);
const SIMPLE_CMDS = new Set(["x", "p", "P", "u", "Ctrl-r", ".", "i", "a", "I", "A", "o", "O", "v", "V"]);

function readMotion(k: readonly string[], i: number): { m: Motion; next: number } | "inc" | null {
  const a = k[i];
  if (a === undefined) return "inc";
  if (SIMPLE_MOTIONS.has(a)) return { m: { name: a }, next: i + 1 };
  if (a === "g") {
    const b = k[i + 1];
    return b === undefined ? "inc" : b === "g" ? { m: { name: "gg" }, next: i + 2 } : null;
  }
  if (a === "f" || a === "F" || a === "t" || a === "T") {
    const b = k[i + 1];
    return b === undefined ? "inc" : isChar(b) ? { m: { name: a, arg: b }, next: i + 2 } : null;
  }
  return null;
}

function readCount(k: readonly string[], i: number): { count: number | null; next: number } {
  let n = "";
  while (/^[0-9]$/.test(k[i] ?? "") && !(n === "" && k[i] === "0")) n += k[i++];
  return { count: n ? Number(n) : null, next: i };
}

function parse(k: readonly string[], visual: boolean): Cmd | "inc" | null {
  const { count: c1, next: i } = readCount(k, 0);
  const a = k[i];
  if (a === undefined) return "inc";
  if (a === "d" || a === "c" || a === "y") {
    if (visual) return { t: "vop", op: a };
    const { count: c2, next: j } = readCount(k, i + 1);
    const count = c1 === null && c2 === null ? null : (c1 ?? 1) * (c2 ?? 1);
    const b = k[j];
    if (b === undefined) return "inc";
    if (b === a) return { t: "op", op: a, count, target: { t: "line" } };
    if (b === "i" || b === "a") {
      const ch = k[j + 1];
      if (ch === undefined) return "inc";
      return OBJECT_KEYS.has(ch) ? { t: "op", op: a, count, target: { t: "obj", around: b === "a", ch } } : null;
    }
    const m = readMotion(k, j);
    return m === "inc" || m === null ? m : { t: "op", op: a, count, target: { t: "motion", m: m.m } };
  }
  if (a === "v" || a === "V") return { t: "simple", name: a, count: c1 };
  if (!visual && SIMPLE_CMDS.has(a)) return { t: "simple", name: a, count: c1 };
  if (!visual && a === "r") {
    const b = k[i + 1];
    return b === undefined ? "inc" : isChar(b) ? { t: "simple", name: "r", count: c1, arg: b } : null;
  }
  const m = readMotion(k, i);
  return m === "inc" || m === null ? m : { t: "motion", m: m.m, count: c1 };
}

// ---------------------------------------------------------------- helpers

type S = VimState;
const lineAt = (s: S, n: number): string => s.lines[n]!;
const replaceLines = (l: readonly string[], from: number, n: number, ...ins: string[]): string[] =>
  [...l.slice(0, from), ...ins, ...l.slice(from + n)];
const sameLines = (a: readonly string[], b: readonly string[]): boolean =>
  a === b || (a.length === b.length && a.every((x, i) => x === b[i]));
const isVisual = (s: S): boolean => s.mode === "visual" || s.mode === "visual-line";
const leaveVisual = (s: S): S => ({ ...s, mode: "normal", anchor: null });

function step(s: S, key: string): S {
  if (s.mode === "insert") return insertKey(s, key);
  if (key === "Escape") return s.pending.length === 0 && isVisual(s) ? leaveVisual(s) : { ...s, pending: [] };
  const keys = [...s.pending, key];
  const cmd = parse(keys, isVisual(s));
  if (cmd === "inc") return { ...s, pending: keys };
  if (cmd === null) return { ...s, pending: [] };
  return exec({ ...s, pending: [], want: null }, cmd, keys, s.want);
}

// ---------------------------------------------------------------- motions

interface Hit { pos: Pos; linewise: boolean; inclusive: boolean; want?: number }

function motionTarget(s: S, m: Motion, count: number | null, op: Op | null, prevWant: number | null): Hit | null {
  const { lines: l, cursor: c } = s;
  const line = lineAt(s, c.line);
  const n = count ?? 1;
  const last = l.length - 1;
  const hit = (pos: Pos, inclusive = false, linewise = false, want?: number): Hit => ({ pos, inclusive, linewise, want });
  switch (m.name) {
    case "h":
      return c.col > 0 ? hit({ line: c.line, col: Math.max(c.col - n, 0) }) : null;
    case "l": {
      const max = op ? line.length : line.length - 1;
      return c.col < max ? hit({ line: c.line, col: Math.min(c.col + n, max) }) : null;
    }
    case "j":
    case "k": {
      const down = m.name === "j";
      if (down ? c.line >= last : c.line <= 0) return null;
      const target = Math.min(Math.max(c.line + (down ? n : -n), 0), last);
      const w = prevWant ?? c.col;
      return hit({ line: target, col: Math.min(w, Math.max(lineAt(s, target).length - 1, 0)) }, false, true, w);
    }
    case "w":
      if (op === "c" && line[c.col] !== undefined && line[c.col] !== " " && line[c.col] !== "\t") {
        return hit(endWord(l, c, n, true), true); // cw behaves like ce on a non-blank
      }
      return hit(fwdWord(l, c, n, op !== null));
    case "b":
      return hit(bckWord(l, c, n));
    case "e":
      return hit(endWord(l, c, n, false), true);
    case "0":
      return hit({ line: c.line, col: 0 });
    case "^":
      return hit({ line: c.line, col: firstNonBlank(line) });
    case "$": {
      if (c.line + n - 1 > last) return null;
      const target = c.line + n - 1;
      return hit({ line: target, col: Math.max(lineAt(s, target).length - 1, 0) }, true, false, Infinity);
    }
    case "gg":
    case "G": {
      const target = count !== null ? Math.min(count, l.length) - 1 : m.name === "G" ? last : 0;
      return hit({ line: target, col: firstNonBlank(lineAt(s, target)) }, false, true);
    }
    default: {
      // f F t T ; ,
      const repeat = m.name === ";" || m.name === ",";
      let find = repeat ? s.lastFind : { kind: m.name as FindKind, ch: m.arg! };
      if (!find) return null;
      if (m.name === ",") find = { ...find, kind: { f: "F", F: "f", t: "T", T: "t" }[find.kind] as FindKind };
      const col = findChar(line, c.col, find.kind, find.ch, n, repeat);
      return col < 0 ? null : hit({ line: c.line, col }, find.kind === "f" || find.kind === "t");
    }
  }
}

/** Turn a motion hit into the span an operator acts on (Vim's exclusive/inclusive rules). */
function motionRegion(l: readonly string[], c: Pos, t: Hit): Region {
  if (t.linewise) {
    const a = Math.min(c.line, t.pos.line);
    const b = Math.max(c.line, t.pos.line);
    return { start: { line: a, col: 0 }, end: { line: b, col: 0 }, linewise: true };
  }
  const [a, b] = before(t.pos, c) ? [t.pos, c] : [c, t.pos];
  const end = { ...b };
  if (t.inclusive) end.col = Math.min(b.col + 1, l[b.line]!.length);
  else if (end.col === 0 && end.line > a.line) {
    // Exclusive motion ending in column 0: stop at the end of the previous line,
    // or become linewise when it started in the indent (":help exclusive").
    end.line--;
    if (a.col <= indentLen(l[a.line]!)) {
      return { start: { line: a.line, col: 0 }, end: { line: end.line, col: 0 }, linewise: true };
    }
    end.col = l[end.line]!.length;
  }
  return { start: a, end, linewise: false };
}

// ---------------------------------------------------------------- operators

function getText(l: readonly string[], r: Region): string[] {
  const { start, end } = r;
  if (r.linewise) return l.slice(start.line, end.line + 1);
  if (start.line === end.line) return [l[start.line]!.slice(start.col, end.col)];
  return [l[start.line]!.slice(start.col), ...l.slice(start.line + 1, end.line), l[end.line]!.slice(0, end.col)];
}

function enterInsert(s: S, lines: readonly string[], cursor: Pos, autoIndent = false): S {
  return { ...s, lines, cursor, mode: "insert", anchor: null, insertStart: cursor, autoIndent };
}

function applyOp(s: S, op: Op, r: Region): S {
  const { start, end } = r;
  const register: Register = { lines: getText(s.lines, r), linewise: r.linewise };
  const normal: S = { ...s, mode: "normal", anchor: null, register };
  if (op === "y") {
    return { ...normal, cursor: r.linewise ? clampPos(s.lines, { line: start.line, col: s.cursor.col }) : clampPos(s.lines, start) };
  }
  if (r.linewise) {
    const indent = lineAt(s, start.line).slice(0, indentLen(lineAt(s, start.line)));
    if (op === "c") {
      return enterInsert(normal, replaceLines(s.lines, start.line, end.line - start.line + 1, indent), { line: start.line, col: indent.length }, indent.length > 0);
    }
    const rest = replaceLines(s.lines, start.line, end.line - start.line + 1);
    const lines = rest.length ? rest : [""];
    const line = Math.min(start.line, lines.length - 1);
    return { ...normal, lines, cursor: { line, col: firstNonBlank(lines[line]!) } };
  }
  const lines = replaceLines(s.lines, start.line, end.line - start.line + 1, lineAt(s, start.line).slice(0, start.col) + lineAt(s, end.line).slice(end.col));
  return op === "c" ? enterInsert(normal, lines, start) : { ...normal, lines, cursor: clampPos(lines, start) };
}

/**
 * Run a command that edits the buffer: records undo (one entry per change; an
 * insert session stays open until Escape) and, unless `dot` is false, the keys
 * for `.`. `fn` returns null when the command fails (nothing changes).
 */
function change(s: S, keys: readonly string[], fn: (s: S) => S | null, dot = true): S {
  const prev: Snap = { lines: s.lines, cursor: s.cursor };
  const r = fn(s);
  if (!r) return s;
  if (r.mode === "insert") return { ...r, base: prev, dotRec: dot ? keys : null };
  const changed = !sameLines(prev.lines, r.lines);
  return {
    ...r,
    ...(changed ? { undoStack: [...r.undoStack, prev], redoStack: [] } : {}),
    dot: dot ? keys : r.dot,
  };
}

function selection(s: S): Region {
  const a = s.anchor!;
  const [lo, hi] = before(s.cursor, a) ? [s.cursor, a] : [a, s.cursor];
  if (s.mode === "visual-line") return { start: { line: lo.line, col: 0 }, end: { line: hi.line, col: 0 }, linewise: true };
  return { start: lo, end: { line: hi.line, col: Math.min(hi.col + 1, lineAt(s, hi.line).length) }, linewise: false };
}

// ---------------------------------------------------------------- put, undo

function put(s: S, after: boolean, count: number): S | null {
  const reg = s.register;
  if (!reg) return null;
  const { lines: l, cursor: c } = s;
  if (reg.linewise) {
    const ins = Array.from({ length: count }, () => reg.lines).flat();
    const at = after ? c.line + 1 : c.line;
    const lines = replaceLines(l, at, 0, ...ins);
    return { ...s, lines, cursor: { line: at, col: firstNonBlank(lines[at]!) } };
  }
  const text = Array.from({ length: count }, () => reg.lines.join("\n")).join("").split("\n");
  const line = lineAt(s, c.line);
  const at = after && line.length > 0 ? c.col + 1 : c.col;
  const head = line.slice(0, at);
  const tail = line.slice(at);
  if (text.length === 1) {
    const joined = head + text[0] + tail;
    return { ...s, lines: replaceLines(l, c.line, 1, joined), cursor: { line: c.line, col: at + text[0]!.length - 1 } };
  }
  const mid = text.slice(1, -1);
  const lines = replaceLines(l, c.line, 1, head + text[0], ...mid, text[text.length - 1] + tail);
  return { ...s, lines, cursor: { line: c.line, col: at } };
}

function landing(from: readonly string[], to: Snap): Pos {
  if (from.length !== to.lines.length) return clampPos(to.lines, to.cursor);
  const i = from.findIndex((x, n) => x !== to.lines[n]);
  if (i < 0) return clampPos(to.lines, to.cursor);
  const x = from[i]!;
  const y = to.lines[i]!;
  let col = 0;
  while (col < x.length && col < y.length && x[col] === y[col]) col++;
  return clampPos(to.lines, { line: i, col });
}

function travel(s: S, undo: boolean, count: number): S {
  let t = s;
  for (let n = 0; n < count; n++) {
    const from = undo ? t.undoStack : t.redoStack;
    const snap = from.at(-1);
    if (!snap) break;
    const here: Snap = { lines: t.lines, cursor: t.cursor };
    t = {
      ...t, lines: snap.lines, cursor: landing(t.lines, snap),
      undoStack: undo ? from.slice(0, -1) : [...t.undoStack, here],
      redoStack: undo ? [...t.redoStack, here] : from.slice(0, -1),
    };
  }
  return t;
}

// ---------------------------------------------------------------- commands

function exec(s: S, cmd: Cmd, keys: readonly string[], prevWant: number | null): S {
  const m = cmd.t === "motion" ? cmd.m : cmd.t === "op" && cmd.target.t === "motion" ? cmd.target.m : null;
  if (m && "fFtT".includes(m.name) && m.arg) s = { ...s, lastFind: { kind: m.name as FindKind, ch: m.arg } };

  switch (cmd.t) {
    case "motion": {
      const t = motionTarget(s, cmd.m, cmd.count, null, prevWant);
      return t ? { ...s, cursor: clampPos(s.lines, t.pos), want: t.want ?? null } : s;
    }
    case "vop":
      return change(s, keys, (t) => applyOp(t, cmd.op, selection(t)), false);
    case "op": {
      const region = opRegion(s, cmd, prevWant);
      if (!region) return s;
      return cmd.op === "y" ? applyOp(s, "y", region) : change(s, keys, (t) => applyOp(t, cmd.op, region));
    }
    case "simple":
      return simple(s, cmd, keys);
  }
}

function opRegion(s: S, cmd: Extract<Cmd, { t: "op" }>, prevWant: number | null): Region | null {
  const { target, count } = cmd;
  if (target.t === "obj") return textObject(s.lines, s.cursor, target.around, target.ch);
  if (target.t === "line") {
    const n = count ?? 1;
    if (n > 1 && s.cursor.line >= s.lines.length - 1) return null;
    const end = Math.min(s.cursor.line + n - 1, s.lines.length - 1);
    return { start: { line: s.cursor.line, col: 0 }, end: { line: end, col: 0 }, linewise: true };
  }
  const t = motionTarget(s, target.m, count, cmd.op, prevWant);
  return t ? motionRegion(s.lines, s.cursor, t) : null;
}

function simple(s: S, cmd: Extract<Cmd, { t: "simple" }>, keys: readonly string[]): S {
  const n = cmd.count ?? 1;
  const { cursor: c } = s;
  const line = lineAt(s, c.line);
  switch (cmd.name) {
    case "v":
      return s.mode === "visual" ? leaveVisual(s) : { ...s, mode: "visual", anchor: s.anchor ?? c };
    case "V":
      return s.mode === "visual-line" ? leaveVisual(s) : { ...s, mode: "visual-line", anchor: s.anchor ?? c };
    case "u":
      return travel(s, true, n);
    case "Ctrl-r":
      return travel(s, false, n);
    case ".":
      return s.dot.reduce((t, k) => step(t, k), s);
    case "p":
    case "P":
      return change(s, keys, (t) => put(t, cmd.name === "p", n));
    case "x":
      return change(s, keys, (t) =>
        line.length === 0 ? null : applyOp(t, "d", { start: c, end: { line: c.line, col: Math.min(c.col + n, line.length) }, linewise: false }));
    case "r":
      return change(s, keys, (t) => {
        if (c.col + n > line.length) return null;
        const lines = replaceLines(t.lines, c.line, 1, line.slice(0, c.col) + cmd.arg!.repeat(n) + line.slice(c.col + n));
        return { ...t, lines, cursor: { line: c.line, col: c.col + n - 1 } };
      });
    case "i":
      return change(s, keys, (t) => enterInsert(t, t.lines, c));
    case "a":
      return change(s, keys, (t) => enterInsert(t, t.lines, { line: c.line, col: Math.min(c.col + 1, line.length) }));
    case "I":
      return change(s, keys, (t) => enterInsert(t, t.lines, { line: c.line, col: indentLen(line) }));
    case "A":
      return change(s, keys, (t) => enterInsert(t, t.lines, { line: c.line, col: line.length }));
    case "o":
    case "O":
      return change(s, keys, (t) => {
        const indent = line.slice(0, indentLen(line));
        const at = cmd.name === "o" ? c.line + 1 : c.line;
        return enterInsert(t, replaceLines(t.lines, at, 0, indent), { line: at, col: indent.length }, indent.length > 0);
      });
  }
  return s;
}

// ---------------------------------------------------------------- insert mode

function insertKey(s: S, key: string): S {
  if (key === "Escape") return leaveInsert(s);
  const { lines: l, cursor: c } = s;
  const line = lineAt(s, c.line);
  let r: S | null = null;
  if (isChar(key)) {
    r = { ...s, lines: replaceLines(l, c.line, 1, line.slice(0, c.col) + key + line.slice(c.col)), cursor: { line: c.line, col: c.col + 1 } };
  } else if (key === "Enter") {
    const indent = line.slice(0, indentLen(line));
    const head = s.autoIndent && line.trim() === "" ? "" : line.slice(0, c.col);
    const tail = indent + line.slice(c.col).replace(/^[ \t]+/, "");
    r = { ...s, lines: replaceLines(l, c.line, 1, head, tail), cursor: { line: c.line + 1, col: indent.length } };
    r = { ...r, autoIndent: indent.length > 0 && tail === indent };
    return withKey(r, s, key);
  } else if (key === "Backspace") {
    const st = s.insertStart!;
    if (!before(st, c)) return s;
    if (c.col > 0) {
      r = { ...s, lines: replaceLines(l, c.line, 1, line.slice(0, c.col - 1) + line.slice(c.col)), cursor: { line: c.line, col: c.col - 1 } };
    } else {
      const prev = lineAt(s, c.line - 1);
      r = { ...s, lines: replaceLines(l, c.line - 1, 2, prev + line), cursor: { line: c.line - 1, col: prev.length } };
    }
  }
  return r ? withKey({ ...r, autoIndent: false }, s, key) : s;
}

const withKey = (r: S, from: S, key: string): S => ({ ...r, dotRec: from.dotRec ? [...from.dotRec, key] : null });

function leaveInsert(s: S): S {
  let lines = s.lines;
  let cursor = s.cursor;
  if (s.autoIndent && lineAt(s, cursor.line).trim() === "") {
    lines = replaceLines(lines, cursor.line, 1, "");
    cursor = { line: cursor.line, col: 0 };
  } else if (cursor.col > 0) cursor = { line: cursor.line, col: cursor.col - 1 };
  const commit = s.base !== null && !sameLines(s.base.lines, lines);
  return {
    ...s, lines, cursor, mode: "normal", insertStart: null, autoIndent: false, base: null, dotRec: null,
    dot: s.dotRec ? [...s.dotRec, "Escape"] : s.dot,
    undoStack: commit ? [...s.undoStack, s.base!] : s.undoStack,
    redoStack: commit ? [] : s.redoStack,
  };
}
