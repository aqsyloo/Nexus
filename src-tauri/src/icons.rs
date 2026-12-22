use std::{path::Path, ptr};
use windows::{
    core::HSTRING,
    Win32::{
        Graphics::Gdi::*,
        UI::{Shell::ExtractIconExW, WindowsAndMessaging::*},
    },
};

// Only read local executables reported by the running process sampler.
#[tauri::command]
pub async fn process_icon(
    pid: u32,
    state: tauri::State<'_, std::sync::Arc<std::sync::Mutex<Option<crate::Monitor>>>>,
) -> Result<tauri::ipc::Response, ()> {
    let state = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let path = {
            let guard = state.lock().map_err(|_| ())?;
            guard
                .as_ref()
                .and_then(|m| m.sys.process(sysinfo::Pid::from_u32(pid)))
                .and_then(|p| p.exe())
                .ok_or(())?
                .to_owned()
        };
        if !path.is_absolute() || path.to_string_lossy().starts_with(r"\\") {
            return Err(());
        }
        Ok::<_, ()>(pixels(&path))
    })
    .await
    .map_err(|_| ())??
    .map(tauri::ipc::Response::new)
    .ok_or(())
}
fn pixels(path: &Path) -> Option<Vec<u8>> {
    let name = HSTRING::from(path.as_os_str());
    unsafe {
        let mut icon = HICON::default();
        if ExtractIconExW(&name, 0, Some(&mut icon), None, 1) != 1 || icon.is_invalid() {
            return None;
        }
        let dc = CreateCompatibleDC(None);
        let mut result = None;
        if !dc.is_invalid() {
            let info = BITMAPINFO {
                bmiHeader: BITMAPINFOHEADER {
                    biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                    biWidth: 32,
                    biHeight: -32,
                    biPlanes: 1,
                    biBitCount: 32,
                    ..Default::default()
                },
                ..Default::default()
            };
            let mut raw = ptr::null_mut();
            if let Ok(bitmap) = CreateDIBSection(Some(dc), &info, DIB_RGB_COLORS, &mut raw, None, 0)
            {
                let old = SelectObject(dc, bitmap.into());
                if !old.is_invalid()
                    && DrawIconEx(dc, 0, 0, icon, 32, 32, 0, None, DI_NORMAL).is_ok()
                {
                    let _ = GdiFlush();
                    let mut bytes = std::slice::from_raw_parts(raw.cast::<u8>(), 4096).to_vec();
                    for px in bytes.chunks_exact_mut(4) {
                        px.swap(0, 2);
                        let alpha = px[3] as u16;
                        if alpha > 0 {
                            for x in &mut px[..3] {
                                *x = ((*x as u16 * 255) / alpha).min(255) as u8;
                            }
                        }
                    }
                    if bytes.chunks_exact(4).any(|p| p[3] != 0) {
                        result = Some(bytes)
                    }
                }
                let _ = SelectObject(dc, old);
                let _ = DeleteObject(bitmap.into());
            }
            let _ = DeleteDC(dc);
        }
        let _ = DestroyIcon(icon);
        result
    }
}
#[test]
fn shell_icon() {
    let exe =
        std::path::PathBuf::from(std::env::var_os("SystemRoot").unwrap()).join("explorer.exe");
    assert_eq!(pixels(&exe).unwrap().len(), 4096);
}
