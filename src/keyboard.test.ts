import { describe, expect, test } from "bun:test";
import { capsNotice, keyIdOfCode, newIds } from "./keyboard";

describe("keyIdOfCode", () => {
  test("letters, digits and symbols map to the drawn key id", () => {
    for (const c of "abcdefghijklmnopqrstuvwxyz") expect(keyIdOfCode(`Key${c.toUpperCase()}`)).toBe(c);
    for (const d of "0123456789") expect(keyIdOfCode(`Digit${d}`)).toBe(d);
    const sym: Record<string, string> = {
      Backquote: "`", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Backslash: "\\",
      Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/",
    };
    for (const [code, id] of Object.entries(sym)) expect(keyIdOfCode(code)).toBe(id);
  });

  test("modifiers and whitespace keys", () => {
    expect(keyIdOfCode("Space")).toBe("sp");
    expect(keyIdOfCode("Tab")).toBe("tab");
    expect(keyIdOfCode("CapsLock")).toBe("caps");
    expect(keyIdOfCode("Enter")).toBe("en");
    expect(keyIdOfCode("Backspace")).toBe("bk");
    expect(keyIdOfCode("ShiftLeft")).toBe("ls");
    expect(keyIdOfCode("ShiftRight")).toBe("rs");
  });

  test("keys that are not drawn give undefined", () => {
    expect(keyIdOfCode("F5")).toBeUndefined();
    expect(keyIdOfCode("ControlLeft")).toBeUndefined();
  });
});

describe("capsNotice", () => {
  test("shows only with Caps Lock on and no other coach line", () => {
    expect(capsNotice(true, [])).toBe("Bloq Mayús activado.");
    expect(capsNotice(true, ["", ""])).toBe("Bloq Mayús activado.");
    expect(capsNotice(false, ["", ""])).toBe("");
    expect(capsNotice(true, ["Bien.", ""])).toBe("");
    expect(capsNotice(true, ["", "Intento 2 de 3."])).toBe("");
  });
});

describe("newIds", () => {
  test("a capital marks the letter and the opposite Shift; a lowercase key only itself", () => {
    expect(newIds("F")).toEqual(["f", "rs"]);
    expect(newIds("J")).toEqual(["j", "ls"]);
    expect(newIds("f")).toEqual(["f"]);
    expect(newIds(" ")).toEqual(["sp"]);
    expect(newIds(undefined)).toEqual([]);
  });
});
