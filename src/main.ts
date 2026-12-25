import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { mountCard } from "./card";
import { coach } from "./engine/coach";
import { MAX_ATTEMPTS, startSession, type SessionState } from "./engine/session";
import { createScheduler } from "./scheduler";
import { parseState, serializeState, type State } from "./state";
import { pickText } from "./texts";
import { paletteCss, parseSettings, serializeSettings } from "./settings";
import { paletteFromTheme, paletteToCss, parseColorsToml, type Palette } from "./theme";

const $ = (id: string) => document.getElementById(id)!;
mountCard($("card")); // before any element of the card is looked up
const input = $("input") as HTMLTextAreaElement;
let hasCompose = false; // set from keyboard_info at startup
let session = startSession(pickText(hasCompose));

// Lifecycle log to stderr. Never log typed characters: tekla does not record what you type.
const dev = (line: string) => invoke("log", { line: `${new Date().toISOString().slice(11, 23)} ${line}` });

const span = (cls: string, s: string) => {
  const el = document.createElement("span");
  el.className = cls;
  el.textContent = s;
  return el;
};

const stage = $("stage");
const card = $("card");
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const VISIBLE_LIMIT_S = 180; // matches the Rust safety net
let errorTimer: ReturnType<typeof setTimeout> | undefined;
let solidTimer: ReturnType<typeof setTimeout> | undefined;
let flashError = false;
let ended = false; // coach line of the final attempt is on screen; ignore further input
let coachResult: "passed" | "failed" | null = null; // set while the coach line shows a finished attempt
let revealed = Infinity; // exercise chars typed in so far; below the text length the input is ignored
let revealTimer: ReturnType<typeof setInterval> | undefined;
let revealWait: ReturnType<typeof setTimeout> | undefined;
let coachTimer: ReturnType<typeof setInterval> | undefined;
let coachKey = "";
let shownAt = 0;

function render(st: SessionState) {
  const chars = Array.from(st.text);
  const typingIn = revealed < chars.length;
  $("text").replaceChildren(
    ...chars.map((c, i) => {
      const cls = i < st.cursor ? "t" : i === st.cursor && !typingIn ? (flashError ? "c err" : "c") : "p";
      return span(i >= revealed ? `${cls} h` : cls, c);
    }),
  );
  card.classList.toggle("is-error", flashError);
  card.classList.toggle("is-failed", coachResult === "failed");
  card.classList.toggle("is-passed", coachResult === "passed");
  const mk = $("mk");
  mk.classList.toggle("off", coachResult === null);
  $("mku").setAttribute("href", coachResult === "passed" ? "#ok" : "#no");
}

// The exercise text types itself in when the card enters: 450 ms pause, 30 ms steps, ~2 s in total.
function typeIn() {
  clearInterval(revealTimer);
  clearTimeout(revealWait);
  const len = Array.from(session.state.text).length;
  if (reduce.matches) {
    revealed = Infinity;
    render(session.state);
    return;
  }
  revealed = 0;
  render(session.state);
  const step = Math.ceil(len / 70);
  revealWait = setTimeout(() => {
    revealTimer = setInterval(() => {
      revealed += step;
      if (revealed >= len) {
        revealed = Infinity;
        clearInterval(revealTimer);
      }
      render(session.state);
    }, 30);
  }, 450);
}

// The coach reply is typed out letter by letter (34 ms; instant with reduced motion). Unchanged lines do not retype.
function setCoach(a: string, b: string) {
  const key = `${a}\n${b}`;
  if (key === coachKey) return;
  coachKey = key;
  clearInterval(coachTimer);
  const fill = (id: string, t: string) => {
    $(id).replaceChildren(...Array.from(t).map((c) => span("ch", c)));
    return Array.from($(id).children);
  };
  const all = [...fill("l1", a), ...fill("l2", b)];
  $("sr").textContent = `${a} ${b}`.trim();
  if (reduce.matches) return all.forEach((c) => c.classList.add("on"));
  let n = 0;
  coachTimer = setInterval(() => {
    if (n >= all.length) return clearInterval(coachTimer);
    all[n++]!.classList.add("on");
  }, 34);
}

function feedChar(ch: string) {
  if (ended || revealed !== Infinity) return;
  const before = session.state;
  const st = session.feed(ch, performance.now());
  // The caret stays solid while typing and for 500 ms after each key.
  $("text").classList.add("solid");
  clearTimeout(solidTimer);
  solidTimer = setTimeout(() => $("text").classList.remove("solid"), 500);
  if (st.results.length > before.results.length) {
    const lines = coach(st.results[st.results.length - 1]!, st);
    coachResult = st.outcome === "passed" ? "passed" : "failed";
    setCoach(lines[0] ?? "", lines[1] ?? "");
    if (st.outcome !== null) {
      ended = true;
      postponeBtn.hidden = true;
      setTimeout(finishExercise, 2000);
    }
  } else {
    coachResult = null;
    setCoach("", st.attempt > 1 ? `Intento ${st.attempt} de ${MAX_ATTEMPTS}.` : "");
  }
  // A wrong key (errors grew within the same attempt) marks the current char and flashes the border.
  flashError = st.attempt === before.attempt && st.errors > before.errors;
  if (flashError) {
    clearTimeout(errorTimer);
    card.classList.remove("flash");
    void card.offsetWidth;
    card.classList.add("flash");
    errorTimer = setTimeout(() => { flashError = false; card.classList.remove("flash"); render(session.state); }, 450);
  }
  render(st);
}

const feedText = (s: string) => Array.from(s).forEach(feedChar);

// Committed text comes only from `insertText` input events. WebKitGTK ends a compose sequence
// with an empty compositionend and then delivers the result ("ñ") as insertText (seen in the T3 log).
let composing = false;
input.addEventListener("compositionstart", () => { composing = true; });
input.addEventListener("compositionend", () => {
  composing = false;
  input.value = "";
});
input.addEventListener("input", (ev) => {
  const i = ev as InputEvent;
  if (!composing && i.inputType === "insertText" && i.data) feedText(i.data);
  if (!composing) input.value = "";
});

// Scheduler wiring. The overlay starts hidden; every second we compare timestamps and show it when due and idle.
const postponeBtn = $("postpone") as HTMLButtonElement;
let scheduler = createScheduler(Date.now());
let history: State["history"] = [];
let idle = false;
let shown = false;
let ready = false; // the scheduler is built from the saved state before any exercise can show

// False when state.json exists but could not be read: saving a fresh state over it would erase the history.
let canSave = true;
const save = () => {
  if (!canSave) return;
  invoke("save_state", { json: serializeState({ ...scheduler.snapshot(), history }) }).catch((e) => dev(`save_state failed: ${e}`));
};

// The Omarchy palette (corrected for contrast) is read once at startup; null when not on Omarchy.
let omarchy: Palette | null = null;
async function loadOmarchyPalette() {
  try {
    const toml = await invoke<string | null>("theme_colors");
    if (toml === null) { dev("theme: not Omarchy, default palette"); return; }
    omarchy = paletteFromTheme(parseColorsToml(toml));
    dev(`theme: ${JSON.stringify(paletteToCss(omarchy))}`);
  } catch (e) {
    dev(`theme_colors failed, default palette: ${e}`);
  }
}

// Settings written by `tekla settings`, applied before each exercise. A failed read keeps the current values.
async function applySettings() {
  try {
    const s = parseSettings(await invoke<string | null>("load_settings"));
    const root = document.documentElement.style;
    root.setProperty("--card-radius", `${s.radius}px`);
    for (const [name, value] of Object.entries(paletteCss(s, omarchy))) root.setProperty(name, value);
    dev(`settings: ${serializeSettings(s)}`);
  } catch (e) {
    dev(`load_settings failed, keeping current values: ${e}`);
  }
}

async function init() {
  await loadOmarchyPalette();
  const raw = await invoke<string | null>("load_state").catch((e) => {
    canSave = false;
    dev(`load_state failed, not saving this run: ${e}`);
    return null;
  });
  const { state, corrupt } = parseState(raw, Date.now());
  if (corrupt) {
    await invoke("quarantine_state").catch((e) => dev(`quarantine_state failed: ${e}`));
    dev("state.json was invalid: kept aside, starting fresh");
  }
  history = state.history;
  // Dev-only override of the 60 min interval and the 15 min postpone (TEKLA_DEV_INTERVAL_SECONDS, read by Rust).
  const ms = await invoke<number | null>("dev_interval_ms");
  scheduler = createScheduler(state.lastFinishedAt, ms ?? undefined, ms ?? undefined, state);
  try {
    const kb = await invoke<{ layout: string; keymap: string; kbOptions: string }>("keyboard_info");
    dev(`keyboard ${JSON.stringify(kb)}`);
    hasCompose = kb.kbOptions.includes("compose");
  } catch (e) {
    dev(`keyboard_info failed: ${e}`);
    hasCompose = false;
  }
  dev(`hasCompose=${hasCompose} state=${JSON.stringify(scheduler.snapshot())}`);
  ready = true;
}
init();

// Records the finished exercise (outcome from the engine, or "released" when cut short) and persists everything.
function recordExercise() {
  const { text, results, outcome } = session.state;
  history.push({
    at: Date.now(),
    text,
    outcome: outcome ?? "released",
    attempts: results.map(({ accuracy, wpm, errors }) => ({ accuracy, wpm, errors })),
  });
  scheduler.finish(Date.now());
  save();
}

function showExercise() {
  session = startSession(pickText(hasCompose));
  ended = false;
  flashError = false;
  coachResult = null;
  coachKey = "";
  revealed = 0; // input stays ignored until the text has typed itself in
  setCoach("", "");
  const left = scheduler.postponesLeft;
  postponeBtn.hidden = left === 0;
  postponeBtn.textContent = `Posponer (quedan ${left})`;
  // Park the card above the top edge without animating, then show the (transparent) window.
  stage.classList.add("snap");
  stage.classList.remove("shown");
  render(session.state);
  shown = true;
  shownAt = Date.now();
  dev(`show postponesLeft=${left}`);
  applySettings().then(() => invoke("show_overlay")).then(() => {
    input.focus();
    // Two frames so the window is mapped before the entrance starts.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!shown) return;
      stage.classList.remove("snap");
      void stage.offsetWidth;
      stage.classList.add("shown");
      typeIn();
    }));
  });
}

// Plays the exit (card goes back up) and resolves when it is over, so the window is hidden only afterwards.
function closeCard(): Promise<void> {
  clearInterval(revealTimer);
  clearTimeout(revealWait);
  stage.classList.remove("shown");
  const ms = reduce.matches ? 0 : parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--exit-duration"));
  return new Promise((done) => setTimeout(done, ms));
}

const closeOverlay = () => closeCard().then(() => invoke("hide_overlay"));

function finishExercise() {
  if (!shown) return; // the Rust safety net may have hidden the overlay already
  shown = false;
  recordExercise();
  closeOverlay();
}

postponeBtn.addEventListener("click", () => {
  if (!shown || ended || !scheduler.postpone(Date.now())) return;
  shown = false;
  save();
  closeOverlay();
});

listen("idle", () => { idle = true; dev("idle"); });
listen("active", () => { idle = false; dev("active"); });
// Safety net (Rust hid the overlay after 3 min): treat the exercise as released.
listen("overlay-timeout", () => {
  if (!shown) return;
  shown = false;
  recordExercise();
  // Rust already hid the window: no exit animation, just park the card for the next time.
  clearInterval(revealTimer);
  clearTimeout(revealWait);
  stage.classList.add("snap");
  stage.classList.remove("shown");
});

setInterval(() => {
  if (shown) {
    // Remaining time of the 3-minute visible limit, shown only in the last 30 s.
    const left = Math.max(0, VISIBLE_LIMIT_S - Math.floor((Date.now() - shownAt) / 1000));
    $("tm").textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    $("tm").style.visibility = left <= 30 ? "visible" : "hidden";
  }
  if (ready && !shown && idle && scheduler.isDue(Date.now())) showExercise();
}, 1000);

input.addEventListener("blur", () => setTimeout(() => input.focus(), 0));
document.addEventListener("click", () => input.focus());
input.focus();
render(session.state);
