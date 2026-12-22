use serde_json::{json, Value};
use std::{os::windows::process::CommandExt, path::PathBuf, process::Command};
pub(crate) fn system(name: &str) -> Result<Command, String> {
    let mut c = Command::new(
        PathBuf::from(std::env::var_os("SystemRoot").ok_or("Windows")?)
            .join("System32")
            .join(name),
    );
    c.creation_flags(0x08000000);
    Ok(c)
}
pub(crate) fn ps(script: &str) -> Result<Value, String> {
    let out = system(r"WindowsPowerShell\v1.0\powershell.exe")?
        .args([
            "-NoLogo",
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            script,
        ])
        .output()
        .map_err(|e| e.to_string())?;
    serde_json::from_slice(&out.stdout).map_err(|_| "unavailable".into())
}
#[tauri::command]
pub async fn equipment() -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(|| ps(include_str!("sensors.ps1")))
        .await
        .map_err(|_| "unavailable")?
}
#[tauri::command]
pub async fn thermal(lhm: bool) -> Value {
    tauri::async_runtime::spawn_blocking(move||{
 let mut value=json!({});
 if let Ok(mut cmd)=system("nvidia-smi.exe"){
 if let Ok(out)=cmd.args(["--query-gpu=name,temperature.gpu,clocks.gr,clocks.mem,memory.used,memory.total,power.draw","--format=csv,noheader,nounits","--id=0"]).output(){
 if out.status.success(){
 let text=String::from_utf8_lossy(&out.stdout);let fields:Vec<_>=text.trim().split(',').map(str::trim).collect();
 if fields.len()==7{value["name"]=json!(fields[0]);for (i,key) in ["gpu","graphics","vclock","used","total","watts"].iter().enumerate(){value[*key]=json!(fields[i+1].parse::<f64>().ok());}}
 }}}
 if lhm{
 if let Ok(s)=ps(r#"$ErrorActionPreference='SilentlyContinue';$a=Get-CimInstance -Namespace root/LibreHardwareMonitor Sensor;function reading($type,$match){($a|Where-Object {$_.SensorType -eq $type -and $_.Name -match $match}|Measure-Object -Property Value -Maximum).Maximum};@{cpu=reading 'Temperature' 'CPU Package|Tctl|CPU Core';power=reading 'Power' 'CPU Package';hot=reading 'Temperature' 'GPU Hot Spot';gpu=reading 'Temperature' 'GPU Core';available=[bool]$a}|ConvertTo-Json -Compress"#){
 for key in ["cpu","power","hot","gpu","available"]{if value[key].is_null(){value[key]=s[key].clone()}}
 }}
 value
 }).await.unwrap_or_default()
}
#[tauri::command]
pub async fn ping_test() -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(||ps(r#"$ping=New-Object System.Net.NetworkInformation.Ping;$replies=@(1..10|ForEach-Object{try{$r=$ping.Send('1.1.1.1',900);if($r.Status -eq 'Success'){$r.RoundtripTime}}catch{};Start-Sleep -Milliseconds 250});$ping.Dispose();@{values=$replies;loss=(10-$replies.Count)*10}|ConvertTo-Json -Compress"#)).await.map_err(|_|"unavailable")?
}
#[tauri::command]
pub async fn check_release() -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let out = system("curl.exe")?
            .args([
                "-q",
                "--fail",
                "--silent",
                "--max-time",
                "10",
                "--user-agent",
                "Nexus-Desktop",
                "--head",
                "-o",
                "NUL",
                "-w",
                "%{redirect_url}",
                "https://github.com/aqsyloo/Nexus/releases/latest",
            ])
            .output()
            .map_err(|_| "network")?;
        let text = String::from_utf8_lossy(&out.stdout);
        let version = text
            .trim()
            .strip_prefix("https://github.com/aqsyloo/Nexus/releases/tag/v")
            .ok_or("version")?;
        if version.split('.').count() != 3 || !version.split('.').all(|n| n.parse::<u32>().is_ok())
        {
            return Err("version".to_owned());
        }
        Ok(version.to_owned())
    })
    .await
    .map_err(|_| "network")?
}
#[tauri::command]
pub fn release_page() -> Result<(), String> {
    system("explorer.exe")?
        .arg("https://github.com/aqsyloo/Nexus/releases/latest")
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}
#[tauri::command]
pub async fn export_csv(
    app: tauri::AppHandle,
    rows: Vec<Vec<Option<f64>>>,
) -> Result<String, String> {
    use std::io::Write;
    use tauri::Manager;
    if rows.is_empty() || rows.len() > 1801 || rows.iter().any(|r| r.len() != 12) {
        return Err("data".into());
    }
    let dir = app.path().download_dir().map_err(|_| "downloads")?;
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis();
    let file = dir.join(format!("Nexus-{stamp}.csv"));
    let mut data=String::from("unix_ms,cpu_percent,ram_bytes,disk_bytes_s,network_bytes_s,gpu_percent,rx_bytes_s,tx_bytes_s,cpu_celsius,gpu_celsius,battery_percent,fps\r\n");
    for row in rows {
        data += &row
            .iter()
            .map(|x| x.map(|v| v.to_string()).unwrap_or_default())
            .collect::<Vec<_>>()
            .join(",");
        data += "\r\n"
    }
    std::fs::OpenOptions::new()
        .create_new(true)
        .write(true)
        .open(&file)
        .and_then(|mut f| f.write_all(data.as_bytes()))
        .map_err(|_| "write")?;
    Ok(file.to_string_lossy().to_string())
}
#[repr(C)]
#[derive(Default)]
struct Power {
    ac: u8,
    flag: u8,
    level: u8,
    saving: u8,
    time: u32,
    full: u32,
}
#[link(name = "kernel32")]
extern "system" {
    fn GetSystemPowerStatus(data: *mut Power) -> i32;
}
pub fn battery() -> Value {
    let mut p = Power::default();
    if unsafe { GetSystemPowerStatus(&mut p) } == 0 || p.flag & 128 != 0 || p.level > 100 {
        return Value::Null;
    }
    json!({"level":p.level,"ac":p.ac==1,"seconds":(p.time!=u32::MAX).then_some(p.time)})
}
#[tauri::command]
pub async fn update_msi(action: String, version: String) -> Result<Value, String> {
    if !matches!(
        action.as_str(),
        "notes" | "download" | "install" | "installed"
    ) {
        return Err("action".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let out = system(r"WindowsPowerShell\v1.0\powershell.exe")?
            .env("NEXUS_APP", std::env::current_exe().map_err(|_| "path")?)
            .env("NEXUS_ACTION", action)
            .env("NEXUS_EXPECTED", version)
            .env("NEXUS_CURRENT", env!("CARGO_PKG_VERSION"))
            .args([
                "-NoProfile",
                "-NonInteractive",
                "-Command",
                include_str!("updates.ps1"),
            ])
            .output()
            .map_err(|_| "network")?;
        if !out.status.success() {
            return Err("update".to_owned());
        }
        serde_json::from_slice(&out.stdout).map_err(|_| "update".to_owned())
    })
    .await
    .map_err(|_| "update")?
}

#[derive(Default)]
pub struct ExitUpdate(pub std::sync::Mutex<String>);
#[tauri::command]
pub fn plan_update(action: String, state: tauri::State<ExitUpdate>) -> Result<(), String> {
    if !matches!(action.as_str(), "auto" | "restore" | "") {
        return Err("action".into());
    }
    *state.0.lock().map_err(|_| "lock")? = action;
    Ok(())
}
pub fn after_exit(app: &tauri::AppHandle) {
    use tauri::Manager;
    let plan = app.state::<ExitUpdate>();
    let Ok(action) = plan.0.lock() else { return };
    if action.is_empty() {
        return;
    }
    if let (Ok(mut cmd), Ok(exe)) = (
        system(r"WindowsPowerShell\v1.0\powershell.exe"),
        std::env::current_exe(),
    ) {
        let _ = cmd
            .env("NEXUS_ACTION", action.as_str())
            .env("NEXUS_APP", exe)
            .env("NEXUS_PID", std::process::id().to_string())
            .env("NEXUS_CURRENT", env!("CARGO_PKG_VERSION"))
            .args([
                "-NoProfile",
                "-NonInteractive",
                "-Command",
                include_str!("updates.ps1"),
            ])
            .spawn();
    }
}
