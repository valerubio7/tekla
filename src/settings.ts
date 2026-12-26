// Pure settings logic: the settings.json written by `tekla settings` and read by the background app.
import { DEFAULT_PALETTE, paletteToCss, type Palette } from "./theme";

export type Settings = { theme: "omarchy" | "default"; radius: number };

export const DEFAULT_SETTINGS: Settings = { theme: "omarchy", radius: 0 };
export const MAX_RADIUS = 64;

/** Untrusted input (a file the user may edit): every field falls back to its default on its own. */
export function parseSettings(raw: string | null): Settings {
  if (raw === null) return { ...DEFAULT_SETTINGS };
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
  if (typeof v !== "object" || v === null || Array.isArray(v)) return { ...DEFAULT_SETTINGS };
  const { theme, radius } = v as Record<string, unknown>;
  return {
    theme: theme === "omarchy" || theme === "default" ? theme : DEFAULT_SETTINGS.theme,
    radius: typeof radius === "number" && Number.isFinite(radius)
      ? Math.min(MAX_RADIUS, Math.max(0, Math.round(radius)))
      : DEFAULT_SETTINGS.radius,
  };
}

export const serializeSettings = (s: Settings): string => JSON.stringify({ theme: s.theme, radius: s.radius });

/** CSS variables for the chosen Tema; `omarchy` is the cached Omarchy palette, null when not on Omarchy. */
export function paletteCss(s: Settings, omarchy: Palette | null): Record<string, string> {
  return paletteToCss(s.theme === "omarchy" && omarchy ? omarchy : DEFAULT_PALETTE);
}
