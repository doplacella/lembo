Patch Lembo 1.11 — Galleria Widget staccata (mini-preview statiche) + canvas adattivo 1360 px
==================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.10 (`lembo-patch-1.10-12cols-and-phase4a-ondemand.zip`).
Zero modifiche lato Rust (`lib.rs`, `hit_test.rs`, `acrylic.rs` non presenti in questo ambiente),
`Cargo.toml`, `package.json`, `tsconfig.test.json`, `Lembo.tsx`.

Novita' incluse:
1. **Canvas adattivo fino a `1360 px` e pannello vuoto minimale senza scrollbar:**
   - `panelLayoutCore.ts`: `CANVAS_MAX_WIDTH_PX = 1360`, `DEFAULT_MAX_INNER_WIDTH_PX = 1312`
     (`1360 - 40 - 8`), `EMPTY_PANEL_HEIGHT_PX = 36`, `GALLERY_GAP_OPTIONS = [8, 12, 16]`,
     `DEFAULT_GALLERY_GAP_PX = 12`, `clampGalleryGapPx`.
   - `computePanelGeometry`: con `!editMode && panel.items.length === 0 && emptyPolicy === "collapse"`,
     ritorna `visibleCols: 0`, `visibleRows: 0`, `heightPx: 36` (`MIN_PANEL_WIDTH_PX = 124`).
   - `ModularPanelGrid.tsx`:
     - Traccia `window.innerWidth` reale (`liveMaxInnerWidth = Math.max(260, viewportW - 48)`):
       su finestra attuale `960 px` (pre-4B) segnala `⇄` e scrolla solo su `10C..12C`; non appena
       Fase 4B porta `CANVAS_WIDTH_LOGICAL = 1360.0` in `lib.rs`, tutte le `12` colonne si aprono
       nativamente senza scroll.
     - Pannello vuoto a riposo: striscia compatta `h-9` (`36 px`, `overflow-hidden`) con
       `"Slot vuoto"` (`truncate`) + pulsante **`+ Widget`** che entra in `Modifica` e apre la galleria staccata.
     - `overflow-x-auto` abilitato **solo** quando `activeGeometry.clampedToMax === true`
       (zero barre di scorrimento sui pannelli contenuti o vuoti).
   - `LemboActiveWorkspace.tsx`: padding inferiore ridotto (`pb-1.5`) per i pannelli vuoti collassati.

2. **Galleria Widget staccata stile dashboard (`WidgetGalleryOverlay.tsx` + `WidgetGalleryPreviews.tsx`):**
   - Portal staccato (`createPortal(..., document.body)`, `data-widget-gallery="true"`) sotto il pannello
     con **stacco trasparente regolabile `8 / 12 / 16 px`** (default `12 px`, salvato in
     `wdi_gallery_gap_px_v1`), apertura automatica entrando in `Modifica` e pulsante **`Galleria`**
     nella toolbar per mostrarla/nasconderla.
   - **Mini-preview puramente statiche (React + SVG, zero hook/polling/lazy chunk)** per tutti gli
     `11` widget live (`weather`, `media`, `webradio`, `pomodoro`, `notes`, `clock`, `battery`,
     `sysmon`, `volume`, `quicktoggles`, `colorpicker`), con icona gradiente, titolo, descrizione corta,
     badge `colSpan×rowSpan` e categoria.
   - Filtri categoria (`Tutti`, `Produttività`, `Sistema`, `Media`) + ricerca istantanea + `Esc` a 2 passi
     (prima pulisce la ricerca, poi chiude la galleria senza uscire subito da `Modifica`).
   - Stati card: **`+`** (aggiunge al primo slot libero) + drag diretto oltre il gap trasparente;
     **`✓`** (gia' nel pannello); **`Su: <pannello> ↙`** (richiama subito il singleton qui).
   - Drag di un widget gia' posizionato verso la galleria: evidenzia la zona di parcheggio in rosa
     (`dockRef` collegato al portal).
   - **Compatibilita' Win32 hit-test (pre-4B):** usa `update_popover_interactive_bounds` esistente;
     durante il drag (`isDraggingFromGallery || isDraggingFromGrid`) estende il rettangolo all'unione
     `pannello + gap + galleria`, impedendo il click-through attraversando lo stacco trasparente.
     Con `BarSettingsPopover` / popover widget coordina lo slot singolo tramite `forceClosePopoverSeq`.

3. **Test e i18n:**
   - `tests/panelLayoutCore.test.mjs`: `10` test (`178` test frontend attesi, `177 + 1`).
   - `it.ts` e `en.ts`: `26` nuove chiavi `gallery.*` -> **`1805` chiavi IT/EN**.

Per completare Fase 4B (resize Win32 reale + sospensione backend):
Allega `src-tauri/src/lib.rs`, `src-tauri/src/hit_test.rs`, `src-tauri/src/acrylic.rs`,
`src/components/island/Lembo.tsx` e i plugin Rust/hook che vuoi mettere in pausa reale con
`sync_active_modules`.

File inclusi (8 sorgenti TS/TSX/MJS + questa nota in patch-notes/ = 9 voci):
- [MOD] src/utils/panelLayoutCore.ts
- [MOD] tests/panelLayoutCore.test.mjs
- [NEW] src/components/plugins/modular/WidgetGalleryPreviews.tsx
- [NEW] src/components/plugins/modular/WidgetGalleryOverlay.tsx
- [MOD] src/components/plugins/modular/ModularPanelGrid.tsx
- [MOD] src/components/island/LemboActiveWorkspace.tsx
- [MOD] src/i18n/messages/it.ts (1805 chiavi)
- [MOD] src/i18n/messages/en.ts (1805 chiavi)
- [NEW] patch-notes/README-LEMBO-1.11-DETACHED-GALLERY-ADAPTIVE-CANVAS.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build

Metriche attese:
- Canvas logico target: 1360 px (12C native una volta aggiornato lib.rs in 4B; 8C/scroll pre-4B)
- Pannello vuoto a riposo: 36 px, 0 righe, 0 scrollbar
- Galleria Widget staccata: 11/11 card con mini-preview statiche (zero polling)
- Test frontend: 178 (177 + 1)
- Chiavi i18n IT/EN: 1805 (1.779 + 26)
- Comandi Rust univoci: 207 / Test Rust --lib: 224 (invariati fino a Fase 4B)
