import { LESSONS } from "./curriculum";
import { BASE, shiftFor, type Slide } from "./presentation";

// US keycap keyboard (design/presentacion-leccion/03-toca-para-seguir.html). Decorative: the card marks it aria-hidden.
type Def = { l: string; id: string; w: number; mod?: boolean };
const ch = (c: string): Def => ({ l: c, id: c, w: 1 });
const mod = (l: string, id: string, w: number): Def => ({ l, id, w, mod: true });
const ROWS: Def[][] = [
  [...[..."`1234567890-="].map(ch), mod("⌫", "bk", 2)],
  [mod("Tab", "tab", 1.5), ...[..."qwertyuiop[]"].map(ch), { l: "\\", id: "\\", w: 1.5 }],
  [mod("Bloq", "caps", 1.75), ...[..."asdfghjkl;'"].map(ch), mod("Enter", "en", 2.25)],
  [mod("Shift", "ls", 2.25), ...[..."zxcvbnm,./"].map(ch), mod("Shift", "rs", 2.75)],
  [{ l: "", id: "sp", w: 6.25 }],
];

// Finger name on the keycap: the lesson's name without the side ("medio izquierdo" -> "medio").
const idOf = (c: string) => (c === " " ? "sp" : c);
const FINGER: Record<string, string> = {};
for (const lesson of LESSONS) for (const lk of lesson.keys) FINGER[idOf(lk.key)] = lk.finger.split(" ")[0]!;

FINGER.ls = FINGER.rs = "meñique";

/** Drawn key ids to mark for a wanted char: a capital or shifted symbol marks its key and the opposite Shift. */
export function newIds(c: string | undefined): string[] {
  if (c === undefined) return [];
  const sh = shiftFor(c);
  return sh ? [BASE[c] ?? c.toLowerCase(), sh] : [idOf(c)];
}

export type KeyMap = Record<string, HTMLElement>;

/** Fills `el` (a `.kbd`) with the rows of keycaps and returns them by key id. */
export function buildKeyboard(el: HTMLElement): KeyMap {
  const map: KeyMap = {};
  for (const row of ROWS) {
    const r = document.createElement("div");
    r.className = "kr";
    for (const d of row) {
      const cap = document.createElement("span");
      cap.className = `key${d.mod ? " mod" : ""}${d.id === "f" || d.id === "j" ? " bump" : ""}`;
      cap.style.width = `calc(var(--u) * ${d.w} + var(--g) * ${d.w - 1})`;
      const b = document.createElement("b");
      b.textContent = d.l;
      const f = document.createElement("i");
      f.className = "fn";
      f.textContent = FINGER[d.id] ?? "";
      cap.append(b, f);
      r.append(cap);
      map[d.id] = cap;
    }
    el.append(r);
  }
  return map;
}

/** off = not learned, on = learned, hl = where the hands rest, origin = finger starts here, new = the key to press. */
export function paintKeyboard(map: KeyMap, marks: Slide["keys"]) {
  const has = (s: string | undefined, c: string) => s !== undefined && c.length === 1 && s.includes(c);
  const nw = newIds(marks.nw?.length === 1 ? marks.nw : undefined);
  for (const [id, cap] of Object.entries(map)) {
    const c = id === "sp" ? " " : id;
    cap.dataset.st = nw.includes(id) ? "new" : marks.hlKeys?.includes(id) ? "hl" : has(marks.origin, c) ? "origin" : has(marks.hl, c) ? "hl" : has(marks.learned, c) ? "on" : "off";
    cap.classList.remove("want", "okf", "bad");
  }
}

/** The pulsing ring on the key being asked for; null clears it. */
export function wantKey(map: KeyMap, c: string | null) {
  for (const cap of Object.values(map)) cap.classList.remove("want");
  for (const id of newIds(c ?? undefined)) map[id]?.classList.add("want");
}

/** Brief success/error face on a keycap (the coach line says the same in text). */
export function flashKey(map: KeyMap, c: string, cls: "okf" | "bad", ms: number): ReturnType<typeof setTimeout> | undefined {
  const cap = map[idOf(BASE[c] ?? c)];
  if (!cap) return undefined;
  cap.classList.add(cls);
  return setTimeout(() => cap.classList.remove(cls), ms);
}

const CODE_ID: Record<string, string> = {
  Backquote: "`", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Backslash: "\\",
  Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/",
  Space: "sp", Tab: "tab", CapsLock: "caps", Enter: "en", Backspace: "bk", ShiftLeft: "ls", ShiftRight: "rs",
};

/** Drawn key id of a physical key (`KeyboardEvent.code`); undefined when the keyboard does not draw it. */
export function keyIdOfCode(code: string): string | undefined {
  const m = /^(?:Key([A-Z])|Digit(\d))$/.exec(code);
  return m ? (m[1] ?? m[2]!).toLowerCase() : CODE_ID[code];
}

/** Live press face on a keycap while the physical key is held; `held` false releases it. */
export function pressKey(map: KeyMap, id: string, held: boolean) {
  map[id]?.classList.toggle("held", held);
}

export function clearPressed(map: KeyMap) {
  for (const cap of Object.values(map)) cap.classList.remove("held");
}

/** Lit Bloq keycap on the drawn keyboards while Caps Lock is active. */
export function setCapsLight(maps: KeyMap[], on: boolean) {
  for (const m of maps) m["caps"]?.classList.toggle("caps-on", on);
}

/** The coach notice for an active Caps Lock; "" when off or when another coach line is already showing. */
export function capsNotice(caps: boolean, lines: string[]): string {
  return caps && lines.every((l) => l === "") ? "Bloq Mayús activado." : "";
}
