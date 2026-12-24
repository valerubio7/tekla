import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { coach } from "./engine/coach";
import { MAX_ATTEMPTS, startSession, type SessionState } from "./engine/session";
import { createScheduler } from "./scheduler";
import { parseState, serializeState, type State } from "./state";
import { pickText } from "./texts";

const $ = (id: string) => document.getElementById(id)!;
const input = $("input") as HTMLTextAreaElement;
let hasCompose = false; // set from keyboard_info at startup
let session = startSession(pickText(hasCompose));

// dev: remove in T6
const dev = (line: string) => invoke("log", { line: `${new Date().toISOString().slice(11, 23)} ${line}` });

const span = (cls: string, s: string) => {
  const el = document.createElement("span");
  el.className = cls;
  el.textContent = s;
  return el;
};

let errorTimer: ReturnType<typeof setTimeout> | undefined;
let flashError = false;
let ended = false; // coach line of the final attempt is on screen; ignore further input

function render(st: SessionState) {
  const chars = Array.from(st.text);
  $("text").replaceChildren(
    span("done", chars.slice(0, st.cursor).join("")),
    span(flashError ? "cur err" : "cur", chars[st.cursor] ?? ""),
    span("rest", chars.slice(st.cursor + 1).join("")),
  );
  $("attempt").textContent = `Intento ${st.attempt} de ${MAX_ATTEMPTS}`;
}

function feedChar(ch: string) {
  if (ended) return;
  const before = session.state;
  const st = session.feed(ch, performance.now());
  if (st.results.length > before.results.length) {
    const lines = coach(st.results[st.results.length - 1]!, st);
    $("coach").replaceChildren(...lines.map((l) => Object.assign(document.createElement("div"), { textContent: l })));
    if (st.outcome !== null) {
      ended = true;
      setTimeout(finishExercise, 2000);
    }
  } else {
    $("coach").replaceChildren();
  }
  // A wrong key (errors grew within the same attempt) briefly marks the current char.
  flashError = st.attempt === before.attempt && st.errors > before.errors;
  if (flashError) {
    clearTimeout(errorTimer);
    errorTimer = setTimeout(() => { flashError = false; render(session.state); }, 200);
  }
  render(st);
}

const feedText = (s: string) => Array.from(s).forEach(feedChar);

// Committed text comes only from `insertText` input events. WebKitGTK ends a compose sequence
// with an empty compositionend and then delivers the result ("ñ") as insertText (seen in the T3 log).
let composing = false;
input.addEventListener("compositionstart", (ev) => { composing = true; dev(`compositionstart data=${JSON.stringify(ev.data)}`); });
input.addEventListener("compositionupdate", (ev) => dev(`compositionupdate data=${JSON.stringify(ev.data)}`));
input.addEventListener("compositionend", (ev) => {
  composing = false;
  dev(`compositionend data=${JSON.stringify(ev.data)}`);
  input.value = "";
});
input.addEventListener("beforeinput", (ev) => dev(`beforeinput inputType=${ev.inputType} data=${JSON.stringify(ev.data)}`));
input.addEventListener("input", (ev) => {
  const i = ev as InputEvent;
  dev(`input inputType=${i.inputType} data=${JSON.stringify(i.data)} composing=${composing}`);
  if (!composing && i.inputType === "insertText" && i.data) feedText(i.data);
  if (!composing) input.value = "";
});
window.addEventListener("keydown", (ev) => {
  const { code } = ev;
  dev(`keydown code=${code}`);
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

async function init() {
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
  $("coach").replaceChildren();
  const left = scheduler.postponesLeft;
  postponeBtn.hidden = left === 0;
  postponeBtn.textContent = `Posponer (quedan ${left})`;
  render(session.state);
  shown = true;
  dev(`show postponesLeft=${left}`);
  invoke("show_overlay").then(() => input.focus());
}

function finishExercise() {
  if (!shown) return; // the Rust safety net may have hidden the overlay already
  shown = false;
  recordExercise();
  invoke("hide_overlay");
}

postponeBtn.addEventListener("click", () => {
  if (!shown || !scheduler.postpone(Date.now())) return;
  shown = false;
  save();
  invoke("hide_overlay");
});

listen("idle", () => { idle = true; dev("idle"); });
listen("active", () => { idle = false; dev("active"); });
// Dev safety net (Rust hid the overlay after 3 min): treat the exercise as released.
listen("overlay-timeout", () => {
  if (!shown) return;
  shown = false;
  recordExercise();
});

setInterval(() => {
  if (ready && !shown && idle && scheduler.isDue(Date.now())) showExercise();
}, 1000);

input.addEventListener("blur", () => setTimeout(() => input.focus(), 0));
document.addEventListener("click", () => input.focus());
input.focus();
render(session.state);
