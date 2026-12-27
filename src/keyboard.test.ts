import { describe, expect, test } from "bun:test";
import { keyIdOfCode } from "./keyboard";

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
