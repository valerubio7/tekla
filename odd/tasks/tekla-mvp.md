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

## Tasks

| ID | Task | Specs | Route | Commit |
|---|---|---|---|---|
| T1 | Throwaway spike: Tauri layer-shell overlay with exclusive keyboard, compose input, idle events (spike/, not committed) | S1, S2, S4, S6, S9 | worker + manual check by user | — |
| T2 | Engine: accuracy, WPM, attempts, with bun tests | S2 | pending | |
| T3 | Exercise window with fixed texts | S1, S2 | pending | |
| T4 | Scheduler: hourly, idle wait, postpone | S1, S2, S3, S8 | pending | |
| T5 | Persistent state and keyboard detection | S4 | pending | |
| T6 | Autostart and emergency exit | S1, S6 | pending | |

## Log

- L1 (user's original request): "Mira, te comento mi idea. Te la comento no para que la tomes y como fuente de verdad, sino para que me asesores y la definamos juntos. Yo lo que quiero hacer es una aplicación del sistema o de escritorio o, o un paquete, no sé cómo se hace, porque nunca hice algo que no sea aplicación web. ¿Entendés? Yo lo que quiero es aprender dactilografía y aprender a escribir en el teclado sin mirar y aprender a escribir mucho más rápido. Entonces se me ocurre crear una aplicación donde tenga muchos ejercicios, pero que vos no tengas que entrar manualmente a la aplicación para hacerlo, sino que la aplicación actúe en el sistema o en segundo plano y cada cierto tiempo o cada algún algoritmo te aparece en la pantalla un ejercicio a resolver. Y hasta que no resolves ese ejercicio no podés avanzar, ¿me entendés? Es como algo que tenés que hacer eso sí. Y no sé primero que no sé cómo se llaman estas aplicaciones, ¿me entendés? No sé en qué formato tiene que ir, no sé nada. Quiero que me asesores. No quiero que tomes mi idea como fuente de verdad, sino que me asesores en cuanto a la idea para darle la forma. Y ahí sí definir el producto."
- L2: Product decisions recorded in docs/product.md (personality "Entrenador exigente", progress "Niveles o etapas", content ES/EN/code/terminal, name "Queda tekla").
- L3: Environment: Hyprland 0.57.2 (Lua config), layout us, kb_options omarchy:shift_caps_compose; user installed rust 1.100.1, webkit2gtk-4.1 2.54.3, gtk-layer-shell 0.10.1.
