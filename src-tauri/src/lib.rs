mod persist;

use gtk_layer_shell::{Edge, KeyboardMode, Layer, LayerShell};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};
use wayland_client::{
    Connection, Dispatch, QueueHandle,
    globals::{GlobalListContents, registry_queue_init},
    protocol::{wl_registry, wl_seat},
};
use wayland_protocols::ext::idle_notify::v1::client::{
    ext_idle_notification_v1::{self, ExtIdleNotificationV1},
    ext_idle_notifier_v1::ExtIdleNotifierV1,
};

const IDLE_MS: u32 = 3000;

/// When the overlay was shown, or None while hidden. Read by the dev safety net below.
#[derive(Default)]
struct OverlayState(Mutex<Option<Instant>>);

#[tauri::command]
fn show_overlay(app: AppHandle) -> Result<(), String> {
    let win = app.get_webview_window("main").ok_or("no main window")?;
    *app.state::<OverlayState>().0.lock().unwrap() = Some(Instant::now());
    win.show().map_err(|e| e.to_string())?;
    win.set_focus().map_err(|e| e.to_string())
}

#[tauri::command]
fn hide_overlay(app: AppHandle) -> Result<(), String> {
    hide(&app)
}

fn hide(app: &AppHandle) -> Result<(), String> {
    *app.state::<OverlayState>().0.lock().unwrap() = None;
    let win = app.get_webview_window("main").ok_or("no main window")?;
    win.hide().map_err(|e| e.to_string())
}

// DEV ONLY: `TEKLA_DEV_INTERVAL_SECONDS=20` replaces the 60-minute interval so a human can test
// quickly. Returns milliseconds, or null when unset/invalid (frontend then uses 60 minutes).
#[tauri::command]
fn dev_interval_ms() -> Option<u64> {
    let secs: u64 = std::env::var("TEKLA_DEV_INTERVAL_SECONDS").ok()?.parse().ok()?;
    Some(secs * 1000)
}

// dev: remove in T6. Mirrors webview input events to stderr so a run can be reviewed afterwards.
#[tauri::command]
fn log(line: String) {
    eprintln!("{line}");
}

// Idle detection: our own Wayland connection, separate from the one GTK uses, on its own thread.
struct IdleState {
    app: AppHandle,
}

impl Dispatch<wl_registry::WlRegistry, GlobalListContents> for IdleState {
    fn event(_: &mut Self, _: &wl_registry::WlRegistry, _: wl_registry::Event, _: &GlobalListContents, _: &Connection, _: &QueueHandle<Self>) {}
}
impl Dispatch<wl_seat::WlSeat, ()> for IdleState {
    fn event(_: &mut Self, _: &wl_seat::WlSeat, _: wl_seat::Event, _: &(), _: &Connection, _: &QueueHandle<Self>) {}
}
impl Dispatch<ExtIdleNotifierV1, ()> for IdleState {
    fn event(_: &mut Self, _: &ExtIdleNotifierV1, _: <ExtIdleNotifierV1 as wayland_client::Proxy>::Event, _: &(), _: &Connection, _: &QueueHandle<Self>) {}
}
impl Dispatch<ExtIdleNotificationV1, ()> for IdleState {
    fn event(state: &mut Self, _: &ExtIdleNotificationV1, event: ext_idle_notification_v1::Event, _: &(), _: &Connection, _: &QueueHandle<Self>) {
        let name = match event {
            ext_idle_notification_v1::Event::Idled => "idle",
            ext_idle_notification_v1::Event::Resumed => "active",
            _ => return,
        };
        let _ = state.app.emit(name, ());
    }
}

fn run_idle(app: AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    use wayland_client::Proxy;
    let conn = Connection::connect_to_env()?;
    let (globals, mut queue) = registry_queue_init::<IdleState>(&conn)?;
    let qh = queue.handle();
    let seat: wl_seat::WlSeat = globals.bind(&qh, 1..=1, ())?;
    let notifier: ExtIdleNotifierV1 = globals.bind(&qh, 1..=2, ())?;
    // v2 `get_input_idle_notification` ignores "inhibit idle" hints from video players.
    let _notification = if notifier.version() >= 2 {
        notifier.get_input_idle_notification(IDLE_MS, &seat, &qh, ())
    } else {
        notifier.get_idle_notification(IDLE_MS, &seat, &qh, ())
    };
    let mut state = IdleState { app };
    loop {
        queue.blocking_dispatch(&mut state)?;
    }
}

pub fn run() {
    tauri::Builder::default()
        .manage(OverlayState::default())
        .invoke_handler(tauri::generate_handler![show_overlay, hide_overlay, dev_interval_ms,
            log,
            persist::load_state,
            persist::save_state,
            persist::quarantine_state,
            persist::keyboard_info
        ])
        .setup(|app| {
            let win = app.get_webview_window("main").unwrap();
            let gtk_win = win.gtk_window()?;
            // Must happen before the window is realized/mapped, i.e. before the first show.
            gtk_win.init_layer_shell();
            gtk_win.set_layer(Layer::Overlay);
            for edge in [Edge::Top, Edge::Bottom, Edge::Left, Edge::Right] {
                gtk_win.set_anchor(edge, true);
            }
            gtk_win.set_keyboard_mode(KeyboardMode::Exclusive);
            // -1: ignore other surfaces' reserved space (the bar) and cover it too.
            gtk_win.set_exclusive_zone(-1);
            // The window starts hidden (tauri.conf.json) and is shown by `show_overlay`.

            let h = app.handle().clone();
            std::thread::spawn(move || {
                if let Err(e) = run_idle(h) {
                    eprintln!("idle detection stopped: {e}");
                }
            });

            // DEV SAFETY NET (to be finalised in T6): the overlay grabs the keyboard and blocks
            // Hyprland binds, so if it stays visible for over 3 minutes Rust hides it and tells
            // the frontend, which treats the exercise as released.
            let h = app.handle().clone();
            std::thread::spawn(move || loop {
                std::thread::sleep(Duration::from_secs(1));
                let since = *h.state::<OverlayState>().0.lock().unwrap();
                if since.is_some_and(|t| t.elapsed() > Duration::from_secs(3 * 60)) {
                    let _ = hide(&h);
                    let _ = h.emit("overlay-timeout", ());
                }
            });
            Ok(())
        })
        // Keep running with no visible window: only an explicit exit (T6) ends the app.
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|_app, event| {
            if let tauri::RunEvent::ExitRequested { api, code: None, .. } = event {
                api.prevent_exit();
            }
        });
}
