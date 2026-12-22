use super::*;
use serde_json::{json, Value};
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

#[tauri::command]
pub fn screens(app: tauri::AppHandle) -> Result<Value, String> {
    let monitors = app.available_monitors().map_err(|_| "monitors")?;
    let left = monitors.iter().map(|m| m.position().x).min().unwrap_or(0);
    let top = monitors.iter().map(|m| m.position().y).min().unwrap_or(0);
    let w = monitors
        .iter()
        .map(|m| m.position().x - left + m.size().width as i32)
        .max()
        .unwrap_or(1) as f64;
    let h = monitors
        .iter()
        .map(|m| m.position().y - top + m.size().height as i32)
        .max()
        .unwrap_or(1) as f64;
    Ok(json!(monitors.iter().map(|m|json!({"x":100.*(m.position().x-left) as f64/w,"y":100.*(m.position().y-top) as f64/h,"w":100.*m.size().width as f64/w,"h":100.*m.size().height as f64/h,"width":m.size().width,"height":m.size().height,"scale":m.scale_factor()})).collect::<Vec<_>>()))
}
#[tauri::command]
pub fn pointer() -> Result<[f64; 2], String> {
    unsafe {
        let mut p = windows::Win32::Foundation::POINT::default();
        GetCursorPos(&mut p).map_err(|_| "cursor")?;
        Ok([
            (p.x - GetSystemMetrics(SM_XVIRTUALSCREEN)) as f64
                / GetSystemMetrics(SM_CXVIRTUALSCREEN).max(1) as f64,
            (p.y - GetSystemMetrics(SM_YVIRTUALSCREEN)) as f64
                / GetSystemMetrics(SM_CYVIRTUALSCREEN).max(1) as f64,
        ])
    }
}
#[tauri::command]
pub async fn panel(
    app: tauri::AppHandle,
    label: String,
    show: bool,
    edge: String,
    hidden: bool,
) -> Result<(), String> {
    let dock = label == "dock";
    if !dock && label != "widgets" {
        return Err("panel".into());
    }
    let old = app.get_webview_window(&label);
    if !show {
        if let Some(win) = old {
            win.destroy().map_err(|_| "close")?
        }
        return Ok(());
    }
    let m = app.primary_monitor().ok().flatten().ok_or("monitor")?;
    let area = m.work_area();
    let scale = m.scale_factor();
    let width = area.size.width as f64 / scale;
    let height = area.size.height as f64 / scale;
    let depth = if hidden { 5. } else { 82. };
    let len = width.min(630.);
    let side = height.min(630.);
    let (x, y, w, h) = if !dock {
        (width - 298., 18., 284., (height - 40.).min(585.))
    } else {
        match edge.as_str() {
            "top" => ((width - len) / 2., 0., len, depth),
            "left" => (0., (height - side) / 2., depth, side),
            "right" => (width - depth, (height - side) / 2., depth, side),
            _ => ((width - len) / 2., height - depth, len, depth),
        }
    };
    let origin = tauri::LogicalPosition::new(
        x + area.position.x as f64 / scale,
        y + area.position.y as f64 / scale,
    );
    let win = if let Some(win) = old {
        win
    } else {
        WebviewWindowBuilder::new(&app, &label, WebviewUrl::App("index.html".into()))
            .title(format!("Nexus {label}"))
            .inner_size(w, h)
            .position(origin.x, origin.y)
            .decorations(false)
            .resizable(false)
            .transparent(true)
            .shadow(false)
            .always_on_top(dock)
            .always_on_bottom(!dock)
            .skip_taskbar(true)
            .focused(false)
            .build()
            .map_err(|e| e.to_string())?
    };
    if dock {
        win.set_size(tauri::LogicalSize::new(w, h))
            .map_err(|_| "size")?;
        win.set_position(origin).map_err(|_| "edge")?
    }
    Ok(())
}
unsafe extern "system" fn focus_window(h: HWND, data: LPARAM) -> BOOL {
    let mut pid = 0;
    GetWindowThreadProcessId(h, Some(&mut pid));
    if pid == data.0 as u32 && IsWindowVisible(h).as_bool() && GetWindowTextLengthW(h) > 0 {
        if IsIconic(h).as_bool() {
            let _ = ShowWindowAsync(h, SW_RESTORE);
        }
        let _ = SetForegroundWindow(h);
        return BOOL(0);
    }
    BOOL(1)
}
#[tauri::command]
pub fn focus_app(pid: u32) {
    unsafe {
        let _ = EnumWindows(Some(focus_window), LPARAM(pid as isize));
    }
}
#[tauri::command]
pub async fn desktop_start(enable: Option<bool>) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move||{
 let key=r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run";
 let mut cmd=sensors::system("reg.exe")?;
 cmd.args([match enable{Some(true)=>"add",Some(false)=>"delete",None=>"query"},key,"/v","NexusWallpaper"]);
 if let Some(on)=enable{
 if on {let exe=std::env::current_exe().map_err(|_|"path")?;
 cmd.args(["/t","REG_SZ","/d",&format!("\"{}\" --wallpaper",exe.display())]);}
 cmd.arg("/f");}
 let ok=cmd.output().map_err(|_|"registry")?.status.success();
 if enable.is_some()&&!ok{return Err("registry".to_string())}
 Ok(json!({"enabled":enable.unwrap_or(ok),"launch":std::env::args_os().any(|a|a=="--wallpaper")}))
 }).await.map_err(|_|"registry")?
}
#[tauri::command]
pub async fn forecast(lat: f64, lon: f64) -> Result<Value, String> {
    if !(-90.0..=90.0).contains(&lat) || !(-180.0..=180.0).contains(&lon) {
        return Err("coordinates".into());
    }
    tauri::async_runtime::spawn_blocking(move||{
 let out=sensors::system("curl.exe")?.args(["-q","--fail","--silent","--max-time","12",&format!("https://api.open-meteo.com/v1/forecast?latitude={lat:.2}&longitude={lon:.2}&current=temperature_2m,wind_speed_10m")]).output().map_err(|_|"weather")?;
 let v:Value=serde_json::from_slice(&out.stdout).map_err(|_|"weather")?;Ok(json!([v["current"]["temperature_2m"].as_f64().ok_or("weather")?,v["current"]["wind_speed_10m"].as_f64().ok_or("weather")?]))
 }).await.map_err(|_|"weather")?
}
#[tauri::command]
pub fn acrylic(window: tauri::WebviewWindow, enable: bool) -> Result<(), String> {
    use tauri::window::{Effect, EffectsBuilder};
    window
        .set_effects(
            EffectsBuilder::new()
                .effect(if enable {
                    Effect::Acrylic
                } else {
                    Effect::MicaDark
                })
                .build(),
        )
        .map_err(|e| e.to_string())
}
#[tauri::command]
pub fn shortcuts(
    app: tauri::AppHandle,
    action: String,
    pid: Option<u32>,
    target: Option<String>,
    state: tauri::State<'_, std::sync::Arc<Mutex<Option<Monitor>>>>,
) -> Result<Vec<String>, String> {
    let dir = app.path().app_config_dir().map_err(|_| "dir")?;
    let file = dir.join("dock.json");
    let mut list: Vec<String> = std::fs::read(&file)
        .ok()
        .and_then(|b| serde_json::from_slice(&b).ok())
        .unwrap_or_default();
    if action == "list" {
        return Ok(list);
    }
    if action == "pin" {
        let lock = state.lock().map_err(|_| "busy")?;
        let path = lock
            .as_ref()
            .and_then(|m| m.sys.process(sysinfo::Pid::from_u32(pid.unwrap_or(0))))
            .and_then(|p| p.exe())
            .ok_or("process")?;
        let name = path.to_str().ok_or("path")?.to_owned();
        if !path.is_absolute()
            || name.starts_with(r"\\")
            || !name.to_lowercase().ends_with(".exe")
            || list.len() >= 24
        {
            return Err("path".into());
        }
        if !list.contains(&name) {
            list.push(name)
        }
    } else {
        let path = target.filter(|v| list.contains(v)).ok_or("pin")?;
        if action == "launch" {
            let p = std::path::Path::new(&path);
            if !p.is_absolute() || path.starts_with(r"\\") || !path.to_lowercase().ends_with(".exe")
            {
                return Err("path".into());
            }
            std::process::Command::new(p)
                .current_dir(p.parent().ok_or("dir")?)
                .spawn()
                .map_err(|_| "launch")?;
            return Ok(list);
        }
        if action != "remove" {
            return Err("action".into());
        }
        list.retain(|v| v != &path);
    }
    std::fs::create_dir_all(dir).map_err(|_| "dir")?;
    std::fs::write(file, serde_json::to_vec(&list).map_err(|_| "encode")?).map_err(|_| "write")?;
    Ok(list)
}
#[tauri::command]
pub async fn clipboard_history(window: tauri::WebviewWindow) -> Result<Vec<String>, String> {
    if window.label() != "main" || !window.is_focused().unwrap_or(false) {
        return Err("focus".into());
    }
    tauri::async_runtime::spawn_blocking(|| {
        use windows::ApplicationModel::DataTransfer::Clipboard;
        let load = || -> windows::core::Result<Vec<String>> {
            let result = Clipboard::GetHistoryItemsAsync()?.get()?;
            if result.Status()?.0 != 0 {
                return Err(windows::core::Error::from_win32());
            }
            let items = result.Items()?;
            let mut list = Vec::new();
            for i in 0..items.Size()?.min(25) {
                if let Ok(text) = items
                    .GetAt(i)
                    .and_then(|v| v.Content())
                    .and_then(|c| c.GetTextAsync())
                    .and_then(|a| a.get())
                {
                    if !text.is_empty() && text.len() <= 8192 {
                        list.push(text.to_string())
                    }
                }
            }
            Ok(list)
        };
        load().map_err(|_| "history".to_string())
    })
    .await
    .map_err(|_| "clipboard")?
}
