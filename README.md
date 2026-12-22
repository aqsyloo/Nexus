![Nexus for Windows x64 — System monitor and gaming dashboard](docs/banner.svg)

<p align="center">
  <a href="https://github.com/aqsyloo/Nexus/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/aqsyloo/Nexus?style=flat-square&amp;color=72e6c1"></a>
  <a href="https://github.com/aqsyloo/Nexus/releases"><img alt="Total downloads" src="https://img.shields.io/github/downloads/aqsyloo/Nexus/total?style=flat-square&amp;color=77b7ff"></a>
  <a href="https://github.com/aqsyloo/Nexus/actions/workflows/windows.yml"><img alt="Windows build" src="https://github.com/aqsyloo/Nexus/actions/workflows/windows.yml/badge.svg?branch=main"></a>
  <img alt="Windows x64" src="https://img.shields.io/badge/Windows-x64-437acb?style=flat-square">
  <img alt="Rust, Tauri and React" src="https://img.shields.io/badge/Rust-Tauri%20%2B%20React-9777e3?style=flat-square">
</p>

<p align="center">
  <a href="https://github.com/aqsyloo/Nexus/releases/latest/download/Nexus-Windows-x64.zip"><img src="https://img.shields.io/badge/Download-Windows%20x64-269675?style=for-the-badge" alt="Download Nexus for Windows x64"></a>
  <a href="https://t.me/nexusaq"><img src="https://img.shields.io/badge/Telegram-%40nexusaq-218ec6?style=for-the-badge&amp;logo=telegram&amp;logoColor=white" alt="Follow Nexus on Telegram"></a>
</p>

# Nexus for Windows

Check resource usage, track time in games and control the volume without leaving your dashboard. Switch between English and Russian in **Settings → Language**. Nexus saves your choices locally.

[Windows installer](https://github.com/aqsyloo/Nexus/releases/latest/download/Nexus-Windows-x64.msi) · [Portable ZIP](https://github.com/aqsyloo/Nexus/releases/latest/download/Nexus-Windows-x64.zip) · [All releases](https://github.com/aqsyloo/Nexus/releases) · [Changelog](CHANGELOG.md)

![Nexus Overview with system graphs, the game timer and storage](docs/overview.png)

## Make it yours

Choose **Widgets** on the Overview page to add, hide, reorder or resize cards. Drag a handle or use its arrows to move a widget. Select **Done** to return to the dashboard.

In **Settings**, choose Aurora, Nebula, Ember, Tide or OLED, adjust the accent and select a local session background. The image picker accepts JPG, PNG and WebP files up to 16 MB. A dark Mica backdrop is available on supported Windows 11 systems.

<details>
<summary>Preview the Nebula theme and appearance controls</summary>

![Nexus appearance settings](docs/settings.png)

</details>

## Getting started

Choose a Windows x64 package. Both require Microsoft Edge WebView2 Runtime and are unsigned.

- **MSI** installs Nexus for all users with administrator approval. Open Nexus from Start and remove it through Windows Settings → Apps.
- **Portable ZIP** runs without installation. Extract the entire folder, then open `Nexus.exe`.

## Gaming Center

1. Open Gaming Center to scan local Steam and Epic Games manifests. Use **Rescan games** after installing a title. Other games can be added from running windows.
2. Pick a profile for a game. **Default** follows your refresh settings. **Eco** lowers the priority of the Nexus process and samples every five seconds. **Live** samples every second. These settings affect Nexus only.
3. Enable **Auto tracking** before launching the game or use **Timer** in its library row. The profile ends with the session. Automatic tracking requires active monitoring and supports one session at a time.
4. Open the seven-day chart from Overview to filter by game title. Playtime comes from the last 100 completed Nexus sessions. The chart splits sessions crossing midnight by local date.
5. Toggle **Overlay** from Overview, Gaming Center or Game session. The click-through window shows CPU, GPU and RAM. Start live PresentMon capture in Game session for FPS. Exclusive fullscreen may cover the overlay.

## Features

- **System monitor.** Track CPU, memory, disk, network and GPU activity. Click a metric to inspect up to 30 minutes of measurements. GPU readings depend on the driver and show the busiest engine.
- **Processes.** Search by name, PID or path with Ctrl+F. Click a row for details or star a process to pin it to favorites. Visible rows load application icons on demand. Some Windows processes restrict access to their paths and icons.
- **Compact mode.** Use the picture-in-picture button in the title bar to keep system metrics and the session timer above other windows. Exclusive full-screen games may cover the panel.
- **Capture shortcuts.** Open Windows Snipping Tool or Xbox Game Bar from Tools. Recording and clips require a compatible Game Bar installation.
- **History backups.** Create local JSON snapshots of session history or enable automatic snapshots after each session. The files are stored under %LOCALAPPDATA%/local.nexus.desktop/backups. Restore an earlier snapshot from Tools. Backups exclude game save files and do not expire automatically.
- **Audio and storage.** Adjust the default playback device volume, inspect free space and copy paths from Downloads, Documents or Desktop.
- **Personalization.** Change the accent color, sample interval, animation settings and dashboard widgets. Settings, notes, favorites and session history stay in the local WebView2 profile.

## Performance and frame capture

![GPU performance view](docs/performance.png)

Select a metric to inspect the available samples for the last 1, 5, 15 or 30 minutes. Move the pointer across the chart for timestamps and values. **CSV** saves the selected interval in Downloads. The first column is Unix time in milliseconds. Blank fields mean the sensor was unavailable. History is kept in memory while Nexus runs.

- **Sensors.** Windows provides processor frequencies, memory configuration, disk health and battery information where available. Temperatures refresh every 10 seconds during monitoring or a game session. NVIDIA telemetry uses nvidia-smi on adapter 0. The GPU usage graph shows the busiest engine across all adapters. For CPU temperature and package power, run [LibreHardwareMonitor](https://github.com/LibreHardwareMonitor/LibreHardwareMonitor) separately and enable its WMI option in Nexus. Sensor names and support vary. No driver is installed by Nexus.
- **Network.** Test ping sends ten ICMP probes to 1.1.1.1 only when requested. A missing reply can also indicate ICMP filtering.
- **Frame capture.** Start a session, pick the game process in **Game session**, and click **Capture FPS**. Capture uses the first active swap chain for up to four hours. The last measurement begun in the session is retained in the session summary. Windows may deny ETW access. In this case, use **Import CSV** with a PresentMon file containing a MsBetweenPresents column (up to 16 MB).
- **Statistics.** Live FPS uses recent frame intervals. Average FPS is 1,000 divided by the mean frame interval in milliseconds. Lows use the mean of the slowest 1% or 0.1% of intervals, rounded to 0.01 ms, after at least 100 or 1,000 frames. Session CPU and GPU figures are averages of recorded samples. The peak temperature is the highest available CPU or GPU reading.
- **Third-party tool.** Release builds include [PresentMon 2.6.1](https://github.com/GameTechDev/PresentMon/releases/tag/v2.6.1) and its [license](https://github.com/GameTechDev/PresentMon/blob/v2.6.1/LICENSE.txt). Keep PresentMon.exe beside Nexus.exe for live capture. The workflow verifies both downloads before packaging.

## Build from source

Use Windows x64, Node.js 24, npm, stable Rust and the Windows build tools for your Rust target. Run these commands from the repository root.

```powershell
npm ci
npm run check
npm run build
cargo test --locked --manifest-path src-tauri/Cargo.toml
cargo build --release --locked --manifest-path src-tauri/Cargo.toml
```

The executable is in `src-tauri/target/release`. For GNU builds, distribute the generated WebView2 loader alongside the executable.

## Release workflow

GitHub Actions checks the interface, runs Rust tests and packages a Windows x64 build for changes to main and pull requests. Pushing a version tag such as `v0.5.0` publishes the ZIP and SHA-256 checksum once the build succeeds. The tag must match the Cargo and Tauri versions and have an entry in [CHANGELOG.md](CHANGELOG.md).

## Updates

By default, Nexus checks the public GitHub Releases URL once a day. You can turn this off in Settings. A newer release appears as an in-app link. Download and installation are manual. No performance metrics are sent to GitHub.

Follow [@nexusaq](https://t.me/nexusaq) for Nexus announcements.
