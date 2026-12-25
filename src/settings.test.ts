import { describe, expect, test } from "bun:test";
import { DEFAULT_SETTINGS, paletteCss, parseSettings, serializeSettings } from "./settings";
import { DEFAULT_PALETTE, paletteToCss, type Palette } from "./theme";

describe("parseSettings", () => {
  test("defaults are Omarchy theme and radius 0", () => {
    expect(DEFAULT_SETTINGS).toEqual({ theme: "omarchy", radius: 0 });
  });
  test("null (no file) gives the defaults", () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
  });
  test("invalid JSON or a non-object gives the defaults", () => {
    for (const raw of ["", "{", "null", "[]", "5", '"x"']) expect(parseSettings(raw)).toEqual(DEFAULT_SETTINGS);
  });
  test("an unknown or mistyped theme falls back to the default theme only", () => {
    expect(parseSettings('{"theme":"neon","radius":12}')).toEqual({ theme: "omarchy", radius: 12 });
    expect(parseSettings('{"theme":3,"radius":12}')).toEqual({ theme: "omarchy", radius: 12 });
  });
  test("a mistyped radius falls back to 0 and keeps the theme", () => {
    for (const r of ['"12"', "null", "true", "[]", "1e999"]) {
      expect(parseSettings(`{"theme":"default","radius":${r}}`)).toEqual({ theme: "default", radius: 0 });
    }
    expect(parseSettings('{"theme":"default"}')).toEqual({ theme: "default", radius: 0 });
  });
  test("radius is clamped to integers 0-64", () => {
    const radius = (r: number) => parseSettings(`{"radius":${r}}`).radius;
    expect(radius(-5)).toBe(0);
    expect(radius(65)).toBe(64);
    expect(radius(1000)).toBe(64);
    expect(radius(64)).toBe(64);
    expect(radius(12.6)).toBe(13);
  });
  test("serialize then parse round-trips", () => {
    for (const s of [DEFAULT_SETTINGS, { theme: "default", radius: 64 }, { theme: "omarchy", radius: 7 }] as const) {
      expect(parseSettings(serializeSettings(s))).toEqual(s);
    }
  });
});

describe("paletteCss", () => {
  const omarchy: Palette = { ...DEFAULT_PALETTE, accent: "#e68e0d", surface: "#121212" };
  test("omarchy theme uses the Omarchy palette", () => {
    expect(paletteCss({ theme: "omarchy", radius: 0 }, omarchy)).toEqual(paletteToCss(omarchy));
  });
  test("default theme uses the default palette even on Omarchy", () => {
    expect(paletteCss({ theme: "default", radius: 0 }, omarchy)).toEqual(paletteToCss(DEFAULT_PALETTE));
  });
  test("omarchy theme without an Omarchy palette falls back to the default palette", () => {
    expect(paletteCss({ theme: "omarchy", radius: 0 }, null)).toEqual(paletteToCss(DEFAULT_PALETTE));
  });
});
