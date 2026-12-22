![Nexus for Windows x64 — System monitor and gaming dashboard](docs/banner.svg)

<p align="center">
  <a href="https://github.com/aqsyloo/Nexus/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/aqsyloo/Nexus?style=flat-square&amp;color=72e6c1"></a>
  <a href="https://github.com/aqsyloo/Nexus/releases"><img alt="Total downloads" src="https://img.shields.io/github/downloads/aqsyloo/Nexus/total?style=flat-square&amp;color=77b7ff"></a>
  <a href="https://github.com/aqsyloo/Nexus/actions/workflows/windows.yml"><img alt="Windows build" src="https://github.com/aqsyloo/Nexus/actions/workflows/windows.yml/badge.svg?branch=main"></a>
  <img alt="Windows x64" src="https://img.shields.io/badge/Windows-x64-437acb?style=flat-square">
  <img alt="Rust, Tauri and React" src="https://img.shields.io/badge/Rust-Tauri%20%2B%20React-9777e3?style=flat-square">
</p>

<p align="center">
  <a href="https://github.com/aqsyloo/Nexus/releases/latest/download/Nexus-Setup-x64.exe"><img src="https://img.shields.io/badge/Download-Windows%20x64-269675?style=for-the-badge" alt="Download Nexus for Windows x64"></a>
  <a href="https://t.me/nexusaq"><img src="https://img.shields.io/badge/Telegram-%40nexusaq-218ec6?style=for-the-badge&amp;logo=telegram&amp;logoColor=white" alt="Follow Nexus on Telegram"></a>
</p>

# Nexus 1.0 Beyond

Track game performance, capture clips and build live wallpapers on Windows x64. Nexus runs in English and Russian. Switch languages in **Settings → Language**.

[Download Setup](https://github.com/aqsyloo/Nexus/releases/latest/download/Nexus-Setup-x64.exe) · [Portable ZIP](https://github.com/aqsyloo/Nexus/releases/latest/download/Nexus-Windows-x64.zip) · [All-user MSI](https://github.com/aqsyloo/Nexus/releases/latest/download/Nexus-Windows-x64.msi) · [SHA-256 checksums](https://github.com/aqsyloo/Nexus/releases/latest/download/SHA256SUMS.txt)

![Overview with a game timer, weekly playtime and live system graphs](docs/overview.png)

## Your first session

1. Choose Gamer, Work or Minimal. You can reopen the wizard in Settings.
2. Start the timer on Overview. In Game session, select the game process and choose **Capture FPS**. If Windows blocks live capture, import a PresentMon CSV.
3. After the session, open **Nexus Studio → Insights**. Compare your 1% low with the median of up to five earlier runs of the same game. Repeat the same route to see whether a change helped.

| Compare frame times | Save a clip |
| --- | --- |
| ![Sample runs in Insights](docs/insights.png) | ![Capture area and audio controls](docs/clips.png) |
| **Insights** shows how your slowest frames changed. | **Clips** lets you choose a source and save recent footage before you stop recording. |
| **Design a wallpaper** | **Customize Overview** |
| ![Aurora scene with clock and layers](docs/wall.png) | ![Local extension gallery](docs/extensions.png) |
| Add text, a cursor glow or an audio visualizer. Built-in scenes support limits up to 144 FPS and can pause during fullscreen games. | Add Game Lab, Traffic or Focus cards. Drag the readings you use most to the top. |

Press **Ctrl + Space** for Quick Panel, **Ctrl + Shift + F10** for the overlay or **Ctrl + F** to search processes on the Processes page.

## Install or upgrade

Close other copies of Nexus first. **Setup** installs for your account and supports updates on exit and rollback. For portable use, extract the entire ZIP and run Nexus.exe. Packages are unsigned. Compare the downloaded file with the published SHA-256 checksum.

- **From 0.9.9** use the same package type. Nexus keeps the stable profile, including preferences and session history.
- **From Beta or RC** export your profile under Settings → Diagnostics, then import it in stable. Export wallpaper projects and extension packs separately. The profile excludes session history, local media, shortcuts and Windows settings. Keep the preview profile if you need that data.

[User and build guide](docs/GUIDE.md) · [PowerPoint tour](https://github.com/aqsyloo/Nexus/raw/main/docs/Nexus-Beyond.pptx) · [Release checks](docs/1.0-audit.md) · [Changelog](CHANGELOG.md) · [Telegram](https://t.me/nexusaq)
