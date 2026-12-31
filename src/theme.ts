// Pure theme logic: parse an Omarchy colors.toml, map it to tekla's roles and make the roles readable.

export interface Palette {
  surface: string; border: string; typed: string; pending: string; cursor: string;
  error: string; success: string; coach: string; secondary: string; accent: string;
}

// design/system.md, "Colores".
export const DEFAULT_PALETTE: Palette = {
  surface: "#161616", border: "#4a4a4a", typed: "#f0f0f0", pending: "#6d6d6d", cursor: "#a8bf8f",
  error: "#ff6370", success: "#a8bf8f", coach: "#d4d4d4", secondary: "#a8a8a8", accent: "#a8bf8f",
};

// Minimum WCAG contrast against the card background on any desktop (surface and border are not text).
export const MIN_CONTRAST: Record<string, number> = {
  typed: 4.5, coach: 4.5, secondary: 4.5, accent: 3, cursor: 3, success: 3, error: 3, pending: 2.7,
};

// Role -> colors.toml key (L3).
const SOURCE: Record<keyof Palette, string> = {
  surface: "background", border: "muted", typed: "foreground", pending: "dark_foreground",
  coach: "light_foreground", secondary: "muted", accent: "accent", cursor: "accent", success: "accent", error: "red",
};

const CSS_NAME: Record<keyof Palette, string> = {
  surface: "--surface", border: "--border", typed: "--text-typed", pending: "--text-pending", cursor: "--cursor",
  error: "--error", success: "--success", coach: "--coach", secondary: "--secondary", accent: "--accent",
};

type RGB = [number, number, number];

/** Untrusted input: only `key = "#rgb|#rrggbb"` and `mode = "dark|light"` lines count; the rest is ignored. */
export function parseColorsToml(text: string): Record<string, string> {
  const out = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*"([^"]*)"\s*(?:#.*)?$/.exec(line);
    if (!m || m[1] === "__proto__") continue;
    const [, key, value] = m;
    if (key === "mode") {
      if (value === "dark" || value === "light") out.set(key, value);
    } else if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value!)) {
      const h = value!.slice(1).toLowerCase();
      out.set(key!, "#" + (h.length === 3 ? [...h].map((c) => c + c).join("") : h));
    }
  }
  return Object.fromEntries(out);
}

const toRgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
const toHex = (c: RGB) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as RGB;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

function isReddish(hex: string): boolean {
  const [r, g, b] = toRgb(hex).map((v) => v / 255) as RGB;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  if (d === 0) return false;
  const sat = d / (1 - Math.abs(2 * l - 1));
  let hue = max === r ? ((g - b) / d) * 60 : max === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60;
  hue = (hue + 360) % 360;
  return sat >= 0.3 && (hue >= 330 || hue <= 20);
}

const mix = (a: string, b: string, t: number): string => {
  const [x, y] = [toRgb(a), toRgb(b)];
  return toHex(x.map((v, i) => v + (y[i]! - v) * t) as RGB);
};

// Card opacity (src/card.css --card-opacity). The desktop shows through the rest, so the real background
// depends on it; the extremes (black, white) bound every desktop.
export const CARD_OPACITY = 0.92;

/** The card background over a black and over a white desktop: the two worst cases. */
export const cardBackgrounds = (bg: string): string[] =>
  ["#000000", "#ffffff"].map((desktop) => mix(bg, desktop, 1 - CARD_OPACITY));

const worst = (color: string, bgs: string[]) => Math.min(...bgs.map((b) => contrast(color, b)));

/** Move `color` toward `target` in 5% steps until it meets `min` against every `bgs`; null if it never does. */
function approach(color: string, target: string, bgs: string[], min: number): string | null {
  for (let i = 1; i <= 20; i++) {
    const c = mix(color, target, i / 20);
    if (worst(c, bgs) >= min) return c;
  }
  return null;
}

function correct(color: string, fg: string, bgs: string[], min: number): string {
  if (worst(color, bgs) >= min) return color;
  const extreme = worst("#ffffff", bgs) >= worst("#000000", bgs) ? "#ffffff" : "#000000";
  return approach(color, fg, bgs, min) ?? approach(color, extreme, bgs, min) ?? extreme;
}

export function paletteFromTheme(colors: Record<string, string>): Palette {
  const bg = colors.background ?? DEFAULT_PALETTE.surface;
  const fg = colors.foreground ?? DEFAULT_PALETTE.typed;
  const bgs = cardBackgrounds(bg);
  const p = { ...DEFAULT_PALETTE };
  for (const role of Object.keys(SOURCE) as (keyof Palette)[]) {
    const v = colors[SOURCE[role]];
    if (v && !(role === "error" && !isReddish(v))) p[role] = v;
    const min = MIN_CONTRAST[role];
    if (min) p[role] = correct(p[role], fg, bgs, min);
  }
  p.surface = bg;
  return p;
}

export function paletteToCss(p: Palette): Record<string, string> {
  return Object.fromEntries((Object.keys(CSS_NAME) as (keyof Palette)[]).map((r) => [CSS_NAME[r], p[r]]));
}
