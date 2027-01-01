Patch Lembo 1.13 — Nuovi layout Widget Studio + Karaoke (Popover ⤢) + Launcher piatto
========================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.12 + `lembo-fix-1.12-rustfmt.zip`.
Zero modifiche al backend Rust (`src-tauri/`): tutti i 209 comandi e i 29 flag di `active_modules.rs`
restano invariati. Zero modifiche a `index.html` di Vite/Tauri (NON sovrascriverlo con Widget Studio).

Novita' incluse:
1. **`allowedSpans` rigorose + `stepModuleSpan` (`src/utils/panelLayoutCore.ts`, `ModularPanelGrid.tsx`):**
   - `colorpicker`: `1x1`, `2x1`, `2x2` (default `2x2`)
   - `pomodoro`: `1x1`, `2x1`, `2x2`, `2x3` (default `2x2`)
   - `notes`: `1x1`, `2x1`, `2x2`, `3x2` (default `2x2`)
   - `quicktoggles`: `1x1`, `2x1` (default `2x1`)
   - `webradio`: `1x1`, `2x1`, `3x1`, `3x2` (default `2x1`)
   - `media`: `1x1`, `2x1`, `3x1`, `3x2` (default `2x1`)
   - `karaoke` *(NUOVO)*: `2x1`, `2x2`, `3x1`, `3x2`, `4x2`, `4x3` (default `3x2`)
   - `launcher` *(NUOVO)*: `1x1`, `2x1`, `3x1` (default `2x1`)
   - `sanitizePanelLayoutsState` esegue un clamp automatico alla taglia ammessa piu' vicina per i
     layout salvati pre-1.13 (es. `colorpicker 2x3 -> 2x2`).
   - I pulsanti `- W + x - H +` in `ModularPanelGrid.tsx` saltano automaticamente le taglie non ammesse.

2. **Nuovo widget Karaoke + Popover flottante ridimensionabile:**
   - `src/components/plugins/karaoke/KaraokeModuleCard.tsx` (6 taglie, sorgente SMTC/Locale/Radio,
     pillola `Fill`/`Glow`, offset `±0.25s`, pulsante `⤢`).
   - `src/components/plugins/karaoke/KaraokePopover.tsx` (portal trascinabile e ridimensionabile
     `280x180` - `760x540`, persistenza `wdi_karaoke_popover_rect_v1`, sync bounds Win32 con
     `update_popover_interactive_bounds`, mantiene la notch aperta finche' visibile).

3. **Nuovo widget Launcher orizzontale piatto (`src/components/plugins/launcher/LauncherModuleCard.tsx`):**
   - Zero curvatura/rotazione: icone rigorosamente allineate in orizzontale.
   - `1x1`: 1 icona centrale (`44 px`) + 2 parziali laterali (`pitch 50 px`), drag/rotella + audio tick.
   - `2x1`: 5 icone (`25 px`, `gap 4 px` = `141 <= 142 px`) + frecce `‹ / ›`.
   - `3x1`: 7 icone (`30 px`, `gap 4 px` = `234 <= 244 px`) + frecce `‹ / ›`.
   - Riutilizza `useLauncherIcons`, `list_suggested_launcher_apps` (fallback se lista personalizzata
     vuota) e `launch_custom_target`.

4. **Allineamento degli altri 6 widget:**
   - `ColorPickerPanel.tsx`: nuove viste `1x1`, `2x1`, `2x2` (uso standalone invariato).
   - `PomodoroWidget.tsx`: nuove viste `2x1` e `2x3` + `2x2` pulita.
   - `NotesWidget.tsx`: nuova vista `1x1` compatta con form inline `+ Nota`, piu' `2x1`/`2x2`/`3x2`.
   - `ModularUtilityCards.tsx` (`QuickTogglesModuleCard`): griglia `2x2` su `1x1`, `3x2` su `2x1`.
   - `MediaModuleCard.tsx`: header `2x1`/`3x1` con badge `Sorgente` staccato; `3x2` colonna sx
     centrata (`140 px`) + coda `7` brani a destra.
   - `WebRadioModuleCard.tsx`: `3x1` con Q3 mini-elenco stazioni; `3x2` con Q1 logo (`78 px`),
     Q2-Q3 info+controlli senza overlap e Q4-Q6 griglia `3x3` da 9 preset.
   - `WidgetGalleryPreviews.tsx`: aggiunte icone e anteprime statiche per `karaoke` e `launcher`.
   - `LemboActiveWorkspace.tsx`: espone `customLauncherItems` e `onLaunchCustomTarget` al pannello.
   - `it.ts` / `en.ts`: `+10` chiavi (`1.815` totali con parita' 1:1).
   - `tests/panelLayoutCore.test.mjs`: aggiornato alle nuove `allowedSpans`, `stepModuleSpan` e clamp.

File inclusi (16 sorgenti TS/TSX/MJS + questa nota = 17 voci):
- [NEW] src/components/plugins/karaoke/KaraokePopover.tsx
- [NEW] src/components/plugins/karaoke/KaraokeModuleCard.tsx
- [NEW] src/components/plugins/launcher/LauncherModuleCard.tsx
- [MOD] src/utils/panelLayoutCore.ts
- [MOD] src/components/plugins/ColorPickerPanel.tsx
- [MOD] src/components/plugins/PomodoroWidget.tsx
- [MOD] src/components/plugins/NotesWidget.tsx
- [MOD] src/components/plugins/modular/ModularUtilityCards.tsx
- [MOD] src/components/plugins/media/MediaModuleCard.tsx
- [MOD] src/components/plugins/radio/WebRadioModuleCard.tsx
- [MOD] src/components/plugins/modular/WidgetGalleryPreviews.tsx
- [MOD] src/components/plugins/modular/ModularPanelGrid.tsx
- [MOD] src/components/island/LemboActiveWorkspace.tsx
- [MOD] src/i18n/messages/it.ts (1.815 chiavi)
- [MOD] src/i18n/messages/en.ts (1.815 chiavi)
- [MOD] tests/panelLayoutCore.test.mjs
- [NEW] patch-notes/README-LEMBO-1.13.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build
  cargo check --manifest-path src-tauri/Cargo.toml --locked
