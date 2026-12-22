use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

#[tauri::command]
pub async fn overlay(
    app: tauri::AppHandle,
    show: bool,
    edit: bool,
    width: u32,
    height: u32,
    reset: bool,
) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("hud") {
        if show {
            window
                .set_size(tauri::LogicalSize::new(
                    width.clamp(60, 900),
                    height.clamp(42, 450),
                ))
                .map_err(|e| e.to_string())?;
            window
                .set_ignore_cursor_events(!edit)
                .map_err(|e| e.to_string())?;
            if reset {
                window
                    .set_position(tauri::LogicalPosition::new(20, 20))
                    .map_err(|e| e.to_string())?;
            }
        } else {
            window.destroy().map_err(|e| e.to_string())?;
        }
    } else if show {
        let window = WebviewWindowBuilder::new(&app, "hud", WebviewUrl::App("index.html".into()))
            .title("Nexus HUD")
            .inner_size(width.clamp(60, 900) as f64, height.clamp(42, 450) as f64)
            .position(20., 20.)
            .decorations(false)
            .resizable(false)
            .transparent(true)
            .shadow(false)
            .skip_taskbar(true)
            .focusable(false)
            .focused(false)
            .always_on_top(true)
            .visible(false)
            .build()
            .map_err(|e| e.to_string())?;
        if let Err(e) = window
            .set_ignore_cursor_events(!edit)
            .and_then(|_| window.show())
        {
            let _ = window.destroy();
            return Err(e.to_string());
        }
    }
    Ok(())
}

#[link(name = "kernel32")]
extern "system" {
    fn GetCurrentProcess() -> isize;
    fn SetPriorityClass(process: isize, class: u32) -> i32;
    fn GetPriorityClass(process: isize) -> u32;
}

#[tauri::command]
pub fn economy(
    enabled: bool,
    prior: tauri::State<'_, std::sync::Mutex<Option<u32>>>,
) -> Result<(), String> {
    let mut previous = prior.lock().map_err(|_| "Priority lock")?;
    // Only the Nexus process is affected. Restore the original class on exit from Eco.
    unsafe {
        let handle = GetCurrentProcess();
        if enabled == previous.is_some() {
            return Ok(());
        }
        let current = GetPriorityClass(handle);
        if current == 0 || SetPriorityClass(handle, previous.unwrap_or(0x4000)) == 0 {
            return Err(std::io::Error::last_os_error().to_string());
        }
        *previous = enabled.then_some(current);
    }
    Ok(())
}
#[link(name = "user32")]
extern "system" {
    fn RegisterHotKey(hwnd: isize, id: i32, modifiers: u32, key: u32) -> i32;
    fn UnregisterHotKey(hwnd: isize, id: i32) -> i32;
}
#[tauri::command]
pub async fn hud_shortcut(app: tauri::AppHandle) -> bool {
    static REGISTERED: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *REGISTERED.get_or_init(|| register_shortcut(app))
}
fn register_shortcut(app: tauri::AppHandle) -> bool {
    use tauri::Emitter;
    use windows::Win32::UI::WindowsAndMessaging::{GetMessageW, MSG, WM_HOTKEY};
    let (tx, rx) = std::sync::mpsc::channel();
    std::thread::spawn(move || unsafe {
        // Ctrl + Shift + F10, with repeat disabled.
        let ok = RegisterHotKey(0, 1, 0x4006, 0x79) != 0;
        let command = RegisterHotKey(0, 2, 0x4006, 0x4B) != 0;
        let _ = tx.send(ok);
        if !ok && !command {
            return;
        }
        let mut msg = MSG::default();
        while GetMessageW(&mut msg, None, WM_HOTKEY, WM_HOTKEY).0 > 0 {
            if msg.wParam.0 == 2 {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.show();
                    let _ = w.unminimize();
                    let _ = w.set_focus();
                    let _ = w.emit("tray-restore", ());
                    let _ = w.emit("command", ());
                }
            } else {
                let _ = app.emit("hud-toggle", ());
            }
        }
        UnregisterHotKey(0, 1);
        UnregisterHotKey(0, 2);
    });
    rx.recv_timeout(std::time::Duration::from_secs(2))
        .unwrap_or(false)
}

#[derive(Default)]
pub struct SessionVolume(std::sync::Mutex<Option<(u8, u8, String)>>);
impl SessionVolume {
    pub fn restore(&self) -> Result<(), String> {
        let mut guard = self.0.lock().map_err(|_| "volume")?;
        if let Some((old, applied, id)) = guard.take() {
            if (super::endpoint_volume(None, Some(&id))?.0 * 100.).round() as u8 == applied {
                super::endpoint_volume(Some(old), Some(&id))?;
            }
            *guard = None;
        }
        Ok(())
    }
}
#[tauri::command]
pub fn session_volume(
    state: tauri::State<SessionVolume>,
    level: Option<u8>,
) -> Result<f32, String> {
    state.restore()?;
    if let Some(n) = level {
        let mut guard = state.0.lock().map_err(|_| "volume")?;
        let (old, id) = super::endpoint_volume(None, None)?;
        let old = (old * 100.).round() as u8;
        let set = super::endpoint_volume(Some(n), Some(&id))?.0;
        *guard = Some((old, (set * 100.).round() as u8, id));
        return Ok(set);
    }
    super::master_volume(None)
}

#[tauri::command]
pub async fn island(app: tauri::AppHandle, show: bool) -> Result<(), String> {
    if let Some(w) = app.get_webview_window("island") {
        if !show {
            w.destroy().map_err(|e| e.to_string())?;
        }
    } else if show {
        let mut w = WebviewWindowBuilder::new(&app, "island", WebviewUrl::App("index.html".into()))
            .title("Nexus Island")
            .inner_size(480., 50.)
            .decorations(false)
            .resizable(false)
            .transparent(true)
            .shadow(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .focused(false)
            .focusable(false);
        if let Some(m) = app.primary_monitor().ok().flatten() {
            w = w.position(
                (m.size().width as f64 / m.scale_factor() - 480.).max(0.) / 2.,
                8.,
            );
        }
        w.build().map_err(|e| e.to_string())?;
    }
    Ok(())
}
