# tekla-vim

Optional Vim course: a Vim simulator inside the exercise card (lessons V1–V18: moving, writing, editing, visual, LazyVim shortcuts), its own progress, a Configuración toggle, and interruptions alternating typing and Vim when it is on. Branch feat/vim.
Product: docs/product.md ("Curso de Vim", "Configuración", commit 528505d). Design: design/ejercicio-vim/01-editor-en-la-tarjeta.html (chosen; 02 and 03 are alternatives), design/system.md. Machinery reused: odd/tasks/tekla-lecciones.md (presentation, keycap keyboard), odd/tasks/tekla-panel.md (settings, panel).

## Specs

- S1 (simulator): "un simulador de vim estaria cool"; Vim semantics on a small buffer, not real Neovim: normal, insert and visual modes; motions `h j k l w b e 0 ^ $ gg G`, counts (`5j`, `3w`), `f F t T ; ,`; insert `i a I A o O` and `Esc`; `x r`; operators `d c y` with motions and `dd cc yy`; text objects `iw aw i" i( i{` (and their `a` forms); `p P`; `u`, `Ctrl-r`, `.`; visual `v V` + operator. Behaviour matches Neovim defaults for these commands on the shown text.
- S2 (lessons): the table in docs/product.md "Curso de Vim": Vim 1 Moverse V1–V5, Vim 2 Escribir V6–V8 ("Sí, así": Escribir before Editar), Vim 3 Editar V9–V14, Vim 4 Visual V15–V16, Vim 5 LazyVim V17–V18 (shortcuts practised as typing only: "pero no es lo mismo neovim q lazyvim no?").
- S3 (exercise): a buffer of 3–6 lines in TypeScript, Rust, Python and Go mixed ("Mezcla TS, Rust, Python y Go"), a task line, mode indicator, key counter "N teclas · ideal I · máx. 2I", keys typed so far; motion lessons target a marked character; pass when the buffer equals the target (motion lessons: cursor on the target) with at most twice the ideal keys ("Texto correcto, con límite de teclas"); over the maximum the attempt restarts (3 attempts, then released like typing exercises); coach "Bien. 11 teclas (ideal 9)." / "Pasaste el máximo. Otra vez.".
- S4 (look): "1 m gusta" → design/ejercicio-vim/01-editor-en-la-tarjeta.html: mini Neovim in the card — file tab, relative line numbers, block cursor, statusline with the mode, keys and counter below; same card shell, theme roles, no outline.
- S5 (progress): own Vim progress, separate from the typing course; next lesson after 8 passed exercises ("8, como el curso de tipeo"); each lesson starts with a presentation (same machinery, keyboard marking its keys).
- S6 (setting and alternation): "Opcional, en paralelo": Configuración › Curso de Vim on/off (default off); when on, interruptions alternate one typing exercise and one Vim exercise; the panel's Progreso shows the Vim course too when it is on.
- S7 (unchanged): the typing course, its progress and existing state.json/settings.json load unchanged; emergency limit, blocking, postpones, no keystroke logging outside the card.

## Tasks

| ID | Task | Specs | Route | Commit |
|---|---|---|---|---|
| T1 | Vim engine (pure, tested): buffer, cursor, modes, the S1 commands, key counting, undo/redo/repeat | S1 | worker | |
| T2 | Vim curriculum + exercise bank (V1–V18, solvable tasks with ideal keys checked against the engine) + Vim progress in state.json (optional field) | S2, S3, S5, S7 | worker + verify | |
| T3 | Setting "Curso de Vim" + Configuración control | S6, S7 | worker | |
| T4 | Vim card UI (design 01) + flow: alternation, keydown capture, presentations, attempts/limit, LazyVim lessons as typing | S3, S4, S5, S6, S7 | worker | |
| T5 | Panel Progreso for the Vim course | S6 | worker | |
| T6 | Docs, build, manual check | all | parent + user | |

## Log

- L1 (user's request): "tengo una idea, nose que opinas, un tutorial de lazyvim? o no?" → "un simulador de vim estaria cool"; "pero no es lo mismo neovim q lazyvim no?"; choices quoted in S1–S6; mockup choice "1 m gusta". Definition 528505d, mockups eab0207.
- L2 (parent decisions): the engine is a pure module with no DOM; normal-mode keys are read from keydown (they produce no insertText), insert-mode text too, so the Vim card handles its own keys; Esc is a Vim key inside the card (the emergency exit is the timer, never a key). Vim progress is a separate optional `vim` field in state.json (absent = not started), so old files load unchanged. Risk for T2: item 1 (new persisted field) → verify.
