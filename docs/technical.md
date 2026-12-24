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

### Programador

- Un ejercicio cuando pasó 1 hora desde el último completado. Después espera el
  evento `idle` (unos segundos).
- La hora del último ejercicio se guarda en el estado: reiniciar no lo resetea.
- Posponer: vuelve a los 15 minutos, como máximo 2 veces; después es
  obligatorio.
- Compara marcas de tiempo, no temporizadores largos, para no fallar después de
  una suspensión.

### Estado

Un JSON en `~/.local/state/tekla/state.json`:

- etapa actual y progreso,
- estadísticas por tecla y por par de letras (velocidad, errores),
- historial resumido por ejercicio (fecha, ppm, precisión, intentos),
- hora del último ejercicio y posposiciones usadas.

Se escribe de forma atómica (temporal + renombrar) para que un corte no
corrompa el progreso.

### Inicio y salida de emergencia

- Arranque: una línea `o.launch_on_start("tekla")` en
  `~/.config/hypr/autostart.lua`.
- Salida de emergencia: si la ventana bloqueante tiene un error, la computadora
  queda trabada. Un atajo de Hyprland **no sirve**: con el teclado exclusivo,
  los atajos del compositor tampoco funcionan (comprobado en la prueba inicial).
  La salida tiene que estar dentro de la app y no depender de la página web:
  un temporizador en Rust que cierra la ventana si sigue abierta pasado un
  tiempo máximo, más el recurso de una terminal de texto (Ctrl+Alt+F3,
  `pkill tekla`). Es una red de seguridad, no una forma de saltear ejercicios.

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

Después: etapas y contenido, teclas débiles, señal sorpresa, diagnóstico y
vista de progreso.

## Distribución (más adelante)

Un PKGBUILD para el AUR (Omarchy está basado en Arch).
