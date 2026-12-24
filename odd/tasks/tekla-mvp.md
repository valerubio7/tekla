# tekla-mvp

First usable version of tekla: background Tauri app on Hyprland that shows an hourly blocking typing exercise.
Product: docs/product.md. Technical design: docs/technical.md. Read both before working.

## Specs

- S1: "que la aplicación actúe en el sistema o en segundo plano y cada cierto tiempo o cada algún algoritmo te aparece en la pantalla un ejercicio a resolver"
- S2: "hasta que no resolves ese ejercicio no podés avanzar" — refined by the user's choice "Bloqueo con posposición limitada" and "15 minutos" (docs/product.md: 2 postpones, 15 min each; 3 attempts).
- S3: Frequency: "Cada 60 minutos", daily limit: "Sin límite".
- S4: "la distribucion de teclado se tiene q detectar de alguna forma"; ñ and accents: "Enseñar compose como parte del curso".
- S5: "se tiene que empezar de cero" (everyone starts at stage 1).
- S6: Platform: "Solo Linux / Hyprland (tu setup)".
- S7: No capture outside the app: "entonces no".
- S8: No automatic pause for fullscreen apps or meetings: "no directamente q queden fuera esas dos cosas".
- S9: Stack: "C. Tauri"; tooling: "quiero usar bun para todo".
- S10: Wrong key: "Te frena hasta que pongas la correcta" — the error is counted and the cursor does not advance until the correct character is typed; no Backspace.
- S12 (coach messages, docs/product.md "Personalidad"): pass "96%. Bien."; fail "88%. No alcanza. Otra vez." / "Intento 2 de 3.". Short, dry, no emojis.
- S13 (scheduler, docs/product.md "Reglas de la interrupción" + docs/technical.md "Programador"): the app starts hidden and keeps running. An exercise is due when 60 min passed since the last finished exercise (passed or released) and any postpone period is over; it is shown only once the user is idle (3 s, ext-idle-notify v2 input idle). Postpone: up to 2 per exercise, each hides the overlay for 15 min; after 2 the postpone option disappears. Finishing an exercise hides the overlay (does not exit), resets postpones and restarts the 60 min. Compare timestamps (suspend-safe), not one long timer. In-memory only for now (T5 persists).
- S14 (state + keyboard, docs/technical.md "Estado" + "Teclado" in docs/product.md): state persists in $XDG_STATE_HOME/tekla/state.json (default ~/.local/state/tekla/state.json), written atomically (temp file + rename). It holds the scheduler fields (last finished, postpones used, postponed-until) so restarting does not reset the hour, plus a history entry per finished exercise (date, text, outcome, per-attempt accuracy/WPM/errors). A missing file means a fresh start; an unreadable/invalid file is kept aside (renamed, never deleted) and the app starts fresh. Keyboard layout and compose option are detected at startup from `hyprctl devices -j` and `hyprctl getoption input:kb_options -j`; texts with non-ASCII characters are only used when a compose option is present.
- S11 (engine rules, from docs/product.md): pass with accuracy ≥ 95%; up to 3 attempts; after the 3rd failed attempt the exercise is released and the miss is logged. Accuracy = correct keystrokes / all text keystrokes. WPM = (characters of the text / 5) / minutes from the first to the last keystroke. A character produced with compose (ñ, á) counts as one character.

## Tasks

| ID | Task | Specs | Route | Commit |
|---|---|---|---|---|
| T1 ✅ | Throwaway spike: Tauri layer-shell overlay with exclusive keyboard, compose input, idle events (spike/, not committed) | S1, S2, S4, S6, S9 | worker + manual check by user | — (spike, gitignored) |
| T2 ✅ | Engine: accuracy, WPM, attempts, with bun tests (src/engine/, pure TypeScript) | S2, S10, S11 | worker | 9c69eee |
| T3 ✅ | Exercise window with fixed texts: Tauri app at repo root, overlay, engine-driven typing UI, coach messages (S12) | S1, S2, S4, S10, S11, S12 | worker + parent fixes | 4889b33 |
| T4 ✅ | Scheduler: hourly, idle wait, postpone; overlay hide/show instead of exit | S1, S2, S3, S8, S13 | worker + parent tweaks | 5234d6f |
| T5 ✅ | Persistent state and keyboard detection | S4, S14 | worker + parent fix | 62bfcfc |
| T6 ✅ | Autostart and emergency exit (3 min visible cap), remove keystroke logs, install docs | S1, S6, S7 | parent inline | b8a0050 |

## Log

- L1 (user's original request): "Mira, te comento mi idea. Te la comento no para que la tomes y como fuente de verdad, sino para que me asesores y la definamos juntos. Yo lo que quiero hacer es una aplicación del sistema o de escritorio o, o un paquete, no sé cómo se hace, porque nunca hice algo que no sea aplicación web. ¿Entendés? Yo lo que quiero es aprender dactilografía y aprender a escribir en el teclado sin mirar y aprender a escribir mucho más rápido. Entonces se me ocurre crear una aplicación donde tenga muchos ejercicios, pero que vos no tengas que entrar manualmente a la aplicación para hacerlo, sino que la aplicación actúe en el sistema o en segundo plano y cada cierto tiempo o cada algún algoritmo te aparece en la pantalla un ejercicio a resolver. Y hasta que no resolves ese ejercicio no podés avanzar, ¿me entendés? Es como algo que tenés que hacer eso sí. Y no sé primero que no sé cómo se llaman estas aplicaciones, ¿me entendés? No sé en qué formato tiene que ir, no sé nada. Quiero que me asesores. No quiero que tomes mi idea como fuente de verdad, sino que me asesores en cuanto a la idea para darle la forma. Y ahí sí definir el producto."
- L2: Product decisions recorded in docs/product.md (personality "Entrenador exigente", progress "Niveles o etapas", content ES/EN/code/terminal, name "Queda tekla").
- L4: T1 spike verified by the user on Hyprland 0.57.2: "si funciono todo joya". Evidence: overlay covers the screen including the bar (needs set_exclusive_zone(-1)); exclusive keyboard blocks window/workspace switching AND Hyprland binds, so the emergency exit cannot be a Hyprland bind (docs/technical.md updated); ñ and á via compose appear correctly in the textarea (user-observed; event shape not captured in the log); idle: notifier v2, get_input_idle_notification, 3000 ms, IDLE/ACTIVE events logged; Escape exits. Crate pins: tauri 2.11.6, tauri-macros 2.6.3, gtk 0.18, gtk-layer-shell 0.8.2 (v0_6) — gtk-layer-shell blocks upgrading to Tauri >= 2.13 (gtk 0.19).
- L5: User choice for wrong keys: "Te frena hasta que pongas la correcta".
- L6: Slice boundary: commits faa9dd5 (docs) + 9c69eee (T2) = 562 authored lines; next slice starts at T3.
- L7: spike/ deleted at the user's request ("no podes borrar la carpeta spike?"); its verified setup lives on in src-tauri/ (T3).
- L8: T3 bug: "no me estaria funciibadi las letras c on compose". Root cause from the dev log: WebKitGTK ends compose with an EMPTY compositionend and delivers the result ("ñ") as insertText ~1 ms later; a 20 ms dedupe guard dropped it. Fix: feed only insertText outside composition. User: "listo ahora si funciona"; log shows 20 composed insertText events. Also fixed: coach percentage uses floor (+1e-9) so 94.6% never shows as the passing 95% (RED test first). Commit 4889b33; native assess reviewDue false.
- L9: T4 verified by the user: "listo todo joya". Log: show postponesLeft=2 → 1 → 0, then after finishing a new exercise with 2 — the 1 s JS timer keeps running while the window is hidden. Parent tweaks: dev interval also shortens the postpone; dev log lines for idle/active/show. Commit 5234d6f; native assess reviewDue false.
- L10: T5 verified by the user: "si todo ok". Logs: keyboard {layout us, kbOptions omarchy:shift_caps_compose}, hasCompose=true; after pkill + relaunch the state restored postponesUsed=1 and the next show had postponesLeft=1; state.json holds the history entry with 2 attempts. Parent fix: if load_state fails with an IO error the app does not save that run (would overwrite the history). Commit 62bfcfc; native assess reviewDue false; cargo test 6 passed.
- L11: T6 decisions: max visible time "3 minutos (como ahora)"; install: "Te paso los comandos y lo hago yo". User installed ~/.local/bin/tekla (release, 4.7 MB) and added o.launch_on_start to ~/.config/hypr/autostart.lua; confirmed "si todo ok" (pgrep shows /home/valerubio7/.local/bin/tekla running). Keystroke logging removed (S7). Commit b8a0050; native assess reviewDue false. MVP complete: 6 commits on feat/mvp, not pushed.
- L3: Environment: Hyprland 0.57.2 (Lua config), layout us, kb_options omarchy:shift_caps_compose; user installed rust 1.100.1, webkit2gtk-4.1 2.54.3, gtk-layer-shell 0.10.1.
