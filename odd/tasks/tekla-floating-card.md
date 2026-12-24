# tekla-floating-card

Replace the full-screen black exercise with the designed floating card: transparent overlay, card that slides from the top, typewriter font, designed interior, logo, and colors from the active Omarchy theme.
Design reference: design/system.md (tokens and components), design/interior-tarjeta/04-combinada.html (interior), design/floating-exercise/04-desde-arriba-al-centro.html (shape and motion), design/system.html (logo C SVG and its .g/.bk/.sh helpers). Product: docs/product.md. Previous feature: odd/tasks/tekla-mvp.md (Log L4, L8 hold verified platform facts).

## Specs

- S1 (floating card): "si quiero q bloquee el uso de la pc pero no quiero q ocupe toda la pantalla sino que sea como una ventana flotante q aparece, con alguna animacion fluida". The layer-shell overlay keeps covering the screen and keeps the exclusive keyboard, but is transparent; only the card is drawn.
- S2 (shape and motion, user's copied prompt): "ancho 1060px, radio de esquina 0px, entrada de 1000ms (salida 600ms) con la curva \"Resorte suave\" cubic-bezier(.22,1.1,.36,1), fondo oscurecido al 0% y desenfoque de 5px. La tarjeta entra desde el borde superior y se asienta en el centro; sale subiendo." Plus: "aunqeu el ancho y largo debe ser variabnle ya que depende del texto" (min 560px, max 1060px, wraps then grows), lines centered also multi-line ("con varias lineas no me gusta, tambien deberia estar centrado"), card opacity "la quiero en 50%".
- S3 (typography and logo): typewriter font, bundled (Courier Prime, OFL, in src/assets/fonts/); logo "el logo sera la opcion C (nada q cambiar)", tinted with the accent ("que tome el color del tema").
- S4 (interior, design/interior-tarjeta/04-combinada.html): "me gusta el design de la tarjeta 1 pero me gusta como se marca el error en la tarjeta 2 y me gusta como aparece el texto en la tarjeta 3.. ademas me gustaria q el guion q marca la posicion actual parpadee"; no "Teclado bloqueado" ("el aviso de teclado bloqueado eliminalo"); top padding 104px so the text is centered ("ahi si me gusta"); pending text #5e5e5e in the default palette ("menos" ×3, accepted below WCAG).
- S5 (colors): "recorda q en omarchy se tiene q tomar el tema q se este usando"; theme read at startup ("en la proxima"); outside Omarchy, the default palette of design/system.md.
- S6 (postpone): "Posponer (quedan N)" stays available until the exercise ends, also between attempts ("Hasta que termina el ejercicio").
- S7 (unchanged behaviour): the verified input handling (feed only `insertText` outside composition), scheduler, state, 3-minute safety net, idle detection and no keystroke logging keep working.

## Tasks

| ID | Task | Specs | Route | Commit |
|---|---|---|---|---|
| T1 | Floating card UI: transparent overlay, card with tokens, font, motion, interior, logo, hide after the exit animation, layer namespace `tekla` | S1-S4, S6, S7 | worker (UI) | |
| T2 | Theme colors: read the active Omarchy theme, map and correct roles, fallback palette (pure TS + Rust command, tested) | S5 | worker (theme), parallel with T1 | |
| T3 | Integrate T2 into T1, build, manual check by the user, Hyprland blur rule instructions | S1-S7 | parent | |

## Log

- L1 (user's request): "Implementarlo en la app" (after "El diseño del ejercicio está cerrado. ¿Qué hacemos ahora?").
- L2: Courier Prime Regular/Bold and OFL.txt downloaded from github.com/google/fonts (ofl/courierprime) into src/assets/fonts/. sha256: Regular 72f79337…, Bold ff1f3878…, OFL 9a755af0….
- L3: Role mapping decided by the parent for themes (follows design/system.md where success = accent and coach is near-neutral): surface←background, border←muted, typed←foreground, pending←dark_foreground, coach←light_foreground, secondary←muted, accent/cursor/success←accent, error←red. Correction: error falls back to the default #ff6370 when the theme red is not reddish; contrast is raised toward the foreground until each role meets its minimum against the theme background (typed/coach/secondary 4.5, accent/cursor/error 3, pending 2.7, the user's accepted default level).
