Fix Lembo 1.23 — Rimozione scrollbar dai pannelli e ridimensionamento automatico al contenuto
=============================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.23 (`lembo-patch-1.23.zip`).
Zero modifiche al backend Rust (`src-tauri/`) o ai dizionari i18n.

Modifiche incluse:
1. **Rimozione altezza fissa e barre di scorrimento laterali sui pannelli:**
   - `IslandExpandedPanel.tsx`, `IslandOverflowDrawer.tsx` e wrapper pannelli custom in
     `LemboActiveWorkspace.tsx`: sostituito `height: ${uniformHeightPx}px` +
     `overflow-y-auto overflow-x-hidden` con **`minHeight: ${uniformHeightPx}px`** senza classi di
     scroll sul pannello esterno.
   - `UNIFIED_PANEL_HEIGHT_PX = 268` (`constants.ts`) resta come **altezza minima** per evitare
     salti bruschi sui pannelli piu' compatti, ma qualsiasi pannello con contenuto piu' alto cresce
     liberamente senza mostrare la scrollbar verticale laterale.
   - `ModularPanelGrid.tsx`: rimosso `max-h-[404px] overflow-y-auto pr-0.5` dalla griglia in
     modalita' *Modifica* (anche 4 righe piene si espandono verticalmente senza barra laterale) e
     nascosta la scrollbar orizzontale nel caso limite in cui una griglia 12 colonne superi un
     display piu' stretto (`[scrollbar-width:none] [&::-webkit-scrollbar]:hidden`).

2. **Allargamento automatico al contenuto (`LemboActiveWorkspace.tsx`):**
   - `measureExpanded` legge anche `expandedInnerEl.scrollWidth`: se il contenuto supera
     `baseTargetWidth`, il pannello si allarga automaticamente fino a
     `maxInnerW = Math.max(260, viewportWidth - EAR_RADIUS * 2 - 8)`.
   - `contentMinWidth` si azzera al cambio di pannello, vista *Calendario*, modalita' *Modifica*,
     `gapPx` o lista pannelli, evitando oscillazioni e mantenendo la larghezza naturale di ritorno.
   - Anche il fallback `overflow-x-auto` della dock staccata nasconde l'eventuale traccia scrollbar
     su schermi molto stretti.

Nota sugli elenchi interni:
- Eventuali liste lunghe interne ai singoli widget (es. agenda in `CalendarWidget.tsx` o messaggi
  e preferiti in `WhatsAppWidget.tsx`) mantengono il proprio scorrimento interno protetto per
  evitare che 50 eventi o 200 contatti facciano uscire il pannello fuori dallo schermo.

File inclusi (5 sorgenti TS/TSX + questa nota = 6 voci):
- [MOD] src/components/island/constants.ts
- [MOD] src/components/island/IslandExpandedPanel.tsx
- [MOD] src/components/island/IslandOverflowDrawer.tsx
- [MOD] src/components/plugins/modular/ModularPanelGrid.tsx
- [MOD] src/components/island/LemboActiveWorkspace.tsx
- [NEW] patch-notes/README-LEMBO-1.23-FIX-AUTOSIZE.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build

Metriche attese (invariate rispetto a 1.23):
- Comandi Rust univoci: 213
- Test Rust --lib: 234
- Chiavi i18n IT/EN: 1.869
- Widget modulari: 15
