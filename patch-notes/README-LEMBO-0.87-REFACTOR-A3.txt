Patch Lembo 0.87 — Batch A3 (Refactoring modulare plugin Rust: downloads, bt_manager, wifi_manager)
=====================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: patch 0.86.0.0 gia' applicata (incl. lembo-fix-downloads-084-fmt.zip,
lembo-fix-bt-manager-085-fmt.zip e lembo-fix-wifi-manager-clippy-fmt.zip).

Obiettivo (refactoring puro, zero cambi funzionali):
- Suddivide i 3 plugin Rust piu' estesi (> 1.400 righe) in sottocartelle ordinate, mantenendo
  invariati API pubbliche, `src-tauri/src/plugins/mod.rs`, `src-tauri/src/lib.rs`, `Cargo.toml`,
  `Cargo.lock`, i 206 comandi Tauri univoci e tutti i 223 test Rust (`--lib`).

Struttura introdotta (14 file sorgente + questa nota in patch-notes/ = 15 voci):
1. src-tauri/src/plugins/downloads/ (da downloads.rs, 2.019 L -> 5 file):
   - mod.rs (230 L)          — `pub use`, `rescan_downloads`, `init_downloads`, 6 comandi Tauri
   - models.rs (122 L)       — struct pubbliche/interne + helper atomici (`VecDeque` importato)
   - tracker.rs (907 L)      — helper puri, `impl DownloadTracker`, 11 `#[test]`
   - chromium_win.rs (499 L) — loader `winsqlite3.dll` + stub non-Windows
   - watcher_win.rs (309 L)  — `ReadDirectoryChangesW`, `SHGetKnownFolderPath`, `ShellExecuteW` + stub

2. src-tauri/src/plugins/bt_manager/ (da bt_manager.rs, 1.736 L -> 5 file):
   - mod.rs (218 L)          — `pub use`, gestione pairing, `init_bt_manager`, 9 comandi Tauri
   - models.rs (64 L)        — struct pubbliche/interne e `BtManagerState`
   - helpers.rs (360 L)      — MAC/CoD/UUID/merge/filter + 5 `#[test]`
   - win_bthprops.rs (385 L) — loader `bthprops.cpl` Classic audio + `remove_classic_device` + stub
   - win_winrt.rs (763 L)    — WinRT `DeviceWatcher`, custom pairing, unpair + stub

3. src-tauri/src/plugins/wifi_manager/ (da wifi_manager.rs, 1.479 L -> 4 file):
   - mod.rs (171 L)          — `pub use`, `init_wifi_manager`, `clear_on_radio_off`, 6 comandi Tauri
   - models.rs (96 L)        — costanti `DOT11_*`, `ERROR_ACCESS_DENIED`, struct e `WlanProfileSpec`
   - profile_xml.rs (529 L)  — sicurezza, validazione password, XML profili, merge/sort + 5 `#[test]`
   - win_wlan.rs (710 L)     — loader `wlanapi.dll` + stub non-Windows

4. patch-notes/README-LEMBO-0.87-REFACTOR-A3.txt

IMPORTANTE — Rimuovere i 3 vecchi file monolitici dopo l'estrazione (evita errore Rust E0761):
  Set-Location "C:\Dev\win-dynamic-island"
  Remove-Item -LiteralPath @(
    "src-tauri\src\plugins\downloads.rs",
    "src-tauri\src\plugins\bt_manager.rs",
    "src-tauri\src\plugins\wifi_manager.rs"
  ) -Force
  # (In alternativa, se usi Git: git rm src-tauri/src/plugins/downloads.rs src-tauri/src/plugins/bt_manager.rs src-tauri/src/plugins/wifi_manager.rs)

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo check --manifest-path src-tauri/Cargo.toml --locked
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build

Metriche attese (invariate rispetto alla 0.86.0.0):
- Comandi Rust univoci: 206
- Test Rust --lib: 223 (11 downloads + 5 bt_manager + 5 wifi_manager invariati)
- Test frontend: 167
- Chiavi i18n IT/EN: 1.534
