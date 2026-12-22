use serde_json::{json, Value};
use std::{
    collections::{HashMap, HashSet},
    fs,
    os::windows::fs::{MetadataExt, OpenOptionsExt},
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, AtomicU64, Ordering},
        Arc, Mutex,
    },
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::Manager;
use windows::{
    core::HSTRING,
    Win32::{System::Com::*, UI::Shell::*},
};

#[derive(Default)]
pub struct Care {
    chosen: Arc<Mutex<Option<PathBuf>>>,
    operation: Arc<Mutex<Report>>,
    cancelled: Arc<AtomicBool>,
    count: Arc<AtomicU64>,
}
#[derive(Default)]
struct Report {
    id: u64,
    root: PathBuf,
    largest: Vec<Item>,
    candidates: Vec<Item>,
}
#[derive(Clone)]
struct Item {
    path: PathBuf,
    bytes: u64,
    modified: SystemTime,
    created: SystemTime,
}
impl Item {
    fn new(path: PathBuf, m: &fs::Metadata) -> Self {
        Self {
            path,
            bytes: m.len(),
            modified: m.modified().unwrap_or(SystemTime::now()),
            created: m.created().unwrap_or(UNIX_EPOCH),
        }
    }
    fn display(&self) -> Value {
        json!({"path":self.path.to_string_lossy(),"name":self.path.file_name().unwrap_or_default().to_string_lossy(),"size":self.bytes,"time":self.modified.duration_since(UNIX_EPOCH).unwrap_or_default().as_secs()})
    }
    fn eligible(&self, m: &fs::Metadata) -> bool {
        m.is_file()
            && m.file_attributes() & (1 | 2 | 4 | 0x400 | 0x1000) == 0
            && self.bytes > 0
            && self
                .modified
                .elapsed()
                .is_ok_and(|d| d.as_secs() >= 7 * 86400)
            && matches!(
                self.path
                    .extension()
                    .and_then(|v| v.to_str())
                    .unwrap_or("")
                    .to_ascii_lowercase()
                    .as_str(),
                "tmp" | "log" | "dmp"
            )
    }
    fn valid(&self, root: &Path) -> bool {
        let Ok(sub) = self.path.strip_prefix(root) else {
            return false;
        };
        if sub
            .components()
            .any(|c| !matches!(c, std::path::Component::Normal(_)))
        {
            return false;
        }
        let mut path = root.to_path_buf();
        if !plain_dir(&path) {
            return false;
        }
        for parent in sub.parent().unwrap_or(Path::new("")).iter() {
            path.push(parent);
            if !plain_dir(&path) {
                return false;
            }
        }
        let Ok(m) = self.path.symlink_metadata() else {
            return false;
        };
        if !self.eligible(&m) || self.path.to_str().is_none() {
            return false;
        }
        let Ok(file) = fs::OpenOptions::new()
            .read(true)
            .share_mode(0)
            .custom_flags(0x00200000)
            .open(&self.path)
        else {
            return false;
        };
        let Ok(meta) = file.metadata() else {
            return false;
        };
        self.eligible(&meta)
            && meta.len() == self.bytes
            && meta.modified().ok() == Some(self.modified)
            && meta.created().ok() == Some(self.created)
    }
}
fn plain_dir(p: &Path) -> bool {
    p.symlink_metadata()
        .is_ok_and(|m| m.is_dir() && m.file_attributes() & 0x400 == 0)
}
fn category(path: &Path) -> usize {
    match path
        .extension()
        .and_then(|v| v.to_str())
        .unwrap_or("")
        .to_ascii_lowercase()
        .as_str()
    {
        "mp4" | "mkv" | "mov" | "avi" | "webm" | "mp3" | "flac" | "wav" => 0,
        "jpg" | "jpeg" | "png" | "gif" | "webp" | "bmp" | "heic" | "raw" => 1,
        "zip" | "7z" | "rar" | "tar" | "gz" | "iso" => 2,
        "exe" | "msi" | "msix" | "dll" => 3,
        "pdf" | "docx" | "doc" | "xlsx" | "txt" | "pptx" | "csv" => 4,
        _ => 5,
    }
}
fn keep(rows: &mut Vec<Item>, item: Item, limit: usize) {
    let idx = rows.partition_point(|v| v.bytes >= item.bytes);
    if idx < limit {
        rows.insert(idx, item);
        rows.truncate(limit)
    }
}
fn scan(
    root: PathBuf,
    temp: bool,
    report: &mut Report,
    cancel: &AtomicBool,
    count: &AtomicU64,
) -> Result<Value, String> {
    if !plain_dir(&root) || root.to_string_lossy().starts_with(r"\\") {
        return Err("folder".into());
    }
    let mut pending = vec![root.clone()];
    let mut types = [0u64; 6];
    let mut folders = HashMap::<String, u64>::new();
    let mut total = 0u64;
    let mut skipped = 0u64;
    let mut eligible = 0;
    let mut bytes = 0u64;
    let mut largest: Vec<Item> = vec![];
    let mut candidates = vec![];
    while let Some(dir) = pending.pop() {
        if cancel.load(Ordering::Relaxed) {
            return Err("cancel".into());
        }
        if !plain_dir(&dir) {
            skipped += 1;
            continue;
        }
        let Ok(files) = fs::read_dir(&dir) else {
            if dir == root {
                return Err("folder".into());
            }
            skipped += 1;
            continue;
        };
        for entry in files {
            if cancel.load(Ordering::Relaxed) {
                return Err("cancel".into());
            }
            let Ok(f) = entry else {
                skipped += 1;
                continue;
            };
            let Ok(m) = f.metadata() else {
                skipped += 1;
                continue;
            };
            if m.file_attributes() & (0x400 | 0x1000) != 0 {
                skipped += 1;
                continue;
            }
            let path = f.path();
            if m.is_dir() {
                if matches!(
                    f.file_name()
                        .to_string_lossy()
                        .to_ascii_lowercase()
                        .as_str(),
                    "$recycle.bin" | "system volume information"
                ) {
                    skipped += 1;
                    continue;
                }
                pending.push(path);
                continue;
            }
            if !m.is_file() {
                continue;
            }
            count.fetch_add(1, Ordering::Relaxed);
            let size = m.len();
            total += size;
            types[category(&path)] += size;
            let name = dir
                .strip_prefix(&root)
                .ok()
                .and_then(|d| d.iter().next())
                .map(|n| n.to_string_lossy().into_owned())
                .unwrap_or_default();
            *folders.entry(name).or_default() += size;
            if !temp && largest.len() == 80 && size <= largest[79].bytes {
                continue;
            }
            let item = Item::new(path, &m);
            if temp && item.eligible(&m) {
                eligible += 1;
                bytes += size;
                keep(&mut candidates, item.clone(), 300)
            }
            if largest.len() < 80 || size > largest.last().map_or(0, |v: &Item| v.bytes) {
                keep(&mut largest, item, 80)
            }
        }
    }
    let mut groups: Vec<_> = folders.into_iter().collect();
    groups.sort_by_key(|g| std::cmp::Reverse(g.1));
    groups.truncate(20);
    *report = Report {
        id: report.id + 1,
        root,
        largest,
        candidates,
    };
    Ok(
        json!({"id":report.id,"total":total,"types":types,"folders":groups,"count":count.load(Ordering::Relaxed),"skipped":skipped,"eligible":eligible,"bytes":bytes,
        "largest":report.largest.iter().map(Item::display).collect::<Vec<_>>(),
        "candidates":report.candidates.iter().map(Item::display).collect::<Vec<_>>() }),
    )
}

fn temp_root() -> Result<PathBuf, String> {
    let p = std::env::temp_dir();
    if p.is_absolute()
        && p.file_name()
            .is_some_and(|s| s.eq_ignore_ascii_case("temp"))
        && p.parent().and_then(Path::parent).is_some()
    {
        Ok(p)
    } else {
        Err("folder".into())
    }
}
fn local_dir(raw: &str) -> Result<PathBuf, String> {
    let s = raw.trim().trim_matches('"').replace('/', r"\");
    let path = PathBuf::from(&s);
    if !path.is_absolute()
        || s.len() < 3
        || !s.as_bytes()[0].is_ascii_alphabetic()
        || !s[1..].starts_with(":\\")
        || s[2..].contains(':')
        || path
            .components()
            .any(|c| matches!(c, std::path::Component::ParentDir))
        || !path.ancestors().all(plain_dir)
    {
        return Err("folder".into());
    }
    Ok(path)
}
#[tauri::command]
pub async fn care_pick(
    path: String,
    apply: bool,
    state: tauri::State<'_, Care>,
) -> Result<Value, String> {
    let chosen = state.chosen.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let dir = local_dir(&path)?;
        let listing = fs::read_dir(&dir).map_err(|_| "folder")?;
        let mut names = vec![];
        if apply {
            *chosen.lock().map_err(|_| "busy")? = Some(dir.clone());
        } else {
            for entry in listing.flatten() {
                if entry
                    .metadata()
                    .is_ok_and(|m| m.is_dir() && m.file_attributes() & (4 | 0x400 | 0x1000) == 0)
                {
                    if let Ok(name) = entry.file_name().into_string() {
                        names.push(name)
                    }
                }
            }
            names.sort_by_cached_key(|n| n.to_lowercase());
        }
        Ok(json!({"path":dir,"parent":dir.parent(),"names":names}))
    })
    .await
    .map_err(|_| "folder")?
}

#[tauri::command]
pub async fn care_scan(
    app: tauri::AppHandle,
    scope: String,
    state: tauri::State<'_, Care>,
) -> Result<Value, String> {
    let root = match scope.as_str() {
        "chosen" => local_dir(
            &state
                .chosen
                .lock()
                .map_err(|_| "busy")?
                .clone()
                .ok_or("folder")?
                .to_string_lossy(),
        )?,
        "temp" => temp_root()?,
        "downloads" => app.path().download_dir().map_err(|_| "folder")?,
        "documents" => app.path().document_dir().map_err(|_| "folder")?,
        "videos" => app.path().video_dir().map_err(|_| "folder")?,
        drive
            if drive.len() == 3
                && drive.as_bytes()[0].is_ascii_alphabetic()
                && drive.ends_with(":\\") =>
        {
            PathBuf::from(drive)
        }
        _ => return Err("folder".into()),
    };
    let (lock, cancel, count) = (
        state.operation.clone(),
        state.cancelled.clone(),
        state.count.clone(),
    );
    tauri::async_runtime::spawn_blocking(move || {
        let mut report = lock.try_lock().map_err(|_| "busy")?;
        count.store(0, Ordering::Relaxed);
        cancel.store(false, Ordering::Relaxed);
        scan(root, scope == "temp", &mut report, &cancel, &count)
    })
    .await
    .map_err(|_| "scan")?
}
#[tauri::command]
pub fn care_progress(cancel: bool, state: tauri::State<Care>) -> u64 {
    if cancel {
        state.cancelled.store(true, Ordering::Relaxed)
    }
    state.count.load(Ordering::Relaxed)
}
#[tauri::command]
pub fn care_show(
    id: u64,
    index: usize,
    temp: bool,
    state: tauri::State<Care>,
) -> Result<(), String> {
    let report = state.operation.try_lock().map_err(|_| "busy")?;
    if id != report.id {
        return Err("old".into());
    }
    let item = if temp {
        &report.candidates
    } else {
        &report.largest
    }
    .get(index)
    .ok_or("index")?;
    if !item.path.is_file() {
        return Err("missing".into());
    }
    let win = std::env::var_os("SystemRoot").ok_or("windows")?;
    std::process::Command::new(PathBuf::from(win).join("explorer.exe"))
        .arg("/select,")
        .arg(&item.path)
        .spawn()
        .map(|_| ())
        .map_err(|_| "explorer".into())
}

fn recycle(item: &Item) -> windows::core::Result<bool> {
    unsafe {
        let op: IFileOperation = CoCreateInstance(&FileOperation, None, CLSCTX_INPROC_SERVER)?;
        op.SetOperationFlags(
            FOFX_RECYCLEONDELETE
                | FOFX_ADDUNDORECORD
                | FOF_WANTNUKEWARNING
                | FOF_NOCONFIRMATION
                | FOF_SILENT
                | FOF_NOERRORUI,
        )?;
        let shell: IShellItem =
            SHCreateItemFromParsingName(&HSTRING::from(item.path.as_os_str()), None)?;
        op.DeleteItem(&shell, None)?;
        op.PerformOperations()?;
        Ok(!op.GetAnyOperationsAborted()?.as_bool() && matches!(item.path.try_exists(), Ok(false)))
    }
}
#[tauri::command]
pub async fn care_recycle(
    id: u64,
    indices: Vec<usize>,
    state: tauri::State<'_, Care>,
) -> Result<Value, String> {
    let lock = state.operation.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let mut report = lock.try_lock().map_err(|_| "busy")?;
        let root = temp_root()?;
        if report.root != root
            || report.id != id
            || indices.is_empty()
            || indices.len() > 300
            || indices.iter().any(|i| *i >= report.candidates.len())
        {
            return Err("old".to_owned());
        }
        let mut moved = 0;
        let mut size = 0u64;
        let mut skipped = 0;
        unsafe {
            CoInitializeEx(None, COINIT_APARTMENTTHREADED)
                .ok()
                .map_err(|_| "com")?
        }
        for i in indices.into_iter().collect::<HashSet<_>>() {
            let item = &report.candidates[i];
            if item.valid(&root) && recycle(item).unwrap_or(false) {
                moved += 1;
                size += item.bytes
            } else {
                skipped += 1
            }
        }
        unsafe { CoUninitialize() }
        report.id += 1;
        report.candidates.clear();
        Ok(json!({"moved":moved,"size":size,"skipped":skipped}))
    })
    .await
    .map_err(|_| "cleanup")?
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn bounded_scan_and_revalidation() {
        let root = std::env::temp_dir().join(format!(
            "nexus-check-{}-{}",
            std::process::id(),
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir(&root).unwrap();
        let old = SystemTime::now() - std::time::Duration::from_secs(8 * 86400);
        for name in ["recent.tmp", "photo.jpg", "stale.tmp", "other.exe"] {
            let path = root.join(name);
            fs::write(&path, b"test").unwrap();
            if name != "recent.tmp" {
                fs::File::options()
                    .write(true)
                    .open(&path)
                    .unwrap()
                    .set_modified(old)
                    .unwrap()
            }
        }
        let mut report = Report::default();
        let result = scan(
            root.clone(),
            true,
            &mut report,
            &AtomicBool::new(false),
            &AtomicU64::new(0),
        )
        .unwrap();
        assert_eq!(result["total"], 16);
        assert_eq!(result["eligible"], 1);
        assert_eq!(result["types"][1], 4);
        let item = &report.candidates[0];
        assert!(item.valid(&root));
        assert!(!item.valid(&root.join("different")));
        fs::write(&item.path, b"changed").unwrap();
        assert!(!item.valid(&root));
        let result = scan(
            root.clone(),
            false,
            &mut report,
            &AtomicBool::new(false),
            &AtomicU64::new(0),
        )
        .unwrap();
        assert_eq!(result["eligible"], 0);
        assert_eq!(result["largest"][0]["size"], 7);
        assert!(scan(
            root.clone(),
            true,
            &mut report,
            &AtomicBool::new(true),
            &AtomicU64::new(0)
        )
        .is_err());
        for name in ["recent.tmp", "photo.jpg", "stale.tmp", "other.exe"] {
            fs::remove_file(root.join(name)).unwrap()
        }
        fs::remove_dir(root).unwrap()
    }
}
