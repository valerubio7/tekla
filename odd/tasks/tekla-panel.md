# tekla-panel

Redesigned panel with three sections (Progreso, Configuración, Apariencia) and three behaviour settings: blocking the desktop, card time, postpones. Branch feat/panel, stacked on feat/etapas-lecciones (Progreso reads the lesson progress).
Design: design/panel-amplio/01-barra-lateral.html (chosen; 02/03 and design/panel-rediseno/, design/progreso-panel/ are earlier rounds). Product: docs/product.md ("Los cuatro momentos" 4. Progreso, "Configuración"). Related: odd/tasks/tekla-settings.md, odd/tasks/tekla-lecciones.md.

## Specs

- S1 (look): "tiene la estetica de omarchy y no quiero q la tenga, solo q tome los colores d elos temas pero no sus estetica visual"; "Ventana normal más grande", "Lo justo, pero con más aire"; after "me parecen todas muy feas y muy apretado todo" and "La mezcla de letras", "El mapa de lecciones", "Todo gris y plano", "Le falta personalidad" → the panel follows design/panel-amplio/01-barra-lateral.html: ~1280×800 normal window, left rail with the K stamp + "tekla", one typewriter font family, raised sheet with the accent top rule, keycap lesson map, role colors only (theme colors, not Omarchy's look).
- S2 (sections): "son distintas secciones nose porque las pones en el mismo"; "configuracion en realidad tiene q ser apariencia" → three separate sections: Progreso (default), Configuración, Apariencia.
- S3 (Progreso): "Mapa de lecciones" and "Qué te falta para pasar": the 16 lessons by row (guía / arriba / abajo) as keycaps (done ✓ / current ▶ tinted / pending dim), the summary sentence typed in (e.g. "Ya tenés la e al 97 %. Te faltan 3 ejercicios, 8 apariciones de la i y 3 ppm."), and the three conditions (ejercicios aprobados de 8, each new key over its last 30 appearances ≥95 %, velocidad ≥20 ppm) from the real state.json progress.
- S4 (Apariencia): the existing settings — Tema ("Por defecto" | "Omarchy · <theme>"), radio de esquina 0–64 px with the live sample card, "Restablecer", "Guardado. Se aplica en el próximo ejercicio."
- S5 (Bloquear el escritorio): "si la ventana bloque el escritorio o no"; no-block = "aparece igual pero al clickear fuera la quitas". Sí (default) = today's behaviour. No = the card appears without taking the keyboard exclusively or blurring the desktop, and a click outside the card dismisses it: it counts as a postpone, or as not passed when no postpones are left (docs/product.md: initial decision, to confirm).
- S6 (Tiempo de la tarjeta): "cuanto tiempo se queda la tarjeta"; "Sin límite si no bloquea" → blocking: 1–10 min (default 3), after which it hides and counts as not passed (the emergency exit); not blocking: no limit.
- S7 (Posponer): "cauntas veces se puede posponer"; "Sin límite" → 0–5 or "Sin límite" (default 2); each postpone returns after 15 min; 0 hides the button.
- S8 (unchanged): exercises, lessons, presentation, scheduler timing, theme correction, no keystroke logging; an existing settings.json (theme, radius only) and state.json load unchanged.

## Tasks

| ID | Task | Specs | Route | Commit |
|---|---|---|---|---|
| T1 ✅ | Settings model (block, cardMinutes, postpones) + configurable scheduler postpones; settings window can read state (load_state) and opens at ~1280×800 | S5–S8 | worker | dd5c3a6 |
| T2 | Overlay behaviour from settings: configurable/disabled emergency limit (Rust + countdown), non-blocking mode (on-demand keyboard, no blur, click outside dismisses), postpone limit | S5–S8 | worker + verify | |
| T3 | Panel UI rewrite per design 01: rail, three sections, Progreso from state.json, Configuración controls, Apariencia | S1–S4 | worker | |
| T4 | Docs, release build, manual check in the real app | all | parent + user | |

## Log

- L1 (user's request): "podemos visualizar el progreso en la app?" → "En el panel de tekla (Recomendado)", "Mapa de lecciones", "Qué te falta para pasar"; then the redesign requests quoted in S1–S2, and "en configuracion vamos a configurar si la ventana bloque el escritorio o no / cuanto tiempo se queda la tarjeta / cauntas veces se puede posponer"; approval of the mockup: "si m gusto".
- L2 (design history): progreso-panel (B chosen for content, 940bdfa), panel-rediseno (rejected), panel-amplio (01 chosen, restyled, three sections: 90d8b82, 2322b59, 4291288).
- L3 (explore evidence): settings window handlers lack load_state (src-tauri/src/lib.rs:218), window 1100×560 decorations(false) (lib.rs:224-231); Settings type/parse/serialize (src/settings.ts:4-28, per-field fallback); applySettings runs before each exercise (src/main.ts:311-321, 423); POSTPONE_MS/MAX_POSTPONES constants (src/scheduler.ts:2-3, 19-25), button hidden at 0 (main.ts:414); emergency limit 3*60 in Rust loop (lib.rs:283-294) and VISIBLE_LIMIT_S=180 (main.ts:37); layer shell KeyboardMode::Exclusive set once (lib.rs:264-273), OnDemand exists in gtk-layer-shell 0.8.2; blur rule + EXERCISE_LOOK keyed on namespace tekla (lib.rs:44-79); .stage covers the window (src/styles.css:7) so click-outside = click on stage, with focus-keeping handlers at main.ts:493-494.
- L4 (parent decisions): settings fields `block` (boolean, default true), `cardMinutes` (integer 1–10, default 3), `postpones` (integer 0–5 or "unlimited", default 2); unlimited postpones = no cap (postponesLeft clamps at ≥0); the Rust limit becomes a managed Option<Duration> set at show time (None when not blocking). Risk for T2: item 2 (the emergency exit is the only way out while the keyboard is exclusive) → independent verify; keyboard focus with on-demand mode must be checked on real Hyprland.
