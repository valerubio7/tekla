import { invoke } from "@tauri-apps/api/core";
import { LESSONS, type Stage } from "../curriculum";
import { currentStage, lessonStates, progressView, type Part, type View } from "../progressView";
import { DEFAULT_SETTINGS, paletteCss, parseSettings, serializeSettings, type Settings } from "../settings";
import { parseState, progressOf } from "../state";
import { vimProgressView } from "../vim/progressView";
import type { VimProgress } from "../vim/progress";
import { paletteFromTheme, parseColorsToml, type Palette } from "../theme";

const $ = (id: string) => document.getElementById(id)!;
const log = (line: string) => invoke("log", { line: `settings: ${line}` });
const SAVED = "Guardado. Se aplica en el próximo ejercicio.";
const reduce = matchMedia("(prefers-reduced-motion: reduce)");

let settings: Settings = { ...DEFAULT_SETTINGS };
let omarchy: Palette | null = null; // null when not on Omarchy

function el(tag: string, cls = "", text?: string) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
const icon = (id: string) => {
  const t = document.createElement("template");
  t.innerHTML = `<svg class="mk" viewBox="0 0 20 20" aria-hidden="true"><use href="#${id}"/></svg>`;
  return t.content.firstElementChild!;
};

// ---- Progreso ----
const ROWS: Record<Stage, [string, number[]][]> = {
  1: [["Fila guía", [1, 2, 3, 4, 5, 16]], ["Fila de arriba", [6, 7, 8, 9, 10]], ["Fila de abajo", [11, 12, 13, 14, 15]]],
  2: [["Fluidez", [17, 18, 19]]],
  3: [["Números", [20, 21]], ["Signos", [22, 23]], ["Más signos", [24, 25]], ["Código", [26, 27]]],
};
// Lessons without keys (stage 2, 26, 27): one wide keycap says what they practise.
const NO_KEYS_CAP: Record<number, string> = { 17: "palabras", 18: "Aa", 19: "frase.", 26: "código", 27: "$ git" };
const STATE_TEXT = { done: "hecha", cur: "lección actual", pend: "pendiente" };
type States = ReturnType<typeof lessonStates>;

function renderMap(states: States, stage: Stage) {
  const first = ROWS[stage][0]![1][0]!;
  $("map").className = "map" + (stage === 3 ? " s3" : "");
  $("map").replaceChildren(...ROWS[stage].map(([title, ids]) => {
    const row = el("div", "mrow"), ol = el("ol");
    for (const n of ids) {
      const s = states[n - first]!, li = el("li", "ls"), caps = el("span", "keys"), num = el("span", "n");
      li.dataset.st = s;
      if (s === "cur") li.setAttribute("aria-current", "step");
      caps.setAttribute("aria-hidden", "true");
      const keys = LESSONS[n - 1]!.keys.map(({ key }) => key);
      const chars = keys.length ? keys : [NO_KEYS_CAP[n]!];
      for (const c of chars) caps.append(el("span", "lk" + (c === " " ? " sp" : c.length > 1 ? " w" : ""), c === " " ? undefined : c));
      num.setAttribute("aria-hidden", "true");
      if (s === "done") num.append(icon("ok"));
      if (s === "cur") num.append(icon("now"));
      num.append(el("span", "", String(n)));
      const said = chars.map((c) => (c === " " ? "espacio" : c)).join(" ");
      li.append(caps, num, el("span", "sr", `Lección ${n} (${said}): ${STATE_TEXT[s]}`));
      ol.append(li);
    }
    row.append(el("h2", "", title), ol);
    return row;
  }));
}

let typing: ReturnType<typeof setInterval> | undefined;
// The sentence is typed one letter at a time (34 ms) with a blinking caret; instant under reduced motion.
function typeIn(box: HTMLElement, parts: Part[]) {
  clearInterval(typing);
  const vis = el("span"), caret = el("span", "cr"), chars: HTMLElement[] = [];
  vis.setAttribute("aria-hidden", "true");
  caret.setAttribute("aria-hidden", "true");
  for (const part of parts) {
    const host = part.bold ? el("b") : vis;
    if (part.bold) vis.append(host);
    for (const c of part.text) { const x = el("span", "ch", c); chars.push(x); host.append(x); }
  }
  box.replaceChildren(el("span", "sr", parts.map((p) => p.text).join("")), vis);
  const put = (n: number) => (n < chars.length ? chars[n]!.before(caret) : vis.append(caret));
  if (reduce.matches) { chars.forEach((x) => (x.className = "ch on")); put(chars.length); return; }
  let n = 0;
  put(0);
  typing = setInterval(() => {
    if (n >= chars.length) { clearInterval(typing); caret.className = "cr blink"; return; }
    chars[n++]!.className = "ch on";
    put(n);
  }, 34);
}

function renderProgress(v: View, states: States, stage: Stage) {
  $("stage").textContent = v.stage;
  renderMap(states, stage);
  typeIn($("sentence"), v.sentence);
  $("conds").replaceChildren(...v.conds.map((c) => {
    const w = el("div", "cond"), vs = el("div", "vs");
    for (const it of c.items) {
      const r = el("div", "v" + (it.ok ? "" : " no")), t = el("span", "", it.text);
      t.append(el("span", "sr", it.ok ? " (cumplida)" : " (falta)"));
      r.append(icon(it.ok ? "ok" : "ring"), t);
      vs.append(r);
    }
    w.append(el("div", "l", c.label), el("span", "dots"), vs);
    return w;
  }));
}

// Compact "Curso de Vim" block under the typing view; hidden (and empty) when the setting is off.
let vimState: VimProgress | undefined;
function renderVim() {
  $("vimb").hidden = !settings.vim;
  if (!settings.vim) return;
  const v = vimProgressView(vimState);
  $("vstage").textContent = v.stage;
  $("vsent").textContent = v.sentence;
  $("vmap").replaceChildren(...v.lessons.map((l) => {
    const li = el("li", "ls"), caps = el("span", "keys"), num = el("span", "n");
    li.dataset.st = l.state;
    if (l.state === "cur") li.setAttribute("aria-current", "step");
    caps.setAttribute("aria-hidden", "true");
    for (const c of l.keys) caps.append(el("span", "lk" + (c.length > 1 ? " w" : ""), c));
    num.setAttribute("aria-hidden", "true");
    if (l.state === "done") num.append(icon("ok"));
    if (l.state === "cur") num.append(icon("now"));
    num.append(el("span", "", `V${l.id}`));
    li.append(caps, num, el("span", "sr", `Lección Vim ${l.id} (${l.keys.join(" ")}): ${STATE_TEXT[l.state]}`));
    return li;
  }));
}

async function loadProgress() {
  // Unreadable or missing state: the lesson-1 default view, never an error dump.
  const raw = await invoke<string | null>("load_state").catch((e) => { log(`load_state failed, showing lesson 1: ${e}`); return null; });
  const state = parseState(raw, Date.now()).state;
  const p = progressOf(state);
  vimState = state.vim;
  renderVim();
  renderProgress(progressView(p), lessonStates(p), currentStage(p));
}

// ---- Configuración / Apariencia ----
const UNLIMITED = 6; // stepper position of "Sin límite"
const radio = (name: string, v: string) => document.querySelector<HTMLInputElement>(`input[name=${name}][value=${v}]`)!;
const range = (id: string, v: number, min: number, max: number) => {
  const r = $(id) as HTMLInputElement;
  r.value = String(v);
  r.style.setProperty("--p", `${((v - min) / (max - min)) * 100}%`);
};

function apply() {
  for (const [name, value] of Object.entries(paletteCss(settings, omarchy))) document.documentElement.style.setProperty(name, value);
  document.documentElement.style.setProperty("--r", `${settings.radius}px`);
  range("radio", settings.radius, 0, 64);
  $("rout").textContent = `${settings.radius} px`;
  radio("tema", settings.theme === "omarchy" && omarchy ? "omarchy" : "default").checked = true;

  const no = !settings.block, pp = settings.postpones === "unlimited" ? UNLIMITED : settings.postpones;
  radio("blq", no ? "no" : "si").checked = true;
  $("nblq").textContent = no
    ? "La tarjeta aparece igual; hacé clic afuera para quitarla (cuenta como posponer)."
    : "La tarjeta toma el teclado y desenfoca el escritorio hasta que termines.";
  radio("vim", settings.vim ? "si" : "no").checked = true;
  renderVim();
  $("nvim").textContent = settings.vim ? "Las interrupciones alternan tipeo y Vim." : "Solo ejercicios de tipeo.";
  $("tmw").hidden = no;
  $("nolim").hidden = !no;
  $("ntm").hidden = no;
  range("tiempo", settings.cardMinutes, 1, 10);
  $("tout").textContent = `${settings.cardMinutes} min`;
  range("inactividad", settings.idleSeconds, 3, 60);
  $("iout").textContent = `${settings.idleSeconds} s`;
  $("pout").textContent = pp === UNLIMITED ? "Sin límite" : String(pp);
  ($("pm") as HTMLButtonElement).disabled = pp === 0;
  ($("pp") as HTMLButtonElement).disabled = pp === UNLIMITED;
  $("npp").textContent = pp === 0 ? "Sin botón Posponer: el ejercicio es obligatorio." : "Cada vez vuelve a los 15 minutos.";
}

const setStatus = (t: string) => { $("st").textContent = $("st2").textContent = t; };
let timer: ReturnType<typeof setTimeout> | undefined;
function save() {
  apply();
  setStatus("Guardando…");
  clearTimeout(timer);
  timer = setTimeout(async () => {
    try {
      await invoke("save_settings", { json: serializeSettings(settings) });
      setStatus(SAVED);
    } catch (e) {
      setStatus("No se pudo guardar.");
      log(`save_settings failed: ${e}`);
    }
  }, 250);
}
const change = (patch: Partial<Settings>) => { settings = { ...settings, ...patch }; save(); };
const step = (d: number) => {
  const cur = settings.postpones === "unlimited" ? UNLIMITED : settings.postpones;
  const n = Math.min(UNLIMITED, Math.max(0, cur + d));
  change({ postpones: n === UNLIMITED ? "unlimited" : n });
};

document.querySelectorAll<HTMLInputElement>("input[name=blq]").forEach((r) => r.addEventListener("change", () => change({ block: r.value === "si" })));
document.querySelectorAll<HTMLInputElement>("input[name=vim]").forEach((r) => r.addEventListener("change", () => change({ vim: r.value === "si" })));
$("tiempo").addEventListener("input", (e) => change({ cardMinutes: Number((e.target as HTMLInputElement).value) }));
$("inactividad").addEventListener("input", (e) => change({ idleSeconds: Number((e.target as HTMLInputElement).value) }));
$("pm").addEventListener("click", () => step(-1));
$("pp").addEventListener("click", () => step(1));
$("reset2").addEventListener("click", () => change({ block: DEFAULT_SETTINGS.block, cardMinutes: DEFAULT_SETTINGS.cardMinutes, postpones: DEFAULT_SETTINGS.postpones, vim: DEFAULT_SETTINGS.vim, idleSeconds: DEFAULT_SETTINGS.idleSeconds }));
$("radio").addEventListener("input", (e) => change({ radius: Number((e.target as HTMLInputElement).value) }));
document.querySelectorAll<HTMLInputElement>("input[name=tema]").forEach((r) => r.addEventListener("change", () => change({ theme: r.value as Settings["theme"] })));
$("reset").addEventListener("click", () => change({ radius: DEFAULT_SETTINGS.radius, theme: DEFAULT_SETTINGS.theme }));

// ---- Tabs: arrows, Home, End ----
const tabs = [...document.querySelectorAll<HTMLElement>("[role=tab]")];
function select(t: HTMLElement, focus = false) {
  for (const x of tabs) {
    const on = x === t;
    x.setAttribute("aria-selected", String(on));
    x.tabIndex = on ? 0 : -1;
    $(x.getAttribute("aria-controls")!).hidden = !on;
  }
  if (focus) t.focus();
}
tabs.forEach((t, i) => {
  t.addEventListener("click", () => select(t));
  t.addEventListener("keydown", (e) => {
    const n = e.code === "ArrowRight" || e.code === "ArrowDown" ? (i + 1) % tabs.length
      : e.code === "ArrowLeft" || e.code === "ArrowUp" ? (i + tabs.length - 1) % tabs.length
      : e.code === "Home" ? 0 : e.code === "End" ? tabs.length - 1 : -1;
    if (n >= 0) { e.preventDefault(); select(tabs[n]!, true); }
  });
});

async function init() {
  setStatus("");
  select(tabs[0]!);
  const [toml, name, raw] = await Promise.all([
    invoke<string | null>("theme_colors").catch((e) => { log(`theme_colors failed: ${e}`); return null; }),
    invoke<string | null>("theme_name").catch(() => null),
    invoke<string | null>("load_settings").catch((e) => { log(`load_settings failed, using defaults: ${e}`); return null; }),
  ]);
  if (toml !== null) omarchy = paletteFromTheme(parseColorsToml(toml));
  radio("tema", "omarchy").disabled = omarchy === null;
  $("oname").textContent = omarchy === null ? "no disponible" : (name ?? "");
  settings = parseSettings(raw);
  apply();
  await loadProgress();
}
init();
