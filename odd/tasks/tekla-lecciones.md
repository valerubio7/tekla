# tekla-lecciones

Stage 1 (Fundamentos) of the curriculum: 16 lessons that unlock keys row by row, each introduced by an in-card presentation, with generated practice text and an unlock rule. Branch feat/etapas-lecciones.
Product: docs/product.md ("Etapas", "Lecciones de la etapa 1", "Configuración"). Design: design/presentacion-leccion/03-toca-para-seguir.html (chosen; 01, 02 and 04 are alternatives), design/system.md. Previous features: odd/tasks/tekla-mvp.md, odd/tasks/tekla-floating-card.md, odd/tasks/tekla-settings.md.

## Specs

- S1 (order): "A. Por filas y por dedo" — 16 lessons: 1 `f j` (+ space), 2 `d k`, 3 `s l`, 4 `a ;`, 5 `g h`, 6 `e i`, 7 `r u`, 8 `t y`, 9 `w o`, 10 `q p`, 11 `v m`, 12 `c ,`, 13 `b n`, 14 `x .`, 15 `z /`, 16 `'` ("Números en etapa 3, ' en etapa 1"). Everyone starts at lesson 1 (docs/product.md: "todos arrancan de cero").
- S2 (text): "Pseudopalabras, después reales" — only unlocked keys; new and weakest keys appear more often; lessons 1–3 (no vowel) are letter groups (`fj jf fjf`); from lesson 4 pronounceable pseudo-words and short real words, Spanish and English mixed ("el idioma tiene q ser mixto").
- S3 (unlock): "quiero mas ejercicios por leccion, a lo mejor se deberia pasar a la siguiente leccion cuando se supere algun umbral de velocidad" → "8 (Recomendado)" and "Fija en 20 ppm"; plus "Solo precisión ≥95% por tecla" kept as a condition. The next lesson opens when all hold: ≥8 exercises in the lesson, counting "Solo los aprobados (Recomendado)"; each new key ≥95% correct over its last 30 appearances; ≥20 ppm with the lesson's keys.
- S4 (presentation): "quiero q el tutorial sea tipo presentacion con explicaicon y teclas dibujadas"; "En la interrupción misma"; chosen "me gusta la C" / "nos quedamos con la opcion C y no la nueva q acabas de hacer". When a lesson unlocks, the next interruption starts with slides inside the card: explanation slides advance with Enter (← back); the others wait for the requested key and answer "Bien." (✓) or "Esa es la <x>. Buscá la <y> sin mirar." (✕). Lesson 1 starts with "Explicar más antes de tocar": "Las manos van en la fila del medio." and "Un dedo para cada tecla." (finger name on each key: "2. si"), then space, `f`, `j`, and "Vas a ir lento al principio. Es normal." Other lessons ask for each new key from its starting key. Stage close slide: "Fundamentos completos." / "Ahora, palabras reales." Exact copy: design/presentacion-leccion/03-toca-para-seguir.html.
- S5 (keyboard): "quiero q el teclado sea un teclado con teclas y no un dibujo plano" — keycaps with relief in a tilted case (as in 03, not the 3D variant 04); "quita lo de los dedos dibujados".
- S6 (first exercise): "tampoco me gusta q se vea la tecla en el ejercicio", "aunque si quiero q este el teclado en el primer ejercicio" → "de cada leccion": the first exercise after a lesson's presentation shows the same keyboard below the text ("tampoco achiques el teclado") marking the next key; later exercises have no keyboard. "pero no era necesario achicar la ventana, q sea igua a la de las diapositivas en este caso": during that visit the card keeps the slides' size.
- S7 (time limit): "El reloj arranca de nuevo en el ejercicio (Recomendado)" — the slides get their own 3-minute emergency limit and the exercise restarts it.
- S8 (unchanged): pass/retry/release per exercise (≥95%, 3 attempts), postpones, scheduler, settings, theme, Hyprland blur, no keystroke logging and existing state.json history keep working; an existing state.json must load without quarantine.

## Tasks

| ID | Task | Specs | Route | Commit |
|---|---|---|---|---|
| T1 ✅ | Curriculum + progress: lesson catalog, per-key log from the session, per-key stats (last 30), unlock rule, optional versioned state fields saved and loaded | S1, S3, S8 | worker + verify + native review | 2c0e76f, 649f923 |
| T2 ✅ | Practice text generator for a lesson (groups, pseudo-words, ES/EN real words, weighting) | S2 | worker | 648b762 |
| T3 | Presentation and first-exercise keyboard in the card, lesson flow in main.ts, timer restart, timeout during slides | S4–S8 | worker | |
| T4 | Docs (README, docs/technical.md), user's manual check | all | parent + user | |

## Log

- L1 (user's request): "vamos con las etapas y lecciones, primero definamoslas"; then "primero describime la etapa una y todfas sus lecciones y te digo q pienso y despues haces una maqueta de como se veria visualmente y luego se implementa".
- L2: Definition commits e287a03 (docs/product.md) and 5cc34df (design/presentacion-leccion/). Slice boundary: those 1481 lines are docs and mockups; code slices follow per task.
- L3 (parent decisions): after lesson 16, until stage 2 exists, exercises fall back to the current real texts (src/texts.ts). The "Caracteres del español" setting ("el idioma tiene q ser mixto pero caracteres como la ene y los acentos deben ser configurables") is deferred to the stage 2 work: stage 1 has no ñ, accents or ¿¡, so the setting would have no effect yet. Speed for S3 = best attempt WPM, median of the lesson's last 3 passed exercises (parent decision; adjust with use).
- L4 (explore evidence): session exposes no per-key data (src/engine/session.ts:52-54); state.json has no version and parseState is strict (src/state.ts:20-39), so new fields must be optional; save() rebuilds the object (src/main.ts:167); only insertText input reaches feedChar (src/main.ts:149-153), so Enter needs its own handler; the 3-minute cap lives in Rust (src-tauri/src/lib.rs:278-284).
- L6: T1 (Risk: item 1, state.json format). Independent verify: S1, S3, S8 pass. Native review approved (lineage review-251a8f349bfe154b) with advisory R3-progress-bounds (out-of-range progress accepted, keyStats untrimmed) → fixed test-first in 649f923, native review approved (review-8641f77bf0535140); its advisories (one bad field resets the whole progress; trim tests narrow) accepted as is: only hand-edited files reach them. The parent checked that the user's real state.json (9 history entries) parses without quarantine. T3 must write `version` and `progress` in save() (src/main.ts) and read them with progressOf.
- L5: T2 verified by the parent (8 tests pass; sampled texts per lesson use only unlocked keys, real words from lesson 4). Follow-up for T3: in lesson 16 the focus key `'` rarely appears, since it only attaches as punctuation.
