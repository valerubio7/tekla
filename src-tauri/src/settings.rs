//! settings.json: written by `tekla settings`, read by the background app before each exercise.
//! Atomic file IO is shared with the state file (persist.rs).
use crate::persist::{load_from, save_to};
use std::ffi::OsString;
use std::path::PathBuf;

const SETTINGS_FILE: &str = "settings.json";

/// `$XDG_CONFIG_HOME/tekla`, or `$HOME/.config/tekla` when it is unset or empty.
fn config_dir_from(xdg: Option<OsString>, home: Option<OsString>) -> Result<PathBuf, String> {
    let base = match xdg.filter(|v| !v.is_empty()) {
        Some(x) => PathBuf::from(x),
        None => PathBuf::from(home.ok_or("HOME is not set")?).join(".config"),
    };
    Ok(base.join("tekla"))
}

fn config_dir() -> Result<PathBuf, String> {
    config_dir_from(std::env::var_os("XDG_CONFIG_HOME"), std::env::var_os("HOME"))
}

#[tauri::command]
pub fn load_settings() -> Result<Option<String>, String> {
    load_from(&config_dir()?, SETTINGS_FILE)
}

#[tauri::command]
pub fn save_settings(json: String) -> Result<(), String> {
    save_to(&config_dir()?, SETTINGS_FILE, &json)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn config_dir_prefers_xdg_then_home() {
        let s = |v: &str| Some(OsString::from(v));
        assert_eq!(config_dir_from(s("/x"), s("/h")).unwrap(), PathBuf::from("/x/tekla"));
        assert_eq!(config_dir_from(s(""), s("/h")).unwrap(), PathBuf::from("/h/.config/tekla"));
        assert_eq!(config_dir_from(None, s("/h")).unwrap(), PathBuf::from("/h/.config/tekla"));
        assert!(config_dir_from(None, None).is_err());
    }

    #[test]
    fn settings_round_trip_in_settings_json_without_touching_state_json() {
        let dir = std::env::temp_dir().join(format!("tekla-settings-test-{}", std::process::id()));
        assert_eq!(load_from(&dir, SETTINGS_FILE).unwrap(), None);
        save_to(&dir, SETTINGS_FILE, r#"{"theme":"default","radius":9}"#).unwrap();
        save_to(&dir, SETTINGS_FILE, r#"{"theme":"omarchy","radius":3}"#).unwrap();
        assert_eq!(load_from(&dir, SETTINGS_FILE).unwrap().as_deref(), Some(r#"{"theme":"omarchy","radius":3}"#));
        assert!(dir.join("settings.json").exists() && !dir.join("settings.json.tmp").exists());
        assert!(!dir.join("state.json").exists());
        fs::remove_dir_all(dir).unwrap();
    }
}
