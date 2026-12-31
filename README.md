# tekla

App de Linux en segundo plano que entrena el tipeo sin mirar con ejercicios cortos durante el día.
Empieza en la lección 1 de la etapa 1 (las teclas de a pares, fila por fila); cada lección nueva arranca con una presentación en la misma tarjeta.
Ver [docs/product.md](docs/product.md) para la definición del producto y [docs/technical.md](docs/technical.md) para el diseño técnico.

## Requisitos

Linux con Hyprland (Wayland), `bun`, Rust, `webkit2gtk-4.1` y `gtk-layer-shell`:

```bash
sudo pacman -S --needed rust webkit2gtk-4.1 gtk-layer-shell
```

## Instalar desde el AUR (cuando esté publicado)

El paquete está listo en `packaging/aur/` pero todavía no está publicado. Cuando lo esté:

```bash
yay -S tekla-git
```

Mientras tanto se puede armar a mano desde esa carpeta con `makepkg -si`.

## Instalar

```bash
bun install
bun tauri build --no-bundle
install -Dm755 src-tauri/target/release/tekla ~/.local/bin/tekla
```

Para que arranque sola, agregá esta línea a `~/.config/hypr/autostart.lua` (con la ruta completa, reemplazando `<usuario>`):

```lua
o.launch_on_start("/home/<usuario>/.local/bin/tekla")
```

Para abrir el panel de configuración desde el lanzador de apps de Omarchy (entrada "tekla"), instalá la entrada y el ícono:

```bash
sed "s|^Exec=.*|Exec=$HOME/.local/bin/tekla settings|" packaging/tekla.desktop > ~/.local/share/applications/tekla.desktop
install -Dm644 packaging/tekla.svg ~/.local/share/icons/hicolor/scalable/apps/tekla.svg
```

El panel también se abre con `tekla settings`. Tiene tres secciones: Progreso (tu lección y lo que te falta para pasar), Configuración (si la tarjeta bloquea el escritorio, cuánto tiempo se queda, cuántas veces se puede posponer y el curso de Vim opcional, que alterna ejercicios de tipeo y de Vim) y Apariencia (tema y radio). Guarda los cambios solos en `~/.config/tekla/settings.json` y la app los aplica desde el próximo ejercicio.

Para cerrarla: `pkill tekla`. El progreso se guarda en `~/.local/state/tekla/state.json`.

## Desarrollo

```bash
bun test                                  # tests de TypeScript
(cd src-tauri && cargo test)              # tests de Rust
bun tauri build --debug --no-bundle       # compilar para probar
TEKLA_DEV_INTERVAL_SECONDS=20 ./src-tauri/target/debug/tekla   # ejercicios cada 20 s
```
