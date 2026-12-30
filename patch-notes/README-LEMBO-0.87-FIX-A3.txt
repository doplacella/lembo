Patch Lembo 0.87 (fix) — Rimozione unused_imports e allineamento rustfmt Batch A3
===================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: lembo-patch-0.87-refactor-a3-rust-plugins.zip gia' estratta (e vecchi file
downloads.rs / bt_manager.rs / wifi_manager.rs rimossi).

Correzioni incluse (6 file + questa nota in patch-notes/ = 7 voci):
1. [MOD] src-tauri/src/plugins/bt_manager/mod.rs
   - Rimossi i 3 re-export inutilizzati (`BluetoothManagedDevice`, `BluetoothPairingPrompt`,
     `BluetoothPairingResultPayload`); `pub use models::{BluetoothManagerPayload, BtManagerState};`
     riunito su riga singola (58 caratteri).
2. [MOD] src-tauri/src/plugins/downloads/mod.rs
   - Rimosso il re-export inutilizzato `ActiveDownloadItem`; inner line riunita per `rustfmt`
     (94 caratteri, singolo file `pub use` > 100 quindi multi-riga).
3. [MOD] src-tauri/src/plugins/wifi_manager/mod.rs
   - Rimossi i 2 re-export inutilizzati (`WifiNetworkItem`, `WifiSavedProfile`);
     `pub use models::{WifiConnectInput, WifiManagerPayload, WifiManagerState};` su riga singola
     (73 caratteri).
4. [MOD] src-tauri/src/plugins/downloads/watcher_win.rs
   - Applicato diff `rustfmt` esatto su `use super::super::models::{...}` (multi-riga).
5. [MOD] src-tauri/src/plugins/wifi_manager/profile_xml.rs
   - Applicato diff `rustfmt` esatto su `DOT11_CIPHER_ALGO_WEP` / `ERROR_ACCESS_DENIED`.
6. [MOD] src-tauri/src/plugins/wifi_manager/win_wlan.rs
   - Applicato diff `rustfmt` esatto su `use super::super::models::{...}` (riga singola interna,
     100 caratteri).
7. [NEW] patch-notes/README-LEMBO-0.87-FIX-A3.txt

Nota su `Blocking waiting for file lock on build directory`:
- Indica solo che un altro processo (es. `rust-analyzer` in VS Code o un `cargo` ancora aperto)
  stava accedendo alla cartella `target/`; attende automaticamente oppure basta lanciarli in
  sequenza.

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build
