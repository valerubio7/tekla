//! Persistent state file and keyboard detection. Pure helpers are separate from the
//! `#[tauri::command]` wrappers so they can be unit tested without Tauri or hyprctl.
use serde::Serialize;
use serde_json::Value;
use std::fs::{self, File};
use std::io::{ErrorKind, Write};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::{SystemTime, UNIX_EPOCH};

const STATE_FILE: &str = "state.json";

fn state_dir() -> Result<PathBuf, String> {
    let base = match std::env::var_os("XDG_STATE_HOME").filter(|v| !v.is_empty()) {
        Some(x) => PathBuf::from(x),
        None => PathBuf::from(std::env::var_os("HOME").ok_or("HOME is not set")?).join(".local/state"),
    };
    Ok(base.join("tekla"))
}

/// None when the file does not exist; Err on any other IO error.
pub(crate) fn load_from(dir: &Path, file: &str) -> Result<Option<String>, String> {
    match fs::read_to_string(dir.join(file)) {
        Ok(s) => Ok(Some(s)),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

/// Write to a temp file in the same directory, fsync, then rename over `file` (atomic).
pub(crate) fn save_to(dir: &Path, file: &str, json: &str) -> Result<(), String> {
    let io = |e: std::io::Error| e.to_string();
    fs::create_dir_all(dir).map_err(io)?;
    let tmp = dir.join(format!("{file}.tmp"));
    let mut f = File::create(&tmp).map_err(io)?;
    f.write_all(json.as_bytes()).map_err(io)?;
    f.sync_all().map_err(io)?;
    fs::rename(&tmp, dir.join(file)).map_err(io)
}

/// Keeps an unreadable state aside; never deletes it.
fn quarantine_in(dir: &Path) -> Result<(), String> {
    let secs = SystemTime::now().duration_since(UNIX_EPOCH).map_err(|e| e.to_string())?.as_secs();
    match fs::rename(dir.join(STATE_FILE), dir.join(format!("{STATE_FILE}.corrupt-{secs}"))) {
        Err(e) if e.kind() != ErrorKind::NotFound => Err(e.to_string()),
        _ => Ok(()),
    }
}

#[tauri::command]
pub fn load_state() -> Result<Option<String>, String> {
    load_from(&state_dir()?, STATE_FILE)
}

#[tauri::command]
pub fn save_state(json: String) -> Result<(), String> {
    save_to(&state_dir()?, STATE_FILE, &json)
}

#[tauri::command]
pub fn quarantine_state() -> Result<(), String> {
    quarantine_in(&state_dir()?)
}

#[derive(Serialize, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct KeyboardInfo {
    layout: String,
    keymap: String,
    kb_options: String,
}

/// `devices` is the output of `hyprctl devices -j`, `option` of `hyprctl getoption input:kb_options -j`.
fn parse_keyboard_info(devices: &str, option: &str) -> Result<KeyboardInfo, String> {
    let devices: Value = serde_json::from_str(devices).map_err(|e| format!("devices: {e}"))?;
    let option: Value = serde_json::from_str(option).map_err(|e| format!("kb_options: {e}"))?;
    let keyboards = devices["keyboards"].as_array().ok_or("no keyboards array")?;
    let kb = keyboards
        .iter()
        .find(|k| k["main"].as_bool() == Some(true))
        .or_else(|| keyboards.first())
        .ok_or("no keyboards")?;
    let field = |v: &Value, key: &str| v[key].as_str().map(str::to_owned).ok_or(format!("missing {key}"));
    Ok(KeyboardInfo {
        layout: field(kb, "layout")?,
        keymap: field(kb, "active_keymap")?,
        kb_options: field(&option, "str")?,
    })
}

fn hyprctl(args: &[&str]) -> Result<String, String> {
    let out = Command::new("hyprctl").args(args).output().map_err(|e| format!("hyprctl: {e}"))?;
    if !out.status.success() {
        return Err(format!("hyprctl {args:?} exited with {}", out.status));
    }
    String::from_utf8(out.stdout).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn keyboard_info() -> Result<KeyboardInfo, String> {
    parse_keyboard_info(&hyprctl(&["devices", "-j"])?, &hyprctl(&["getoption", "input:kb_options", "-j"])?)
}

#[cfg(test)]
mod tests {
    use super::*;

    const OPT: &str = r#"{"option": "input:kb_options", "str": "omarchy:shift_caps_compose", "set": true }"#;

    fn devices(main_first: bool) -> String {
        let a = r#"{"layout":"es","active_keymap":"Spanish","main":false}"#;
        let b = r#"{"layout":"us","active_keymap":"English (US)","main":true}"#;
        let list = if main_first { format!("{b},{a}") } else { format!("{a},{b}") };
        format!(r#"{{"mice":[],"keyboards":[{list}]}}"#)
    }

    #[test]
    fn picks_the_main_keyboard() {
        let k = parse_keyboard_info(&devices(false), OPT).unwrap();
        assert_eq!(k, KeyboardInfo { layout: "us".into(), keymap: "English (US)".into(), kb_options: "omarchy:shift_caps_compose".into() });
    }

    #[test]
    fn falls_back_to_the_first_keyboard() {
        let d = r#"{"keyboards":[{"layout":"es","active_keymap":"Spanish","main":false},{"layout":"us","active_keymap":"x","main":false}]}"#;
        assert_eq!(parse_keyboard_info(d, OPT).unwrap().layout, "es");
    }

    #[test]
    fn serializes_camel_case() {
        let k = parse_keyboard_info(&devices(true), OPT).unwrap();
        assert!(serde_json::to_string(&k).unwrap().contains("\"kbOptions\""));
    }

    #[test]
    fn bad_input_is_an_error() {
        assert!(parse_keyboard_info("not json", OPT).is_err());
        assert!(parse_keyboard_info(&devices(true), "{").is_err());
        assert!(parse_keyboard_info(r#"{"keyboards":[]}"#, OPT).is_err());
        assert!(parse_keyboard_info(&devices(true), r#"{"set":true}"#).is_err());
    }

    fn scratch(name: &str) -> PathBuf {
        let secs = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
        std::env::temp_dir().join(format!("tekla-test-{name}-{}-{secs}", std::process::id()))
    }

    #[test]
    fn save_then_load_round_trips_and_overwrites() {
        let dir = scratch("roundtrip").join("nested");
        assert_eq!(load_from(&dir, STATE_FILE).unwrap(), None);
        save_to(&dir, STATE_FILE, "{\"a\":1}").unwrap();
        save_to(&dir, STATE_FILE, "{\"a\":2}").unwrap();
        assert_eq!(load_from(&dir, STATE_FILE).unwrap().as_deref(), Some("{\"a\":2}"));
        assert!(!dir.join("state.json.tmp").exists());
        fs::remove_dir_all(dir.parent().unwrap()).unwrap();
    }

    #[test]
    fn quarantine_renames_and_keeps_the_content() {
        let dir = scratch("quarantine");
        save_to(&dir, STATE_FILE, "garbage").unwrap();
        quarantine_in(&dir).unwrap();
        assert_eq!(load_from(&dir, STATE_FILE).unwrap(), None);
        let kept: Vec<_> = fs::read_dir(&dir).unwrap().map(|e| e.unwrap().path()).collect();
        assert_eq!(kept.len(), 1);
        assert!(kept[0].file_name().unwrap().to_str().unwrap().starts_with("state.json.corrupt-"));
        assert_eq!(fs::read_to_string(&kept[0]).unwrap(), "garbage");
        fs::remove_dir_all(&dir).unwrap();
    }
}
