# Nexus changelog

## 1.0.0

- Compare 1% lows with up to five earlier runs of the same game in Nexus Intelligence.
- Build layered wallpapers with captions, cursor glow and audio effects at up to 144 FPS.
- Save clips and screenshots from the recording overlay.
- Pick a first-launch profile and add Game Lab, Traffic or Focus to Overview.
- Upgrade from 0.9.9 with Setup and restore the previous build from Settings if needed.

Stable uses the existing stable profile. Beta and RC users can transfer preferences through Settings → Diagnostics. Export wallpaper projects and extension packs separately. Session history stays in the original profile.

## 1.0.0-rc.1

- Install Nexus Beyond RC separately from stable Nexus or try the portable ZIP. Both use your existing Beta profile.
- Opt in to automatic RC updates on exit. After a Setup upgrade, restore the previous installed build from Settings.
- Pause wallpapers for fullscreen apps on any monitor and check each display's scale in Wallpapers.
- Release wallpaper preview canvases, custom tab backgrounds and idle process rows when Nexus is in the tray.
- Explore the refreshed Beyond installer in English or Russian.

Close Nexus before setup. This unsigned Windows x64 release candidate has its own update channel. The first RC installation has no previous installed RC to restore. Keep your portable Beta folder if you want to return to Beta 2.

## 1.0.0-beta.2

- Compare 1% lows with up to five earlier runs of the same game in Nexus Intelligence.
- Stack up to eight layers in Wallpaper Studio. Add text, gradients, cursor glow and a playback level visualizer.
- Save scenes as .nexuswall files and reopen them with layer order and visibility intact.
- Save clips, take screenshots and stop an active recording from the unlocked overlay.
- Add Game Lab, Traffic or Focus to Overview. Wallpaper thumbnails now load as they enter view.

Portable beta for Windows x64. Exit Nexus and extract the ZIP into a new folder. Beta 2 shares the Beta 1 profile. Stable builds stay on a separate profile.

## 1.0.0-beta.1

- Try Beyond in a separate portable Windows build. Close the stable app before launching the beta.
- Choose Gamer, Work or Minimal during setup and review a suggestion based on your hardware.
- Compare playtime and frame stability across two weeks and export your report as JSON.
- Reorder overlay readings and try 90, 120 or 144 FPS limits for built-in wallpapers on compatible displays.
- Move interface preferences between beta profiles using a .nexusprofile file.

This is a test release. Extract to a new folder. Stable installers remain on 0.9.9. Actual wallpaper frame rates depend on display refresh, WebView2 scheduling and GPU load.

## 0.9.9

- Create moving wallpapers with rain, snow, fog, lighting, clocks and text. Share scenes as .nexuswall files.
- Check frame stability with Game Assistant and compare sessions before and after a settings change.
- Record a screen region with optional audio, save recent moments and trim clips in the gallery.
- Press Ctrl + Space for Quick Panel to find apps and files, calculate or control music.
- Move navigation to the bottom, arrange Overview cards and share widget and theme packs.

Settings now includes a local backup and an exportable event log. Active wallpapers attempt to reconnect after Explorer restarts.

## 0.9.8

- Choose from 15 animated scenes and set a frame limit up to 60 FPS. Add favorites, playlists, schedules and per-monitor scenes.
- Try cursor parallax, audio-reactive wallpapers and optional wallpaper startup at Windows sign-in.
- Add a movable widget panel and pin apps to Nexus Dock. Choose any edge, adjust opacity or enable auto-hide.
- Switch to a light theme, try Acrylic and animated gradients, and review notifications from the title bar.
- Compare game sessions, review frame dips and inspect recent text from Windows clipboard history on demand.

Per-user Setup installs can opt into verified updates after exit. Upgrading with Setup saves a rollback copy of the previous app binaries. MSI and portable installs retain manual updates. Desktop integration remains experimental. Actual FPS depends on your display and system.

## 0.9.7

- Preview Aurora, Afterglow and Silk in Nexus Wallpaper Engine or use a local photo or muted video.
- Pause desktop motion during gaming sessions, fullscreen apps or battery use. Choose a speed and limit built-in scenes to 10–30 FPS.
- Personalize Nexus Glass with five Overview layouts, page backgrounds, custom colors and shareable .nexustheme files.
- Pin, hide and reorder sidebar tabs. Expand the compact menu on hover.
- Compare matching metrics in Performance, expand the chart and zoom with Ctrl + scroll.

Desktop playback is experimental and depends on Explorer. Apply a wallpaper each time you launch Nexus. Stop playback or exit Nexus to reveal your Windows background.

## 0.9.6

- Try Nexus Setup, the new Windows x64 EXE installer. Choose English or Russian, pick a folder and add an optional desktop shortcut.
- Switch between tabs more smoothly. Nexus now loads long lists in batches and does more system work in the background.
- Keep the installer format that matches your setup. Existing MSI installations continue receiving MSI updates.

Use Nexus-Setup-x64.exe for a new installation in your Windows account. Close Nexus before installing updates. To switch from MSI to EXE, uninstall the MSI copy first in Windows Settings. The portable ZIP is still available.

The packages are unsigned. Nexus requires Microsoft Edge WebView2 Runtime. Setup uses the Windows .NET Framework 4.8 runtime.

## 0.9.5

- Open Nexus Studio to set up Game Boost, review Game Insights and export a Gaming Wrapped card.
- Check latency, jitter and packet loss for a host of your choice. Compare DNS lookup times and see active TCP connections by app.
- Customize the overlay with 18 fields and three presets. Try Nexus Island or open Nexus Command with Ctrl + K.
- Mix application volumes, save four audio profiles and control compatible media players.
- Save silent WebM clips and screenshots locally, explore your opt-in activity calendar and find duplicate files.

Game Boost adjusts Nexus itself. It can also trigger the overlay, FPS capture and audio changes when configured. The overlay and live FPS require compatible games and permissions. Audio output automation requires AudioDeviceCmdlets. Clips require WebView2 screen capture support and a VP8 encoder.

This update also includes interrupted-session recovery, checks for damaged preferences, lower idle sampling and four new themes. Windows x64 and Microsoft Edge WebView2 Runtime are required. Both packages are unsigned.

## 0.9.0

- Open System Care to see how much space each drive has left. Scan a drive, your Downloads folder or a game library of your choice.
- Compare file types in a storage chart and find the biggest folders and files. Reveal a file in Explorer to inspect it.
- Review older temporary files before cleanup. Nothing is selected by default.
- Confirm which files to send to the Windows Recycle Bin. Nexus rechecks each file and reports how many it moved or skipped.

**Cleanup scope**

Only the Temporary files scan offers cleanup. It lists up to 300 nonempty .tmp, .log and .dmp files last modified at least seven days ago. Other scans are read-only. You can restore recycled files in Windows. Disk space is reclaimed when the Recycle Bin is emptied.

Nexus requires Windows x64 and Microsoft Edge WebView2 Runtime. Both packages are unsigned.

## 0.8.0

- Browse your games by cover, revisit recent titles and compare seven-day, 30-day and lifetime playtime. Nexus now detects local GOG and Ubisoft Connect installations.
- Toggle the overlay with Ctrl + Shift + F10. Move it, adjust its size and opacity, and choose which readings to show, including CPU and GPU temperatures.
- Customize the refreshed interface with a color picker, translucent panels and animated charts.
- Set individual sensor intervals or hide Nexus in the tray to reduce background work between sessions.
- Read release notes inside Nexus and download an MSI with SHA-256 verification when a newer version is available.

**Before you start**

Lifetime totals start with the saved Nexus history on this PC. Steam artwork uses Valve's CDN and can be disabled. Other games support local artwork. Selecting Eco or Live enables automatic session tracking for that game.

CPU temperature needs LibreHardwareMonitor WMI. GPU temperature depends on the driver. Exclusive fullscreen may hide the overlay. MSI packages are unsigned and require administrator approval. Installing from a portable copy leaves that copy in place.

## 0.7.0

- Find installed Steam and Epic Games titles in Gaming Center and launch them through their store.
- See your last seven days of playtime on the dashboard. Open Gaming Center to filter the chart by game.
- Choose a profile for each game. Eco lowers the priority of Nexus and samples every five seconds. Live refreshes every second.
- Check CPU, GPU and memory use over windowed games. The click-through overlay also shows FPS during live PresentMon capture.
- Install Nexus from the new MSI or keep using the portable ZIP.

**Getting started**

Enable auto tracking or start a library timer to activate a profile. Totals use up to 100 saved sessions. The overlay may be hidden in exclusive fullscreen. Live FPS requires ETW permissions.

The MSI installs for all users and requires administrator approval. Both packages are unsigned and require Microsoft Edge WebView2 Runtime.

## 0.6.0

- Explore 1, 5, 15 or 30 minutes of system metrics, inspect points on a graph and export the selected window to CSV.
- View logical processor load and clock speeds, RAM slots, battery health, drive reliability and supported GPU sensors. Temperature alerts use a configurable threshold.
- Run a manual 10-packet ping test to 1.1.1.1.
- Measure one process with PresentMon or import a PresentMon CSV. Review frame times, average FPS, 1% and 0.1% lows, and compare sessions.
- Try Tide in Settings. Nexus can check GitHub for new releases once a day. Disable the check under Settings → Updates.

**Requirements and limitations**

Sensor readings depend on drivers and available Windows counters. CPU temperatures and power require a running LibreHardwareMonitor WMI provider. Live FPS requires ETW permissions. If Windows denies access, import an existing CSV instead. PresentMon 2.6.1 and its license are included in the portable archive.

Download **Nexus-Windows-x64.zip**, extract all files together and run **Nexus.exe**. Windows x64 and Microsoft Edge WebView2 Runtime are required. The Nexus executable is unsigned.

## 0.5.0

- Choose Aurora, Nebula, Ember or OLED in Settings. Each theme has its own palette and a customizable accent. Compatible Windows 11 desktops can show a Mica backdrop.
- Set a local JPG, PNG or WebP as your session background.
- Drag widgets or use the arrow buttons to reorder them. Switch between half and full width. Nexus saves the layout locally.
- See native icons for accessible Windows processes. Icons load as rows come into view.
- Updated navigation, page transitions and switches. Turn off animations in Settings or use the Windows reduced motion preference.

Download **Nexus-Windows-x64.zip**, extract the entire folder and run **Nexus.exe**. Requires Microsoft Edge WebView2 Runtime. This portable build is unsigned.

## 0.4.0

Added English and Russian interfaces, new icons, compact mode, Windows capture shortcuts and local session history backups.

## 0.3.0

Added the Steam library, running app selection, automatic session tracking, favorites and a link to the Nexus Telegram channel.

## 0.2.0

First public Windows x64 release with live system metrics, process search, a game timer, notes, audio controls and file browsing.
