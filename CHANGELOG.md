# Nexus changelog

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
