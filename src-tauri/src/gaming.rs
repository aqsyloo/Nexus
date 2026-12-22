use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

#[tauri::command]
pub async fn overlay(app: tauri::AppHandle, show: bool) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("hud") {
        if !show {
            window.destroy().map_err(|e| e.to_string())?;
        }
    } else if show {
        let window = WebviewWindowBuilder::new(&app, "hud", WebviewUrl::App("index.html".into()))
            .title("Nexus HUD")
            .inner_size(338., 66.)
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
            .set_ignore_cursor_events(true)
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
