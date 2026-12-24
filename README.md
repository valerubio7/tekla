# tekla

App de Linux en segundo plano que entrena el tipeo sin mirar con ejercicios cortos durante el día.
Ver [docs/product.md](docs/product.md) para la definición del producto y [docs/technical.md](docs/technical.md) para el diseño técnico.

## Requisitos

Linux con Hyprland (Wayland), `bun`, Rust, `webkit2gtk-4.1` y `gtk-layer-shell`:

```bash
sudo pacman -S --needed rust webkit2gtk-4.1 gtk-layer-shell
```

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

Para cerrarla: `pkill tekla`. El progreso se guarda en `~/.local/state/tekla/state.json`.

## Desarrollo

```bash
bun test                                  # tests de TypeScript
(cd src-tauri && cargo test)              # tests de Rust
bun tauri build --debug --no-bundle       # compilar para probar
TEKLA_DEV_INTERVAL_SECONDS=20 ./src-tauri/target/debug/tekla   # ejercicios cada 20 s
```
