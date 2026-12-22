#![windows_subsystem = "windows"]
mod care;
mod center;
mod desktop;
mod frames;
mod gaming;
mod icons;
mod library;
mod quick;
mod sensors;
mod tools;
mod wall;
use serde_json::{json, Value};
use std::{
    collections::{HashMap, HashSet},
    sync::Mutex,
    time::Instant,
};
use sysinfo::{Disks, Networks, System};
use tauri::{menu::MenuBuilder, tray::TrayIconBuilder, Manager};
use windows::{
    core::{w, BOOL, PCWSTR},
    Win32::{
        Foundation::{HWND, LPARAM},
        Media::Audio::{Endpoints::IAudioEndpointVolume, *},
        System::{Com::*, Performance::*},
        UI::WindowsAndMessaging::*,
    },
};

struct Gpu(PDH_HQUERY, PDH_HCOUNTER);
// The query is accessed serially under the sampler mutex.
unsafe impl Send for Gpu {}
impl Drop for Gpu {
    fn drop(&mut self) {
        unsafe {
            PdhCloseQuery(self.0);
        }
    }
}
impl Gpu {
    fn open() -> Option<Self> {
        unsafe {
            let mut q = Default::default();
            if PdhOpenQueryW(PCWSTR::null(), 0, &mut q) != 0 {
                return None;
            }
            let mut gpu = Self(q, Default::default());
            if PdhAddEnglishCounterW(
                q,
                w!(r"\GPU Engine(*)\Utilization Percentage"),
                0,
                &mut gpu.1,
            ) != 0
            {
                return None;
            }
            PdhCollectQueryData(q);
            Some(gpu)
        }
    }
    fn peak(&self) -> Option<f64> {
        unsafe {
            if PdhCollectQueryData(self.0) != 0 {
                return None;
            }
            let (mut bytes, mut count) = (0, 0);
            PdhGetFormattedCounterArrayW(self.1, PDH_FMT_DOUBLE, &mut bytes, &mut count, None);
            if bytes == 0 {
                return None;
            }
            let mut buf = vec![0u64; (bytes as usize).div_ceil(8)];
            let ptr = buf.as_mut_ptr().cast::<PDH_FMT_COUNTERVALUE_ITEM_W>();
            if PdhGetFormattedCounterArrayW(
                self.1,
                PDH_FMT_DOUBLE,
                &mut bytes,
                &mut count,
                Some(ptr),
            ) != 0
            {
                return None;
            }
            let mut engines = HashMap::new();
            for entry in std::slice::from_raw_parts(ptr, count as usize) {
                if entry.FmtValue.CStatus > 1 {
                    continue;
                }
                let name = entry.szName.to_string().ok()?;
                let id = name.split_once("_luid_")?.1;
                *engines.entry(id.to_owned()).or_insert(0.0f64) +=
                    entry.FmtValue.Anonymous.doubleValue;
            }
            engines
                .into_values()
                .reduce(f64::max)
                .map(|v| v.clamp(0., 100.))
        }
    }
}

unsafe extern "system" fn collect_window(h: HWND, data: LPARAM) -> BOOL {
    if IsWindowVisible(h).as_bool() && GetWindowTextLengthW(h) > 0 {
        let mut pid = 0;
        GetWindowThreadProcessId(h, Some(&mut pid));
        (*(data.0 as *mut HashSet<u32>)).insert(pid);
    }
    BOOL(1)
}
struct Monitor {
    sys: System,
    net: Networks,
    disks: Disks,
    gpu: Option<Gpu>,
    last_processes: Option<Instant>,
    last: [Option<Instant>; 6],
    rates: [f64; 3],
    gpu_value: Option<f64>,
    battery: Value,
}
impl Monitor {
    fn new() -> Self {
        Self {
            sys: System::new(),
            last_processes: None,
            net: Networks::new_with_refreshed_list(),
            disks: Disks::new_with_refreshed_list(),
            gpu: Gpu::open(),
            last: [None; 6],
            rates: [0.; 3],
            gpu_value: None,
            battery: Value::Null,
        }
    }
    fn read(&mut self, periods: [u32; 6], full: bool, tracking: bool, need_windows: bool) -> Value {
        let now = Instant::now();
        let elapsed: [f64; 6] =
            std::array::from_fn(|i| self.last[i].map(|t| (now - t).as_secs_f64()).unwrap_or(1.));
        let due: [bool; 6] = std::array::from_fn(|i| {
            let collect = self.last[i].is_none() || elapsed[i] >= periods[i] as f64;
            if collect {
                self.last[i] = Some(now)
            }
            collect
        });
        if due[0] {
            self.sys
                .refresh_cpu_specifics(sysinfo::CpuRefreshKind::everything());
        }
        if due[1] {
            self.sys.refresh_memory();
        }
        if due[2] {
            self.disks.refresh(false);
            self.rates[2] = self
                .disks
                .iter()
                .map(|d| {
                    let u = d.usage();
                    (u.read_bytes + u.written_bytes) as f64
                })
                .sum::<f64>()
                / elapsed[2].max(0.01);
        }
        if due[3] {
            self.net.refresh(true);
            self.rates[0] =
                self.net.values().map(|x| x.received()).sum::<u64>() as f64 / elapsed[3].max(0.01);
            self.rates[1] = self.net.values().map(|x| x.transmitted()).sum::<u64>() as f64
                / elapsed[3].max(0.01);
        }
        if due[4] {
            self.gpu_value = self.gpu.as_ref().and_then(Gpu::peak)
        }
        if due[5] {
            self.battery = sensors::battery()
        }
        let include = full || tracking || need_windows;
        if include
            || self
                .last_processes
                .is_none_or(|t| t.elapsed().as_secs() >= 10)
        {
            self.last_processes = Some(now);
            let process_fields =
                sysinfo::ProcessRefreshKind::nothing().with_exe(sysinfo::UpdateKind::OnlyIfNotSet);
            self.sys.refresh_processes_specifics(
                sysinfo::ProcessesToUpdate::All,
                true,
                if full {
                    process_fields.with_cpu().with_memory()
                } else {
                    process_fields
                },
            );
        }
        let s = &self.sys;

        let cores = s.cpus().len().max(1);
        let mut visible = HashSet::<u32>::new();
        if full || need_windows {
            unsafe {
                let _ = EnumWindows(
                    Some(collect_window),
                    LPARAM(&mut visible as *mut _ as isize),
                );
            }
        }
        let rows: Vec<_> = if !include {
            Vec::new()
        } else {
            s.processes()
                .values()
                .filter_map(|p| {
                    let pid = p.pid().as_u32();
                    let app = visible.contains(&pid);
                    if !full && !app {
                        return tracking.then(|| json!({"path":p.exe()}));
                    }
                    Some(json!({
                        "pid":pid, "app":app, "name":p.name().to_string_lossy(), "path":p.exe(),
                        "cpu":p.cpu_usage()/cores as f32, "ram":p.memory(), "age":p.run_time()
                    }))
                })
                .collect()
        };
        let [down, up, io] = self.rates;
        let drives: Vec<_> = self
            .disks
            .iter()
            .map(|d| {
                json!({"name":d.mount_point(),"free":d.available_space(),"size":d.total_space()})
            })
            .collect();
        let logical: Vec<_> = s
            .cpus()
            .iter()
            .map(|c| json!([c.cpu_usage(), c.frequency()]))
            .collect();
        json!({"logical":logical,"count":s.processes().len(),"battery":self.battery,"rows":rows,"cores":cores,"brand":s.cpus().first().map(|c|c.brand()),"os":System::long_os_version(),"host":System::host_name(),"uptime":System::uptime(),"total":s.total_memory(),"drives":drives,"down":down,"up":up,"metrics":[s.global_cpu_usage(),s.used_memory(),io,down+up,self.gpu_value]})
    }
}
#[tauri::command]
async fn snapshot(
    periods: [u32; 6],
    full: bool,
    tracking: bool,
    need_windows: bool,
    state: tauri::State<'_, std::sync::Arc<Mutex<Option<Monitor>>>>,
) -> Result<Value, String> {
    let state = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let mut guard = state.lock().map_err(|_| "Ошибка мониторинга")?;
        Ok(guard
            .get_or_insert_with(Monitor::new)
            .read(periods, full, tracking, need_windows))
    })
    .await
    .map_err(|_| "Ошибка мониторинга")?
}
#[tauri::command]
async fn volume(level: Option<u8>) -> Result<f32, String> {
    tauri::async_runtime::spawn_blocking(move || master_volume(level))
        .await
        .map_err(|e| e.to_string())?
}
fn master_volume(level: Option<u8>) -> Result<f32, String> {
    endpoint_volume(level, None).map(|p| p.0)
}
fn endpoint_volume(level: Option<u8>, id: Option<&str>) -> Result<(f32, String), String> {
    unsafe {
        let init = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        let result = (|| -> windows::core::Result<(f32, String)> {
            let e: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
            let device = if let Some(id) = id {
                e.GetDevice(&windows::core::HSTRING::from(id))?
            } else {
                e.GetDefaultAudioEndpoint(eRender, eMultimedia)?
            };
            let raw = device.GetId()?;
            let endpoint = raw.to_string();
            CoTaskMemFree(Some(raw.0.cast()));
            let endpoint = endpoint?;
            let v: IAudioEndpointVolume = device.Activate(CLSCTX_ALL, None)?;
            if let Some(n) = level {
                v.SetMasterVolumeLevelScalar(n.min(100) as f32 / 100., std::ptr::null())?;
            }
            Ok((v.GetMasterVolumeLevelScalar()?, endpoint))
        })();
        if init.is_ok() {
            CoUninitialize()
        }
        result.map_err(|e| e.to_string())
    }
}
#[tauri::command]
async fn files(app: tauri::AppHandle, folder: u8) -> Result<Vec<Value>, String> {
    let path = match folder {
        0 => app.path().download_dir(),
        1 => app.path().document_dir(),
        _ => app.path().desktop_dir(),
    }
    .map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move||{let entries = std::fs::read_dir(path).map_err(|e| e.to_string())?;
    Ok(entries.flatten().filter_map(|e|{
 let meta=e.metadata().ok()?;
 Some(json!({"name":e.file_name().to_string_lossy(),"path":e.path(),"dir":meta.is_dir(),"size":meta.len(),"time":meta.modified().ok()?.duration_since(std::time::UNIX_EPOCH).ok()?.as_secs()}))
 }).collect())}).await.map_err(|e|e.to_string())?
}
#[tauri::command]
fn telegram() -> Result<(), String> {
    let win = std::env::var_os("SystemRoot").ok_or("Не найдена папка Windows")?;
    std::process::Command::new(std::path::PathBuf::from(win).join("explorer.exe"))
        .arg("https://t.me/nexusaq")
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}
fn main() {
    tauri::Builder::default()
        .manage(std::sync::Arc::new(Mutex::new(None::<Monitor>)))
        .manage(Mutex::new(None::<u32>))
        .manage(gaming::SessionVolume::default())
        .manage(care::Care::default())
        .manage(frames::Frames::default())
        .manage(sensors::ExitUpdate::default())
        .invoke_handler(tauri::generate_handler![
            center::probe,
            center::outputs,
            center::sleep_pc,
            center::utility,
            center::mixer,
            center::power_plan,
            center::music,
            center::foreground,
            care::care_pick,
            care::care_scan,
            care::care_progress,
            care::care_show,
            care::care_recycle,
            icons::process_icon,
            frames::monitor_frames,
            frames::import_frames,
            frames::frame_stats,
            sensors::equipment,
            sensors::thermal,
            sensors::ping_test,
            sensors::export_csv,
            sensors::check_release,
            sensors::release_page,
            snapshot,
            volume,
            files,
            library::library,
            library::launch_epic,
            wall::wallpaper,
            wall::wall_status,
            quick::quick_search,
            quick::recording,
            quick::quick_key,
            desktop::panel,
            desktop::shortcuts,
            desktop::clipboard_history,
            desktop::acrylic,
            desktop::screens,
            desktop::pointer,
            desktop::desktop_start,
            desktop::forecast,
            desktop::focus_app,
            gaming::island,
            gaming::session_volume,
            gaming::overlay,
            gaming::hud_shortcut,
            library::launch_store,
            sensors::update_msi,
            sensors::plan_update,
            gaming::economy,
            telegram,
            tools::tray_language,
            tools::capture,
            tools::save_history,
            tools::load_history,
            tools::backups,
            library::launch_steam
        ])
        .on_window_event(|w, e| {
            if w.label() == "main" && matches!(e, tauri::WindowEvent::CloseRequested { .. }) {
                let _ = w.state::<gaming::SessionVolume>().restore();
                for label in ["widgets", "dock"] {
                    if let Some(p) = w.get_webview_window(label) {
                        let _ = p.destroy();
                    }
                }
                if let Some(wall) = w.get_webview_window("wall") {
                    let _ = wall.destroy();
                }
                if let Some(island) = w.get_webview_window("island") {
                    let _ = island.destroy();
                }
                if let Some(hud) = w.get_webview_window("hud") {
                    let _ = hud.destroy();
                }
                w.state::<frames::Frames>().stop()
            }
        })
        .setup(|app| {
            let open =
                tauri::menu::MenuItem::with_id(app, "open", "Открыть Nexus", true, None::<&str>)?;
            let quit = tauri::menu::MenuItem::with_id(app, "quit", "Выйти", true, None::<&str>)?;
            let menu = MenuBuilder::new(app).item(&open).item(&quit).build()?;
            app.manage(tools::Labels(open, quit));
            TrayIconBuilder::with_id("nexus")
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("Nexus")
                .menu(&menu)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => {
                        if let Some(w) = app.get_webview_window("main") {
                            use tauri::Emitter;
                            let _ = w.show();
                            let _ = w.emit("tray-restore", ());
                            let _ = w.unminimize();
                            let _ = w.set_focus();
                        }
                    }
                    "quit" => {
                        app.state::<frames::Frames>().stop();
                        let _ = app.state::<gaming::SessionVolume>().restore();
                        app.exit(0)
                    }
                    _ => {}
                })
                .build(app)?;
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("Nexus")
        .run(|app, event| {
            if matches!(event, tauri::RunEvent::Exit) {
                sensors::after_exit(app)
            }
        })
}
#[test]
fn live_snapshot() {
    let mut m = Monitor::new();
    std::thread::sleep(std::time::Duration::from_secs(1));
    let v = m.read([1; 6], true, true, true);
    assert!(v["total"].as_u64().unwrap() > 0);
    assert!(!v["rows"].as_array().unwrap().is_empty());
    let light = m.read([60; 6], false, false, true);
    assert_eq!(light["metrics"], v["metrics"]);
    assert!(light["rows"]
        .as_array()
        .unwrap()
        .iter()
        .all(|r| r["app"] == true));
    let overview = m.read([60; 6], false, false, false);
    assert!(overview["rows"].as_array().unwrap().is_empty());
    assert!(overview["count"].as_u64().unwrap() > 0);
    println!("{}", v["metrics"]);
}
