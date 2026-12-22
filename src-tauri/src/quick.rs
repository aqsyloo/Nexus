use std::sync::{mpsc, Mutex, OnceLock};
use tauri::{Emitter, Manager};
use windows::Win32::Foundation::{LPARAM, WPARAM};
use windows::Win32::UI::WindowsAndMessaging::{
    GetMessageW, PostThreadMessageW, MSG, WM_APP, WM_HOTKEY,
};
#[link(name = "user32")]
extern "system" {
    fn RegisterHotKey(h: isize, id: i32, flags: u32, key: u32) -> i32;
    fn UnregisterHotKey(h: isize, id: i32) -> i32;
}
#[link(name = "kernel32")]
extern "system" {
    fn GetCurrentThreadId() -> u32;
}
type Request = (String, mpsc::Sender<bool>);
#[tauri::command]
pub async fn quick_key(app: tauri::AppHandle, combo: String) -> Result<bool, String> {
    static THREAD: OnceLock<(u32, Mutex<mpsc::Sender<Request>>)> = OnceLock::new();
    let (tid, sender) = THREAD.get_or_init(|| {
        let (send, recv) = mpsc::channel::<Request>();
        let (id, wait) = mpsc::channel();
        std::thread::spawn(move || unsafe {
            use windows::Win32::UI::WindowsAndMessaging::{PeekMessageW, PM_NOREMOVE};
            let mut msg = MSG::default();
            let _ = PeekMessageW(&mut msg, None, 0, 0, PM_NOREMOVE);
            let _ = id.send(GetCurrentThreadId());
            while GetMessageW(&mut msg, None, 0, 0).0 > 0 {
                if msg.message == WM_APP + 10 {
                    if let Ok((key, response)) = recv.try_recv() {
                        UnregisterHotKey(0, 9);
                        let ok = match key.as_str() {
                            "Ctrl+Space" => RegisterHotKey(0, 9, 0x4002, 32) != 0,
                            "Ctrl+Shift+Space" => RegisterHotKey(0, 9, 0x4006, 32) != 0,
                            "Ctrl+Shift+P" => RegisterHotKey(0, 9, 0x4006, 80) != 0,
                            "Alt+Q" => RegisterHotKey(0, 9, 0x4001, 81) != 0,
                            "" => true,
                            _ => false,
                        };
                        let _ = response.send(ok);
                    }
                } else if msg.message == WM_HOTKEY {
                    if let Some(w) = app.get_webview_window("main") {
                        let _ = w.show();
                        let _ = w.unminimize();
                        let _ = w.set_focus();
                        let _ = w.emit("tray-restore", ());
                        let _ = w.emit("command", ());
                    }
                }
            }
        });
        (wait.recv().unwrap_or_default(), Mutex::new(send))
    });
    let (tx, rx) = mpsc::channel();
    sender
        .lock()
        .map_err(|_| "lock")?
        .send((combo, tx))
        .map_err(|_| "key")?;
    unsafe {
        PostThreadMessageW(*tid, WM_APP + 10, WPARAM(0), LPARAM(0)).map_err(|_| "key")?;
    }
    rx.recv_timeout(std::time::Duration::from_secs(2))
        .map_err(|_| "timeout".to_string())
}

#[tauri::command]
pub fn recording(app: tauri::AppHandle, on: bool) -> Result<(), String> {
    let tray = app.tray_by_id("nexus").ok_or("tray")?;
    let img = app.default_window_icon().ok_or("icon")?;
    let mut pixels = img.rgba().to_vec();
    let w = img.width() as usize;
    let h = img.height() as usize;
    if on {
        for y in 0..h {
            for x in 0..w {
                let r = (x as f64 / w as f64 - 0.73_f64).powi(2)
                    + (y as f64 / h as f64 - 0.73_f64).powi(2);
                if r < 0.064 {
                    let p = 4 * (y * w + x);
                    pixels[p..p + 4].copy_from_slice(if r < 0.044 {
                        &[255, 38, 70, 255]
                    } else {
                        &[255, 255, 255, 255]
                    })
                }
            }
        }
    }
    tray.set_tooltip(Some(if on { "Nexus • REC" } else { "Nexus" }))
        .map_err(|_| "tray")?;
    tray.set_icon(Some(tauri::image::Image::new_owned(
        pixels, w as u32, h as u32,
    )))
    .map_err(|_| "tray".into())
}
#[tauri::command]
pub async fn quick_search(
    app: tauri::AppHandle,
    query: String,
    select: Option<String>,
) -> Result<Vec<(String, String, bool)>, String> {
    let q = query.trim().to_lowercase();
    if q.chars().count() < 2 || q.len() > 200 {
        return Ok(vec![]);
    }
    let mut roots = vec![];
    for d in [
        app.path().desktop_dir(),
        app.path().document_dir(),
        app.path().download_dir(),
    ]
    .into_iter()
    .flatten()
    {
        roots.push((d, false, 0))
    }
    for k in ["APPDATA", "ProgramData"] {
        if let Some(d) = std::env::var_os(k) {
            roots.push((
                std::path::PathBuf::from(d).join(r"Microsoft\Windows\Start Menu\Programs"),
                true,
                0,
            ))
        }
    }
    tauri::async_runtime::spawn_blocking(move || {
        use std::os::windows::fs::MetadataExt;
        let mut out = vec![];
        let mut budget = 10000;
        while let Some((folder, app, depth)) = roots.pop() {
            if let Ok(entries) = folder.read_dir() {
                for file in entries.flatten() {
                    if budget == 0 {
                        return Ok(out);
                    }
                    budget -= 1;
                    let Ok(m) = file.metadata() else { continue };
                    if m.file_attributes() & 0x400 != 0 {
                        continue;
                    }
                    let path = file.path();
                    if m.is_dir() && depth < if app { 5 } else { 1 } {
                        roots.push((path.clone(), app, depth + 1))
                    }
                    let name = file.file_name().to_string_lossy().to_string();
                    if !name.to_lowercase().contains(&q)
                        || (app && !name.to_lowercase().ends_with(".lnk"))
                    {
                        continue;
                    }
                    let target = path.to_string_lossy().to_string();
                    if let Some(ref s) = select {
                        if *s == target {
                            let root = std::env::var_os("SystemRoot").ok_or("windows")?;
                            let mut cmd = std::process::Command::new(
                                std::path::PathBuf::from(root).join("explorer.exe"),
                            );
                            if !app {
                                cmd.arg("/select,");
                            }
                            cmd.arg(path).spawn().map_err(|_| "open")?;
                            return Ok(out);
                        }
                    } else {
                        out.push((name, target, app));
                        if out.len() >= 12 {
                            return Ok(out);
                        }
                    }
                }
            }
        }
        if select.is_some() {
            return Err("missing".to_string());
        }
        Ok(out)
    })
    .await
    .map_err(|_| "search")?
}
