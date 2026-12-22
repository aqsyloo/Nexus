# Nexus pre-1.0 audit

The baseline is Nexus 0.9.0. The candidate is a development build. Both use the local Windows x64 GNU Rust toolchain.

## Findings and changes

- A damaged JSON preference could stop the main window from rendering. Nexus now checks the stored types and ranges, falls back to defaults and displays a dismissible warning. When storage permits, it keeps the first damaged value under a local recovery key.
- A session left running when Nexus closed could accumulate time while the app was offline. The main window now saves a checkpoint every 15 seconds and on page hide. At the next launch, Nexus records the session up to the last successful checkpoint. Unwritten time and live sensor statistics cannot be reconstructed. Legacy timers without a checkpoint retain their previous behavior.
- Backups now preserve the game identifier. For manually added games this can include an executable path. Review local JSON files before sharing.
- Overview now finishes its background animation after two seconds. Process details are collected on demand. Eco mode pauses system sampling in the tray when sessions, the HUD and automatic game tracking are inactive. Monitoring history is bounded to 30 minutes and 1,801 samples.

## Verification

- TypeScript check, production frontend build, seven Rust tests and six Node tests passed locally. Run `node --test tests/persistence.test.mjs` with Node 24 to repeat the storage tests.
- Opened all eleven sections in Russian and English at 930 × 620 and 1180 × 780 in WebView2. Checked page titles and horizontal overflow in the main layout. Switched themes and verified persistence after reload.
- Injected invalid sensor settings and a timer with 155 seconds of recorded activity in an isolated profile. Verified a usable window and one recovered session with the expected duration and game ID.
- Imported 1,000 synthetic frame intervals, checked summary values and session comparison, then opened all five performance charts.
- Checked the overlay, display settings, game artwork, playtime totals, update information and Eco priority restoration using a test library.
- Scanned a temporary fixture folder, checked cleanup eligibility and cancelled the operation. Rust tests cover candidate revalidation. No user files were cleaned.

## Resource measurements

A sequential comparison and a candidate-only repeat on the same PC with fresh WebView2 profiles. CPU is the share of total logical processor capacity used by Nexus and its WebView2 children over 30 seconds. Private memory is a snapshot at the end of each interval. Overview warmed up for 12 seconds. The second sample started about five seconds after hiding the window in the tray.

| State | CPU 0.9.0 | CPU candidate | Private MiB 0.9.0 | Private MiB candidate |
| --- | ---: | ---: | ---: | ---: |
| Overview | 5.102% | 6.128% | 288.4 | 382.3 |
| Tray | 2.872% | 14.353% | 243.5 | 254.1 |

The candidate-only repeat measured 4.352% and 344.0 MiB on Overview. Two consecutive tray intervals measured 0.091% and 0.195% with 229.4 and 230.9 MiB. In both of those tray intervals the native process used 0.00 CPU seconds at the displayed precision. WebView2 children accounted for the measurable activity. The earlier 14.353% spike was not isolated to a specific process. Treat it as unresolved. These results do not establish an overall CPU or memory improvement.

These short measurements are sensitive to background load and WebView2 memory management. Repeat on other hardware and during long game sessions before drawing conclusions about sustained performance.

## Open checks before 1.0

- Verify live PresentMon capture on a PC with ETW access. Windows denied capture on the test account. CSV tests cover analysis only.
- Exercise real game launches and automatic tracking through installed stores. Check overlay behavior in fullscreen games.
- Test upgrade and restore using a disposable Windows account with existing history. Check long sessions, suspend and resume, and multi-monitor/high-DPI layouts.
