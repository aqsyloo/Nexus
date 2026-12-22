//! Optional Explorer desktop host. Only our own window is reparented.
//! No changes are made to Windows wallpaper settings or Explorer window styles.
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};
use windows::core::w;
type Handle = isize;
#[repr(C)]
#[derive(Default)]
struct Rect {
    left: i32,
    top: i32,
    right: i32,
    bottom: i32,
}
#[link(name = "user32")]
extern "system" {
    fn FindWindowExW(parent: Handle, after: Handle, class: *const u16, name: *const u16) -> Handle;
    fn SendMessageTimeoutW(
        h: Handle,
        m: u32,
        w: usize,
        l: isize,
        flags: u32,
        timeout: u32,
        result: *mut usize,
    ) -> isize;
    fn GetWindowLongPtrW(h: Handle, index: i32) -> isize;
    fn SetWindowLongPtrW(h: Handle, index: i32, val: isize) -> isize;
    fn SetLayeredWindowAttributes(h: Handle, color: u32, alpha: u8, flags: u32) -> i32;
    fn GetClientRect(h: Handle, r: *mut Rect) -> i32;
    fn SetParent(h: Handle, parent: Handle) -> Handle;
    fn GetParent(h: Handle) -> Handle;
    fn SetWindowPos(
        h: Handle,
        after: Handle,
        x: i32,
        y: i32,
        w: i32,
        height: i32,
        flags: u32,
    ) -> i32;
    fn GetWindowThreadProcessId(h: Handle, pid: *mut u32) -> u32;
    fn GetShellWindow() -> Handle;
    fn GetForegroundWindow() -> Handle;
    fn GetWindowRect(h: Handle, r: *mut Rect) -> i32;

}
unsafe fn find(parent: Handle, after: Handle, class: windows::core::PCWSTR) -> Handle {
    FindWindowExW(parent, after, class.0, std::ptr::null())
}
unsafe fn pid(h: Handle) -> u32 {
    let mut p = 0;
    GetWindowThreadProcessId(h, &mut p);
    p
}
unsafe fn surface() -> Result<(Handle, Handle), String> {
    let prog = find(0, 0, w!("Progman"));
    let shell = pid(GetShellWindow());
    if prog == 0 || shell == 0 || pid(prog) != shell {
        return Err("shell".into());
    }
    // Ask Explorer to prepare its background surface, with a bounded wait.
    let mut result = 0;
    SendMessageTimeoutW(prog, 0x052c, 13, 0, 2, 600, &mut result);
    SendMessageTimeoutW(prog, 0x052c, 13, 1, 2, 600, &mut result);
    let view = find(prog, 0, w!("SHELLDLL_DefView"));
    if view != 0
        && GetWindowLongPtrW(prog, -20) & 0x00200000 != 0
        && find(prog, 0, w!("WorkerW")) != 0
    {
        return Ok((prog, view));
    }
    for class in [w!("Progman"), w!("WorkerW")] {
        let mut h = 0;
        for _ in 0..128 {
            h = find(0, h, class);
            if h == 0 {
                break;
            }
            if pid(h) != shell || find(h, 0, w!("SHELLDLL_DefView")) == 0 {
                continue;
            }
            let host = find(0, h, w!("WorkerW"));
            if host != 0 && pid(host) == shell && find(host, 0, w!("SHELLDLL_DefView")) == 0 {
                return Ok((host, 0));
            }
        }
    }
    Err("desktop".into())
}
unsafe fn attach(h: Handle, host: Handle, view: Handle) -> Result<(), String> {
    let mut area = Rect::default();
    if GetClientRect(host, &mut area) == 0 || area.right < 1 || area.bottom < 1 {
        return Err("size".into());
    }
    let style = GetWindowLongPtrW(h, -16);
    SetWindowLongPtrW(h, -16, (style & !0x80000000isize) | 0x40000000);
    let ex = GetWindowLongPtrW(h, -20) | 0x08000020;
    SetWindowLongPtrW(h, -20, if view == 0 { ex } else { ex | 0x80000 });
    if view != 0 && SetLayeredWindowAttributes(h, 0, 255, 2) == 0 {
        return Err("layer".into());
    }
    SetParent(h, host);
    if GetParent(h) != host {
        return Err("parent".into());
    }
    if SetWindowPos(h, view, 0, 0, area.right, area.bottom, 0x70) == 0 {
        return Err("layout".into());
    }
    Ok(())
}
#[tauri::command]
pub async fn wallpaper(app: tauri::AppHandle, enable: bool) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("wall") {
        if !enable {
            window.destroy().map_err(|e| e.to_string())?
        }
        return Ok(());
    }
    if !enable {
        return Ok(());
    }
    let (host, view) = tauri::async_runtime::spawn_blocking(|| unsafe { surface() })
        .await
        .map_err(|_| "desktop")??;
    let win = WebviewWindowBuilder::new(&app, "wall", WebviewUrl::App("index.html".into()))
        .title("Nexus Wallpaper")
        .inner_size(960., 540.)
        .decorations(false)
        .visible(false)
        .skip_taskbar(true)
        .shadow(false)
        .focused(false)
        .focusable(false)
        .build()
        .map_err(|e| e.to_string())?;
    let result = win
        .hwnd()
        .map_err(|e| e.to_string())
        .and_then(|h| unsafe { attach(h.0 as isize, host, view) });
    if result.is_err() {
        let _ = win.destroy();
    }
    result
}
fn covers(r: &Rect, x: i32, y: i32, w: u32, h: u32) -> bool {
    w > 0
        && h > 0
        && r.left <= x
        && r.top <= y
        && i64::from(r.right) >= i64::from(x) + i64::from(w)
        && i64::from(r.bottom) >= i64::from(y) + i64::from(h)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn fullscreen_secondary() {
        let left = Rect {
            left: -2560,
            top: -360,
            right: 0,
            bottom: 1080,
        };
        assert!(covers(&left, -2560, -360, 2560, 1440));
        assert!(!covers(&left, 0, 0, 1920, 1080));
        assert!(!covers(&left, -2560, -360, 2560, 1441));
        assert!(covers(
            &Rect {
                left: 0,
                top: -2160,
                right: 3840,
                bottom: 0
            },
            0,
            -2160,
            3840,
            2160
        ));
    }
}
#[tauri::command]
pub fn wall_status(app: tauri::AppHandle) -> serde_json::Value {
    let attached = app
        .get_webview_window("wall")
        .and_then(|w| w.hwnd().ok())
        .is_some_and(|h| unsafe {
            let host = GetParent(h.0 as isize);
            if host == 0 || pid(host) == 0 || pid(host) != pid(GetShellWindow()) {
                return false;
            }
            let mut area = Rect::default();
            let mut size = Rect::default();
            if GetClientRect(host, &mut area) != 0
                && GetClientRect(h.0 as isize, &mut size) != 0
                && area.right > 0
                && area.bottom > 0
                && (area.right != size.right || area.bottom != size.bottom)
            {
                SetWindowPos(h.0 as isize, 0, 0, 0, area.right, area.bottom, 0x14);
            }
            true
        });
    let full = unsafe {
        let fg = GetForegroundWindow();
        let mut r = Rect::default();
        fg != 0
            && pid(fg) != pid(GetShellWindow())
            && pid(fg) != std::process::id()
            && GetWindowRect(fg, &mut r) != 0
            && app.available_monitors().is_ok_and(|screens| {
                screens.iter().any(|m| {
                    covers(
                        &r,
                        m.position().x,
                        m.position().y,
                        m.size().width,
                        m.size().height,
                    )
                })
            })
    };
    serde_json::json!({"attached":attached,"full":full,"battery":super::sensors::battery()})
}
