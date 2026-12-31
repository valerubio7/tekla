# tekla-pendientes

The remaining product items: an idle-time setting, weak letter pairs in practice, a transfer test every 20 exercises, legibility on light desktops, and a ready-to-publish AUR package. Branch feat/pendientes.
Product: docs/product.md ("Configuración", the paragraphs on pairs and the transfer test before "mantenimiento", "Distribución" in docs/technical.md), design/system.md ("Pendiente"). Related: odd/tasks/tekla-panel.md, odd/tasks/tekla-lecciones.md.

## Specs

- S1 (idle setting): "De 3 a 60 s, por defecto 5" — Configuración › Tiempo de inactividad, 3–60 s (default 5); the card appears only after that many seconds without input (today a fixed 3 s, `IDLE_MS` in src-tauri/src/lib.rs); changing it applies without restarting tekla (from the next wait at the latest).
- S2 (weak pairs): "Medir y practicar los débiles (Recomendado)" — record outcomes per letter pair (bigram of consecutive letters in the exercise text) like keyStats, and weight practice text (typing course and maintenance) toward the weakest pairs, as weak keys are weighted today; no new screen.
- S3 (transfer test): "Cada 20 ejercicios, 1 minuto" — every 20 recorded exercises, one interruption is a long real English text typed for 60 seconds; measures ppm and accuracy and compares with the previous test ("38 ppm, +4 desde la última prueba"); it does not count toward lesson progress; results are stored.
- S4 (light desktops): design/system.md "Pendiente: Legibilidad sobre escritorios claros" — the card's text roles must meet their contrast minimums (design/system.md) over a light desktop as well as a dark one.
- S5 (AUR package): "Solo dejarlo listo (Recomendado)" — a PKGBUILD in packaging/ that builds tekla from the repository and installs the binary, the desktop entry and the icon; tested locally with makepkg; publishing to the AUR is the user's step.
- S6 (unchanged): courses, panel, settings, state.json and settings.json compatibility, emergency limit, no keystroke logging.

## Tasks

| ID | Task | Specs | Route | Commit |
|---|---|---|---|---|
| T1 ✅ | Idle setting: settings field + Configuración control + Rust idle timeout re-armed from settings | S1, S6 | worker + native review | (this commit) |
| T2 ✅ | Weak pairs: pair stats in progress (optional field) + weighting in the text generators | S2, S6 | worker + verify + native review | e7c9e51, d6a5471 |
| T3 ✅ | Transfer test: every 20 exercises, 60 s long text, results stored (optional field), comparison line | S3, S6 | worker + verify | 1ce7688, fda18cb |
| T4 ✅ | Light-desktop legibility: measure contrast over light backgrounds, fix the card | S4 | worker | (prev commit) |
| T5 ✅ | AUR PKGBUILD + local makepkg test | S5 | worker + parent check | e6c67ee |
| T6 ✅ | Docs, build, manual check | all | parent + user | 89c03a3 |

## Log

- L1 (user's request): "lo de ejercicios con el codigfo de mis repos no va... contenido en espanol por ahora no. todo lo demas si"; choices quoted in S1–S3, S5. Earlier: "la senal sorpresa no hace falta" (docs PR #8).
- L6: Manual check on the installed build: user said "joya", but the saved state shows the transfer test never completed (since stayed 20, no result; the visit closed after ~30 s) and the idle slider was never changed (no idleSeconds in settings.json). The user chose to open the PR anyway ("Abrir el PR igual"): both stay pending a manual check (covered by tests and independent verify only). Real progress restored from state.json.antes-pendientes.
- L5: T5 PKGBUILD (e6c67ee). The worker died mid-run (process cleanup); its makepkg ran out of space in the 3.6 G tmpfs /tmp. Re-run by the parent in a project-local dir with `makepkg -f --nodeps` (bun is installed in ~/.bun, not via pacman; `extra/bun` exists, so makedepends is right for AUR users): success in 10 min; package holds only /usr/bin/tekla, the desktop entry and the icon; no missing libraries; namcap not installed. The worker had put the user's email in the Maintainer line — removed (privacy, public repo). License is missing (no LICENSE file): the user's decision before publishing.
- L4: T3 (1ce7688). Independent verify: parsing/logic met, but S3 unmet with cardMinutes=1 (the test never restarted the emergency clock, so it could never finish) → fixed in fda18cb (transfer visits get at least 2 minutes and the clock restarts at the first key), verified (S3, S6, item 2 met; worst case about 2× the visit limit). Native review unavailable: the provider stops with managed_assets_outdated (stale asset sha256:5b80…) even after the user-approved `gentle-ai sync --agent pi`; lineage review-f6f74642edc89afe left open in reviewing state.
- L3: T1 idle (32ca662, 0edfdbc): native review approved (review-5174eca12818d7f9, item 4 concurrency) with R3-idle-send-not-retried → fixed in 0edfdbc; R3-rearm-untested accepted (Wayland re-arm needs the manual check). T2 pairs (e7c9e51): independent verify S2/S6 met (96 old files byte-identical; weighting ×1.3–4.3; lesson 19/26/27 fixed samples ignore weak pairs as they ignore weak keys); native review approved (review-d2e5c5824d54172e) with R3-001 (fast exit not O(1)) → d6a5471. T4 light desktops (a799df7): correction now targets the card over black and white desktops; 0 contrast failures over 26 palettes; default pending #5e5e5e → #6d6d6d.
- L2 (parent notes): idle is detected in Rust with ext-idle-notify (`IDLE_MS = 3000`, src-tauri/src/lib.rs:31); the card opacity is 0.92 (src/card.css:13, design/system.md). Risks: T2 and T3 add persisted fields (item 1) → verify; T5 is delivery (item 5) → verify; T1 touches the Rust idle thread.
