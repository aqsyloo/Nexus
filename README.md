<p align="center"><img src="docs/nexus-logo.jpg" width="100" alt="Nexus logo"></p>

# Nexus for Windows

Nexus brings system monitoring, game sessions and everyday tools into one Windows desktop app. Built with Rust, Tauri and React. Switch between English and Russian in **Settings → Language** (Параметры → Язык). The selection is saved on this computer.

**[Download for Windows x64](https://github.com/aqsyloo/Nexus/releases/latest/download/Nexus-Windows-x64.zip)** · [Release history](https://github.com/aqsyloo/Nexus/releases) · [Nexus on Telegram](https://t.me/nexusaq)

## Getting started

1. Download the ZIP from the latest release and extract the entire folder.
2. Keep `WebView2Loader.dll` next to `Nexus.exe` and launch the executable.
3. Choose widgets on the Overview page to customize your dashboard.

Microsoft Edge WebView2 Runtime is required. The portable builds are unsigned. Nexus does not need administrator privileges.

## Features

- **System monitor.** Track CPU, memory, disk, network and GPU activity. Click a metric to inspect up to 61 samples. GPU readings depend on the driver and show the busiest engine.
- **Processes.** Search by name, PID or path with Ctrl+F. Click a row for details or star a process to pin it to favorites. Some Windows processes restrict access to their paths.
- **Game library.** Discover local Steam games or add a running app by selecting its window. Steam handles game launches. Enable automatic tracking per game or start a manual timer. Tracking requires active monitoring and supports one session at a time. Totals cover the last 100 saved sessions.
- **Compact mode.** Use the picture-in-picture button in the title bar to keep system metrics and the session timer above other windows. Exclusive full-screen games may cover the panel.
- **Capture shortcuts.** Open Windows Snipping Tool or Xbox Game Bar from Tools. Recording and clips require a compatible Game Bar installation.
- **History backups.** Create local JSON snapshots of session history or enable automatic snapshots after each session. The files are stored under %LOCALAPPDATA%/local.nexus.desktop/backups. Restore an earlier snapshot from Tools. Backups exclude game save files and do not expire automatically.
- **Audio and storage.** Adjust the default playback device volume, inspect free space and copy paths from Downloads, Documents or Desktop.
- **Personalization.** Change the accent color, sample interval, animation settings and dashboard widgets. Settings, notes, favorites and session history stay in the local WebView2 profile.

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

## Updates

Follow [@nexusaq](https://t.me/nexusaq) for Nexus announcements.
