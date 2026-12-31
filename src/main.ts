import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { mountCard } from "./card";
import { coach } from "./engine/coach";
import { MAX_ATTEMPTS, startSession, type SessionState } from "./engine/session";
import { defaultProgress, LESSONS, markPresented, needsPresentation, recordExercise as recordProgress, stageComplete, unlockedKeys } from "./curriculum";
import { buildKeyboard, capsNotice, clearPressed, flashKey, keyIdOfCode, paintKeyboard, pressKey, setCapsLight, wantKey } from "./keyboard";
import { lessonText } from "./lessonText";
import { stage2Text } from "./stage2Text";
import { stage3Text } from "./stage3Text";
import { feedback, presentationFor, shiftNotice, type Slide } from "./presentation";
import { createScheduler } from "./scheduler";
import { parseState, progressOf, serializeState, type State } from "./state";
import { maintenanceText, pickText } from "./texts";
import { compareLine, transferDue, transferResult, transferText, TRANSFER_KEEP, TRANSFER_SECONDS, transferLimitMinutes, type TransferProgress } from "./transfer";
import { DEFAULT_SETTINGS, paletteCss, parseSettings, serializeSettings, type Settings } from "./settings";
import { bufferModel, drawBuffer, modeLabel } from "./vim/card";
import { maxKeys, type VimExercise, type VimItem, type VimTyping } from "./vim/curriculum";
import { createVim, feed, type VimState } from "./vim/engine";
import { counterText, fileOf, judge, keysText, nextKind, pushKey, taskParts, vimKeyName, vimSlides, vimTag, type KeyTok, type Kind } from "./vim/flow";
import { defaultVimProgress, markVimPresented, needsVimPresentation, pickExercise, recordVimExercise, type VimProgress } from "./vim/progress";
import { paletteFromTheme, paletteToCss, parseColorsToml, type Palette } from "./theme";

const $ = (id: string) => document.getElementById(id)!;
mountCard($("card")); // before any element of the card is looked up
const input = $("input") as HTMLTextAreaElement;
const slideKeys = buildKeyboard($("pkbd"));
const exKeys = buildKeyboard($("exk"));
let session = startSession(pickText());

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
let limitS: number | null = null; // emergency limit of this show (matches Rust); null = none (not blocking)
let blocking = true;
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
let unlocked = ""; // keys marked as learned on the first-exercise keyboard

// Lesson presentation: slides run inside the card before the lesson's first exercise (S4).
let progress = defaultProgress();
let presenting = false;
let slides: Slide[] = [];
let slideAt = 0;
let slideLock = false; // "Bien." is on screen; the next slide comes by itself
let slideTimer: ReturnType<typeof setTimeout> | undefined;
let presTag = "";
// Vim course (S5, S6). `vim` stays undefined until the course is used, so state.json keeps no `vim` field before that.
let vim: VimProgress | undefined;
const vimP = () => vim ?? defaultVimProgress();
let lastKind: Kind | null = null; // kind of the last finished exercise; the turn lives in memory (a restart begins with typing)
let vimPick: VimItem | null = null; // the Vim item of this visit (null = typing visit)
let vimLastIndex: number | undefined;
// Transfer test (S3): `transfer` stays undefined until the first exercise is counted, so old state.json files gain no field before that.
let transfer: TransferProgress | undefined;
let transferOn = false; // this visit is the transfer test
let transferStart = 0; // Date.now() of its first key; 0 = not started (the 60 s run from the first key)
let vimPresenting = false;
let vimItem: VimItem | null = null; // Vim exercise on the card (null = typing course)
const simOf = (): VimExercise | null => (vimItem && vimItem.kind !== "typing" ? vimItem : null);
let vimS: VimState = createVim({ lines: [""], cursor: { line: 0, col: 0 } });
let vimAttempt = 1;
let vimToks: KeyTok[] = [];
let vimOutcome: "passed" | "released" | null = null;
let vimLock = false; // between a failed attempt and the restart
let vimMode = "";
let shiftsHeld = { ls: false, rs: false }; // which Shift keys are down (cosmetic: only to coach the Shift hand)
const shiftUsed = () => (shiftsHeld.ls === shiftsHeld.rs ? null : shiftsHeld.ls ? "ls" : "rs");

function render(st: SessionState) {
  const chars = Array.from(st.text);
  const typingIn = revealed < chars.length;
  $("text").replaceChildren(
    ...chars.map((c, i) => {
      const cls = i < st.cursor ? "t" : i === st.cursor && !typingIn ? (flashError ? "c err" : "c") : "p";
      return span(i >= revealed ? `${cls} h` : cls, c);
    }),
  );
  if (!$("exk").hidden) paintKeyboard(exKeys, { learned: unlocked, nw: st.outcome === null ? chars[st.cursor] : undefined });
  card.classList.toggle("is-error", flashError);
  card.classList.toggle("is-failed", coachResult === "failed");
  card.classList.toggle("is-passed", coachResult === "passed");
  const mk = $("mk");
  mk.classList.toggle("off", coachResult === null);
  $("mku").setAttribute("href", coachResult === "passed" ? "#ok" : "#no");
}

function renderVim() {
  const ex = simOf()!;
  $("vbox").className = `vimbox m-${vimS.mode}`;
  $("vfile").textContent = $("vsfile").textContent = fileOf(ex.lines);
  drawBuffer($("vbuf"), bufferModel(vimS, ex.kind === "move" ? ex.target : null));
  $("vmode").textContent = modeLabel(vimS.mode);
  $("vpos").textContent = `${vimS.cursor.line + 1}:${vimS.cursor.col + 1}`;
  $("vkeys").textContent = keysText(vimToks);
  $("vcount").textContent = counterText(vimS.keys, ex.solution.length, maxKeys(ex), vimAttempt);
  card.classList.toggle("is-failed", coachResult === "failed");
  card.classList.toggle("is-passed", coachResult === "passed");
  $("mk").classList.toggle("off", coachResult === null);
  $("mku").setAttribute("href", coachResult === "passed" ? "#ok" : "#no");
  if (vimS.mode !== vimMode && coachResult === null) $("sr").textContent = `Modo ${modeLabel(vimS.mode)}`;
  vimMode = vimS.mode;
}

// One key of the simulator (the card's own keydown; normal-mode keys never reach insertText). Nothing is logged.
function vimKey(name: string) {
  const ex = simOf();
  if (!ex || ended || vimLock) return;
  vimToks = pushKey(vimToks, name, vimS.mode === "insert");
  vimS = feed(vimS, name);
  const verdict = judge(ex, vimS);
  if (verdict === "passed") {
    vimOutcome = "passed";
    coachResult = "passed";
    setCoach(`Bien. ${vimS.keys} teclas (ideal ${ex.solution.length}).`, "");
  } else if (verdict === "over") {
    coachResult = "failed";
    if (vimAttempt >= MAX_ATTEMPTS) {
      vimOutcome = "released";
      setCoach("Pasaste el máximo. Sin intentos.", "Lo anoto. Vuelve más tarde.");
    } else {
      vimLock = true;
      setCoach("Pasaste el máximo. Otra vez.", `Intento ${vimAttempt + 1} de ${MAX_ATTEMPTS}.`);
      setTimeout(() => {
        if (!shown || vimItem !== ex) return; // hidden meanwhile, or another exercise is on the card
        vimAttempt++;
        resetVim(ex);
        vimLock = false;
        coachResult = null;
        renderVim();
      }, 1800);
    }
  }
  if (vimOutcome !== null) {
    ended = true;
    postponeBtn.hidden = true;
    setTimeout(finishExercise, 2000);
  }
  renderVim();
}

const resetVim = (ex: VimExercise) => {
  vimS = createVim({ lines: ex.lines, cursor: ex.cursor });
  vimToks = [];
};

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
let coachA = ""; // the coach lines without the Caps Lock notice
let coachB = "";
let capsOn = false; // Caps Lock, as last reported by a key event
function setCoach(a: string, b: string) {
  coachA = a;
  coachB = b;
  b = b || capsNotice(capsOn, [a]);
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
  if (presenting) return slideKey(ch);
  if (simOf() || ended || revealed !== Infinity) return;
  if (transferOn) {
    if (!transferStart) {
      transferStart = Date.now();
      // The 60 s run starts now: restart the emergency limit like the slides do, so the test can finish.
      invoke("restart_overlay_clock").catch((e) => dev(`restart_overlay_clock failed: ${e}`));
      shownAt = Date.now();
    }
    else if (Date.now() - transferStart >= TRANSFER_SECONDS * 1000) return finishTransfer();
  }
  const before = session.state;
  const st = session.feed(ch, performance.now());
  // The caret stays solid while typing and for 500 ms after each key.
  $("text").classList.add("solid");
  clearTimeout(solidTimer);
  solidTimer = setTimeout(() => $("text").classList.remove("solid"), 500);
  if (st.results.length > before.results.length) {
    if (transferOn) { // the text ended before the minute
      finishTransfer();
      render(st);
      return;
    }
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
    // A correct capital typed with the Shift of its own hand still counts; the coach only says so.
    const accepted = st.cursor > before.cursor && st.errors === before.errors;
    setCoach("", (accepted ? shiftNotice(ch, shiftUsed()) : "") || (st.attempt > 1 ? `Intento ${st.attempt} de ${MAX_ATTEMPTS}.` : ""));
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

let presFb: { ok: boolean; text: string } | null = null;
function sayPres(fb: { ok: boolean; text: string } | null) {
  presFb = fb;
  $("pcoach").className = `scoach${fb ? (fb.ok ? " ok" : " no") : ""}`;
  $("pmk").setAttribute("class", `mk${fb ? "" : " off"}`);
  if (fb) $("pmku").setAttribute("href", fb.ok ? "#ok" : "#no");
  $("pct").textContent = fb?.text ?? capsNotice(capsOn, []);
  if ($("pct").textContent) $("sr").textContent = $("pct").textContent;
}

function drawSlide() {
  const s = slides[slideAt]!;
  clearTimeout(slideTimer);
  slideLock = false;
  $("ptag").textContent = presTag;
  $("ptitle").textContent = s.title;
  $("pbody").textContent = s.body;
  clearAllPressed();
  paintKeyboard(slideKeys, s.keys);
  $("pkbd").classList.toggle("show-fingers", !!s.fingers);
  wantKey(slideKeys, s.wait);
  $("phint").style.visibility = s.wait === null ? "visible" : "hidden";
  $("phb").style.display = slideAt > 0 ? "" : "none";
  sayPres(null);
  const dots = slides.length > 1 ? slides.map((_, i) => span(i <= slideAt ? "d on" : "d", "")) : [];
  $("pprog").replaceChildren(...dots, ...(dots.length ? [span("n", `${slideAt + 1} / ${slides.length}`)] : []));
  $("sr").textContent = `${s.title} ${s.body}`;
  const el = $("slide");
  el.classList.remove("anim");
  void el.offsetWidth;
  el.classList.add("anim");
}

function nextSlide() {
  if (!shown) return; // hidden (postpone, timeout) while the 500 ms advance was pending: leave the presentation unmarked
  if (slideAt < slides.length - 1) {
    slideAt++;
    drawSlide();
    return;
  }
  // Last slide: the presentation is done and stays done even if this visit is cut short.
  presenting = false;
  if (vimPresenting) {
    vimPresenting = false;
    vim = markVimPresented(vimP());
    save();
    invoke("restart_overlay_clock").catch((e) => dev(`restart_overlay_clock failed: ${e}`));
    shownAt = Date.now();
    beginVim(vimPick!);
    if (!simOf()) typeIn();
    return;
  }
  progress = markPresented(progress);
  save();
  if (needsPresentation(progress)) { // the stage-1 close is followed by lesson 17's slides in the same visit
    presenting = true;
    loadPresentation();
    drawSlide();
    return;
  }
  invoke("restart_overlay_clock").catch((e) => dev(`restart_overlay_clock failed: ${e}`));
  shownAt = Date.now();
  beginExercise(true);
  typeIn();
}

function slideKey(ch: string) {
  const s = slides[slideAt]!;
  if (slideLock || s.wait === null || !stage.classList.contains("shown")) return;
  const c = /^[A-Z]$/.test(s.wait) ? ch : ch.toLowerCase(); // a wanted capital must come as a capital
  const fb = feedback(c, s.wait);
  const notice = fb.ok ? shiftNotice(c, shiftUsed()) : "";
  sayPres(notice ? { ...fb, text: `${fb.text} ${notice}` } : fb);
  if (fb.ok) {
    slideLock = true;
    flashKey(slideKeys, c.toLowerCase(), "okf", 400);
    slideTimer = setTimeout(nextSlide, 500);
  } else {
    flashKey(slideKeys, c.toLowerCase(), "bad", 450);
  }
}

// Live keyboard: a physical key looks pressed on the drawn keyboards while held. Cosmetic only, never typed text.
const clearAllPressed = () => { clearPressed(slideKeys); clearPressed(exKeys); shiftsHeld = { ls: false, rs: false }; };
const livePress = (ev: KeyboardEvent, held: boolean) => {
  const caps = ev.getModifierState("CapsLock");
  if (caps !== capsOn) {
    capsOn = caps;
    setCapsLight([slideKeys, exKeys], caps);
    if (presenting) { if (!presFb) sayPres(null); } else setCoach(coachA, coachB);
  }
  const id = keyIdOfCode(ev.code);
  if (id === undefined) return;
  if (id === "ls" || id === "rs") shiftsHeld[id] = held;
  pressKey(slideKeys, id, held);
  pressKey(exKeys, id, held);
};
input.addEventListener("keyup", (ev) => livePress(ev, false));
window.addEventListener("blur", clearAllPressed);
document.addEventListener("visibilitychange", clearAllPressed);

// Enter and ← are not text: they never reach feedChar through insertText.
input.addEventListener("keydown", (ev) => {
  livePress(ev, true);
  if (ev.key === "Tab" && shown) ev.preventDefault(); // focus must stay in the card (S5c)
  if (shown && !presenting && simOf() && stage.classList.contains("shown")) {
    ev.preventDefault(); // the textarea gets nothing: every Vim key (Esc too) is read here
    const name = composing ? null : vimKeyName(ev);
    if (name !== null) vimKey(name);
    return;
  }
  if (!presenting || composing || !stage.classList.contains("shown")) return;
  if ((ev.key === "Enter" || ev.key === "ArrowLeft") && ev.repeat) {
    ev.preventDefault(); // one press = one step: a held key must not skip slides
  } else if (ev.key === "Enter") {
    ev.preventDefault();
    if (slides[slideAt]!.wait === null) nextSlide();
  } else if (ev.key === "ArrowLeft") {
    ev.preventDefault();
    if (slideAt > 0) {
      slideAt--;
      drawSlide();
    }
  }
});

const feedText = (s: string) => Array.from(s).forEach(feedChar); // feedChar ignores it while the simulator is on the card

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
const STATE_VERSION = 2; // 2: lesson 20 has slides (a version-1 file at lesson 20 with presented 20 means they were not shown)
const save = () => {
  if (!canSave) return;
  invoke("save_state", { json: serializeState({ ...scheduler.snapshot(), history, version: STATE_VERSION, progress, vim, transfer }) }).catch((e) => dev(`save_state failed: ${e}`));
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
let current: Settings = DEFAULT_SETTINGS;
// Tells Rust how long the keyboard must be quiet before "idle"; only when the value changed (Rust starts at the default).
let sentIdle: number = DEFAULT_SETTINGS.idleSeconds;
function setIdle(seconds: number) {
  if (seconds === sentIdle) return;
  // Remembered only once Rust has it, so a failed send is retried on the next settings read.
  invoke("set_idle_seconds", { seconds }).then(() => { sentIdle = seconds; }, (e) => dev(`set_idle_seconds failed: ${e}`));
}
async function applySettings(): Promise<Settings> {
  try {
    const s = parseSettings(await invoke<string | null>("load_settings"));
    const root = document.documentElement.style;
    root.setProperty("--card-radius", `${s.radius}px`);
    for (const [name, value] of Object.entries(paletteCss(s, omarchy))) root.setProperty(name, value);
    dev(`settings: ${serializeSettings(s)}`);
    current = s;
    setIdle(s.idleSeconds);
  } catch (e) {
    dev(`load_settings failed, keeping current values: ${e}`);
  }
  return current;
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
  progress = progressOf(state);
  vim = state.vim;
  transfer = state.transfer;
  // Dev-only override of the 60 min interval and the 15 min postpone (TEKLA_DEV_INTERVAL_SECONDS, read by Rust).
  const ms = await invoke<number | null>("dev_interval_ms");
  scheduler = createScheduler(state.lastFinishedAt, ms ?? undefined, ms ?? undefined, state);
  try {
    const kb = await invoke<{ layout: string; keymap: string; kbOptions: string }>("keyboard_info");
    dev(`keyboard ${JSON.stringify(kb)}`);
  } catch (e) {
    dev(`keyboard_info failed: ${e}`);
  }
  dev(`state=${JSON.stringify(scheduler.snapshot())}`);
  await applySettings();
  ready = true;
}
init();

// Records the finished exercise (outcome from the engine, or "released" when cut short) and persists everything.
function recordExercise() {
  // Only an exercise the user finished counts toward the next transfer test (not postponed or cut short).
  if (ended) transfer = { since: (transfer?.since ?? 0) + 1, results: transfer?.results ?? [] };
  if (vimItem) {
    // Not in history: a simulator exercise has no accuracy or wpm (HistoryEntry would not fit), and the typing stats stay typing-only.
    vim = recordVimExercise(vimP(), vimItem.kind === "typing" ? session.state.outcome === "passed" : vimOutcome === "passed");
    lastKind = "vim";
    scheduler.finish(Date.now());
    save();
    return;
  }
  lastKind = "typing";
  const { text, results, outcome, keys } = session.state;
  progress = recordProgress(progress, { passed: outcome === "passed", keys, bestWpm: Math.max(0, ...results.map((r) => r.wpm)) });
  history.push({
    at: Date.now(),
    text,
    outcome: outcome ?? "released",
    attempts: results.map(({ accuracy, wpm, errors }) => ({ accuracy, wpm, errors })),
  });
  scheduler.finish(Date.now());
  save();
}

// Practice text of the current lesson; after the course, maintenance mixing everything learned.
function exerciseText(): string {
  const weak: Record<string, number> = {};
  for (const [k, o] of Object.entries(progress.keyStats)) weak[k] = o.filter((ok) => !ok).length / o.length;
  const weakPairs: Record<string, number> = {};
  for (const [k, o] of Object.entries(progress.pairStats ?? {})) if (o.length >= 5) weakPairs[k] = o.filter((ok) => !ok).length / o.length;
  if (stageComplete(progress, 3)) return maintenanceText({ weak, weakPairs, rng: Math.random });
  if (progress.lesson > 19) {
    const stage3 = LESSONS.slice(19, progress.lesson).flatMap((l) => l.keys.map((k) => k.key)).join("");
    return stage3Text({ lesson: progress.lesson, keys: stage3, focus: LESSONS[progress.lesson - 1]!.keys.map((k) => k.key).join(""), weak, weakPairs, rng: Math.random });
  }
  if (progress.lesson > 16) return stage2Text({ lesson: progress.lesson as 17 | 18 | 19, weak, weakPairs, rng: Math.random });
  return lessonText({
    keys: unlockedKeys(progress.lesson).join(""),
    focus: LESSONS[progress.lesson - 1]!.keys.map((lk) => lk.key).join(""),
    weak,
    weakPairs,
    rng: Math.random,
  });
}

// Starts the exercise in the card. `first` = right after the lesson's slides: the card keeps their size and shows the keyboard (S6).
function beginExercise(first: boolean, item?: VimTyping, text?: string) {
  session = startSession(text ?? (item ? item.text : exerciseText()));
  setCardKind(item ?? null);
  ended = false;
  flashError = false;
  coachResult = null;
  coachKey = "";
  revealed = 0; // input stays ignored until the text has typed itself in
  setCoach("", "");
  unlocked = unlockedKeys(progress.lesson).join("");
  clearAllPressed();
  card.classList.toggle("pres", first);
  card.classList.toggle("pex", first);
  $("exk").hidden = !(first && !stageComplete(progress, 3));
  render(session.state);
}

// LazyVim items type through the normal text; the others show the simulator. The tag and task line belong to Vim cards only.
function setCardKind(item: VimItem | null) {
  vimItem = item;
  card.classList.toggle("vtask", item !== null);
  card.classList.toggle("vbuf", item !== null && item.kind !== "typing");
  if (!item) return;
  $("ptag").textContent = vimTag(vimP().lesson);
  $("task").replaceChildren(...taskParts(item.task).map((p) => (p.code ? span("kc", p.text) : p.text)));
}

function beginTransfer() {
  transferStart = 0;
  beginExercise(false, undefined, transferText(Math.random));
  $("ptag").textContent = "Prueba de transferencia";
  $("tm").textContent = `${TRANSFER_SECONDS / 60}:00`;
}

// The 60 s are over (or the text ended): measure, store, show the comparison for 3 s, then close.
function finishTransfer() {
  if (ended) return;
  ended = true;
  postponeBtn.hidden = true;
  const st = session.state;
  // An attempt in progress has its errors in st.errors; a finished one already has them in results.
  const errors = st.results.reduce((n, r) => n + r.errors, 0) + (st.outcome === null ? st.errors : 0);
  const cur = transferResult(Date.now(), st.keys.length, errors, Math.min(Date.now() - transferStart, TRANSFER_SECONDS * 1000));
  const results = transfer?.results ?? [];
  transfer = { since: 0, results: [...results, cur].slice(-TRANSFER_KEEP) };
  save();
  coachResult = null;
  setCoach(compareLine(results.at(-1), cur), "");
  render(st);
  setTimeout(() => {
    if (!shown) return;
    shown = false;
    scheduler.finish(Date.now());
    save();
    closeOverlay();
  }, 3000);
}

function beginVim(item: VimItem) {
  if (item.kind === "typing") return beginExercise(false, item);
  setCardKind(item);
  vimAttempt = 1;
  vimOutcome = null;
  vimLock = false;
  vimMode = "";
  resetVim(item);
  ended = false;
  flashError = false;
  coachResult = null;
  coachKey = "";
  revealed = Infinity;
  setCoach("", "");
  clearAllPressed();
  card.classList.remove("pres", "pex");
  $("exk").hidden = true;
  renderVim();
}

function loadPresentation() {
  if (vimPresenting) {
    slides = vimSlides(vimP().lesson);
    presTag = vimTag(vimP().lesson);
  } else {
    ({ slides, tag: presTag } = presentationFor(progress));
  }
  slideAt = 0;
}

function showExercise() {
  // Park the card above the top edge without animating, then show the (transparent) window.
  stage.classList.add("snap");
  stage.classList.remove("shown");
  shown = true;
  shownAt = Date.now();
  applySettings().then((s) => {
    // S6: the kind of this visit. pickExercise is null when the Vim course has no exercises left, then it is typing.
    transferOn = transferDue(transfer?.since ?? 0); // the test replaces the exercise: no slides, no Vim, no lesson progress
    card.classList.toggle("xfer", transferOn);
    const pick = !transferOn && nextKind(s.vim, vimP(), lastKind) === "vim" ? pickExercise(vimP().lesson, Math.random, vimLastIndex) : null;
    vimPick = pick?.exercise ?? null;
    if (pick) vimLastIndex = pick.index;
    vimPresenting = pick !== null && needsVimPresentation(vimP());
    presenting = !transferOn && (vimPresenting || (pick === null && needsPresentation(progress)));
    if (presenting) {
      loadPresentation();
      ended = false;
      flashError = false;
      coachResult = null;
      setCardKind(null);
      card.classList.add("pres");
      card.classList.remove("pex");
      $("exk").hidden = true;
      drawSlide();
    } else if (pick) {
      beginVim(pick.exercise);
    } else if (transferOn) {
      beginTransfer();
    } else {
      beginExercise(false);
    }
    scheduler.setPostponeLimit(s.postpones);
    const left = scheduler.postponesLeft;
    postponeBtn.hidden = left === 0;
    postponeBtn.textContent = left === Infinity ? "Posponer" : `Posponer (quedan ${left})`;
    blocking = s.block;
    const minutes = transferOn ? transferLimitMinutes(s.cardMinutes) : s.cardMinutes;
    limitS = s.block ? minutes * 60 : null;
    dev(`show kind=${vimPick ? "vim" : "typing"} postponesLeft=${left} block=${s.block} limitS=${limitS}`);
    return invoke("show_overlay", { block: s.block, minutes });
  }).then(() => {
    input.focus();
    // Two frames so the window is mapped before the entrance starts.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!shown) return;
      stage.classList.remove("snap");
      void stage.offsetWidth;
      stage.classList.add("shown");
      if (!presenting && !simOf()) typeIn();
    }));
  });
}

// Plays the exit (card goes back up) and resolves when it is over, so the window is hidden only afterwards.
function closeCard(): Promise<void> {
  clearAllPressed();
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

function postpone(): boolean {
  if (!shown || ended || !scheduler.postpone(Date.now())) return false;
  shown = false;
  save();
  closeOverlay();
  return true;
}
postponeBtn.addEventListener("click", postpone);

// Not blocking: a click on the backdrop (not the card) postpones, or releases the exercise when no postpones are left.
// The press must start on the backdrop too: a drag from the card released outside reports its click on the stage.
let pressedOnStage = false;
stage.addEventListener("pointerdown", (ev) => { pressedOnStage = ev.target === stage; });
stage.addEventListener("click", (ev) => {
  if (blocking || ev.target !== stage || !pressedOnStage || !shown || ended || postpone()) return;
  if (presenting || transferOn) {
    // Like the timeout during the slides: nothing recorded, presentation stays unmarked (a test stays due).
    shown = false;
    clearTimeout(slideTimer);
    scheduler.finish(Date.now());
    save();
    closeOverlay();
  } else {
    finishExercise();
  }
});

listen("idle", () => { idle = true; dev("idle"); });
// Re-read while hidden so a changed idle time applies from the next wait, not only after the next card.
listen("active", () => { idle = false; dev("active"); if (!shown) applySettings(); });
// Safety net (Rust hid the overlay at its limit): treat the exercise as released.
listen("overlay-timeout", () => {
  if (!shown) return;
  shown = false;
  if (presenting || transferOn) {
    // Cut short during the slides or the test: nothing is recorded; the presentation shows again and the test stays due.
    clearTimeout(slideTimer);
    scheduler.finish(Date.now());
    save();
  } else {
    recordExercise();
  }
  // Rust already hid the window: no exit animation, just park the card for the next time.
  clearInterval(revealTimer);
  clearTimeout(revealWait);
  stage.classList.add("snap");
  stage.classList.remove("shown");
});

setInterval(() => {
  if (shown) {
    // Remaining time of the visible limit, shown only in the last 30 s (never when there is no limit).
    if (transferOn) {
      // The test shows its own countdown from 1:00 (it starts with the first key), always visible.
      if (!ended) {
        const t = TRANSFER_SECONDS - (transferStart ? Math.floor((Date.now() - transferStart) / 1000) : 0);
        if (t <= 0) finishTransfer();
        else $("tm").textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
      }
      $("tm").style.visibility = "visible";
    } else {
      const left = limitS === null ? Infinity : Math.max(0, limitS - Math.floor((Date.now() - shownAt) / 1000));
      if (left !== Infinity) $("tm").textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
      $("tm").style.visibility = left <= 30 ? "visible" : "hidden";
    }
  }
  if (ready && !shown && idle && scheduler.isDue(Date.now())) showExercise();
}, 1000);

input.addEventListener("blur", () => setTimeout(() => input.focus(), 0));
document.addEventListener("click", () => input.focus());
input.focus();
render(session.state);
