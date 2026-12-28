# tekla-etapa-2

Stage 2 (Fluidez) in English: lessons 17 (real words), 18 (capitals with the opposite Shift), 19 (full sentences), its presentation and unlock rule, and the panel's Progreso for stage 2. Branch feat/etapa-2, stacked on feat/panel.
Product: docs/product.md ("Etapas", "Lecciones de la etapa 2"). Previous: odd/tasks/tekla-lecciones.md (stage 1 machinery), odd/tasks/tekla-panel.md (panel, English-only content S9).

## Specs

- S1 (lessons): "bueno ahora volveme a deifnir la etapa 2" → 17 palabras reales en minúscula (`people would think about water`), 18 mayúsculas con Shift en la mano opuesta (`New York is far from London`), 19 frases completas (`I don't think it's ready, but we can try.`); all English ("Solo inglés, sacar el ajuste"); no digits or symbols beyond `. , '` (stage 3).
- S2 (presentation): same machinery as stage 1 (design/presentacion-leccion/03-toca-para-seguir.html). 17: one Enter slide "Ya sabés todas las letras. Ahora, palabras reales. Leé la palabra entera antes de tipearla." 18: "Mayúsculas: Shift con la mano opuesta." (both Shift keys highlighted, "meñique"), then "Tocá la F mayúscula: Shift derecho + f." (waits `F`) and "Ahora la J: Shift izquierdo + j." (waits `J`). 19: "Frases completas: mayúscula al empezar y punto al terminar." Stage-2 close: "Fluidez completa. Ahora, símbolos." The stage-1 close slide still comes when lesson 16 is completed. "Programala directamente": no new mockup; the drawn keyboard marks the letter and the opposite Shift together for a capital.
- S3 (Shift hand): "Solo un aviso del entrenador (Recomendado)": a capital typed with the Shift of the same hand as the letter counts as correct and the coach says "Shift con la otra mano." (slides and exercises).
- S4 (unlock): "8, como en la etapa 1 (Recomendado)", "Fija en 25 ppm (Recomendado)": ≥8 passed exercises in the lesson, median best-attempt WPM of the last 3 passed ≥25, and 95 % on what the lesson teaches: 17 each letter over its last 30 appearances; 18 the capitals (all uppercase letters together) over their last 30 appearances; 19 the text itself (the passed exercises already require ≥95 %).
- S5 (text): 17 common lowercase English words weighted to weak letters and frequent bigrams (`th`, `he`, `in`, `er`); 18 capitalised words (names, places, sentence starts) mixed with lowercase words; 19 full English sentences with capital, comma, period, apostrophe. First exercise of each lesson shows the keyboard marking the next key (for a capital: the letter and the opposite Shift).
- S6 (panel): Progreso shows the current stage: "Etapa 2 · Fluidez", its 3 lessons and its conditions, in the same terse style (odd/tasks/tekla-panel.md S3b).
- S7 (unchanged): stage 1, exercise pass/retry/release, settings, scheduler, no keystroke logging; existing state.json loads (a progress at lesson 17 written by the stage-1-only build meant "stage 1 done": it must now start stage 2 with the stage-1 close slide, not skip it).

## Tasks

| ID | Task | Specs | Route | Commit |
|---|---|---|---|---|
| T1 ✅ | Curriculum + progress: lessons 17–19, per-stage thresholds (20/25 ppm), lesson-specific accuracy rule, stage boundaries, state compatibility | S1, S4, S7 | worker + verify + native review | 40ae809 |
| T2 ✅ | Stage-2 content: English word lists with bigram weighting, capitalised words, sentences; generator per lesson | S5 | worker | cac020b |
| T3 ✅ | Presentation + flow: slides 17–19 and stage-2 close, Shift-hand detection and coach notice, keyboard marking letter + opposite Shift | S2, S3, S5, S7 | worker | (this commit) |
| T4 ✅ | Panel Progreso for stage 2 | S6 | worker | (this commit) |
| T5 ✅ | Docs, build, manual check | all | parent + user | 32f36f4 |

## Log

- L1 (user's request): "bueno ahora volveme a deifnir la etapa 2"; choices: "Fija en 25 ppm (Recomendado)", "Solo un aviso del entrenador (Recomendado)", "8, como en la etapa 1 (Recomendado)"; "Programala directamente". Definition commit ef40f7a.
- L3: Manual check by the user on the installed build, starting from a lesson-17 progress as the previous build wrote it (presented 16, no stageClosed): stage-1 close, lesson 17 slide, exercises and the panel's "Etapa 2 · Fluidez": "todo joya". Lesson 18 (Shift hand) was not exercised by hand; covered by tests. Real progress restored from state.json.antes-etapa2.
- L2 (parent decisions): stats keep keying by the expected character, so capitals are their own keys (`F` ≠ `f`); lesson 18's rule aggregates the last 30 uppercase outcomes. Lesson numbering is global (17–19); lesson 20 = stage 2 complete until stage 3 exists, then exercises fall back to src/texts.ts. Risk for T1: item 1 (meaning of a stored progress at lesson 17 changes).
