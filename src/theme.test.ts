import { describe, expect, test } from "bun:test";
import {
  cardBackgrounds, contrast, DEFAULT_PALETTE, MIN_CONTRAST, paletteFromTheme, paletteToCss, parseColorsToml, type Palette,
} from "./theme";

// Copied from /usr/share/omarchy/themes/<name>/colors.toml (only the keys tekla reads).
const THEMES: Record<string, string> = {
  "matte-black": `mode = "dark"
accent = "#e68e0d"
muted = "#333333"
background = "#121212"
foreground = "#bebebe"
dark_foreground = "#555555"
light_foreground = "#8a8a8d"
red = "#D35F5F"
`,
  vantablack: `mode = "dark"
accent = "#8d8d8d"
muted = "#7a7a7a"
background = "#000000"
foreground = "#ffffff"
dark_foreground = "#505050"
light_foreground = "#ececec"
red = "#a4a4a4"
`,
  "catppuccin-latte": `mode = "light"
accent = "#1e66f5"
muted = "#acb0be"
background = "#eff1f5"
foreground = "#4c4f69"
dark_foreground = "#9ca0b0"
light_foreground = "#5c5f77"
red = "#d20f39"
`,
  gruvbox: `mode = "dark"
accent = "#7daea3"
muted = "#665c54"
background = "#282828"
foreground = "#d4be98"
dark_foreground = "#7c6f64"
light_foreground = "#bdae93"
red = "#ea6962"
`,
  "rose-pine": `mode = "light"
accent = "#56949f"
muted = "#cecacd"
background = "#faf4ed"
foreground = "#575279"
dark_foreground = "#9893a5"
light_foreground = "#6e6a86"
red = "#b4637a"
`,
  white: `mode = "light"
accent = "#6e6e6e"
muted = "#808080"
background = "#ffffff"
foreground = "#000000"
dark_foreground = "#c0c0c0"
light_foreground = "#000000"
red = "#2a2a2a"
`,
  nord: `mode = "dark"
accent = "#81a1c1"
muted = "#4c566a"
background = "#2e3440"
foreground = "#d8dee9"
dark_foreground = "#667080"
light_foreground = "#adb5c4"
red = "#bf616a"
`,
};

const ROLES = Object.keys(MIN_CONTRAST) as (keyof Palette)[];

describe("parseColorsToml", () => {
  test("reads colors, normalizes to lowercase #rrggbb and exposes mode", () => {
    const c = parseColorsToml(`# comment\nmode = "dark"\n\naccent = "#E68E0D"  # trailing\nshort = "#abc"\n`);
    expect(c).toEqual({ mode: "dark", accent: "#e68e0d", short: "#aabbcc" });
  });
  test("ignores invalid lines and values", () => {
    const c = parseColorsToml(
      `a = "red"\nb = "#12345"\nc = #ffffff\nd = "#gggggg"\nmode = "sepia"\n__proto__ = "#ffffff"\nok = "#000000"\njunk\n`,
    );
    expect(c).toEqual({ ok: "#000000" });
    expect(({} as Record<string, unknown>).accent).toBeUndefined();
  });
});

describe("paletteFromTheme", () => {
  const full = {
    background: "#000000", muted: "#111111", foreground: "#ffffff", dark_foreground: "#777777",
    light_foreground: "#eeeeee", accent: "#00ff00", red: "#ff0000",
  };
  test("maps each role (L3)", () => {
    const p = paletteFromTheme(full);
    expect(p.surface).toBe("#000000");
    expect(p.typed).toBe("#ffffff");
    expect(p.pending).toBe("#777777");
    expect(p.coach).toBe("#eeeeee");
    expect(p.accent).toBe("#00ff00");
    expect(p.cursor).toBe("#00ff00");
    expect(p.success).toBe("#00ff00");
    expect(p.error).toBe("#ff0000");
    // muted is too dark for border/secondary: secondary is corrected, border is not a text role
    expect(p.border).toBe("#111111");
    expect(contrast(p.secondary, "#000000")).toBeGreaterThanOrEqual(4.5);
  });
  test("a missing key falls back to the default role", () => {
    const { accent: _a, ...rest } = full;
    expect(paletteFromTheme(rest).accent).toBe(DEFAULT_PALETTE.accent);
    expect(paletteFromTheme({}).border).toBe(DEFAULT_PALETTE.border);
  });
  test("a non-reddish red falls back to the default error", () => {
    expect(paletteFromTheme({ ...full, red: "#a4a4a4" }).error).toBe(DEFAULT_PALETTE.error);
    expect(paletteFromTheme({ ...full, red: "#00ff00" }).error).toBe(DEFAULT_PALETTE.error);
  });
  test("a low-contrast pending is corrected to >= 2.7 and still meets it", () => {
    const p = paletteFromTheme({ ...full, background: "#121212", dark_foreground: "#555555", foreground: "#bebebe" });
    expect(contrast("#555555", "#121212")).toBeLessThan(2.7);
    expect(contrast(p.pending, "#121212")).toBeGreaterThanOrEqual(2.7);
  });
  test("moves toward white/black when the foreground itself is not enough", () => {
    const p = paletteFromTheme({ ...full, background: "#808080", foreground: "#888888" });
    expect(contrast(p.typed, "#808080")).toBeGreaterThanOrEqual(4.5);
  });
  test("a role that already meets its minimum is left untouched", () => {
    expect(paletteFromTheme(full).typed).toBe("#ffffff");
  });
});

describe("real themes", () => {
  for (const [name, toml] of Object.entries(THEMES)) {
    test(`${name}: every role meets its minimum against the background`, () => {
      const colors = parseColorsToml(toml);
      const p = paletteFromTheme(colors);
      for (const r of ROLES) expect(contrast(p[r], colors.background!)).toBeGreaterThanOrEqual(MIN_CONTRAST[r]!);
    });
    test(`${name}: every role meets its minimum on the card over a black and a white desktop`, () => {
      const p = paletteFromTheme(parseColorsToml(toml));
      for (const bg of cardBackgrounds(p.surface))
        for (const r of ROLES) expect(contrast(p[r], bg)).toBeGreaterThanOrEqual(MIN_CONTRAST[r]!);
    });
  }
  test("default palette meets every minimum on the card over a black and a white desktop", () => {
    for (const bg of cardBackgrounds(DEFAULT_PALETTE.surface))
      for (const r of ROLES) expect(contrast(DEFAULT_PALETTE[r], bg)).toBeGreaterThanOrEqual(MIN_CONTRAST[r]!);
  });
  test("vantablack error is the default red", () => {
    expect(paletteFromTheme(parseColorsToml(THEMES.vantablack!)).error).toBe(DEFAULT_PALETTE.error);
  });
});

describe("DEFAULT_PALETTE / paletteToCss", () => {
  test("default roles are the design/system.md values", () => {
    expect(DEFAULT_PALETTE).toEqual({
      surface: "#161616", border: "#4a4a4a", typed: "#f0f0f0", pending: "#6d6d6d", cursor: "#a8bf8f",
      error: "#ff6370", success: "#a8bf8f", coach: "#d4d4d4", secondary: "#a8a8a8", accent: "#a8bf8f",
    });
  });
  test("maps roles to CSS custom properties", () => {
    expect(paletteToCss(DEFAULT_PALETTE)).toEqual({
      "--surface": "#161616", "--border": "#4a4a4a", "--text-typed": "#f0f0f0", "--text-pending": "#6d6d6d",
      "--cursor": "#a8bf8f", "--error": "#ff6370", "--success": "#a8bf8f", "--coach": "#d4d4d4",
      "--secondary": "#a8a8a8", "--accent": "#a8bf8f",
    });
  });
});
