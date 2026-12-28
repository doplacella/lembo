Lembo - Patch Backlog 0.78+ Batch 1 (Test wrapper Rust 3/3, split IslandExpandedPanel, placeholder)
====================================================================================================
Estrai in C:\Dev (mantiene la radice interna win-dynamic-island\ -> C:\Dev\win-dynamic-island\).

NOTA: applicare DOPO aver inviato/archiviato la build `Lembo_0.77.4.0_x64.msix` gia' compilata
(cosi' non alteri i sorgenti della release 0.77.4.0 gia' pronta per Microsoft Partner Center).

File modificati (8 + questa nota; WeatherWidget.tsx non toccato perche' privo di placeholder=):
1. [MOD] src-tauri/src/http_client.rs
   Estratte costanti `REQUEST_TIMEOUT`, `POOL_IDLE_TIMEOUT`, `USER_AGENT`
   (`"Lembo/0.77.4 (Windows; Microsoft Store)"`) + 2 test unitari offline.
2. [MOD] src-tauri/src/tray.rs
   Estratti `TRAY_ID`, `TRAY_TOOLTIP`, `TrayAction`, `resolve_tray_action`,
   `settings_target_for_action`, `is_left_click_release` (comportamento runtime invariato)
   + 4 test unitari offline.
3. [MOD] src-tauri/src/vibrancy.rs
   Estratti `parse_apps_use_light_theme` e `dark_mode_attr_value`
   (con `#[cfg_attr(not(windows), allow(dead_code))]`) + 2 test unitari offline.
   Con questa patch tutti e 3 i moduli wrapper Rust scoperti hanno test unitari
   (totale atteso: 177 + 8 = 185 test Rust `--lib`).
4. [MOD] src/components/island/IslandExpandedPanel.tsx
   Mantiene `DashboardExpandedCard` eager (apertura immediata) e sposta gli altri 17 widget in
   `React.lazy(...)` + `<Suspense fallback={<PanelLoadingFallback />}>` (dentro `PanelErrorBoundary`),
   usando `import type` per preservare `React.ComponentProps<typeof ...>` senza import runtime statici.
   Riduce il chunk iniziale `index-*.js` (prima 683,65 kB) e mira a eliminare anche il warning Vite > 500 kB.
5. [MOD] src/components/plugins/CalendarWidget.tsx (4x), SpotlightWidget.tsx (1x),
         NotesWidget.tsx (1x), WhatsAppWidget.tsx (1x)
   Allineato esplicitamente `placeholder:opacity-80` (era `placeholder:opacity-55` o assente).

Comandi di verifica su Windows (PowerShell da C:\Dev\win-dynamic-island):
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  npm run typecheck
  npm test
  npm run build
