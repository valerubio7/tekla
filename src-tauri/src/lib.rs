use gtk_layer_shell::{Edge, KeyboardMode, Layer, LayerShell};
use std::time::Duration;
use tauri::{AppHandle, Manager};

#[tauri::command]
fn quit(app: AppHandle) {
    app.exit(0);
}

// dev: remove in T6. Mirrors webview input events to stderr so a run can be reviewed afterwards.
#[tauri::command]
fn log(line: String) {
    eprintln!("{line}");
}

pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![quit, log])
        .setup(|app| {
            let win = app.get_webview_window("main").unwrap();
            let gtk_win = win.gtk_window()?;
            // Must happen before the window is realized/mapped.
            gtk_win.init_layer_shell();
            gtk_win.set_layer(Layer::Overlay);
            for edge in [Edge::Top, Edge::Bottom, Edge::Left, Edge::Right] {
                gtk_win.set_anchor(edge, true);
            }
            gtk_win.set_keyboard_mode(KeyboardMode::Exclusive);
            // -1: ignore other surfaces' reserved space (the bar) and cover it too.
            gtk_win.set_exclusive_zone(-1);
            win.show()?;
            win.set_focus()?;

            // DEV SAFETY NET: this window grabs the keyboard and blocks Hyprland binds, so the
            // app exits after 3 minutes no matter what. T6 replaces it with a real emergency exit.
            let h = app.handle().clone();
            std::thread::spawn(move || {
                std::thread::sleep(Duration::from_secs(3 * 60));
                h.exit(0);
            });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
