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
// Behaviour was checked against Neovim 0.12 (`nvim --headless --clean`), see nvim-parity.test.ts.
//
// Accepted deviations from Neovim (the course uses spaces-only buffers; LazyVim uses expandtab):
//  - Tabs and autoindent: Neovim --clean turns 8 leading spaces into a tab on o/O/Enter, strips
//    leading whitespace when splitting a line before its indent, lets Backspace delete over
//    autoindent, and j/k use display columns with tabs. Here only the previous line's leading
//    whitespace is copied (no smartindent) and Tab is ignored.
//
// Other documented deviations:
//  - Backspace in insert mode never goes past where the insert started
//    (Neovim's default `backspace` also deletes before it).
//  - Counts are ignored for insert commands (3ix), text objects (d2aw) and `.`;
//    every count is capped at 999 (Neovim hangs on `99999999999p`).
//  - Only the unnamed register; yanks and deletes both write to it.
//  - Visual mode: no text objects and no `o`; `.` does not repeat visual operators.
//  - Bracket objects count brackets inside quoted strings, and after a stray unmatched bracket Neovim's
//    forward search can pick a different block than the "next opening bracket" used here.

import {
  before, bckWord, clampPos, endWord, findChar, firstNonBlank, fwdWord, indentLen,
  type FindKind, type Pos, type Region,
} from "./motions";
import { OBJECT_KEYS, textObject } from "./objects";

export type { Pos, Region } from "./motions";
export type Mode = "normal" | "insert" | "visual" | "visual-line";

export interface Register { readonly lines: readonly string[]; readonly linewise: boolean }
/** Buffer before a change; `cursor` is where the change started (where undo puts the cursor back). */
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
  readonly dot: readonly string[]; // keys of the last change: the command, then typed text and Escape
  readonly dotCmd: number; // how many of those keys are the command itself
  readonly dotRec: readonly string[] | null; // being recorded (insert session open)
  readonly base: Snap | null; // state before the open insert session
  readonly baseForce: boolean; // the session's command already deleted text: undoable even if the text ends up the same
  readonly insertStart: Pos | null;
  readonly autoIndent: boolean; // the current line holds only auto-copied indent
  /** The `lines` array left by deleting every line (Neovim's empty buffer): while `lines` is still it, dd/cc/x leave the register and undo alone. */
  readonly emptied: readonly string[] | null;
}

export function createVim(init: { lines: string[]; cursor: Pos }): VimState {
  const lines = init.lines.length ? [...init.lines] : [""];
  return {
    lines, cursor: clampPos(lines, init.cursor), mode: "normal", keys: 0, anchor: null, pending: [],
    register: null, want: null, lastFind: null, undoStack: [], redoStack: [], dot: [], dotCmd: 0, dotRec: null,
    base: null, baseForce: false, insertStart: null, autoIndent: false, emptied: null,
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

const MAX_COUNT = 999;

function readCount(k: readonly string[], i: number): { count: number | null; next: number } {
  let n = "";
  while (/^[0-9]$/.test(k[i] ?? "") && !(n === "" && k[i] === "0")) n += k[i++];
  return { count: n ? Math.min(Number(n), MAX_COUNT) : null, next: i };
}

function parse(k: readonly string[], visual: boolean): Cmd | "inc" | null {
  const { count: c1, next: i } = readCount(k, 0);
  const a = k[i];
  if (a === undefined) return "inc";
  if (a === "d" || a === "c" || a === "y") {
    if (visual) return { t: "vop", op: a };
    const { count: c2, next: j } = readCount(k, i + 1);
    const count = c1 === null && c2 === null ? null : Math.min((c1 ?? 1) * (c2 ?? 1), MAX_COUNT);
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
const leaveVisual = (s: S): S => ({ ...s, mode: "normal", anchor: null, cursor: clampPos(s.lines, s.cursor) });

function step(s: S, key: string): S {
  if (s.mode === "insert") return insertKey(s, key);
  if (key === "Escape") return s.pending.length === 0 && isVisual(s) ? leaveVisual(s) : { ...s, pending: [] };
  const keys = [...s.pending, key];
  const cmd = parse(keys, isVisual(s));
  if (cmd === "inc") return { ...s, pending: keys };
  if (cmd === null) return { ...s, pending: [] };
  const keepWant = cmd.t === "simple" && (cmd.name === "v" || cmd.name === "V"); // Visual mode keeps the desired column
  const m = cmd.t === "motion" ? cmd.m : cmd.t === "op" && cmd.target.t === "motion" ? cmd.target.m : null;
  const lastFind = m && "fFtT".includes(m.name) && m.arg ? { kind: m.name as FindKind, ch: m.arg } : s.lastFind; // set even when the find fails
  const base: S = { ...s, pending: [], want: keepWant ? s.want : null, lastFind };
  const r = exec(base, cmd, keys, s.want);
  if (r !== base) return r;
  // a command that failed leaves the desired column alone, except that `$` has already asked for the end of the line
  const dollar = (cmd.t === "motion" && cmd.m.name === "$") || (cmd.t === "op" && cmd.target.t === "motion" && cmd.target.m.name === "$");
  const object = cmd.t === "op" && cmd.target.t === "obj"; // a failed text object has moved the cursor to find out: the column is the cursor's
  return { ...r, want: dollar ? Infinity : object ? null : s.want };
}

// ---------------------------------------------------------------- motions

interface Hit { pos: Pos; linewise: boolean; inclusive: boolean; want?: number }

function motionTarget(s: S, m: Motion, count: number | null, op: Op | null, prevWant: number | null): Hit | null {
  const { lines: l, cursor: c } = s;
  const line = lineAt(s, c.line);
  const n = count ?? 1;
  const last = l.length - 1;
  const vis = isVisual(s); // Visual mode may rest on the position past the last character
  const maxCol = (ln: string): number => (vis ? ln.length : Math.max(ln.length - 1, 0));
  const hit = (pos: Pos, inclusive = false, linewise = false, want?: number): Hit => ({ pos, inclusive, linewise, want });
  switch (m.name) {
    case "h":
      // with an operator a motion that cannot move is an empty region, not a failure
      return c.col > 0 ? hit({ line: c.line, col: Math.max(c.col - n, 0) }) : op ? hit(c) : null;
    case "l": {
      const max = op || vis ? line.length : line.length - 1;
      return c.col < max ? hit({ line: c.line, col: Math.min(c.col + n, max) }) : op ? hit(c) : null;
    }
    case "j":
    case "k": {
      const down = m.name === "j";
      if (down ? c.line >= last : c.line <= 0) return null;
      const target = Math.min(Math.max(c.line + (down ? n : -n), 0), last);
      const w = prevWant ?? c.col;
      return hit({ line: target, col: Math.min(w, maxCol(lineAt(s, target))) }, false, true, w);
    }
    case "w":
      if (op === "c" && line[c.col] !== undefined && line[c.col] !== " " && line[c.col] !== "\t") {
        return hit(endWord(l, c, n, true), true); // cw behaves like ce on a non-blank
      }
      return hit(fwdWord(l, c, n, op !== null));
    case "b": {
      const r = bckWord(l, c, n);
      return r.failed && (op !== null || !before(r.pos, c)) ? null : hit(r.pos);
    }
    case "e":
      return hit(endWord(l, c, n, false), true);
    case "0":
      return hit({ line: c.line, col: 0 });
    case "^":
      return hit({ line: c.line, col: firstNonBlank(line) });
    case "$": {
      if (n > 1 && c.line >= last) return null;
      const target = Math.min(c.line + n - 1, last);
      return hit({ line: target, col: maxCol(lineAt(s, target)) }, true, false, Infinity);
    }
    case "gg":
    case "G": {
      const target = count !== null ? Math.min(count, l.length) - 1 : m.name === "G" ? last : 0;
      const w = prevWant ?? c.col; // 'nostartofline': keep the column
      return hit({ line: target, col: Math.min(w, maxCol(lineAt(s, target))) }, false, true, w);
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
    const [lo, hi] = before(t.pos, c) ? [t.pos, c] : [c, t.pos]; // linewise, but the start keeps its column (the cursor lands there)
    return { start: { ...lo }, end: { line: hi.line, col: 0 }, linewise: true };
  }
  const [a, b] = before(t.pos, c) ? [t.pos, c] : [c, t.pos];
  const end = { ...b };
  if (t.inclusive) end.col = Math.min(b.col + 1, l[b.line]!.length);
  else if (end.col === 0 && end.line > a.line) {
    // Exclusive motion ending in column 0: stop at the end of the previous line,
    // or become linewise when it started in the indent (":help exclusive").
    end.line--;
    if (a.col <= indentLen(l[a.line]!)) {
      return { start: { ...a }, end: { line: end.line, col: 0 }, linewise: true, adjusted: true };
    }
    end.col = l[end.line]!.length;
  }
  return { start: a, end, linewise: false, inclusive: t.inclusive };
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

function applyOp(s: S, op: Op, r: Region, want: number | null = null): S {
  const { start, end } = r;
  // An empty region leaves the register alone for d and c (not for a text object on an empty line, which yanks "").
  const empty = op !== "y" && !r.linewise && start.line === end.line && start.col === end.col && (op === "d" || !r.inclusive);
  if (empty && op === "d") return { ...s, mode: "normal", anchor: null, cursor: clampPos(s.lines, start) };
  const noLines = r.linewise && op !== "y" && s.emptied === s.lines; // the buffer has no lines to delete
  if (noLines && op === "d") return { ...s, mode: "normal", anchor: null };
  const register: Register | null = empty || noLines ? s.register : { lines: getText(s.lines, r), linewise: r.linewise };
  const normal: S = { ...s, mode: "normal", anchor: null, register };
  if (op === "y") {
    return { ...normal, cursor: clampPos(s.lines, start) }; // a yank leaves the cursor at the start of the text
  }
  if (r.linewise) {
    const indent = lineAt(s, start.line).slice(0, indentLen(lineAt(s, start.line)));
    if (op === "c") {
      return enterInsert(normal, replaceLines(s.lines, start.line, end.line - start.line + 1, indent), { line: start.line, col: indent.length }, indent.length > 0);
    }
    const rest = replaceLines(s.lines, start.line, end.line - start.line + 1);
    const lines = rest.length ? rest : [""];
    const line = Math.min(start.line, lines.length - 1);
    // 'nostartofline' keeps the column, except after a motion Vim made linewise (then the first non-blank)
    return {
      ...normal, lines, emptied: rest.length ? s.emptied : lines,
      cursor: clampPos(lines, { line, col: r.adjusted ? firstNonBlank(lines[line]!) : want ?? s.cursor.col }),
    };
  }
  const lines = replaceLines(s.lines, start.line, end.line - start.line + 1, lineAt(s, start.line).slice(0, start.col) + lineAt(s, end.line).slice(end.col));
  return op === "c" ? enterInsert(normal, lines, start) : { ...normal, lines, cursor: clampPos(lines, start) };
}

interface ChangeOpts {
  /** Where the change starts (undo puts the cursor back there); default: where an insert starts, else the cursor. */
  at?: Pos;
  /** Record the keys for `.` (default true). */
  dot?: boolean;
  /** Add an undo step even when the text stays the same (Neovim does for deleting nothing). */
  always?: boolean;
}

/**
 * Run a command that edits the buffer: records undo (one entry per change; an
 * insert session stays open until Escape) and, unless `dot` is false, the keys
 * for `.`. `fn` returns null when the command fails (nothing changes).
 */
function change(s: S, keys: readonly string[], fn: (s: S) => S | null, o: ChangeOpts = {}): S {
  const r = fn(s);
  if (!r) return s;
  const prev: Snap = { lines: s.lines, cursor: o.at ?? r.insertStart ?? s.cursor };
  const dot = o.dot ?? true;
  if (r.mode === "insert") return { ...r, base: prev, baseForce: !!o.always, dotRec: dot ? keys : null, dotCmd: dot ? keys.length : r.dotCmd };
  const changed = (o.always && s.emptied !== s.lines) || !sameLines(prev.lines, r.lines);
  return {
    ...r,
    ...(changed ? { undoStack: [...r.undoStack, prev], redoStack: [] } : {}),
    ...(dot ? { dot: keys, dotCmd: keys.length } : {}),
  };
}

function selection(s: S): Region {
  const a = s.anchor!;
  const [lo, hi] = before(s.cursor, a) ? [s.cursor, a] : [a, s.cursor];
  if (s.mode === "visual-line") return { start: { line: lo.line, col: 0 }, end: { line: hi.line, col: 0 }, linewise: true };
  // A cursor past the last character (empty line, `$`, `l` at the end) selects the line break too.
  const joins = hi.col >= lineAt(s, hi.line).length && hi.line < s.lines.length - 1;
  const end = joins ? { line: hi.line + 1, col: 0 } : { line: hi.line, col: Math.min(hi.col + 1, lineAt(s, hi.line).length) };
  return { start: lo, end, linewise: false };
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
    return { ...s, lines: replaceLines(l, c.line, 1, joined), cursor: { line: c.line, col: Math.max(at + text[0]!.length - 1, 0) } };
  }
  const mid = text.slice(1, -1);
  const lines = replaceLines(l, c.line, 1, head + text[0], ...mid, text[text.length - 1] + tail);
  return { ...s, lines, cursor: clampPos(lines, { line: c.line, col: at }) };
}

function travel(s: S, undo: boolean, count: number): S {
  let t = s;
  for (let n = 0; n < count; n++) {
    const from = undo ? t.undoStack : t.redoStack;
    const snap = from.at(-1);
    if (!snap) break;
    const here: Snap = { lines: t.lines, cursor: snap.cursor }; // both directions land where the change started
    t = {
      ...t, lines: snap.lines, cursor: clampPos(snap.lines, snap.cursor),
      undoStack: undo ? from.slice(0, -1) : [...t.undoStack, here],
      redoStack: undo ? [...t.redoStack, here] : from.slice(0, -1),
    };
  }
  return t;
}

// ---------------------------------------------------------------- commands

function exec(s: S, cmd: Cmd, keys: readonly string[], prevWant: number | null): S {
  switch (cmd.t) {
    case "motion": {
      const t = motionTarget(s, cmd.m, cmd.count, null, prevWant);
      if (!t) return s; // failed (step keeps the desired column)
      return { ...s, cursor: clampPos(s.lines, t.pos, isVisual(s)), want: t.want ?? null };
    }
    case "vop": {
      const region = selection(s);
      const up = s.mode === "visual-line" && s.cursor.line < s.anchor!.line; // the cursor is at the selection start
      const done = change(s, keys, (t) => applyOp(t, cmd.op, region, prevWant), {
        at: undoStart(region, cmd.op, s.mode === "visual-line" ? (up ? s.cursor.col : 0) : region.start.col), dot: false,
      });
      // a linewise yank leaves the cursor at the start of the selection: where the cursor is, else column 0
      return cmd.op === "y" && s.mode === "visual-line" ? { ...done, cursor: up ? clampPos(s.lines, s.cursor) : { line: region.start.line, col: 0 } } : done;
    }
    case "op": {
      const region = opRegion(s, cmd, prevWant);
      if (!region) return s;
      if (cmd.op === "y") return applyOp(s, "y", region);
      const empty = !region.linewise && region.start.line === region.end.line && region.start.col === region.end.col;
      // `cc` first moves to the first non-blank: the change starts at the left one of that and the cursor (one line: the cursor's line)
      const col = cmd.target.t === "line" && cmd.op === "c" && region.end.line === region.start.line
        ? Math.min(s.cursor.col, firstNonBlank(lineAt(s, s.cursor.line))) : region.start.col;
      return change(s, keys, (t) => applyOp(t, cmd.op, region, prevWant), {
        at: undoStart(region, cmd.op, col), always: cmd.op === "d" ? empty : cmd.op === "c" && !empty,
      });
    }
    case "simple": {
      const r = simple(s, cmd, keys);
      return (cmd.name === "p" || cmd.name === "P") && !s.register ? { ...r, want: prevWant } : r;
    }
  }
}

function opRegion(s: S, cmd: Extract<Cmd, { t: "op" }>, prevWant: number | null): Region | null {
  const { target, count } = cmd;
  if (target.t === "obj") {
    const r = textObject(s.lines, s.cursor, target.around, target.ch);
    return r && wholeLines(s.lines, r, cmd.op);
  }
  if (target.t === "line") {
    const n = count ?? 1;
    if (n > 1 && s.cursor.line >= s.lines.length - 1) return null;
    const end = Math.min(s.cursor.line + n - 1, s.lines.length - 1);
    return { start: { ...s.cursor }, end: { line: end, col: 0 }, linewise: true };
  }
  const t = motionTarget(s, target.m, count, cmd.op, prevWant);
  return t ? wholeLines(s.lines, motionRegion(s.lines, s.cursor, t), cmd.op) : null;
}

/** Where a change starts, for undo: the region start (linewise: that line at `col`; `c` saves from the second line on). */
const undoStart = (r: Region, op: Op, col: number): Pos =>
  r.linewise ? { line: r.start.line + (op === "c" && r.end.line > r.start.line ? 1 : 0), col } : r.start;

/** Like Vim's `d`: a multi-line charwise delete that starts in the indent and ends at the end of a line takes whole lines. */
function wholeLines(l: readonly string[], r: Region, op: Op): Region {
  if (op !== "d" || r.linewise || r.end.line === r.start.line) return r;
  if (l[r.end.line]!.slice(r.end.col).trim() !== "" || r.start.col > indentLen(l[r.start.line]!)) return r;
  return { start: { ...r.start }, end: { line: r.end.line, col: 0 }, linewise: true };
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
      return { ...travel(s, true, n) }; // a copy: even a failed undo resets the desired column
    case "Ctrl-r":
      return { ...travel(s, false, n) };
    case ".": {
      const t = s.dot.slice(0, s.dotCmd).reduce(step, s);
      if (s.dot.length === s.dotCmd) return t;
      return t.mode === "insert" ? s.dot.slice(s.dotCmd).reduce(step, t) : s; // a failed command must not run its text as commands
    }
    case "p":
    case "P":
      return change(s, keys, (t) => put(t, cmd.name === "p", n) ?? t, { always: true }); // Neovim records an (empty) undo step even when the register is empty
    case "x":
      return change(s, keys, (t) =>
        applyOp(t, "d", { start: c, end: { line: c.line, col: Math.min(c.col + n, line.length) }, linewise: false }), { always: line.length === 0 });
    case "r":
      return change(s, keys, (t) => {
        if (c.col + n > line.length) return null;
        const lines = replaceLines(t.lines, c.line, 1, line.slice(0, c.col) + cmd.arg!.repeat(n) + line.slice(c.col + n));
        return { ...t, lines, cursor: { line: c.line, col: c.col + n - 1 } };
      }, { always: true }); // an undo step even when the same character is written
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
      }, { at: c });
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
    r = { ...r, autoIndent: indent.length > 0 && tail === indent, baseForce: true };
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
  return r ? withKey({ ...r, autoIndent: false, baseForce: true }, s, key) : s; // anything typed is an undo step, even if it ends up the same
}

const withKey = (r: S, from: S, key: string): S => ({ ...r, dotRec: from.dotRec ? [...from.dotRec, key] : null });

function leaveInsert(s: S): S {
  let lines = s.lines;
  let cursor = s.cursor;
  if (s.autoIndent && lineAt(s, cursor.line).trim() === "") {
    lines = replaceLines(lines, cursor.line, 1, "");
    cursor = { line: cursor.line, col: 0 };
  } else if (cursor.col > 0) cursor = { line: cursor.line, col: cursor.col - 1 };
  const commit = s.base !== null && (s.baseForce || !sameLines(s.base.lines, lines));
  return {
    ...s, lines, cursor, mode: "normal", insertStart: null, autoIndent: false, base: null, baseForce: false, dotRec: null,
    dot: s.dotRec ? [...s.dotRec, "Escape"] : s.dot,
    undoStack: commit ? [...s.undoStack, s.base!] : s.undoStack,
    redoStack: commit ? [] : s.redoStack,
  };
}
