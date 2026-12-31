mod persist;
mod settings;
mod theme;

/// colors.toml of the active Omarchy theme, or None when not on Omarchy.
#[tauri::command]
fn theme_colors() -> Result<Option<String>, String> {
    theme::omarchy_theme_colors()
}

/// Name of the active Omarchy theme, or None when not on Omarchy.
#[tauri::command]
fn theme_name() -> Option<String> {
    theme::omarchy_theme_name()
}

use gtk_layer_shell::{Edge, KeyboardMode, Layer, LayerShell};
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder};
use wayland_client::{
    Connection, Dispatch, QueueHandle,
    globals::{GlobalListContents, registry_queue_init},
    protocol::{wl_callback, wl_registry, wl_seat},
};
use wayland_protocols::ext::idle_notify::v1::client::{
    ext_idle_notification_v1::{self, ExtIdleNotificationV1},
    ext_idle_notifier_v1::ExtIdleNotifierV1,
};

const DEFAULT_IDLE_SECS: u32 = 5;

/// The idle timeout the webview asks for, kept to the 3..=60 s the setting allows.
fn clamp_idle_secs(seconds: i64) -> u32 {
    seconds.clamp(3, 60) as u32
}

/// Idle timeout in seconds (set by the webview) and the Wayland handle that wakes the idle thread when it changes.
struct IdleControl {
    seconds: AtomicU32,
    wake: Mutex<Option<(Connection, QueueHandle<IdleState>)>>,
}

impl Default for IdleControl {
    fn default() -> Self {
        Self { seconds: AtomicU32::new(DEFAULT_IDLE_SECS), wake: Mutex::new(None) }
    }
}

/// Sets how many seconds without input before "idle". The idle thread re-arms its notification with it.
#[tauri::command]
fn set_idle_seconds(app: AppHandle, seconds: i64) {
    let ctl = app.state::<IdleControl>();
    ctl.seconds.store(clamp_idle_secs(seconds), Ordering::SeqCst);
    // A sync round-trip makes the idle thread's blocking dispatch return so it sees the new value.
    if let Some((conn, qh)) = ctl.wake.lock().unwrap().as_ref() {
        conn.display().sync(qh, ());
        let _ = conn.flush();
    }
}

/// When the overlay was shown (None while hidden) and its emergency limit (None = no limit). Read by the safety net below.
#[derive(Default)]
struct OverlayState(Mutex<(Option<Instant>, Option<Duration>)>);

const DEFAULT_LIMIT_MIN: i64 = 3;

/// The emergency limit for a show. Blocking always has one (1..=10 min, 3 when missing): the exit is the only way out of the exclusive keyboard.
fn emergency_limit(block: bool, minutes: Option<i64>) -> Option<Duration> {
    block.then(|| Duration::from_secs(60 * minutes.unwrap_or(DEFAULT_LIMIT_MIN).clamp(1, 10) as u64))
}

/// The user's Hyprland look while tekla has changed it, as Lua to restore it, or None.
#[derive(Default)]
struct SavedLook(Mutex<Option<Vec<String>>>);

// While the overlay is visible tekla changes two global Hyprland settings and restores them on hide:
// a subtle desktop blur close to the design's 5px (Hyprland has no per-layer blur size), and slower
// layer fades so the desktop blurs in (700 ms) and clears (500 ms) gradually. Speed 1 = 100 ms.
const EXERCISE_LOOK: &str = r#"hl.config({ decoration = { blur = { size = 3, passes = 1 } } })
hl.animation({ leaf = "fadeLayersIn", enabled = true, speed = 7, bezier = "easeOutQuint" })
hl.animation({ leaf = "fadeLayersOut", enabled = true, speed = 5, bezier = "almostLinear" })"#;
// Wait for the slower fade-out (500 ms) before restoring the user's settings.
const RESTORE_DELAY_MS: u64 = 600;

#[tauri::command]
fn show_overlay(app: AppHandle, block: Option<bool>, minutes: Option<i64>) -> Result<(), String> {
    let block = block.unwrap_or(true);
    let win = app.get_webview_window("main").ok_or("no main window")?;
    // Not blocking: the keyboard is only given on demand (click). The card looks the same in both modes, blur included.
    win.gtk_window().map_err(|e| e.to_string())?.set_keyboard_mode(if block { KeyboardMode::Exclusive } else { KeyboardMode::OnDemand });
    hyprland_layer_rule();
    apply_exercise_look(&app);
    *app.state::<OverlayState>().0.lock().unwrap() = (Some(Instant::now()), emergency_limit(block, minutes));
    win.show().map_err(|e| e.to_string())?;
    win.set_focus().map_err(|e| e.to_string())
}

/// Restarts the emergency limit (the exercise starts after the lesson slides, which had their own). No-op while hidden.
#[tauri::command]
fn restart_overlay_clock(app: AppHandle) {
    let state = app.state::<OverlayState>();
    let mut o = state.0.lock().unwrap();
    if o.0.is_some() {
        o.0 = Some(Instant::now());
    }
}

/// Asks Hyprland to blur the desktop behind tekla's layer and to fade it in and out. An app cannot blur what is behind it on Wayland; only the compositor can.
/// shortcut: re-applied before every show because a config reload (e.g. an Omarchy theme change)
/// drops runtime rules; duplicates pile up until the next reload. Upgrade by listening to Hyprland's
/// `configreloaded` event if that ever matters.
fn hyprland_layer_rule() {
    // The layer covers the whole screen, so the whole desktop is blurred behind it (the design's backdrop).
    // animation "fade": Hyprland fades the layer, and its blur with it, in (layersIn) and out (layersOut),
    // so the desktop does not snap into blur; the card's slide is still tekla's CSS.
    hyprctl_eval(r#"hl.layer_rule({ match = { namespace = "tekla" }, blur = true, animation = "fade" })"#);
}

fn hyprctl_eval(code: &str) {
    match std::process::Command::new("hyprctl").args(["eval", code]).output() {
        Ok(out) if !String::from_utf8_lossy(&out.stdout).trim().starts_with("ok") => {
            eprintln!("hyprctl eval rejected: {}", String::from_utf8_lossy(&out.stdout).trim());
        }
        Err(e) => eprintln!("hyprctl eval failed: {e}"),
        _ => {}
    }
}

fn blur_option(name: &str) -> Option<i64> {
    let out = std::process::Command::new("hyprctl").args(["getoption", name, "-j"]).output().ok()?;
    serde_json::from_slice::<serde_json::Value>(&out.stdout).ok()?.get("int")?.as_i64()
}

/// Lua that restores one animation leaf exactly as `hyprctl animations -j` reports it.
fn animation_restore(name: &str) -> Option<String> {
    let out = std::process::Command::new("hyprctl").args(["animations", "-j"]).output().ok()?;
    let all: serde_json::Value = serde_json::from_slice(&out.stdout).ok()?;
    let leaf = all.get(0)?.as_array()?.iter().find(|a| a.get("name").and_then(|n| n.as_str()) == Some(name))?;
    let enabled = leaf.get("enabled")?.as_bool()?;
    let speed = leaf.get("speed")?.as_f64()?;
    let bezier = leaf.get("bezier")?.as_str()?;
    Some(format!("hl.animation({{ leaf = {name:?}, enabled = {enabled}, speed = {speed}, bezier = {bezier:?} }})"))
}

/// Saves the user's settings once (never over values tekla already changed) and applies the exercise look.
/// shortcut: if tekla dies while the overlay is up, the changed settings stay until the next Hyprland
/// reload (saving any Hyprland config file or changing the Omarchy theme restores them).
fn apply_exercise_look(app: &AppHandle) {
    let saved = app.state::<SavedLook>();
    let mut saved = saved.0.lock().unwrap();
    if saved.is_none() {
        let original = (|| {
            let size = blur_option("decoration:blur:size")?;
            let passes = blur_option("decoration:blur:passes")?;
            Some(vec![
                format!("hl.config({{ decoration = {{ blur = {{ size = {size}, passes = {passes} }} }} }})"),
                animation_restore("fadeLayersIn")?,
                animation_restore("fadeLayersOut")?,
            ])
        })();
        match original {
            Some(lua) => *saved = Some(lua),
            None => return, // unknown original: leave the user's Hyprland alone
        }
    }
    hyprctl_eval(EXERCISE_LOOK);
}

fn restore_look(app: &AppHandle) {
    if let Some(original) = app.state::<SavedLook>().0.lock().unwrap().take() {
        hyprctl_eval(&original.join("\n"));
    }
}

#[tauri::command]
fn hide_overlay(app: AppHandle) -> Result<(), String> {
    hide(&app)
}

fn hide(app: &AppHandle) -> Result<(), String> {
    *app.state::<OverlayState>().0.lock().unwrap() = (None, None);
    let win = app.get_webview_window("main").ok_or("no main window")?;
    let hidden = win.hide().map_err(|e| e.to_string());
    // Restore the user's settings only after Hyprland's layer fade-out, so the desktop does not
    // jump to the strong blur while tekla's layer is still fading away.
    let h = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(RESTORE_DELAY_MS));
        restore_look(&h);
    });
    hidden
}

// DEV ONLY: `TEKLA_DEV_INTERVAL_SECONDS=20` replaces the 60-minute interval so a human can test
// quickly. Returns milliseconds, or null when unset/invalid (frontend then uses 60 minutes).
#[tauri::command]
fn dev_interval_ms() -> Option<u64> {
    let secs: u64 = std::env::var("TEKLA_DEV_INTERVAL_SECONDS").ok()?.parse().ok()?;
    Some(secs * 1000)
}

// Lifecycle log from the webview to stderr (never typed characters).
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
impl Dispatch<wl_callback::WlCallback, ()> for IdleState {
    fn event(_: &mut Self, _: &wl_callback::WlCallback, _: wl_callback::Event, _: &(), _: &Connection, _: &QueueHandle<Self>) {}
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
    // Registered before the first read of the timeout, so a set_idle_seconds in between is never missed.
    *app.state::<IdleControl>().wake.lock().unwrap() = Some((conn.clone(), qh.clone()));
    let arm = |secs: u32| {
        // v2 `get_input_idle_notification` ignores "inhibit idle" hints from video players.
        if notifier.version() >= 2 {
            notifier.get_input_idle_notification(secs * 1000, &seat, &qh, ())
        } else {
            notifier.get_idle_notification(secs * 1000, &seat, &qh, ())
        }
    };
    let mut armed = app.state::<IdleControl>().seconds.load(Ordering::SeqCst);
    let mut notification = arm(armed);
    let mut state = IdleState { app };
    loop {
        queue.blocking_dispatch(&mut state)?;
        let wanted = state.app.state::<IdleControl>().seconds.load(Ordering::SeqCst);
        if wanted != armed {
            // A new notification starts as not idle (and fires "idled" again if the user is already past the new timeout),
            // so tell the webview "active" first: the old one may have left it believing the user is idle.
            notification.destroy();
            armed = wanted;
            notification = arm(armed);
            let _ = state.app.emit("active", ());
        }
    }
}

/// `tekla settings`: a normal window with the settings panel. No layer-shell, idle detection,
/// safety net or Hyprland look changes; closing the window ends the process.
fn run_settings() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![theme_colors, theme_name, log, settings::load_settings, settings::save_settings, persist::load_state])
        .setup(|app| {
            // Before the window exists, so Hyprland already floats and centers it when it maps.
            // The Wayland app-id of the window is the program name (seen with `hyprctl clients`), not the bundle identifier.
            let class = std::env::current_exe().ok().and_then(|p| p.file_stem()?.to_str().map(str::to_owned)).unwrap_or_else(|| "tekla".into());
            hyprctl_eval(&format!(r#"hl.window_rule({{ match = {{ class = {class:?} }}, float = true, center = true }})"#));
            WebviewWindowBuilder::new(app, "settings", WebviewUrl::App("settings.html".into()))
                .title("tekla")
                .inner_size(1280.0, 800.0)
                .resizable(true)
                // Omarchy draws its own title bar (hyprbars); GTK decorations would add a second one.
                .decorations(false)
                .center()
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

pub fn run() {
    if std::env::args().nth(1).as_deref() == Some("settings") {
        return run_settings();
    }
    tauri::Builder::default()
        .manage(OverlayState::default())
        .manage(IdleControl::default())
        .manage(SavedLook::default())
        .invoke_handler(tauri::generate_handler![show_overlay, hide_overlay, restart_overlay_clock, dev_interval_ms, set_idle_seconds, theme_colors, theme_name,
            log,
            settings::load_settings,
            settings::save_settings,
            persist::load_state,
            persist::save_state,
            persist::quarantine_state,
            persist::keyboard_info
        ])
        .setup(|app| {
            // Created here, not in tauri.conf.json, so `tekla settings` does not get an overlay window.
            let win = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("tekla")
                .visible(false)
                .decorations(false)
                .transparent(true)
                .build()?;
            let gtk_win = win.gtk_window()?;
            // Must happen before the window is realized/mapped, i.e. before the first show.
            gtk_win.init_layer_shell();
            gtk_win.set_layer(Layer::Overlay);
            // Lets a Hyprland layerrule target this surface (e.g. blur).
            gtk_win.set_namespace("tekla");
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

            // SAFETY NET (emergency exit): the overlay grabs the keyboard and blocks
            // Hyprland binds, so if it stays visible past its limit (set at show time) Rust hides it and tells
            // the frontend, which treats the exercise as released.
            let h = app.handle().clone();
            std::thread::spawn(move || loop {
                std::thread::sleep(Duration::from_secs(1));
                let (since, limit) = *h.state::<OverlayState>().0.lock().unwrap();
                if since.zip(limit).is_some_and(|(t, l)| t.elapsed() > l) {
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn idle_seconds_are_clamped_to_3_60() {
        assert_eq!([clamp_idle_secs(3), clamp_idle_secs(5), clamp_idle_secs(60)], [3, 5, 60]);
        assert_eq!([clamp_idle_secs(2), clamp_idle_secs(0), clamp_idle_secs(-9), clamp_idle_secs(i64::MIN)], [3, 3, 3, 3]);
        assert_eq!([clamp_idle_secs(61), clamp_idle_secs(i64::MAX)], [60, 60]);
    }

    #[test]
    fn emergency_limit_rules() {
        let m = |n: u64| Some(Duration::from_secs(60 * n));
        assert_eq!(emergency_limit(false, Some(5)), None); // not blocking: no limit
        assert_eq!(emergency_limit(true, Some(5)), m(5));
        assert_eq!(emergency_limit(true, Some(0)), m(1)); // clamped to 1..=10
        assert_eq!(emergency_limit(true, Some(-4)), m(1));
        assert_eq!(emergency_limit(true, Some(99)), m(10));
        assert_eq!(emergency_limit(true, None), m(3)); // never "no limit" while blocking
    }
}
