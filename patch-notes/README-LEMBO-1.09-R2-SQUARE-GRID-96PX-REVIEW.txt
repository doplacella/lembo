Patch Lembo 1.09 r2 — Griglia quadrata 96x96 px (8C x 4R) + revisione completa dei 11 widget nell'app
========================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.08 + `lembo-fix-1.08-tsc-quickactions-battery.zip`
                (sostituisce integralmente anche `lembo-patch-1.09-square-grid-96px.zip`).
Zero modifiche lato Rust (`hit_test.rs` e `lib.rs` invariati), `LemboActiveWorkspace.tsx`,
`BarSettingsPopover.tsx`, `UtilitySettingsPopovers.tsx`, `utilityCardTypes.tsx`, `FocusWidget.tsx`,
`FloatingWidgetPopover.tsx`, `Cargo.toml`, `package.json`.

Novita' incluse (migrazione 96x96 px + fix della revisione app):
1. Griglia globale **quadrata `96x96 px`** (`gap 6 px`, `-36%` area rispetto a `120x120 px`):
   - `CELL_WIDTH_PX = 96`, `CELL_HEIGHT_PX = 96`, `MAX_GRID_COLS = 8` (`810 px`, notch `838 px <= 912 px`),
     `MAX_GRID_ROWS = 4` (`402 px`, totale stimato `~462 px <= 560 px`).
   - `Focus 4x2` = `430x198 px` (solo Pomodoro = `226 px`), `1x1` = `96x96`, `2Cx1R` = `198x96`,
     `1Cx2R` = `96x198`, `2x2` = `198x198`, `3Cx2R` = `300x198`, `4Cx2R` = `402x198`, `2Cx3R` = `198x300`.
   - `maxColSpan: 8` per `notes`, `clock`, `quicktoggles`, `media` e `webradio`.
   - Corretto il commento residuo `entro 7x4` -> `entro 8x4` in `mergeAndDeleteCustomPanel`.
   - `tests/panelLayoutCore.test.mjs`: tutti gli assert aggiornati a `96x96` / `8x4` (`8` test invariati).

2. Correzioni emerse dalla revisione completa su `96x96 px`:
   - **`ModularPanelGrid.tsx`:**
     - Su card **`1C` (`96 px`)** in `Modifica`, la barra controlli ora si dispone su **2 righe compatte**
       (`⋮⋮` + `▸`/`×` sopra, `- W + × - H +` sotto) senza tagli sui bordi.
     - Quando si apre il menu **`▸ Sposta in...`** (`moveMenuKey === modKey`), il contenitore card passa
       a `overflow-visible` + `z-40` evitando il clipping del dropdown dentro `96x96 px`.
     - Soglia scroll edit-mode alzata a `404 px` (nessuno scroll con 4 righe `402 px`) e commento aggiornato.
   - **`MediaModuleCard.tsx`:**
     - Su **`3Cx2R` (`300x198 px`)**, risolta l'eccedenza dei 5 pulsanti (`152 px > 142 px`):
       griglia portata a `minmax(150px,1.1fr)_minmax(0,0.9fr)` e gap bottoni a `gap-1` (`144 px <= 150 px`).
     - Ripristinato Play/Pause **`h-7 w-7`** (`28 px`) su **`2Cx1R`** per gerarchia visiva con Prev/Next `24 px`.
   - **`WebRadioModuleCard.tsx`:**
     - Ripristinato Play/Pause **`h-7 w-7`** (`28 px`) su **`2Cx1R`** (`112 px <= 116 px`) e
       su **`1Cx2R`** con `gap-0.5` (`80 px <= 84 px`), annullando il rimpicciolimento di `1.09`.
   - **`ColorPickerPanel.tsx`:**
     - In modalita' modulare (`2Cx3R`, `198x300 px`), i 12 colori recenti passano a **`grid-cols-6`**
       (`2` righe da `6` swatch `27x20 px` invece di barre `11.5x20 px`); in `ScreenshotWidget.tsx`
       resta invariata la riga singola `grid-cols-12`.
   - **`ClockModuleCard.tsx`:**
     - Su **`1x1` (`96x96 px`)**, tile simmetriche `42x65 px` (`gap 3 px`, cifre `29 px`, meta `6.5 px`,
       raggio `8 px`) e icona **`⚙` hover-only allineata a `h-5 w-5` (`right-1 top-1`)** come gli altri 10 widget.
   - **`PomodoroWidget.tsx`:**
     - Su **`1x1` (`96x96 px`)**, `pr-4` sulle pillole `Focus / Pausa` applicato solo in hover
       (`group-hover/pomodoro:pr-4`) per dare piena larghezza a riposo.
     - Su **`2x2` (`198x198 px`)**, icone SVG ridotte a **`h-3.5 w-3.5`** (`14 px`) dentro i cerchi `h-7 w-7` (`28 px`).
   - **`ModularUtilityCards.tsx` e `NotesWidget.tsx`:**
     - Confermata la calibrazione `96x96 px` (`Weather`, `Battery`, `SysMon`, `Volume` slider `w-24`,
       `QuickToggles` con fix `"terminal"` preservato, `Notes` compatto `p-1.5` / `p-2`).
   - **`i18n IT/EN`:**
     - Aggiornati `modGrid.addCol` (`max 8`) e `focusLayout.editTitle` (rimosso `"2×2"` obsoleto).
       Totale chiavi invariato: `1.775`.

File inclusi (12 sorgenti TS/TSX/MJS + questa nota in patch-notes/ = 13 voci):
- [MOD] src/utils/panelLayoutCore.ts
- [MOD] tests/panelLayoutCore.test.mjs
- [MOD] src/components/plugins/ClockModuleCard.tsx
- [MOD] src/components/plugins/modular/ModularUtilityCards.tsx
- [MOD] src/components/plugins/media/MediaModuleCard.tsx
- [MOD] src/components/plugins/radio/WebRadioModuleCard.tsx
- [MOD] src/components/plugins/PomodoroWidget.tsx
- [MOD] src/components/plugins/NotesWidget.tsx
- [MOD] src/components/plugins/ColorPickerPanel.tsx
- [MOD] src/components/plugins/modular/ModularPanelGrid.tsx
- [MOD] src/i18n/messages/it.ts (1.775 chiavi)
- [MOD] src/i18n/messages/en.ts (1.775 chiavi)
- [NEW] patch-notes/README-LEMBO-1.09-R2-SQUARE-GRID-96PX-REVIEW.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build

Metriche attese:
- Griglia modulare: 96x96 px (gap 6 px, max 8C x 4R = 810x402 px)
- Moduli nella griglia libera con popover flottante: 11/11 (`singleton: true`)
- Comandi Rust univoci: 207 (invariati)
- Test Rust --lib: 224 (invariati)
- Test frontend: 176 (invariati)
- Chiavi i18n IT/EN: 1.775 (invariate)
