use serde_json::{json, Value};
use std::{
    fs,
    os::windows::process::CommandExt,
    path::{Path, PathBuf},
    process::Command,
};
fn field<'a>(line: &'a str, key: &str) -> Option<&'a str> {
    let mut parts = line.split('"');
    parts.next()?;
    if !parts.next()?.eq_ignore_ascii_case(key) {
        return None;
    }
    parts.nth(1)
}
fn parse(s: &str, root: &Path) -> Option<Value> {
    let get = |key: &str| s.lines().find_map(|l| field(l, key));
    let id = get("appid")?.parse::<u32>().ok()?;
    if id == 228980 {
        return None;
    }
    let folder = get("installdir")?;
    if folder.is_empty() || folder.contains(['/', '\\', ':']) || folder == "." || folder == ".." {
        return None;
    }
    let path = root.join("common").join(folder);
    if !path.is_dir() {
        return None;
    }
    Some(
        json!({"name":get("name")?,"id":id,"path":path,"size":get("SizeOnDisk").and_then(|n|n.parse::<u64>().ok())}),
    )
}
fn steam_root() -> PathBuf {
    let fallback = PathBuf::from(r"C:\Program Files (x86)\Steam");
    let Some(win) = std::env::var_os("SystemRoot") else {
        return fallback;
    };
    let Ok(out) = Command::new(PathBuf::from(win).join("System32/reg.exe"))
        .args(["query", r"HKCU\Software\Valve\Steam", "/v", "SteamPath"])
        .creation_flags(0x08000000)
        .output()
    else {
        return fallback;
    };
    String::from_utf8_lossy(&out.stdout)
        .lines()
        .find_map(|l| l.split_once("REG_SZ").map(|(_, v)| PathBuf::from(v.trim())))
        .filter(|p| p.is_dir())
        .unwrap_or(fallback)
}
#[tauri::command]
pub async fn library() -> Vec<Value> {
    tauri::async_runtime::spawn_blocking(scan_library)
        .await
        .unwrap_or_default()
}
fn scan_library() -> Vec<Value> {
    let root = steam_root();
    let vdf = fs::read_to_string(root.join("steamapps/libraryfolders.vdf")).unwrap_or_default();
    let mut paths = vec![root];
    for line in vdf.lines() {
        if let Some(v) = field(line, "path") {
            let dir = PathBuf::from(v.replace(r"\\", r"\"));
            if dir.is_absolute() && !v.starts_with('\\') && !paths.contains(&dir) {
                paths.push(dir)
            }
        }
    }
    let mut items = Vec::new();
    for dir in paths {
        let root = dir.join("steamapps");
        let Ok(entries) = fs::read_dir(&root) else {
            continue;
        };
        for f in entries.flatten() {
            let n = f.file_name();
            let n = n.to_string_lossy();
            if !n.starts_with("appmanifest_") || !n.ends_with(".acf") {
                continue;
            }
            if let Ok(s) = fs::read_to_string(f.path()) {
                if let Some(game) = parse(&s, &root) {
                    if !items.iter().any(|g: &Value| g["id"] == game["id"]) {
                        items.push(game)
                    }
                }
            }
        }
    }
    if let Some(base) = std::env::var_os("ProgramData") {
        let dir = PathBuf::from(base).join(r"Epic\EpicGamesLauncher\Data\Manifests");
        if let Ok(files) = fs::read_dir(dir) {
            for file in files.flatten() {
                let p = file.path();
                if p.extension().and_then(|v| v.to_str()) != Some("item") {
                    continue;
                }
                if let Some(g) = fs::read_to_string(p).ok().and_then(|s| epic(&s)) {
                    if !items.iter().any(|other| other["epic"] == g["epic"]) {
                        items.push(g)
                    }
                }
            }
        }
    }
    if let Ok(Value::Array(games)) = crate::sensors::ps(include_str!("stores.ps1")) {
        for g in games {
            if !items
                .iter()
                .any(|old| old["store"] == g["store"] && old["storeId"] == g["storeId"])
            {
                items.push(g)
            }
        }
    }
    items
}
#[tauri::command]
pub async fn launch_steam(id: u32) -> Result<(), String> {
    if !library().await.iter().any(|g| g["id"] == id) {
        return Err("Игра не найдена. Обновите список.".into());
    }
    let win = std::env::var_os("SystemRoot").ok_or("Не найдена папка Windows")?;
    Command::new(PathBuf::from(win).join("explorer.exe"))
        .arg(format!("steam://rungameid/{id}"))
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}
#[test]
fn manifest() {
    let root = std::env::temp_dir().join(format!("nexus-acf-{}", std::process::id()));
    fs::create_dir_all(root.join("common/Test")).unwrap();
    let s = "\"appid\" \"123\"\n\"name\" \"Test Game\"\n\"installdir\" \"Test\"";
    assert_eq!(parse(s, &root).unwrap()["id"], 123);
    assert!(parse(&s.replace("123", "228980"), &root).is_none());
    assert!(parse(&s.replace("Test", ".."), &root).is_none());
    fs::remove_dir(root.join("common/Test")).unwrap();
    fs::remove_dir(root.join("common")).unwrap();
    fs::remove_dir(root).unwrap();
}

fn epic(s: &str) -> Option<Value> {
    let data: Value = serde_json::from_str(s.trim_start_matches('\u{feff}')).ok()?;
    let path = PathBuf::from(data["InstallLocation"].as_str()?);
    let name = data["DisplayName"].as_str()?.trim();
    let app = data["AppName"].as_str()?;
    if !path.is_absolute()
        || path.parent().is_none()
        || path.to_string_lossy().starts_with('\\')
        || !path.is_dir()
        || name.is_empty()
        || data["bIsIncompleteInstall"] == true
        || data["bIsApplication"] == false
        || data["LaunchExecutable"].as_str()?.is_empty()
        || app.is_empty()
        || !app
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"-_.".contains(&b))
    {
        return None;
    }
    Some(json!({"path":path,"name":name,"epic":app,"size":data["InstallSize"]}))
}

#[tauri::command]
pub async fn launch_epic(app_id: String) -> Result<(), String> {
    if !library()
        .await
        .iter()
        .any(|g| g["epic"].as_str() == Some(app_id.as_str()))
    {
        return Err("Игра не найдена. Обновите список.".into());
    }
    let win = std::env::var_os("SystemRoot").ok_or("Не найдена папка Windows")?;
    Command::new(PathBuf::from(win).join("explorer.exe"))
        .arg(format!(
            "com.epicgames.launcher://apps/{app_id}?action=launch&silent=true"
        ))
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

#[test]
fn epic_manifest() {
    let mut v = json!({"InstallLocation":std::env::temp_dir(),"DisplayName":"Test","AppName":"Test1","LaunchExecutable":"game.exe"});
    assert_eq!(epic(&v.to_string()).unwrap()["epic"], "Test1");
    v["bIsIncompleteInstall"] = json!(true);
    assert!(epic(&v.to_string()).is_none());
    v["bIsIncompleteInstall"] = json!(false);
    v["AppName"] = json!("bad?arg");
    assert!(epic(&v.to_string()).is_none());
}
#[tauri::command]
pub async fn launch_store(store: String, id: String) -> Result<(), String> {
    let uri = match store.as_str() {
        "GOG" => String::new(),
        "Ubisoft" => format!("uplay://launch/{id}/0"),
        _ => return Err("store".into()),
    };
    if id.is_empty()
        || !id.bytes().all(|v| v.is_ascii_digit())
        || !library()
            .await
            .iter()
            .any(|g| g["store"] == store && g["storeId"] == id)
    {
        return Err("Игра не найдена. Обновите список.".into());
    }
    if store == "GOG" {
        let client = ["ProgramFiles(x86)", "ProgramFiles"]
            .iter()
            .filter_map(std::env::var_os)
            .map(|dir| PathBuf::from(dir).join(r"GOG Galaxy\GalaxyClient.exe"))
            .find(|f| f.is_file())
            .ok_or("GOG Galaxy")?;
        return Command::new(client)
            .arg("/command=runGame")
            .arg(format!("/gameId={id}"))
            .spawn()
            .map(|_| ())
            .map_err(|e| e.to_string());
    }
    let win = std::env::var_os("SystemRoot").ok_or("Не найдена папка Windows")?;
    Command::new(PathBuf::from(win).join("explorer.exe"))
        .arg(uri)
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}
