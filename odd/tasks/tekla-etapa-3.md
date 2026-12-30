# tekla-etapa-3

Stage 3 (Símbolos): lessons 20–27 — digits in two lessons, punctuation, pairs, operators, terminal symbols, real code, real commands — with presentation, unlock rule, Shift-for-symbols, and the panel's Progreso for stage 3. Branch feat/etapa-3.
Product: docs/product.md ("Etapas", "Lecciones de la etapa 3", commit 443a834). Previous: odd/tasks/tekla-etapa-2.md (stage machinery: stage, assesses, STAGE_LAST, stageClosed, capsRing, Shift hand), odd/tasks/tekla-lecciones.md (stage-1 key slides).

## Specs

- S1 (lessons): "definamos la etapa 3" → "Dos lecciones: 1–5 y 6–0 (Recomendado)": 20 `1 2 3 4 5`, 21 `6 7 8 9 0`, 22 `: " - ? !`, 23 `( ) [ ] { } < >`, 24 `= + * | & _ \`, 25 `~ $ # @ % ^` and backtick, 26 real code (TypeScript/JavaScript, Rust, Python, Go), 27 real git and shell commands (pipes, redirections). Fingers per docs/product.md table (digits: the finger of the letter below; symbols: US layout).
- S2 (presentation): same machinery as stages 1–2 (design/presentacion-leccion/03-toca-para-seguir.html): one key-waiting slide per new key with its finger and starting key; shifted symbols say which Shift (opposite hand) and the keyboard marks the symbol's key and that Shift together; 26 and 27 one Enter slide each; stage-3 close "Símbolos completos." / "Ahora, velocidad."
- S3 (Shift hand): symbols typed with Shift follow stage 2's "Solo un aviso del entrenador (Recomendado)": wrong-hand Shift counts as correct, coach says "Shift con la otra mano.".
- S4 (unlock): "95 % como siempre", "25 ppm, como la etapa 2": lessons 20–25: ≥8 passed exercises, each new key ≥95 % over its last 30 appearances, median best-attempt WPM of the last 3 passed ≥25; 26–27: ≥8 passed and ≥25 ppm (a passed exercise already needs 95 %). Exercise pass threshold stays 95 %.
- S5 (text): 20–25: English words mixed with the unlocked stage-3 keys in realistic use (numbers, paths, quotes, expressions), only keys unlocked so far; 26: lines of TypeScript/JavaScript, Rust, Python and Go ("TypeScript / JavaScript", "Rust", "Python y Go"); 27: git and shell commands ("Comandos de git y de shell"). First exercise of each lesson shows the keyboard marking the next key (symbol + Shift when shifted).
- S6 (panel): Progreso shows "Etapa 3 · Símbolos", its 8 lessons and conditions in the terse style (odd/tasks/tekla-panel.md S3b).
- S7 (unchanged): stages 1–2, exercise pass/retry/release, settings, scheduler, no keystroke logging; existing state.json loads. A progress written by the stage-2 build after the stage-2 close (lesson 20, stageClosed 2, presented 20) means "stage 2 done": it must now start lesson 20 with its presentation, not skip it.

## Tasks

| ID | Task | Specs | Route | Commit |
|---|---|---|---|---|
| T1 ✅ | Curriculum + progress: lessons 20–27 (keys, fingers, shifted flag), stage 3 thresholds/boundaries, stage-3 close, state compatibility (version bump) | S1, S4, S7 | worker + verify + native review | a2fbd5b |
| T2 ✅ | Stage-3 content generators (20–25 mixed text, 26 code, 27 commands) | S5 | worker | (this commit) |
| T3 ✅ | Presentation + flow: slides 20–27 and stage-3 close, symbol + Shift marking, Shift notice for symbols, text routing | S2, S3, S5, S7 | worker | (this commit) |
| T4 ✅ | Panel Progreso for stage 3 | S6 | worker | (this commit) |
| T5 ✅ | Docs, build, manual check | all | parent + user | 0a70e64 |

## Log

- L1 (user's request): "definamos la etapa 3"; choices: "Dos lecciones: 1–5 y 6–0 (Recomendado)", "95 % como siempre", "25 ppm, como la etapa 2", code "TypeScript / JavaScript", "Rust", "Python y Go", "Comandos de git y de shell"; "dale" to implement (no mockup, same machinery). Definition commit 443a834.
- L4: Manual check by the user on the installed build, starting from a lesson-20 progress exactly as the stage-2 build wrote it (version 1, stageClosed 2, presented 20): lesson 20 slides, exercise with the keyboard, next exercise without it, panel "Etapa 3 · Símbolos": "listo". Lessons 22–27 (shifted symbols, code, commands) not exercised by hand; covered by tests. Real progress restored from state.json.antes-etapa3.
- L3: T1 (Risk: item 1). Independent verify: S1, S4, S7 met, no defects (stage-2 build file at lesson 20 shows lesson-20 slides once, version 2 is not clamped again, stage 1–2 parses identical to the baseline). Native review approved (review-5adcf63f7992dbe4) with advisory R3-partial-stage3-flow (no slides or text for 20–27 yet): delivered by T2/T3 before publishing. Accepted verify advisories: a hand-edited string version skips the clamp; a hand-edited lesson-20 file with passedInLesson > 0 is also clamped.
- L2 (parent decisions): stats keep keying by the typed character (shifted symbols are their own keys: `!` ≠ `1`). Lesson numbering is global (20–27); lesson 28 = stage 3 complete until stage 4 exists, then exercises fall back to src/texts.ts. Compatibility: the stage-2 build writes presented 20 at the stage-2 close, the same value the new build writes after lesson 20's slides — disambiguate with the state `version` (files with version < 2 at lesson 20 and stageClosed 2 get presented clamped to 19). Risk for T1: item 1 → independent verify + native review.
