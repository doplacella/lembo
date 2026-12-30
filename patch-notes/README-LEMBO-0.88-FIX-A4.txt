Patch Lembo 0.88 (fix) — Formattazione rustfmt drag_session.rs e pulizia 3 unused_imports A3
==============================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: Batch A3 + Batch A4 (`lembo-patch-0.88-refactor-a4-lib-rs.zip`) gia' estratti.

Correzioni incluse (4 file + questa nota in patch-notes/ = 5 voci):
1. [MOD] src-tauri/src/drag_session.rs
   - Applicati i 6 diff esatti di `rustfmt` emersi dopo il dedent di `handle_main_drag_drop_event`
     (3x `schedule_drag_ultra_restore`, `should_restore_ultra_on_drop`,
     `add_local_media_paths_internal`, `emit_dropshelf_open_respecting_wake`).
2. [MOD] src-tauri/src/plugins/bt_manager/mod.rs
   - Inclusa la rimozione dei 3 re-export inutilizzati (`BluetoothManagedDevice`,
     `BluetoothPairingPrompt`, `BluetoothPairingResultPayload`), ancora presenti nel working tree
     locale da Batch A3.
3. [MOD] src-tauri/src/plugins/downloads/mod.rs
   - Inclusa la rimozione del re-export inutilizzato `ActiveDownloadItem`.
4. [MOD] src-tauri/src/plugins/wifi_manager/mod.rs
   - Inclusa la rimozione dei 2 re-export inutilizzati (`WifiNetworkItem`, `WifiSavedProfile`).
5. [NEW] patch-notes/README-LEMBO-0.88-FIX-A4.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo check --manifest-path src-tauri/Cargo.toml --locked
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build
