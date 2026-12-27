import { describe, expect, test } from "bun:test";
import { DEFAULT_SETTINGS, paletteCss, parseSettings, serializeSettings } from "./settings";
import { DEFAULT_PALETTE, paletteToCss, type Palette } from "./theme";

describe("parseSettings", () => {
  test("defaults are Omarchy theme, radius 0, block, 3 min, 2 postpones", () => {
    expect(DEFAULT_SETTINGS).toEqual({ theme: "omarchy", radius: 0, block: true, cardMinutes: 3, postpones: 2, language: "both" });
  });
  test("language: en | es | both, anything else or missing falls back to both", () => {
    for (const l of ["en", "es", "both"] as const) expect(parseSettings(`{"language":"${l}"}`).language).toBe(l);
    for (const v of ['"fr"', "3", "null", "true", '"EN"']) expect(parseSettings(`{"language":${v},"radius":5}`)).toEqual({ ...DEFAULT_SETTINGS, radius: 5 });
    expect(parseSettings('{"theme":"default","radius":9}').language).toBe("both");
  });
  test("serialize writes the language", () => {
    expect(JSON.parse(serializeSettings({ ...DEFAULT_SETTINGS, language: "es" })).language).toBe("es");
  });
  test("null (no file) gives the defaults", () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
  });
  test("invalid JSON or a non-object gives the defaults", () => {
    for (const raw of ["", "{", "null", "[]", "5", '"x"']) expect(parseSettings(raw)).toEqual(DEFAULT_SETTINGS);
  });
  test("an unknown or mistyped theme falls back to the default theme only", () => {
    expect(parseSettings('{"theme":"neon","radius":12}')).toEqual({ ...DEFAULT_SETTINGS, radius: 12 });
    expect(parseSettings('{"theme":3,"radius":12}')).toEqual({ ...DEFAULT_SETTINGS, radius: 12 });
  });
  test("a mistyped radius falls back to 0 and keeps the theme", () => {
    for (const r of ['"12"', "null", "true", "[]", "1e999"]) {
      expect(parseSettings(`{"theme":"default","radius":${r}}`)).toEqual({ ...DEFAULT_SETTINGS, theme: "default" });
    }
    expect(parseSettings('{"theme":"default"}')).toEqual({ ...DEFAULT_SETTINGS, theme: "default" });
  });
  test("radius is clamped to integers 0-64", () => {
    const radius = (r: number) => parseSettings(`{"radius":${r}}`).radius;
    expect(radius(-5)).toBe(0);
    expect(radius(65)).toBe(64);
    expect(radius(1000)).toBe(64);
    expect(radius(64)).toBe(64);
    expect(radius(12.6)).toBe(13);
  });
  test("an old file with only theme and radius loads with the new defaults", () => {
    expect(parseSettings('{"theme":"default","radius":9}')).toEqual({ ...DEFAULT_SETTINGS, theme: "default", radius: 9 });
  });
  test("block: only booleans are accepted", () => {
    expect(parseSettings('{"block":false}').block).toBe(false);
    expect(parseSettings('{"block":true}').block).toBe(true);
    for (const b of ['"false"', "0", "null", "[]"]) expect(parseSettings(`{"block":${b}}`).block).toBe(true);
  });
  test("cardMinutes: integers 1-10, anything else falls back to 3", () => {
    const m = (v: string) => parseSettings(`{"cardMinutes":${v}}`).cardMinutes;
    expect([m("1"), m("10"), m("5")]).toEqual([1, 10, 5]);
    for (const v of ["0", "11", "-1", "2.5", '"5"', "null", "true", "1e999"]) expect(m(v)).toBe(3);
  });
  test("postpones: integers 0-5 or \"unlimited\", anything else falls back to 2", () => {
    const p = (v: string) => parseSettings(`{"postpones":${v}}`).postpones;
    expect([p("0"), p("5"), p("3"), p('"unlimited"')]).toEqual([0, 5, 3, "unlimited"]);
    for (const v of ["-1", "6", "1.5", '"3"', '"Unlimited"', "null", "true", "1e999"]) expect(p(v)).toBe(2);
  });
  test("a bad field does not affect the others", () => {
    expect(parseSettings('{"block":false,"cardMinutes":99,"postpones":"unlimited","radius":4}')).toEqual({
      theme: "omarchy", radius: 4, block: false, cardMinutes: 3, postpones: "unlimited", language: "both",
    });
  });
  test("serialize writes every field", () => {
    expect(JSON.parse(serializeSettings(DEFAULT_SETTINGS))).toEqual(DEFAULT_SETTINGS);
  });
  test("serialize then parse round-trips", () => {
    for (const s of [
      DEFAULT_SETTINGS,
      { ...DEFAULT_SETTINGS, theme: "default", radius: 64 },
      { theme: "omarchy", radius: 7, block: false, cardMinutes: 10, postpones: "unlimited", language: "es" },
      { ...DEFAULT_SETTINGS, language: "en" },
      { ...DEFAULT_SETTINGS, cardMinutes: 1, postpones: 0 },
    ] as const) {
      expect(parseSettings(serializeSettings(s))).toEqual(s);
    }
  });
});

describe("paletteCss", () => {
  const omarchy: Palette = { ...DEFAULT_PALETTE, accent: "#e68e0d", surface: "#121212" };
  test("omarchy theme uses the Omarchy palette", () => {
    expect(paletteCss(DEFAULT_SETTINGS, omarchy)).toEqual(paletteToCss(omarchy));
  });
  test("default theme uses the default palette even on Omarchy", () => {
    expect(paletteCss({ ...DEFAULT_SETTINGS, theme: "default" }, omarchy)).toEqual(paletteToCss(DEFAULT_PALETTE));
  });
  test("omarchy theme without an Omarchy palette falls back to the default palette", () => {
    expect(paletteCss(DEFAULT_SETTINGS, null)).toEqual(paletteToCss(DEFAULT_PALETTE));
  });
});
