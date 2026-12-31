// Pure settings logic: the settings.json written by `tekla settings` and read by the background app.
import { DEFAULT_PALETTE, paletteToCss, type Palette } from "./theme";

export type Settings = {
  theme: "omarchy" | "default";
  radius: number;
  block: boolean;
  /** Minutes the card stays while blocking (1-10). */
  cardMinutes: number;
  /** Postpones per exercise (0-5) or "unlimited". */
  postpones: number | "unlimited";
  /** Optional Vim course: interruptions alternate typing and Vim. */
  vim: boolean;
  /** Seconds without typing before the card may appear (3-60). */
  idleSeconds: number;
};

export const DEFAULT_SETTINGS: Settings = { theme: "omarchy", radius: 0, block: true, cardMinutes: 3, postpones: 2, vim: false, idleSeconds: 5 };
export const MAX_RADIUS = 64;

const intIn = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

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
  const { theme, radius, block, cardMinutes, postpones, vim, idleSeconds } = v as Record<string, unknown>;
  return {
    theme: theme === "omarchy" || theme === "default" ? theme : DEFAULT_SETTINGS.theme,
    radius: typeof radius === "number" && Number.isFinite(radius)
      ? Math.min(MAX_RADIUS, Math.max(0, Math.round(radius)))
      : DEFAULT_SETTINGS.radius,
    block: typeof block === "boolean" ? block : DEFAULT_SETTINGS.block,
    cardMinutes: intIn(cardMinutes, 1, 10) ? cardMinutes : DEFAULT_SETTINGS.cardMinutes,
    postpones: postpones === "unlimited" || intIn(postpones, 0, 5) ? postpones : DEFAULT_SETTINGS.postpones,
    vim: typeof vim === "boolean" ? vim : DEFAULT_SETTINGS.vim,
    idleSeconds: intIn(idleSeconds, 3, 60) ? idleSeconds : DEFAULT_SETTINGS.idleSeconds,
  };
}

export const serializeSettings = (s: Settings): string => JSON.stringify({
    theme: s.theme, radius: s.radius, block: s.block, cardMinutes: s.cardMinutes, postpones: s.postpones, vim: s.vim, idleSeconds: s.idleSeconds,
  });

/** CSS variables for the chosen Tema; `omarchy` is the cached Omarchy palette, null when not on Omarchy. */
export function paletteCss(s: Settings, omarchy: Palette | null): Record<string, string> {
  return paletteToCss(s.theme === "omarchy" && omarchy ? omarchy : DEFAULT_PALETTE);
}
