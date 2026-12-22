use serde_json::{json, Value};
use std::{
    net::{Ipv4Addr, ToSocketAddrs},
    os::windows::process::CommandExt,
    time::Instant,
};
use windows::{
    core::Interface,
    Win32::{
        Media::Audio::{
            Endpoints::{IAudioEndpointVolume, IAudioMeterInformation},
            *,
        },
        System::Com::*,
    },
};

#[link(name = "iphlpapi")]
extern "system" {
    fn IcmpCreateFile() -> isize;
    fn IcmpCloseHandle(h: isize) -> i32;
    fn IcmpSendEcho(
        h: isize,
        ip: u32,
        data: *const u8,
        len: u16,
        opts: *const u8,
        reply: *mut u8,
        size: u32,
        timeout: u32,
    ) -> u32;
}
fn target(s: &str) -> bool {
    !s.is_empty()
        && s.len() <= 253
        && s.split('.').all(|l| {
            !l.is_empty()
                && l.len() <= 63
                && !l.starts_with('-')
                && !l.ends_with('-')
                && l.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'-')
        })
}
#[tauri::command]
pub async fn probe(host: String) -> Result<Option<u32>, String> {
    if !target(&host) {
        return Err("host".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let ip = (host.as_str(), 0)
            .to_socket_addrs()
            .map_err(|_| "DNS")?
            .find_map(|s| {
                if let std::net::IpAddr::V4(v) = s.ip() {
                    Some(v)
                } else {
                    None
                }
            })
            .ok_or("IPv4")?;
        if ip == Ipv4Addr::UNSPECIFIED || ip.is_broadcast() || ip.is_multicast() {
            return Err("IPv4".to_owned());
        }
        unsafe {
            let h = IcmpCreateFile();
            if h == -1 {
                return Err("ICMP".to_owned());
            }
            let mut buf = [0u64; 32];
            let count = IcmpSendEcho(
                h,
                u32::from_ne_bytes(ip.octets()),
                b"Nexus".as_ptr(),
                5,
                std::ptr::null(),
                buf.as_mut_ptr().cast(),
                256,
                1000,
            );
            IcmpCloseHandle(h);
            Ok((count > 0 && buf[0] >> 32 == 0).then_some(buf[1] as u32))
        }
    })
    .await
    .map_err(|_| "ICMP")?
}
fn tool(name: &str) -> Result<std::process::Command, String> {
    let mut c = std::process::Command::new(
        std::path::PathBuf::from(std::env::var_os("SystemRoot").ok_or("Windows")?)
            .join("System32")
            .join(name),
    );
    c.creation_flags(0x08000000);
    Ok(c)
}
#[tauri::command]
pub async fn utility(action: String) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move||{
 match action.as_str(){
 "dns"=>{let mut rows=vec![];for server in ["1.1.1.1","8.8.8.8","9.9.9.9"]{
 let start=Instant::now();let out=tool("nslookup.exe")?.args(["-timeout=2","-retry=1","-type=A","example.com",server]).output().map_err(|e|e.to_string())?;
 let ok=out.status.success() && String::from_utf8_lossy(&out.stdout).lines().any(|s|s.contains("example.com"));
 rows.push(json!([server,ok.then(||start.elapsed().as_millis())]));
 }Ok(json!(rows))},
 "startup" =>crate::sensors::ps(r#"[Console]::OutputEncoding=[Text.Encoding]::UTF8; ConvertTo-Json -Compress -InputObject @(Get-CimInstance Win32_StartupCommand | Select-Object Name,Location)"#),
 "sleep"=>{let o=tool("powercfg.exe")?.arg("/requests").output().map_err(|e|e.to_string())?;if !o.status.success(){return Err("powercfg".into())}Ok(json!(String::from_utf8_lossy(&o.stdout)))},
 "traffic"=>crate::sensors::ps(r#"[Console]::OutputEncoding=[Text.Encoding]::UTF8;ConvertTo-Json -Compress -InputObject @(Get-NetTCPConnection -State Established | Group-Object OwningProcess | Sort-Object Count -Descending | Select-Object -First 20 @{n='name';e={(Get-Process -Id $_.Name -ErrorAction SilentlyContinue).ProcessName}},Count)"#),
 "mixer"|"devices"|"startup-settings"|"capture-settings"|"usage"|"game-mode"=>{
 let uri=match action.as_str(){"mixer"=>"ms-settings:apps-volume","devices"=>"ms-settings:sound","startup-settings"=>"ms-settings:startupapps","usage"=>"ms-settings:datausage","game-mode"=>"ms-settings:gaming-gamemode",_=>"ms-settings:gaming-gamedvr"};
 let win=std::path::PathBuf::from(std::env::var_os("SystemRoot").ok_or("Windows")?);
 std::process::Command::new(win.join("explorer.exe")).arg(uri).spawn().map_err(|e|e.to_string())?;Ok(Value::Null)},
 "calc"|"notepad"|"taskmgr"=>{let exe=match action.as_str(){"calc"=>"calc.exe","notepad"=>"notepad.exe",_=>"Taskmgr.exe"};tool(exe)?.spawn().map_err(|e|e.to_string())?;Ok(Value::Null)},
 "resources"=>{tool("resmon.exe")?.spawn().map_err(|e|e.to_string())?;Ok(Value::Null)},
 "plans"=>plans(),
 _=>Err("action".into())}
 }).await.map_err(|_|"utility")?
}
#[tauri::command]
pub fn power_plan(id: String) -> Result<(), String> {
    if id.len() != 36
        || !id.bytes().enumerate().all(|(i, c)| {
            if [8, 13, 18, 23].contains(&i) {
                c == b'-'
            } else {
                c.is_ascii_hexdigit()
            }
        })
    {
        return Err("id".into());
    }
    if tool("powercfg.exe")?
        .args(["/setactive", &id])
        .status()
        .map_err(|e| e.to_string())?
        .success()
    {
        Ok(())
    } else {
        Err("powercfg".into())
    }
}
#[tauri::command]
pub async fn mixer(
    pid: Option<u32>,
    level: Option<u8>,
    mic: Option<bool>,
    meter: bool,
) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || mixer_impl(pid, level, mic, meter))
        .await
        .map_err(|e| e.to_string())?
}
fn mixer_impl(
    pid: Option<u32>,
    level: Option<u8>,
    mic: Option<bool>,
    meter: bool,
) -> Result<Value, String> {
    unsafe {
        let init = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        let result = (|| -> windows::core::Result<Value> {
            let e: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
            let device = e.GetDefaultAudioEndpoint(eRender, eMultimedia)?;
            if meter {
                let m: IAudioMeterInformation = device.Activate(CLSCTX_ALL, None)?;
                return Ok(json!(m.GetPeakValue()?));
            }
            let mute = (|| -> windows::core::Result<bool> {
                let input = e.GetDefaultAudioEndpoint(eCapture, eMultimedia)?;
                let v: IAudioEndpointVolume = input.Activate(CLSCTX_ALL, None)?;
                if let Some(b) = mic {
                    v.SetMute(b, std::ptr::null())?
                }
                Ok(v.GetMute()?.as_bool())
            })()
            .ok();
            let manager: IAudioSessionManager2 = device.Activate(CLSCTX_ALL, None)?;
            let sessions = manager.GetSessionEnumerator()?;
            let mut rows = std::collections::BTreeMap::new();
            for i in 0..sessions.GetCount()? {
                let Ok(s) = sessions.GetSession(i) else {
                    continue;
                };
                let Ok(info) = s.cast::<IAudioSessionControl2>() else {
                    continue;
                };
                let Ok(p) = info.GetProcessId() else { continue };
                let Ok(v) = s.cast::<ISimpleAudioVolume>() else {
                    continue;
                };
                if Some(p) == pid {
                    if let Some(n) = level {
                        v.SetMasterVolume(n.min(100) as f32 / 100., std::ptr::null())?
                    }
                }
                if let Ok(n) = v.GetMasterVolume() {
                    rows.insert(p, (n * 100.).round() as u32);
                }
            }
            Ok(json!({"mic":mute,"rows":rows}))
        })();
        if init.is_ok() {
            CoUninitialize()
        }
        result.map_err(|e| e.to_string())
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn single_target() {
        for v in ["localhost", "127.0.0.1", "play.example.org"] {
            assert!(super::target(v))
        }
        for v in ["", "-x", "host:80", "a..b", "127.0.0.1/8", "https://x"] {
            assert!(!super::target(v))
        }
    }
}
#[tauri::command]
pub async fn music(action: String) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move||{
 use windows::{Media::Control::GlobalSystemMediaTransportControlsSessionManager as Media,Storage::Streams::DataReader};
 let get=||->windows::core::Result<Value>{
 let session=Media::RequestAsync()?.get()?.GetCurrentSession()?;
 match action.as_str(){
 "next"=>{session.TrySkipNextAsync()?.get()?;},
 "prev"=>{session.TrySkipPreviousAsync()?.get()?;},
 "play"=>{session.TryTogglePlayPauseAsync()?.get()?;},_=>{}
 }
 let info=session.TryGetMediaPropertiesAsync()?.get()?;
 let cover=||->windows::core::Result<Vec<u8>>{
 let stream=info.Thumbnail()?.OpenReadAsync()?.get()?;
 let size=stream.Size()?;
 if size>350000{return Ok(vec![])}
 let reader=DataReader::CreateDataReader(&stream.GetInputStreamAt(0)?)?;
 let len=reader.LoadAsync(size as u32)?.get()?;
 let mut bytes=vec![0;len as usize];reader.ReadBytes(&mut bytes)?;Ok(bytes)
 };
 Ok(json!({"title":info.Title()?.to_string(),"artist":info.Artist()?.to_string(),"image":if action=="cover"{cover().unwrap_or_default()}else{vec![]}}))
 };
 get().map_err(|e|e.to_string())
 }).await.map_err(|_|"media")?
}
#[repr(C)]
struct LastInput {
    size: u32,
    time: u32,
}
#[link(name = "user32")]
extern "system" {
    fn GetLastInputInfo(info: *mut LastInput) -> i32;
}
#[link(name = "kernel32")]
extern "system" {
    fn GetTickCount() -> u32;
}
#[tauri::command]
pub fn foreground() -> Option<String> {
    use windows::Win32::UI::WindowsAndMessaging::*;
    unsafe {
        let mut info = LastInput { size: 8, time: 0 };
        if GetLastInputInfo(&mut info) == 0 || GetTickCount().wrapping_sub(info.time) > 60000 {
            return None;
        }
        let mut id = 0;
        GetWindowThreadProcessId(GetForegroundWindow(), Some(&mut id));
        if id == 0 {
            return None;
        }
        let pid = sysinfo::Pid::from_u32(id);
        let mut s = sysinfo::System::new();
        s.refresh_processes_specifics(
            sysinfo::ProcessesToUpdate::Some(&[pid]),
            true,
            sysinfo::ProcessRefreshKind::nothing(),
        );
        s.process(pid)
            .map(|p| p.name().to_string_lossy().to_string())
    }
}

#[link(name = "PowrProf")]
extern "system" {
    fn SetSuspendState(hibernate: u8, force: u8, disable_wake: u8) -> u8;
}
#[tauri::command]
pub async fn sleep_pc() -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(|| unsafe {
        if SetSuspendState(0, 0, 0) == 0 {
            Err(std::io::Error::last_os_error().to_string())
        } else {
            Ok(())
        }
    })
    .await
    .map_err(|_| "sleep")?
}

// The optional module is only invoked on explicit device selection or a saved rule.
// Device names and IDs are never evaluated as PowerShell source.
#[tauri::command]
pub async fn outputs(id: Option<String>) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move||{
 let mut c=tool(r"WindowsPowerShell\v1.0\powershell.exe")?;
 c.env("NEXUS_OUTPUT",id.unwrap_or_default());
 let out=c.args(["-NoProfile","-NonInteractive","-Command",r#"
 $ErrorActionPreference='Stop'
 [Console]::OutputEncoding=[Text.Encoding]::UTF8
 Import-Module AudioDeviceCmdlets
 $items=@(Get-AudioDevice -List | Where-Object Type -eq 'Playback')
 if($env:NEXUS_OUTPUT){
 $item=$items | Where-Object ID -eq $env:NEXUS_OUTPUT | Select-Object -First 1
 if(!$item){throw 'device'}
 Set-AudioDevice -ID $item.ID | Out-Null
 }
 ConvertTo-Json -Compress -InputObject @(Get-AudioDevice -List | Where-Object Type -eq 'Playback' | Select-Object Name,ID,Default)
 "#]).output().map_err(|e|e.to_string())?;
 serde_json::from_slice(&out.stdout).map_err(|_|"AudioDeviceCmdlets".to_string())
 }).await.map_err(|_|"devices")?
}

#[link(name = "PowrProf")]
extern "system" {
    fn PowerEnumerate(
        root: isize,
        scheme: *const u8,
        sub: *const u8,
        access: u32,
        index: u32,
        buffer: *mut u8,
        len: *mut u32,
    ) -> u32;
    fn PowerGetActiveScheme(root: isize, scheme: *mut *mut u128) -> u32;
    fn PowerReadFriendlyName(
        root: isize,
        scheme: *const u8,
        sub: *const u8,
        setting: *const u8,
        buffer: *mut u8,
        len: *mut u32,
    ) -> u32;
}
#[link(name = "kernel32")]
extern "system" {
    fn LocalFree(memory: *mut u128) -> *mut u128;
}
fn plans() -> Result<Value, String> {
    use std::ptr::{null, null_mut};
    use windows::core::GUID;
    let mut rows = vec![];
    unsafe {
        let mut ptr = null_mut();
        if PowerGetActiveScheme(0, &mut ptr) != 0 || ptr.is_null() {
            return Err("power".into());
        }
        let active = ptr.cast::<GUID>().read_unaligned();
        LocalFree(ptr);
        for i in 0..256 {
            let mut guid = GUID::zeroed();
            let mut size = 16;
            let p = std::ptr::addr_of_mut!(guid).cast::<u8>();
            // ACCESS_SCHEME enumerates the schemes visible to the current user.
            match PowerEnumerate(0, null(), null(), 16, i, p, &mut size) {
                259 => break,
                0 if size == 16 => {}
                _ => return Err("power".into()),
            }
            let mut text = [0u16; 512];
            let mut len = 1024;
            let id = format!("{:?}", guid);
            let name =
                if PowerReadFriendlyName(0, p, null(), null(), text.as_mut_ptr().cast(), &mut len)
                    == 0
                {
                    String::from_utf16_lossy(
                        &text[..text.iter().position(|v| *v == 0).unwrap_or(text.len())],
                    )
                } else {
                    id.clone()
                };
            rows.push(json!({"id":id,"name":name,"active":guid==active}));
        }
    }
    Ok(json!(rows))
}
#[test]
fn scheme_id_format() {
    let id = format!("{:?}", windows::core::GUID::zeroed());
    assert_eq!(id, "00000000-0000-0000-0000-000000000000");
}
