use serde_json::{json, Value};
use std::{
    collections::{BTreeMap, VecDeque},
    io::{BufRead, BufReader},
    os::windows::process::CommandExt,
    process::{Command, Stdio},
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};
#[derive(Default)]
struct Stream {
    pid: u32,
    running: bool,
    stopping: bool,
    total: f64,
    count: u64,
    long_frames: u64,
    bins: BTreeMap<u32, u64>,
    tail: VecDeque<f64>,
    last: Option<Instant>,
    status: String,
}
impl Stream {
    fn push(&mut self, ms: f64) {
        if !ms.is_finite() || ms <= 0. {
            return;
        }
        self.total += ms;
        self.count += 1;
        if ms > 50. {
            self.long_frames += 1;
        }
        *self
            .bins
            .entry((ms * 100.).round().max(1.) as u32)
            .or_default() += 1;
        if self.tail.len() >= 600 {
            self.tail.pop_front();
        }
        self.tail.push_back(ms);
        self.last = Some(Instant::now())
    }
    fn low(&self, div: u64) -> Option<f64> {
        if self.count < div {
            return None;
        }
        let n = self.count.div_ceil(div);
        let mut left = n;
        let mut sum = 0.;
        for (&ms, &count) in self.bins.iter().rev() {
            let k = left.min(count);
            sum += ms as f64 * k as f64;
            left -= k;
            if left == 0 {
                break;
            }
        }
        Some(100000. * n as f64 / sum)
    }
    fn stats(&self) -> Value {
        let mut ms = 0.;
        let mut n = 0.;
        for frame in self.tail.iter().rev() {
            ms += frame;
            n += 1.;
            if ms >= 1000. {
                break;
            }
        }
        let live = self.running
            && self
                .last
                .is_some_and(|t| t.elapsed() < Duration::from_secs(3));
        json!({"pid":self.pid,"running":self.running,"status":self.status,"count":self.count,"long":self.long_frames,
 "fps":live.then(||1000.*n/ms),"avg":(self.count>0).then(||1000.*self.count as f64/self.total),
 "low":self.low(100),"rare":self.low(1000),"frames":self.tail.iter().skip(self.tail.len().saturating_sub(180)).collect::<Vec<_>>()})
    }
}
#[derive(Default)]
pub struct Frames(Arc<Mutex<Stream>>);
fn command() -> Result<Command, String> {
    let path = std::env::current_exe()
        .map_err(|_| "missing")?
        .with_file_name("PresentMon.exe");
    if !path.is_file() {
        return Err("missing".into());
    }
    let mut c = Command::new(path);
    c.creation_flags(0x08000000)
        .args(["--session_name", &format!("Nexus-{}", std::process::id())]);
    Ok(c)
}
impl Frames {
    pub fn stop(&self) {
        if let Ok(mut s) = self.0.lock() {
            if !s.running || s.stopping {
                return;
            }
            s.stopping = true;
        }
        if let Ok(mut c) = command() {
            let _ = c.arg("--terminate_existing_session").output();
        }
    }
}
#[tauri::command]
pub async fn monitor_frames(state: tauri::State<'_, Frames>, pid: u32) -> Result<(), String> {
    if pid == 0 {
        state.stop();
        return Ok(());
    }
    let link = state.0.clone();
    let mut s = link.lock().map_err(|_| "busy")?;
    if s.running {
        return Err("busy".into());
    }
    let mut child = command()?
        .args([
            "--process_id",
            &pid.to_string(),
            "--output_stdout",
            "--no_console_stats",
            "--v1_metrics",
            "--no_track_gpu",
            "--terminate_on_proc_exit",
            "--timed",
            "14400",
            "--terminate_after_timed",
        ])
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|_| "missing")?;
    *s = Stream {
        pid,
        running: true,
        ..Default::default()
    };
    drop(s);
    std::thread::spawn(move || {
        parse(BufReader::new(child.stdout.take().unwrap()), |ms| {
            if let Ok(mut s) = link.lock() {
                s.push(ms)
            }
        });
        let exit = child.wait();
        if let Ok(mut s) = link.lock() {
            s.running = false;
            s.status = if s.stopping {
                "stopped"
            } else if !exit.is_ok_and(|e| e.success()) {
                "failed"
            } else if s.count == 0 {
                "empty"
            } else {
                "done"
            }
            .into();
        }
    });
    Ok(())
}
#[tauri::command]
pub fn frame_stats(state: tauri::State<Frames>) -> Value {
    state.0.lock().unwrap().stats()
}
#[test]
fn frame_distribution() {
    let mut s = Stream::default();
    for _ in 0..999 {
        s.push(10.)
    }
    assert_eq!(s.low(1000), None);
    s.push(20.);
    s.push(f64::NAN);
    assert_eq!(s.low(1000), Some(50.));
    assert_eq!(s.count, 1000);
    assert_eq!(s.tail.len(), 600);
    assert_eq!(s.long_frames, 0);
    assert!((s.low(100).unwrap() - 10000. / 110.).abs() < 0.001)
}
fn parse(reader: impl BufRead, mut accept: impl FnMut(f64)) {
    let mut layout = None;
    let mut first: Option<String> = None;
    for line in reader.lines().map_while(Result::ok) {
        let values: Vec<_> = line
            .split(',')
            .map(|s| s.trim().trim_matches('"'))
            .collect();
        if layout.is_none() {
            let column = |name: &str| {
                values
                    .iter()
                    .position(|v| v.trim_start_matches('\u{feff}').eq_ignore_ascii_case(name))
            };
            if let Some(ms) = column("MsBetweenPresents") {
                layout = Some((ms, column("SwapChainAddress"), column("ProcessID")))
            }
            continue;
        }
        let (ms, swap, pid) = layout.unwrap();
        let Some(duration) = values.get(ms).and_then(|v| v.parse::<f64>().ok()) else {
            continue;
        };
        if duration <= 0. || !duration.is_finite() || duration > 86400000. {
            continue;
        }
        let field = |idx: Option<usize>| idx.and_then(|i| values.get(i)).copied().unwrap_or("");
        let chain = format!("{}:{}", field(pid), field(swap));
        if first.get_or_insert_with(|| chain.clone()) != &chain {
            continue;
        }
        accept(duration);
    }
}
#[tauri::command]
pub async fn import_frames(state: tauri::State<'_, Frames>, text: String) -> Result<Value, ()> {
    if text.len() > 16 * 1024 * 1024 {
        return Err(());
    }
    let mut s = Stream {
        status: "imported".into(),
        ..Default::default()
    };
    parse(text.as_bytes(), |ms| s.push(ms));
    if s.count == 0 {
        return Err(());
    }
    let mut guard = state.0.lock().map_err(|_| ())?;
    if guard.running {
        return Err(());
    }
    *guard = s;
    Ok(guard.stats())
}
#[test]
fn filters_chains() {
    let mut v = vec![];
    parse(
        "ProcessID,SwapChainAddress,MsBetweenPresents\n1,a,0\n1,a,10\n2,b,50\n1,b,50\n1,a,12\n"
            .as_bytes(),
        |ms| v.push(ms),
    );
    assert_eq!(v, vec![10., 12.])
}
