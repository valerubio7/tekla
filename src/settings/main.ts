import { invoke } from "@tauri-apps/api/core";
import { mountCard } from "../card";
import { DEFAULT_SETTINGS, paletteCss, parseSettings, serializeSettings, type Settings } from "../settings";
import { paletteFromTheme, parseColorsToml, type Palette } from "../theme";

const $ = (id: string) => document.getElementById(id)!;
const log = (line: string) => invoke("log", { line: `settings: ${line}` });
const SAVED = "Guardado. Se aplica en el próximo ejercicio.";

const card = $("card");
mountCard(card);
// Preview: the typing state of the exercise card, caret on the 11th character.
const TEXT = "El niño comió una manzana.", POS = 10;
$("text").replaceChildren(...Array.from(TEXT).map((c, i) => {
  const el = document.createElement("span");
  el.className = i < POS ? "t" : i === POS ? "c" : "p";
  el.textContent = c;
  return el;
}));
$("postpone").textContent = "Posponer (quedan 2)";

let settings: Settings = { ...DEFAULT_SETTINGS };
let omarchy: Palette | null = null; // null when not on Omarchy

const radio = (v: string) => document.querySelector<HTMLInputElement>(`input[name=tema][value=${v}]`)!;

// The card is scaled to fit the preview band; its width changes with the radius, so this runs on every change.
function fit() {
  const box = $("pv");
  const w = card.offsetWidth, h = card.offsetHeight;
  const k = Math.min(1, (box.clientWidth - 48) / w, (box.clientHeight - 56) / h);
  card.style.transform = `scale(${k})`;
  $("fit").style.width = `${w * k}px`;
  $("fit").style.height = `${h * k}px`;
  $("scale").textContent = `Vista al ${Math.round(k * 100)} %`;
}

// Window and card both follow the chosen Tema; the Omarchy option is unavailable without a palette.
function apply() {
  for (const [name, value] of Object.entries(paletteCss(settings, omarchy))) document.documentElement.style.setProperty(name, value);
  card.style.setProperty("--card-radius", `${settings.radius}px`);
  ($("radius") as HTMLInputElement).value = String(settings.radius);
  $("rout").textContent = `${settings.radius} px`;
  radio(settings.theme === "omarchy" && omarchy ? "omarchy" : "default").checked = true;
  fit();
}

let timer: ReturnType<typeof setTimeout> | undefined;
function save() {
  apply();
  $("status").textContent = "Guardando…";
  clearTimeout(timer);
  timer = setTimeout(async () => {
    try {
      await invoke("save_settings", { json: serializeSettings(settings) });
      $("status").textContent = $("srs").textContent = SAVED;
    } catch (e) {
      $("status").textContent = $("srs").textContent = "No se pudo guardar.";
      log(`save_settings failed: ${e}`);
    }
  }, 250);
}

$("radius").addEventListener("input", (e) => { settings = { ...settings, radius: Number((e.target as HTMLInputElement).value) }; save(); });
document.querySelectorAll<HTMLInputElement>("input[name=tema]").forEach((r) =>
  r.addEventListener("change", () => { settings = { ...settings, theme: r.value as Settings["theme"] }; save(); }));
$("reset").addEventListener("click", () => { settings = { ...DEFAULT_SETTINGS }; save(); });
new ResizeObserver(fit).observe($("pv"));

async function init() {
  const [toml, name, raw] = await Promise.all([
    invoke<string | null>("theme_colors").catch((e) => { log(`theme_colors failed: ${e}`); return null; }),
    invoke<string | null>("theme_name").catch(() => null),
    invoke<string | null>("load_settings").catch((e) => { log(`load_settings failed, using defaults: ${e}`); return null; }),
  ]);
  if (toml !== null) omarchy = paletteFromTheme(parseColorsToml(toml));
  radio("omarchy").disabled = omarchy === null;
  $("oname").textContent = omarchy === null ? "No disponible" : (name ?? "");
  settings = parseSettings(raw);
  apply();
  document.fonts.ready.then(fit); // the card's width depends on the typewriter font
}
init();
