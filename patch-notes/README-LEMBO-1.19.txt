Patch Lembo 1.19 — Fase D: Avvio Ultra-compatta e Dock principale staccata in basso
====================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.18 (`lembo-patch-1.18.zip` + `lembo-fix-1.18-rustfmt.zip`
+ `allegato.zip` Fase D). Zero modifiche a `Cargo.toml`, `Cargo.lock`, `package.json`, `acrylic.rs`.

Novita' incluse:
1. **Avvio in modalita' Ultra-compatta di default (retrocompatibile):**
   - `src-tauri/src/lib.rs`: `PersistedSettings::default()` e `#[serde(default = "default_true")]`
     su `start_in_ultra_compact`. Le installazioni esistenti con `"startInUltraCompact": false`
     salvato esplicitamente in `settings.json` continuano a rispettare la preferenza utente; le
     nuove installazioni (o JSON senza chiave) partono in modalita' Ultra-compatta.
   - `src/hooks/useSystemSettings.ts`: fallback iniziale `startInUltraCompact: true`,
     `ultraCompactActive: true`.
   - `src/components/Lembo.tsx`: `ultraCompact` e `ultraCompactRef` inizializzati a `true` per
     evitare il flash iniziale della barra espansa prima della risposta di `get_system_settings`.

2. **Dock principale staccata in basso quando un pannello e' aperto (`LemboActiveWorkspace.tsx`):**
   - A riposo (nessun pannello aperto), la barra resta ancorata al bordo superiore come notch curva.
   - Quando un pannello e' espanso (`activePlugin`, `activeCustomPanelObj` o `isOverflowDrawerVisible`,
     esclusi i transitori di collasso/ingresso da Ultra-compatta), lo stesso nodo
     `<motion.div ref={iconsRowRef}>` (nessun unmount/remount, drag-reorder/badge/tooltip invariati)
     scende dentro una capsula flottante `rounded-full` centrata sotto il pannello
     (`DETACHED_DOCK_GAP_PX = 12`, `DETACHED_DOCK_HEIGHT_PX = 40`, superficie scura/chiara adattata
     a `surfaceVisuals`, `backdrop-blur-xl`, bordo hairline e ombra).
   - Il pannello superiore mantiene solo `DETACHED_PANEL_TOP_PAD_PX = 8` in cima e usa la sua
     larghezza naturale (`targetWidth`); la curva SVG e la sfocatura nativa Acrylic (`acrylic.rs`)
     avvolgono esclusivamente il pannello superiore lasciando trasparente lo stacco di `12 px`.
   - `useIslandMorphEngine.ts`: aggiunti `expandedTopOffsetPx` e callback `onSyncFrame` per evitare
     tagli sul fondo del pannello e sincronizzare `update_dock_interactive_bounds` ad ogni frame.
   - `IslandExpandedPanel.tsx`, `IslandOverflowDrawer.tsx` e wrapper pannelli custom: prop opzionale
     `hideTopDivider` per nascondere l'`EtchedDivider` superiore quando la barra e' staccata sotto.
   - `SystemHudStrip.tsx` (`topOffsetCss`) e badge `isDragOverBar`: spostati sotto la dock staccata.
   - `scheduleCloseExpanded`: margine `260 ms` quando staccata per attraversare comodamente lo
     stacco di `12 px`; `beginSmoothCollapseToUltra` azzera anche `activeCustomPanelId`.
   - `BarSettingsPopover`: `barPanelRect` esteso all'unione di pannello + dock.

3. **Hit-test e Drag & Drop nativo dedicati alla dock staccata (`hit_test.rs`, `drag_session.rs`, `lib.rs`):**
   - Nuovo slot `SharedDockHitBox` e comando **`update_dock_interactive_bounds`** (`212` comandi).
   - `OverlayHitBoxes` + `evaluate_cursor_hit_with_all_overlays` (rispetta il limite Clippy di 7
     argomenti). A differenza di popover e galleria, **`dock_hit_box` intercetta anche i drag file
     esterni OLE** (in `hit_test.rs` e in `drag_session.rs`) e garantisce continuita' ai drag interni
     sul gap trasparente (`6 px` hold pannello + `6 px` hold dock = `12 px`).
   - Aggiunto `1` test unitario in `hit_test.rs` (`evaluates_detached_dock_hit_box_including_external_drag`)
     -> **`231` test `--lib` attesi**.

4. **Ancoraggio Galleria Widget e popover (`ModularPanelGrid.tsx`):**
   - Aggiunto helper `measurePanelWithDetachedDock` usato per `settingsPanelRect` e `galleryPanelRect`
     (osservando anche `[data-wdi-detached-dock='true']` nel `ResizeObserver`), cosi'
     `WidgetGalleryOverlay` si posiziona sempre sotto la dock staccata senza coprirla.

File inclusi (11 sorgenti RS/TS/TSX + questa nota = 12 voci):
- [MOD] src-tauri/src/hit_test.rs (+1 #[test])
- [MOD] src-tauri/src/drag_session.rs
- [MOD] src-tauri/src/lib.rs (212 comandi univoci)
- [MOD] src/hooks/useSystemSettings.ts
- [MOD] src/components/Lembo.tsx
- [MOD] src/components/island/hooks/useIslandMorphEngine.ts
- [MOD] src/components/island/SystemHudStrip.tsx
- [MOD] src/components/island/IslandExpandedPanel.tsx
- [MOD] src/components/island/IslandOverflowDrawer.tsx
- [MOD] src/components/plugins/modular/ModularPanelGrid.tsx
- [MOD] src/components/island/LemboActiveWorkspace.tsx
- [NEW] patch-notes/README-LEMBO-1.19.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo check --manifest-path src-tauri/Cargo.toml --locked
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build

Metriche attese:
- Comandi Rust univoci: 212 (211 + 1)
- Test Rust --lib: 231 (230 + 1)
- Chiavi i18n IT/EN: 1.835 (invariate)
