# tekla-settings

Settings panel for tekla: a normal window opened from the Omarchy app launcher with two settings (Tema and corner radius) and a live sample card; the background app applies them from the next exercise.
Design: design/panel-configuracion/02-muestra-arriba.html (chosen), design/system.md (tokens, radius-dependent insets, rule clipped by the card). Product: docs/product.md ("Configuración"). Previous features: odd/tasks/tekla-mvp.md, odd/tasks/tekla-floating-card.md (Logs hold verified platform facts).

## Specs

- S1 (opening): "Desde el lanzador de apps" — an app entry "tekla" in the Omarchy launcher opens the settings window.
- S2 (settings): "Nada más por ahora" besides radius and colors; colors became: "no quiero la opciopn de personalizar la paleta, solo por defecto o tema del sistema q serian los de omarchy y q no me muestre los colores .  el campo no deberia ser colores sino Tema, y deberia ser por defecto o omarchy". Tema = "Por defecto" | "Omarchy" (default Omarchy; shows only the active theme name); radius: "q tenga mas rango el radio ese" → 0–64 px, default 0.
- S3 (preview): "Tarjeta de muestra en el panel"; only the typing state: "solo muestra la opcion escribiendo pero no muestre el boton de eescirbiendo  y lo de tecla erronea ni lo otro, deja solo uno por defecto".
- S4 (layout): "la B" — design/panel-configuracion/02-muestra-arriba.html: preview band on top, settings row below; the window itself follows the chosen Tema.
- S5 (radius rendering): the top rule follows the rounded corners ("el radio no se modifica correctamente segun veo"), and "con el ajuste del radio el texto y logo tendria q ajustarse un poco porque queda feo" (insets from design/system.md) — in the panel preview AND in the real exercise card.
- S6 (saving): saved automatically; status "Guardado. Se aplica en el próximo ejercicio."; "Restablecer" → radius 0, Tema Omarchy.
- S7 (unchanged): exercise behaviour, input handling, scheduler, state, theme correction, Hyprland blur handling and no keystroke logging keep working.

## Tasks

| ID | Task | Specs | Route | Commit |
|---|---|---|---|---|
| T1 ✅ | `tekla settings` mode + settings window (B), settings file, daemon applies settings before each exercise, radius fixes in the card, desktop entry + icon files | S1-S7 | worker + parent fixes | 62eff10 |
| T2 ✅ | User installs the desktop entry and icon, manual check | S1, S4 | parent + user | 5c5a074 |

## Log

- L1 (user's request): "vamos a el panel de configuracion"; layout choice: "la B".
- L3: Manual check: "no me gusta q la tarjeta tenga contorno" → card border and the 1px ring in the shadow removed; states read from marks, error block and coach (5c5a074). Extra settings asked then postponed: "bueno no vamos a gregar nada de eso por ahora" (recorded in docs/product.md, Ideas). Final: "si ya quedo". Verified: installed binary equals the release build, desktop entry Exec=~/.local/bin/tekla settings and icon installed, background tekla running, ~/.config/tekla/settings.json written by the panel.
- L2 (technical decisions by the parent): the panel is a separate process (`tekla settings`) that writes `$XDG_CONFIG_HOME/tekla/settings.json` (fallback `~/.config/tekla/settings.json`) atomically; the background app reads it before each exercise, so no IPC is needed. The Omarchy theme keeps being read once at startup (product decision "en la proxima"); the "Omarchy" option is unavailable when not on Omarchy.
