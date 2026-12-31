# tekla — Diseño técnico

Estado: borrador v0. Producto: [product.md](product.md).

## Stack

**Tauri v2**: interfaz web (TypeScript + Vite, sin framework) y una capa chica
en Rust para lo que el navegador no puede hacer.

Herramientas: **bun** para todo el lado JavaScript (dependencias, scripts, CLI
de Tauri, tests); **cargo** para el lado Rust, que Tauri invoca solo.

Se eligió sobre Quickshell/QML (que ya resuelve ventana bloqueante e
inactividad en Omarchy) para trabajar con tecnología web. El costo es instalar
Rust, WebKitGTK y gtk-layer-shell, y escribir algo de Rust.

### Requisitos del sistema

No están instalados hoy:

- Rust (`rustup` o el paquete `rust`).
- `webkit2gtk-4.1`: Tauri v2 lo necesita en Linux.
- `gtk-layer-shell` (GTK3): para la ventana bloqueante. El `gtk4-layer-shell`
  instalado es otra librería y no sirve.

## Arquitectura

Un solo proceso Tauri que vive en segundo plano con una única ventana, oculta
la mayor parte del tiempo.

```
┌──────────────────── Frontend (TypeScript) ────────────────────┐
│ engine/      lógica pura: ejercicios, precisión, ppm,          │
│              intentos, etapas, teclas débiles (testeable)      │
│ scheduler    una hora desde el último ejercicio → espera       │
│              inactividad → muestra el ejercicio                │
│ ui/          pantalla del ejercicio y feedback del entrenador  │
└──────────────── comandos y eventos de Tauri ──────────────────┘
┌──────────────────────── Backend (Rust) ───────────────────────┐
│ overlay      ventana como capa overlay (layer-shell) con       │
│              teclado exclusivo; mostrar / ocultar              │
│ idle         eventos "inactivo" / "activo" vía Wayland         │
│              (ext-idle-notify-v1), nunca lee teclas            │
│ keyboard     distribución y compose desde hyprctl              │
│ storage      leer / guardar el estado en JSON de forma atómica │
└───────────────────────────────────────────────────────────────┘
```

Regla: **toda la lógica de aprendizaje vive en TypeScript**. Rust solo expone
capacidades del sistema. Así lo que más cambia se escribe en lo que ya conocés y
se testea sin levantar la app.

### Contrato entre frontend y backend

| Rust → TS | Qué hace |
|---|---|
| comando `show_overlay()` / `hide_overlay()` | Muestra u oculta la ventana bloqueante |
| comando `keyboard_info()` | `{ layout, keymap, kbOptions }` desde `hyprctl devices -j` y `hyprctl getoption input:kb_options -j` |
| comando `load_state()` / `save_state(json)` | Lee y escribe `~/.local/state/tekla/state.json` (escribe a un temporal y renombra) |
| evento `idle` / `active` | El usuario lleva N segundos sin tocar nada / volvió |

## Piezas

### Ventana bloqueante

- La ventana GTK de Tauri se convierte en superficie layer-shell: capa
  `Overlay`, anclada a los cuatro bordes y con teclado `Exclusive`.
- Con "Bloquear el escritorio" apagado, cada aparición usa teclado
  `OnDemand` (la tarjeta recibe el teclado al hacerle clic) y un clic en el
  fondo, que empiece y termine fuera de la tarjeta, la quita: cuenta como
  posponer, o como no aprobado si no quedan posposiciones. El desenfoque y el
  aspecto son los mismos en los dos modos (`show_overlay` en `src-tauri/src/lib.rs`).
- Lo que se tipea solo se lee con eventos del DOM dentro de esa ventana. La ñ y
  las tildes llegan como texto compuesto (`input` / `compositionend`).
- Patrón comunitario, no oficial de Tauri (tauri-apps/tauri#2083). **Riesgo
  principal**: se prueba primero (ver Prueba inicial).

### Inactividad

- Protocolo Wayland `ext-idle-notify-v1`: avisa cuando no hay actividad de
  ningún tipo (teclado o mouse) durante N segundos. No expone qué se tipea.
- Debe ignorar los avisos de "no inactivar" de los reproductores de video,
  porque el producto no hace excepciones. La versión 2 del protocolo tiene
  `get_input_idle_notification`, que los ignora. Sin verificar si Hyprland
  0.57 la soporta.
- El tiempo es un ajuste (3 a 60 s, por defecto 5). La página lo manda con
  `set_idle_seconds`; el hilo de inactividad lo despierta con un `sync` de
  Wayland, destruye la notificación y crea otra con el tiempo nuevo, y emite
  `active` para que nadie quede trabado en "inactivo".

### Programador

- Un ejercicio cuando pasó 1 hora desde el último completado. Después espera el
  evento `idle` (unos segundos).
- La hora del último ejercicio se guarda en el estado: reiniciar no lo resetea.
- Posponer: vuelve a los 15 minutos, como máximo 2 veces por defecto; el
  límite se configura (0 a 5 o sin límite) y se relee antes de cada ejercicio
  (`setPostponeLimit` en `src/scheduler.ts`). Después es obligatorio.
- Compara marcas de tiempo, no temporizadores largos, para no fallar después de
  una suspensión.

### Estado

Un JSON en `~/.local/state/tekla/state.json`:

- `version` y `progress` (desde las lecciones): lección actual, ejercicios
  aprobados en la lección, los últimos 30 aciertos o errores de cada tecla, la
  velocidad de los últimos 3 aprobados y la última presentación mostrada
  (`src/curriculum.ts`),
- historial resumido por ejercicio (fecha, texto, resultado, ppm, precisión,
  intentos),
- hora del último ejercicio y posposiciones usadas.

Se escribe de forma atómica (temporal + renombrar) para que un corte no
corrompa el progreso. `version` y `progress` son opcionales al leer: un archivo
anterior a las lecciones carga sin cambios y empieza en la lección 1, y un
`progress` inválido se descarta (vuelve a la lección 1) sin perder el historial
(`src/state.ts`). `progress.pairStats` guarda los últimos 30 aciertos de
cada par de letras, y `transfer` el contador hasta la próxima prueba de
transferencia y sus últimos 20 resultados (`src/transfer.ts`). Los dos son
opcionales: un archivo sin ellos carga igual.

### Lecciones

- `src/curriculum.ts`: las lecciones 1–16 (etapa 1), 17–19 (etapa 2) y 20–27
  (etapa 3) y la regla para pasar de lección: al menos 8 ejercicios aprobados,
  la mediana de los últimos 3 aprobados ≥ 20 ppm (etapa 1) o ≥ 25 ppm (etapas 2
  y 3), y el acierto de lo que la lección enseña: cada tecla nueva (etapa 1 y
  lecciones 20–25), cada letra (17), las últimas 30 mayúsculas en orden,
  `capsRing` (18), nada extra (19, 26 y 27). Los cierres de etapa se anotan
  aparte (`stageClosed`). Compatibilidad con versiones anteriores: un
  `state.json` en la lección 17 sin `stageClosed` se lee como "falta el cierre
  de la etapa 1"; uno con `version` < 2 en la lección 20, `stageClosed` 2 y
  `presented` 20 se lee como "faltan las diapositivas de la lección 20"
  (`STATE_VERSION` 2 en `src/main.ts`).
- `src/lessonText.ts` (etapa 1), `src/stage2Text.ts` (etapa 2) y
  `src/stage3Text.ts` + `src/codeSamples.ts` (etapa 3) + `src/words.ts`: el
  texto de cada ejercicio, siempre en inglés.
- `src/presentation.ts` + `src/keyboard.ts`: las diapositivas de cada lección
  y el teclado dibujado (diseño: `design/presentacion-leccion/03-toca-para-seguir.html`).
  Para una mayúscula o un símbolo con Shift se marcan su tecla y el Shift
  opuesto; si se usa el Shift de la misma mano, cuenta como bien y el entrenador
  avisa.
- Después de la lección 27 (lección 28 = curso completo), los ejercicios de
  mantenimiento mezclan frases, texto con símbolos, código y comandos, con más
  peso para las teclas débiles (`maintenanceText` en `src/texts.ts`).

### Curso de Vim

- `src/vim/engine.ts` (+ `motions.ts`, `objects.ts`): un simulador de Vim puro,
  sin DOM, con los comandos del curso. Se comparó contra Neovim 0.12 real
  (`nvim --headless --clean`): `src/vim/nvim-parity.test.ts` guarda esos
  resultados. Diferencias aceptadas (en la cabecera del motor): tabs e
  indentación, porque los ejercicios usan solo espacios, como LazyVim.
- `src/vim/curriculum.ts` + `src/vim/exercises.ts`: las lecciones V1–V18 y el
  banco de ejercicios; un test corre cada solución en el motor y comprueba que
  llega al objetivo con la cantidad ideal de teclas. V17–V18 (LazyVim) son
  ejercicios de tipeo.
- `src/vim/progress.ts`: el progreso propio (campo opcional `vim` de
  `state.json`; ausente = sin empezar). `src/vim/flow.ts` y `src/vim/card.ts`:
  la alternancia con el tipeo y la tarjeta (diseño:
  `design/ejercicio-vim/01-editor-en-la-tarjeta.html`). Las teclas de la tarjeta
  de Vim se leen en `keydown`; Esc es una tecla de Vim y la salida de emergencia
  sigue siendo el reloj.

### Inicio y salida de emergencia

- Arranque: una línea `o.launch_on_start("tekla")` en
  `~/.config/hypr/autostart.lua`.
- Salida de emergencia: si la ventana bloqueante tiene un error, la computadora
  queda trabada. Un atajo de Hyprland **no sirve**: con el teclado exclusivo,
  los atajos del compositor tampoco funcionan (comprobado en la prueba inicial).
  La salida tiene que estar dentro de la app y no depender de la página web:
  un temporizador en Rust que esconde la ventana si sigue visible más del
  tiempo de la tarjeta (3 minutos por defecto, configurable de 1 a 10; el
  ejercicio cuenta como no aprobado), más el recurso de una terminal de texto
  (Ctrl+Alt+F3, `pkill tekla`). Es una red de seguridad, no una forma de
  saltear ejercicios. Con el teclado exclusivo siempre hay límite: si falta o
  es inválido, vale 3 minutos (`emergency_limit`, con test). Sin bloquear no
  hay límite, porque no hay teclado atrapado.
  Cuando una lección empieza con su presentación, las diapositivas tienen su
  propio límite y el reloj vuelve a empezar con el ejercicio (comando
  `restart_overlay_clock`): la tarjeta puede quedar como máximo el doble del
  límite. Si se corta durante las diapositivas, no se anota ejercicio y la
  presentación se vuelve a mostrar.

### Panel

- `tekla settings` abre una ventana normal de 1280×800 con tres secciones
  (`settings.html`, `src/settings/`): Progreso (lee `state.json` con
  `load_state`, cálculos en `src/progressView.ts`), Configuración (bloquear,
  tiempo de la tarjeta, posponer, curso de Vim) y Apariencia (tema, radio). Si
  el curso de Vim está activado, Progreso suma su avance (`src/vim/progressView.ts`). Diseño:
  `design/panel-amplio/01-barra-lateral.html`.
- `~/.config/tekla/settings.json` guarda `theme`, `radius`, `block`,
  `cardMinutes`, `postpones`, `vim` e `idleSeconds`. Cada campo se valida aparte: uno faltante o
  inválido vuelve a su valor por defecto (`src/settings.ts`).

## Tests

- `engine/`: tests unitarios con `bun test` (precisión, ppm, intentos,
  progreso de etapa, teclas débiles).
- Rust: tests de la lectura de `hyprctl` y de la escritura atómica.
- Ventana, inactividad y compose: prueba manual en Hyprland, con pasos escritos.

## Prueba inicial (descartable)

Antes de construir, confirmar en Hyprland 0.57:

1. Una ventana Tauri como overlay layer-shell con teclado exclusivo.
2. Tipear `ñ` y `á` con compose dentro de esa ventana y verlas llegar como texto.
3. Recibir eventos `idle` / `active` desde Rust.
4. Que el atajo de emergencia cierre la app con la ventana abierta.

Si 1 o 2 fallan, se vuelve a evaluar el stack (Quickshell/QML era la alternativa).

## Orden de construcción

1. Prueba inicial.
2. Motor: precisión, ppm, intentos, con tests.
3. Ventana del ejercicio con textos fijos.
4. Programador: hora, inactividad, posposición.
5. Estado persistente y detección de teclado.
6. Inicio automático y salida de emergencia.

7. Etapa 1: lecciones, presentación y progreso (`odd/tasks/tekla-lecciones.md`).
8. Panel con Progreso, Configuración y Apariencia (`odd/tasks/tekla-panel.md`).
9. Etapa 2 (`odd/tasks/tekla-etapa-2.md`) y etapa 3 (`odd/tasks/tekla-etapa-3.md`).
10. Curso de Vim (`odd/tasks/tekla-vim.md`).

Después: pares de letras.

## Datos verificados en Hyprland 0.57

- La ventana tapa la barra solo con `set_exclusive_zone(-1)`.
- El teclado exclusivo bloquea también los atajos de Hyprland.
- WebKitGTK termina el compose con un `compositionend` vacío y entrega la
  letra ("ñ") como `insertText` un milisegundo después: solo se leen los
  `insertText` fuera de una composición.
- Hyprland ofrece ext-idle-notify v2 (`get_input_idle_notification`).
- El temporizador de JavaScript sigue corriendo con la ventana oculta.
- Versiones fijadas: tauri 2.11.6, tauri-macros 2.6.3, gtk 0.18,
  gtk-layer-shell 0.8.2. gtk-layer-shell impide pasar a Tauri 2.13 o posterior
  (usa gtk 0.19).

## Desarrollo

- Tests: `bun test` y `cargo test` (en `src-tauri/`).
- Compilar para probar: `bun tauri build --debug --no-bundle`.
- `TEKLA_DEV_INTERVAL_SECONDS=20` acorta la hora y la posposición a 20
  segundos, solo para probar a mano.
- tekla escribe en stderr mensajes de funcionamiento (inactividad, ejercicio
  mostrado, estado), nunca las letras que se tipean.

## Distribución

`packaging/aur/PKGBUILD` arma el paquete `tekla-git` desde el repositorio de
GitHub (rama principal): compila con `bun tauri build --no-bundle` e instala
`/usr/bin/tekla`, la entrada del lanzador y el ícono. El mensaje de instalación
explica cómo agregarla al inicio de Hyprland. Falta definir la licencia antes de
publicarlo en el AUR (hoy `custom`, sin archivo LICENSE).
