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

## Beyond · Release Candidate 1

[Install Beyond RC](https://github.com/aqsyloo/Nexus/releases/download/v1.0.0-rc.1/Nexus-Setup-x64.exe) · [Portable ZIP](https://github.com/aqsyloo/Nexus/releases/download/v1.0.0-rc.1/Nexus-Windows-x64.zip) · [Stable release](https://github.com/aqsyloo/Nexus/releases/latest)

Exit other copies first. Setup installs Nexus Beyond RC in a separate per-user folder and creates its own shortcuts. Both RC packages use the Beta 2 profile. Keep the Beta ZIP if you need to switch back. Older builds can discard new layers when saving scenes. Export your work before switching versions.

![Beyond RC setup](docs/beyond-setup.png)

### Beyond features

- **Nexus Intelligence** in Nexus Studio → Insights compares the selected session's 1% low to the median of up to five previous measured runs of that game. The comparison uses the game ID when present. Sessions without IDs match by name. Suggestions use local telemetry and cannot establish why a frame stalled.
- **Wallpaper Studio** supports eight extra layers above the scene and weather. Put a cursor glow, playback history, gradient or caption on its own layer. Adjust opacity, size and position, toggle visibility and change stacking order. The last layer appears on top of the others. Visible visualizers read output peaks from Windows, without opening the microphone. The bars show recent levels over time. Cursor glow follows the pointer inside the preview or across the desktop.
- **Overlay capture controls** appear during an active recording. Choose a source in Nexus Studio → Clips, then use Settings → Quick Panel & HUD → Show → Move overlay. Take a screenshot, save the rolling buffer or stop recording. The check mark restores click-through. Stop discards unsaved rolling footage and saves a continuous recording.
- **Extension gallery** in Settings → Extensions adds local groups of cards. Game Lab shows CPU, GPU and memory. Traffic shows transfer speeds. Focus combines a clock and a break reminder note. Remove individual cards from the local library.

### First launch and profiles

- Select Gamer for automatic Game Boost during sessions, Work for the Professional layout, or Minimal for reduced motion and a five-second sampling interval. Reopen the wizard in Settings. Skip preserves your preferences.
- In Settings → Diagnostics, export a .nexusprofile file to transfer language, layout, sidebar, appearance, sampling interval, automatic Game Boost and wallpaper playback preferences between Beta and RC installations. Import reloads the interface. Game history, local paths, Windows settings, media and account information stay on the original device.
- In Nexus Studio → Insights, compare the last seven calendar days with the preceding seven. Playtime counts only the part of a session inside each window. Stability averages measured sessions by start date. Export includes game names and uses the latest 100 saved sessions.
- In Settings → Quick Panel & HUD, use the arrows to move a reading one place to the left. In Wallpapers, try higher frame limits for built-in scenes. Monitor refresh, WebView2 and GPU performance determine actual output. Video playback follows the source.

Check resource usage, track time in games and control the volume without leaving your dashboard. Switch between English and Russian in **Settings → Language**. Nexus saves your choices locally.

[Nexus Setup EXE](https://github.com/aqsyloo/Nexus/releases/latest/download/Nexus-Setup-x64.exe) · [MSI for all users](https://github.com/aqsyloo/Nexus/releases/latest/download/Nexus-Windows-x64.msi) · [Portable ZIP](https://github.com/aqsyloo/Nexus/releases/latest/download/Nexus-Windows-x64.zip) · [All releases](https://github.com/aqsyloo/Nexus/releases) · [Changelog](CHANGELOG.md)

![Nexus Overview with system graphs, the game timer and storage](docs/overview.png)

## Nexus Wallpaper Engine

![Aurora preview and scene controls in Nexus](docs/wallpapers.png)

Open **Wallpapers**, preview a scene and select **Apply wallpaper**. Nexus draws behind the desktop icons. Assign built-in scenes to individual monitors or use the current selection on all displays. Minimize to the tray to keep it running. **Stop** or exit Nexus to reveal your usual wallpaper. Desktop integration is experimental and depends on the Explorer window hierarchy. Nexus tries to reconnect if Explorer restarts. Reapply the scene if it stays hidden. When fullscreen pause is enabled, a foreground app covering any monitor pauses the whole scene. Monitor settings show physical resolution and Windows scaling.

- Choose from 15 scenes. Select **10, 15, 20, 30 or 60 FPS** for built-in animations. The default is 20. The counters show canvas draw frequency, average draw time and an estimated single pixel buffer size. These are not total CPU, GPU or memory readings. Video timing follows the media.
- Add favorites and playlist entries from the preview. Set a rotation interval or schedule built-in scenes by local time while playback is active. Click a scheduled entry to remove it. Monitor overrides take precedence.
- Enable optional cursor parallax and audio response. Audio response uses the Windows output peak meter. Windows sign-in startup is opt-in and launches the last scene in the tray. Disable it before moving the portable executable.
- Import one JPEG, PNG or WebP image up to 32 MiB, or a WebView2-compatible MP4 or WebM video. Videos loop silently. Nexus stores a local copy. Stop an active file before replacing it. **Remove from Nexus** leaves the original intact.
- Configure automatic pauses for battery power, fullscreen apps and Nexus game sessions.

## Wallpaper Studio

![Wallpaper Studio in Nexus](docs/designer.png)

Customize the scene with particles, rain, snow, fog, color, lighting, movement speed and a clock or caption. The depth effect moves layers at different speeds. Try matching the interface accent to the wallpaper. Scene files (.nexuswall) support built-in scenes and embedded still images up to 8 MB. Check the image before sharing. Videos stay local.

## Extensions and recovery

Drag cards on Overview to reorder them. In Settings, choose side or bottom navigation and create cards for hardware, network activity, time or notes. Local .nexuspack files can carry a theme and up to 16 cards without executable plugins. Check notes before sharing a pack.

Save a settings snapshot before experimenting. This local backup excludes media, history, pinned Dock shortcuts and Windows startup settings. Export the recent event log as JSON when troubleshooting.

## Widgets and Dock

Open **Wallpapers → Widgets & Dock**. Enable the movable panel and drag its top handle. Choose the calendar, hardware readings, network speeds, playback controls, visualizer, Overview note or weather. The weather widget sends the coordinates you enter to [Open-Meteo](https://open-meteo.com/) every 30 minutes while enabled. Position Nexus Dock at any edge of the primary work area. Pin running desktop applications to keep a shortcut after they close. Pinned apps reopen without command-line arguments.

Use the bell to see recent notifications. **Show text** reads up to 25 short text entries from Windows clipboard history on demand. Close the panel to discard the list. Use Win + V to manage the Windows history.

## Nexus Glass

Switch to the light theme, enable Acrylic on supported systems or turn on animated gradients. Pick a chime for navigation. Right-click a tab to pin or hide it.

In **Settings → Nexus Glass**, choose Dashboard, Minimal, Gaming, Professional or Bento. Customize corners, panel opacity, accent saturation, typography and transition speed. A custom Overview image takes precedence over the animated scene. Theme exports include the palette and Glass preferences. Images and videos stay on your device.

Drag within a group or use **Settings → Sidebar** to reorder and hide tabs. In **Performance**, select a compatible comparison series and use Ctrl + scroll on the plot to change the time range. Press Esc to close an expanded chart.

## Nexus Studio and shortcuts

![Gaming Wrapped and Game Insights with sample sessions](docs/insights.png)

- **Game Boost** reduces Nexus priority and sampling frequency and disables interface motion. Turn it on manually, apply it to every session or choose Game Boost in a game profile. Configure automation before starting the session. Overlay, volume changes and automatic FPS capture are opt-in. Automatic capture requires one matching game process with a visible window, PresentMon and ETW access. Nexus does not suspend other applications or promise an FPS increase.
- **Insights** uses the most recent 100 sessions. Compare average FPS, lows, frames over 50 ms, CPU and GPU load, and peak temperature when available. Gaming Wrapped ranks playtime within 7, 30 or 365 days. Nexus Share exports a PNG locally. Game Companion stores notes and links by title.
- **Activity** is off by default. When enabled it samples the foreground executable name every 15 seconds and pauses after a minute without input. Assign categories manually, compare periods, set break reminders or clear the local history. Samples are estimates. Window titles and typed content are excluded.
- **Game Assistant** uses frame times, lows, available load and temperature readings to suggest what to test. Its 0–100 score describes frame consistency. Compare the same route across two sessions to check a suggestion. The readings alone cannot establish the cause of a hitch.
- **Clips** requires explicit source selection. Choose the entire source or a rectangular region. Audio is off by default. Shared audio depends on WebView2 and the selected source. Microphone capture requires permission. The rolling buffer holds 15–120 seconds of VP8 video (up to 720p at 24 fps, 64 MB maximum). Keyframes and throttling affect the saved duration. Continuous recording stops at 256 MB. Stop before closing Nexus. Trim a clip into a new copy or download WebM clips and PNG screenshots before clearing local profile data.
- **Quick Panel** opens with **Ctrl + Space** when available. Change or disable the shortcut in Settings. Enter arithmetic, control playback or volume, toggle desktop features or repeat a recent command. Local search covers Start menu shortcuts and nearby files in Desktop, Documents and Downloads. It does not index entire drives.
- **Windows** shows drive health where available, startup entries, power plans and sleep blockers. Some system queries require additional permissions. Duplicate search reads nonempty files up to 64 MiB from a selected folder and groups matching SHA-256 digests. Nothing is deleted.
- **Nexus Island** shows status above other windows. Drag it to reposition. Use **Ctrl + K** inside Nexus or **Ctrl + Shift + K** globally when available. Try `fps`, `volume 50`, `mic`, `boost`, `calc` or `sleep 30`. A sleep timer requires confirmation. Reopen Command to cancel it. Closing Nexus ends the timer.

### Network and audio

Start a network test to send ICMP requests to a single IPv4 host. It continues across pages and in the tray until stopped. Three consecutive timeouts are logged locally. ICMP filtering can also cause timeouts. DNS comparison queries example.com using Cloudflare, Google and Quad9. Times include nslookup startup. Open Windows data usage for per-app byte totals or Resource Monitor for live per-app traffic.

The audio mixer controls sessions on the default playback device. Save levels for Gaming, Music, Work or Streaming. In Nexus use **Ctrl + Alt + M** for microphone mute and **Ctrl + Alt + plus/minus** for master volume. Direct output selection and automatic switching use the optional AudioDeviceCmdlets PowerShell module. The Devices shortcut works without the module. End Boost before quitting to restore the prior output. If interrupted, use **Restore device**. Manually changed volume takes precedence over automatic restoration.

## Make it yours

Choose **Widgets** on the Overview page to add, hide, reorder or resize cards. Drag a handle or use its arrows to move a widget. Select **Done** to return to the dashboard.

In **Settings**, choose Aurora, Nebula, Ember, Tide, Midnight, Sakura, Cyberpunk, Frost or OLED, adjust the accent and select a local session background. The image picker accepts JPG, PNG and WebP files up to 16 MB. A dark Mica backdrop is available on supported Windows 11 systems.

<details>
<summary>Preview the Nebula theme and appearance controls</summary>

![Nexus appearance settings](docs/settings.png)

</details>

## Getting started

The MSI option below applies only to stable releases.

Choose a Windows x64 package. All builds require Microsoft Edge WebView2 Runtime and are unsigned.

- **Nexus Setup EXE** installs for your account using .NET Framework 4.8. Choose a local folder, then select Install. Setup creates a Start menu shortcut and can add one to your desktop. Close Nexus before upgrading. Windows Settings → Apps removes the installed application. User settings, clips, history and the small cached removal utility remain. If you have an MSI installation, use MSI to update it or remove it first to switch to EXE.

- **Setup updates and rollback** are available only in the registered per-user EXE installation. Opt into automatic updates to install a newer GitHub release after exit when the daily check detects one. The installer is checked against the release SHA-256 manifest. Upgrading via Setup keeps one copy of previous application binaries. To revert, select the previous version in Settings, exit Nexus and confirm. Preferences, history and the removal utility stay at their current state.
- **MSI** installs Nexus for all users with administrator approval. Open Nexus from Start and remove it through Windows Settings → Apps.
- **Portable ZIP** runs without installation. Extract the entire folder, then open `Nexus.exe`.

## System Care

![System Care showing a storage breakdown for a test folder](docs/system-care.png)

1. Select a drive or choose Downloads, Documents, Videos or Temporary files. **Choose folder** lets you browse a local game library or paste a folder path.
2. Select **Scan**. You can cancel while it runs. The chart uses logical file sizes. Hard links, compression, inaccessible folders and skipped reparse points can make the total differ from Windows drive usage.
3. Inspect the 80 largest files or the 20 largest top-level groups. Use the folder icon to reveal a file in Explorer. Scans stay on your computer.
4. Only **Temporary files → Cleanup** can move files. The list shows up to 300 of the largest eligible files in the Windows temporary directory named Temp. Eligible files are nonempty .tmp, .log or .dmp files last modified at least seven days ago. Hidden, system, read-only and offline files are excluded.
5. Select files and review the paths before confirming. Nexus checks file metadata and skips locked or changed files. Review the result before emptying the Windows Recycle Bin yourself. Use **Restore** in the Recycle Bin to recover files.

## Gaming Center

1. Nexus reads Steam and Epic Games manifests and checks Windows registry entries for installed GOG and Ubisoft Connect titles. Use **Rescan games** after installing a title. Launching requires the store client. GOG Galaxy must be in its standard Program Files location. You can also add a running app.
2. Select a cover to view a game. Steam covers load from Valve's CDN using app IDs. Disable **Steam covers** to stop new requests. Choose a local PNG, JPEG or WebP under 10 MB to replace any cover. Thumbnails stay on this PC.
3. **Default** follows your refresh settings. **Eco** lowers Nexus priority and uses at least five seconds between samples. **Live** defaults to one second. Choosing Eco or Live enables automatic tracking, which you can switch off independently. Tracking requires active monitoring and supports one session at a time.
4. **Recent** shows launches requested through Nexus and tracked play. Each game shows seven-day, 30-day and lifetime totals. These start with the local session history available when you upgrade. The Overview chart and backup files use the latest 100 sessions. Lifetime counters are local and separate from backups.
5. Press **Ctrl + Shift + F10** or select **Overlay**. In Settings, show the overlay, choose **Move overlay**, drag it, then choose **Lock position** to pass clicks through. Set scale, opacity and metrics here. Live FPS requires PresentMon capture. Exclusive fullscreen may cover the overlay.

## Background monitoring

Use the down-arrow button in the title bar to hide Nexus. Right-click its tray icon and choose **Open Nexus** to return. Eco mode in the tray lowers Nexus priority and pauses system sampling when no session, overlay or automatic game tracking is active. With tracking enabled, Nexus continues checking for games every ten seconds while idle. Set individual intervals in **Settings → Sensor intervals**. Readings are updated on the first sampling tick after each interval.

## Features

- **System monitor.** Track CPU, memory, disk, network and GPU activity. Click a metric to inspect up to 30 minutes of measurements. GPU readings depend on the driver and show the busiest engine.
- **Processes.** Search by name, PID or path with Ctrl+F. Click a row for details or star a process to pin it to favorites. Visible rows load application icons on demand. Some Windows processes restrict access to their paths and icons.
- **Compact mode.** Use the picture-in-picture button in the title bar to keep system metrics and the session timer above other windows. Exclusive full-screen games may cover the panel.
- **Capture shortcuts.** Open Windows Snipping Tool or Xbox Game Bar from Tools. Game Bar shortcuts require a compatible installation. Nexus Clips works separately.
- **History backups.** Create local JSON snapshots of session history or enable automatic snapshots after each session. The files are stored under %LOCALAPPDATA%/local.nexus.desktop/backups. Restore an earlier snapshot from Tools. Backups include game identifiers, which can contain executable paths for manually added games. Backups exclude game save files and do not expire automatically.
- **Audio and storage.** Adjust the default playback device volume, inspect free space and copy paths from Downloads, Documents or Desktop.
- **Personalization.** Change the accent color, sample interval, animation settings and dashboard widgets. Settings, notes, favorites and session history stay in the local WebView2 profile.

## Performance and frame capture

![GPU performance view](docs/performance.png)

Select a metric to inspect the available samples for the last 1, 5, 15 or 30 minutes. Move the pointer across the chart for timestamps and values. **CSV** saves the selected interval in Downloads. The first column is Unix time in milliseconds. Blank fields mean the sensor was unavailable. History is kept in memory while Nexus runs.

- **Sensors.** Windows provides processor frequencies, memory configuration, disk health and battery information where available. Temperatures default to a 10-second interval on the Performance page, during a session or while the overlay is visible. NVIDIA telemetry uses nvidia-smi on adapter 0. The GPU usage graph shows the busiest engine across all adapters. For CPU temperature and package power, run [LibreHardwareMonitor](https://github.com/LibreHardwareMonitor/LibreHardwareMonitor) separately and enable its WMI option in Nexus. Sensor names and support vary. No driver is installed by Nexus.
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

GitHub Actions checks the interface, runs Rust tests and tests EXE installation, upgrades, rollback and removal as well as MSI installation and removal. A version tag matching Cargo, Tauri and [CHANGELOG.md](CHANGELOG.md) publishes the EXE, MSI, ZIP and SHA-256 checksums. The release workflow then posts the announcement to Telegram.

## Updates

Nexus checks GitHub Releases daily unless disabled in Settings. Open **Release notes** or the new version badge to read the English changelog. RC 1.0 checks for higher numbered 1.0.0 release candidates with EXE and checksum assets. Stable versions install separately. Only the installed RC supports updates on exit and rollback after an upgrade. For a newer release, **Download** saves the installer to `%LOCALAPPDATA%\Nexus Beyond RC\Updates`. Nexus checks SHA-256 against the release checksum file after downloading and again before **Install** opens setup. Both files come from GitHub. Packages are unsigned. Installing from a portable copy leaves that copy intact. No performance metrics are sent to GitHub.

Follow [@nexusaq](https://t.me/nexusaq) for Nexus announcements.
