Patch Lembo 1.12 — Fase 4B: Canvas nativo 1360x760 + SharedGalleryHitBox + sync_active_modules
================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.11 (`lembo-patch-1.11-detached-widget-gallery-adaptive-canvas.zip`).
Zero modifiche a `Cargo.toml`, `Cargo.lock`, `package.json`, `tsconfig.test.json`, `acrylic.rs`,
`bar_zoom.rs`, `top_dock_win.rs`, `Lembo.tsx`, `LemboActiveWorkspace.tsx`, `ModularPanelGrid.tsx`,
`FloatingWidgetPopover.tsx`, `useActiveModulesSync.ts`.

Novita' incluse:
1. **Canvas logico nativo `1360 x 760 px` (`src-tauri/src/lib.rs`, `src/utils/panelLayoutCore.ts`):**
   - `CANVAS_WIDTH_LOGICAL = 1360.0` (12 colonne x 96 px + 11 x 6 px + 28 px pad + 40 px orecchie
     = `1286 px <= 1360 px`, zero scroll orizzontale su display >= 1360 px).
   - `CANVAS_HEIGHT_LOGICAL = 760.0` (anche un pannello pieno a 4 righe `462 px` + stacco `12 px`
     lascia `286 px` utili sotto per la Galleria Widget staccata).
   - `apply_monitor_layout` taglia gia' automaticamente la finestra su `mon_size.width`/`height`
     sugli schermi piu' stretti; `acrylic.rs` (`compute_tight_backdrop_rect`) sfoca sempre e solo il
     rettangolo stretto della notch (invariato).
   - `panelLayoutCore.ts`: `CANVAS_MAX_HEIGHT_PX = 760`.
   - `it.ts` / `en.ts`: aggiornato tooltip `modGrid.scrollColsHint` rimuovendo il riferimento `(in 4B)`.

2. **Slot Win32 dedicato `SharedGalleryHitBox` (`hit_test.rs`, `lib.rs`, `WidgetGalleryOverlay.tsx`):**
   - Nuovo tipo `SharedGalleryHitBox`, campo `gallery_hit_box` in `AppState`, comando Rust
     **`update_gallery_interactive_bounds`** (#208) e funzione `evaluate_cursor_hit_with_overlays`
     (esclude i drag file OLE esterni sia dal popover sia dalla galleria staccata).
   - `WidgetGalleryOverlay.tsx` usa ora `update_gallery_interactive_bounds` invece dello slot
     popover, mantenendo l'unione `pannello + gap + galleria` durante il drag cross-gap.
   - Aggiunto `1` nuovo test unitario in `hit_test.rs`.

3. **Registro `active_modules.rs` + comando `sync_active_modules` (#209):**
   - Nuovo modulo `src-tauri/src/active_modules.rs` con `29` flag `AtomicBool` in parita' esatta
     1:1 con `ALL_RUNTIME_CAPABILITY_IDS` in `panelLayoutCore.ts` (`HAS_SYNCED` parte a `false`
     per non bloccare i dati durante l'avvio, poi ogni ciclo rispetta la lista attiva).
   - **Plugin senza pillola Ultra-compatta** (sospesi quando `!is_module_active`):
     `sysmon.rs`, `network.rs`, `recent_files.rs`, `screenshot.rs`, `weather.rs` (con breve attesa
     iniziale di 600 ms / `notify` prima del primo fetch Open-Meteo).
   - **Plugin con pillola Ultra-compatta** (sospesi in normale se inattivi, attivi in Ultra solo se
     `*_LIVE_IN_ULTRA`): `battery.rs`, `meetings.rs`, `whatsapp.rs`, `downloads/watcher_win.rs`,
     `volume.rs` (rilascia loopback WASAPI e azzera spettro), `google/mod.rs` (preserva `force_drive`),
     `smtc.rs` (svuota `thumb_cache`, `pending_seek` e reset testi).
   - **Event-driven / one-shot:**
     `clipboard.rs` (mantiene la message-only window a 0% CPU idle e salta cattura iniziale,
     `WM_CLIPBOARDUPDATE` e refresh etichette quando inattivo); `quickactions.rs` (filtra scan iniziale).
   - `local_media.rs` e `webradio.rs` sono gia' on-demand lato backend (nessun polling continuo).
   - Aggiunti `2` test unitari in `active_modules.rs`.

File inclusi (21 sorgenti RS/TS/TSX + questa nota in patch-notes/ = 22 voci):
- [NEW] src-tauri/src/active_modules.rs
- [MOD] src-tauri/src/hit_test.rs
- [MOD] src-tauri/src/lib.rs
- [MOD] src-tauri/src/plugins/sysmon.rs
- [MOD] src-tauri/src/plugins/network.rs
- [MOD] src-tauri/src/plugins/recent_files.rs
- [MOD] src-tauri/src/plugins/screenshot.rs
- [MOD] src-tauri/src/plugins/weather.rs
- [MOD] src-tauri/src/plugins/battery.rs
- [MOD] src-tauri/src/plugins/meetings.rs
- [MOD] src-tauri/src/plugins/whatsapp.rs
- [MOD] src-tauri/src/plugins/downloads/watcher_win.rs
- [MOD] src-tauri/src/plugins/volume.rs
- [MOD] src-tauri/src/plugins/google/mod.rs
- [MOD] src-tauri/src/plugins/smtc.rs
- [MOD] src-tauri/src/plugins/clipboard.rs
- [MOD] src-tauri/src/plugins/quickactions.rs
- [MOD] src/utils/panelLayoutCore.ts
- [MOD] src/components/plugins/modular/WidgetGalleryOverlay.tsx
- [MOD] src/i18n/messages/it.ts (1.805 chiavi)
- [MOD] src/i18n/messages/en.ts (1.805 chiavi)
- [NEW] patch-notes/README-LEMBO-1.12-PHASE4B-CANVAS1360-SYNC.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo check --manifest-path src-tauri/Cargo.toml --locked
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build

Metriche attese:
- Canvas logico Win32: 1360 x 760 px (12C native senza scroll su schermi >= 1360 px)
- Comandi Rust univoci: 209 (207 + 2)
- Test Rust --lib: 227 (224 + 3)
- Test frontend: 178 (invariati)
- Chiavi i18n IT/EN: 1.805 (invariate)
