Patch Lembo 1.23 — Rotella orizzontale, altezza omogenea e risveglio su Focus
================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.22 (`lembo-patch-1.22.zip` + `lembo-fix-1.22-rustfmt-r2.zip`).
Zero modifiche al backend Rust (`src-tauri/`) o ai dizionari i18n.

Novita' incluse:
1. **Rotella verticale -> scorrimento orizzontale tra pannelli (`LemboActiveWorkspace.tsx`, `ModularUtilityCards.tsx`):**
   - `handleNativeWheel` su `expandedClipRef` interpreta ora anche la normale rotella verticale
     (`deltaY`, senza dover premere `Shift`) per scorrere al pannello successivo (`+1`) o precedente
     (`-1`) con accumulatore (`48`), reset automatico su cambio direzione o inattivita' (`180 ms`),
     cooldown (`280 ms`) e feedback sonoro `playSnapTick()`.
   - Nuova guardia **`hasScrollableYAncestor`**: i contenitori `overflow-y: auto`/`scroll` che hanno
     ancora margine di scorrimento mantengono la priorita' verticale prima di cambiare pannello.
   - Esclusioni esplicite preservate:
     - pannelli `volume` (regolazione audio) e `calendar` (cambio mese/settimana) mantengono la
       rotella verticale nativa; `deltaX` e `Shift+deltaY` continuano a cambiare pannello;
     - card modulare `VolumeModuleCard` contrassegnata con **`data-no-panel-swipe-y="true"`** cosi'
       la rotella verticale dentro Focus/custom regola il volume senza cambiare pannello;
     - `focusEditMode`, popover aperti, controlli input/slider, `[data-no-panel-swipe='true']` e la
       rotella sulla riga icone (`iconsRowRef`, ingresso Ultra-compatta) restano invariati.

2. **Altezza omogenea tra i pannelli (`constants.ts`, `IslandExpandedPanel.tsx`, `IslandOverflowDrawer.tsx`, `LemboActiveWorkspace.tsx`):**
   - Nuova costante **`UNIFIED_PANEL_HEIGHT_PX = 268`** (`targetHeight = 8 + 268 = 276 px` con dock
     staccata) condivisa da tutti i pannelli standard, drawer overflow (`⋯`) e pannelli custom con
     widget, eliminando i salti verticali durante lo scorrimento.
   - Contenitore interno `flex flex-col overflow-y-auto overflow-x-hidden` con wrapper
     `my-auto w-full shrink-0`: i pannelli piu' bassi (es. Media `232 px`, Focus `4x2` `214 px`)
     restano centrati verticalmente senza vuoti bruschi; quelli piu' alti scorrono internamente
     senza tagliare l'intestazione.
   - Eccezioni intenzionali (altezza dinamica mantenuta): modalita' *Modifica* griglia modulare
     (`focusEditMode`), vista espansa di Calendario (`calendarExpandedView`) e pannelli custom
     vuoti con `emptyPolicy === "collapse"`.

3. **Risveglio da Ultra-compatta direttamente su Focus (`constants.ts`, `Lembo.tsx`, `LemboActiveWorkspace.tsx`):**
   - Nuova costante unica **`DEFAULT_WAKE_PLUGIN_ID: PluginId = "notes"`** in `constants.ts`
     (pensata per il passaggio rapido a `"dashboard"` nella **Patch 1.24** dopo il restyling di
     Dashboard).
   - I risvegli generici utente (clic sulla pillola/pulsante `⤢`, rotella giu', tasto destro o
     `Alt+I`) aprono direttamente **Focus** + dock staccata senza salto di altezza iniziale
     (`effectiveContentHeight` usa subito `UNIFIED_PANEL_HEIGHT_PX`).
   - Il clic sulle singole pillole (Media, Meteo, Pomodoro, Calendar, Chat, Batteria, Download,
     Meetings) e gli hotkey dedicati continuano ad aprire il plugin specifico.
   - `resolveWakePlugin()` garantisce il fallback automatico (`notes` -> primo plugin abilitato) se
     il plugin richiesto risultasse disabilitato nel profilo attivo.

File inclusi (6 sorgenti TS/TSX + questa nota = 7 voci):
- [MOD] src/components/island/constants.ts
- [MOD] src/components/Lembo.tsx
- [MOD] src/components/island/IslandExpandedPanel.tsx
- [MOD] src/components/island/IslandOverflowDrawer.tsx
- [MOD] src/components/plugins/modular/ModularUtilityCards.tsx
- [MOD] src/components/island/LemboActiveWorkspace.tsx
- [NEW] patch-notes/README-LEMBO-1.23.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build

Metriche attese (invariate rispetto a 1.22):
- Comandi Rust univoci: 213
- Test Rust --lib: 234
- Chiavi i18n IT/EN: 1.869
- Widget modulari: 15
