import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { coach } from "./engine/coach";
import { MAX_ATTEMPTS, startSession, type SessionState } from "./engine/session";
import { createScheduler } from "./scheduler";
import { pickText } from "./texts";

const $ = (id: string) => document.getElementById(id)!;
const input = $("input") as HTMLTextAreaElement;
let session = startSession(pickText());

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
let idle = false;
let shown = false;

// Dev-only override of the 60 min interval and the 15 min postpone (TEKLA_DEV_INTERVAL_SECONDS, read by Rust).
invoke<number | null>("dev_interval_ms").then((ms) => {
  if (ms !== null) scheduler = createScheduler(Date.now(), ms, ms);
});

function showExercise() {
  session = startSession(pickText());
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
  scheduler.finish(Date.now());
  invoke("hide_overlay");
}

postponeBtn.addEventListener("click", () => {
  if (!shown || !scheduler.postpone(Date.now())) return;
  shown = false;
  invoke("hide_overlay");
});

listen("idle", () => { idle = true; dev("idle"); });
listen("active", () => { idle = false; dev("active"); });
// Dev safety net (Rust hid the overlay after 3 min): treat the exercise as released.
listen("overlay-timeout", () => {
  if (!shown) return;
  shown = false;
  scheduler.finish(Date.now());
});

setInterval(() => {
  if (!shown && idle && scheduler.isDue(Date.now())) showExercise();
}, 1000);

input.addEventListener("blur", () => setTimeout(() => input.focus(), 0));
document.addEventListener("click", () => input.focus());
input.focus();
render(session.state);
