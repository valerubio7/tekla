//! Reads the active Omarchy theme's `colors.toml`. TOML parsing happens in TS (`src/theme.ts`);
//! this module only finds the file. Pure helpers are separate so they can be unit tested.
use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::process::Command;

const COLORS_FILE: &str = "colors.toml";

/// "Matte Black" -> "matte-black". Anything outside [a-z0-9_-] is dropped, so a theme name
/// can never contain `/` or `..` and escape the themes directory. None if nothing is left.
fn theme_slug(name: &str) -> Option<String> {
    let slug: String = name
        .trim()
        .to_lowercase()
        .chars()
        .map(|c| if c == ' ' { '-' } else { c })
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
        .collect();
    (!slug.is_empty()).then_some(slug)
}

/// First `<dir>/<slug>/colors.toml` that exists, in the order of `dirs`. Ok(None) when none does.
fn read_colors_from(name: &str, dirs: &[PathBuf]) -> Result<Option<String>, String> {
    let Some(slug) = theme_slug(name) else { return Ok(None) };
    for dir in dirs {
        match fs::read_to_string(dir.join(&slug).join(COLORS_FILE)) {
            Ok(s) => return Ok(Some(s)),
            Err(e) if e.kind() == ErrorKind::NotFound => continue,
            Err(e) => return Err(e.to_string()),
        }
    }
    Ok(None)
}

fn theme_dirs() -> Vec<PathBuf> {
    let mut dirs = Vec::new();
    if let Some(home) = std::env::var_os("HOME") {
        dirs.push(Path::new(&home).join(".config/omarchy/themes"));
    }
    dirs.push(PathBuf::from("/usr/share/omarchy/themes"));
    dirs
}

/// Name of the active Omarchy theme ("Matte Black"), or None outside Omarchy.
pub fn omarchy_theme_name() -> Option<String> {
    let out = Command::new("omarchy").args(["theme", "current"]).output().ok().filter(|o| o.status.success())?;
    let name = String::from_utf8_lossy(&out.stdout).trim().to_owned();
    (!name.is_empty()).then_some(name)
}

/// Raw colors.toml of the active Omarchy theme; Ok(None) outside Omarchy or if the file is missing.
pub fn omarchy_theme_colors() -> Result<Option<String>, String> {
    let Some(name) = omarchy_theme_name() else { return Ok(None) };
    read_colors_from(&name, &theme_dirs())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn scratch(tag: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("tekla-theme-{tag}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    fn put(dir: &Path, slug: &str, text: &str) {
        fs::create_dir_all(dir.join(slug)).unwrap();
        fs::write(dir.join(slug).join(COLORS_FILE), text).unwrap();
    }

    #[test]
    fn slug_lowercases_and_dashes_spaces() {
        assert_eq!(theme_slug("Matte Black\n").as_deref(), Some("matte-black"));
        assert_eq!(theme_slug("gruvbox").as_deref(), Some("gruvbox"));
    }

    #[test]
    fn slug_cannot_escape_the_themes_dir() {
        assert_eq!(theme_slug("../../etc").as_deref(), Some("etc"));
        assert_eq!(theme_slug(" \n"), None);
    }

    #[test]
    fn user_dir_wins_over_system_dir() {
        let root = scratch("order");
        let (user, sys) = (root.join("user"), root.join("sys"));
        put(&user, "matte-black", "user");
        put(&sys, "matte-black", "sys");
        put(&sys, "nord", "sys-nord");
        let dirs = [user, sys];
        assert_eq!(read_colors_from("Matte Black", &dirs).unwrap().as_deref(), Some("user"));
        assert_eq!(read_colors_from("Nord", &dirs).unwrap().as_deref(), Some("sys-nord"));
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn missing_theme_or_empty_name_is_none() {
        let root = scratch("missing");
        assert_eq!(read_colors_from("Nope", &[root.clone()]).unwrap(), None);
        assert_eq!(read_colors_from("", &[root.clone()]).unwrap(), None);
        let _ = fs::remove_dir_all(root);
    }
}
