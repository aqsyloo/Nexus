use serde_json::Value;
use tauri::{menu::MenuItem, AppHandle, Manager};
pub struct Labels(pub MenuItem<tauri::Wry>, pub MenuItem<tauri::Wry>);
#[tauri::command]
pub fn tray_language(labels: tauri::State<Labels>, english: bool) -> Result<(), String> {
    labels
        .0
        .set_text(if english {
            "Open Nexus"
        } else {
            "Открыть Nexus"
        })
        .map_err(|e| e.to_string())?;
    labels
        .1
        .set_text(if english { "Quit" } else { "Выйти" })
        .map_err(|e| e.to_string())
}
#[tauri::command]
pub fn capture(video: bool) -> Result<(), String> {
    let win = std::env::var_os("SystemRoot").ok_or("Windows")?;
    std::process::Command::new(std::path::PathBuf::from(win).join("explorer.exe"))
        .arg(if video {
            "ms-gamebar:"
        } else {
            "ms-screenclip:"
        })
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}
fn root(app: &AppHandle) -> Result<std::path::PathBuf, String> {
    Ok(app
        .path()
        .app_local_data_dir()
        .map_err(|e| e.to_string())?
        .join("backups"))
}
#[tauri::command]
pub fn save_history(app: AppHandle, history: Value) -> Result<(), String> {
    use std::io::Write;
    let dir = root(&app)?;
    let bytes = serde_json::to_vec_pretty(&history).map_err(|e| e.to_string())?;
    if !history.is_array() || bytes.len() > 2_000_000 {
        return Err("Invalid history".into());
    }
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let id = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis();
    let file = dir.join(format!("{id}.json"));
    let mut f = std::fs::OpenOptions::new()
        .create_new(true)
        .write(true)
        .open(file)
        .map_err(|e| e.to_string())?;
    f.write_all(&bytes)
        .and_then(|_| f.sync_all())
        .map_err(|e| e.to_string())
}
#[tauri::command]
pub fn backups(app: AppHandle) -> Result<Vec<u64>, String> {
    let dir = root(&app)?;
    if !dir.exists() {
        return Ok(vec![]);
    }
    let mut ids: Vec<u64> = std::fs::read_dir(dir)
        .map_err(|e| e.to_string())?
        .flatten()
        .filter_map(|f| f.file_name().to_str()?.strip_suffix(".json")?.parse().ok())
        .collect();
    ids.sort_unstable_by(|a, b| b.cmp(a));
    Ok(ids)
}
#[tauri::command]
pub fn load_history(app: AppHandle, id: u64) -> Result<Value, String> {
    let path = root(&app)?.join(format!("{id}.json"));
    if std::fs::metadata(&path).map_err(|e| e.to_string())?.len() > 2_000_000 {
        return Err("Invalid history".into());
    }
    serde_json::from_slice(&std::fs::read(path).map_err(|e| e.to_string())?)
        .map_err(|e| e.to_string())
}
