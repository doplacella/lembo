Lembo — Audit step residui & test unitari wrapper Rust (`http_client.rs`)
======================================================================
Estrai in C:\Dev (radice interna win-dynamic-island\).

NOTA IMPORTANTE SU `Lembo_0.77.4.0_x64.msix`:
- Se stai inviando la build `0.77.4.0` gia' compilata (SHA-256 `D4E67782...`),
  puoi lanciare subito `scripts/check-leftovers.ps1` (sola lettura), mentre per
  `src-tauri/src/http_client.rs` (solo test `#[cfg(test)]` + costanti) ti conviene
  committarlo subito dopo per la `0.78+` (non modifica il comportamento runtime).

File inclusi (2 + questa nota):
1. [NEW] scripts/check-leftovers.ps1
   Controllo read-only di tutti gli step rimasti indietro:
   - `dist\index.html` senza `vendor-hls` e assenza di import statici `hls.js` in `src\`
   - `src-tauri\Cargo.lock` allineato a `lembo` `0.77.4`
   - File orfani (`src\hooks\useSettingsTileReorder.ts`, `scripts\rename-exe-to-lembo.ps1`)
   - Migrazione `docs\screenshots\` -> `docs\media\` (13 `.jpg` + `Laptop.png`)
   - Audit input `placeholder=` senza classe esplicita `placeholder:opacity-*` nei widget
   - `git status`, tag legacy (`v0.1.0-alpha`, `v0.1.1-alpha`, `v0.77.2`) e `gh release list`
   - Controllo opzionale HTTP (`-CheckUrls`) sulle pagine `doplacella.github.io/lembo/`
   - Presenza file per backlog `0.78+` (`tray.rs`, `vibrancy.rs`, widget residui, `IslandExpandedPanel.tsx`)
2. [MOD] src-tauri/src/http_client.rs
   Estratte costanti `REQUEST_TIMEOUT`, `POOL_IDLE_TIMEOUT`, `USER_AGENT`
   (`"Lembo/0.77.4 (Windows; Microsoft Store)"` invariato) e aggiunti 2 test unitari
   offline (`returns_same_singleton_client_instance`, `defines_expected_timeout_and_user_agent_constants`).
   Chiude 1 dei 3 wrapper Rust senza test (restano solo `tray.rs` e `vibrancy.rs`).

Uso consigliato (PowerShell da C:\Dev\win-dynamic-island):
  powershell.exe -ExecutionPolicy Bypass -File .\scripts\check-leftovers.ps1 -CheckUrls
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo test --manifest-path src-tauri/Cargo.toml --lib http_client
