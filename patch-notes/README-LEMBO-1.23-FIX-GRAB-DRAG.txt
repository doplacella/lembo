Fix Lembo 1.23 — Rimozione scroll tra pannelli e cambio pannello con cursore manina (grab/grabbing)
====================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.23 + fix autosize (`lembo-patch-1.23.zip` +
`lembo-fix-1.23-panel-autosize.zip`).
Zero modifiche al backend Rust (`src-tauri/`), ai test esistenti o ai dizionari i18n.
(Il numero di patch `1.24` resta riservato al restyling di Dashboard + switch default di risveglio.)

Modifiche incluse:
1. **Rimossa la funzione di scroll per cambiare pannello (`LemboActiveWorkspace.tsx`, `ModularUtilityCards.tsx`):**
   - Eliminati `handleNativeWheel` (`deltaY` / `deltaX` / `Shift+deltaY`), `hasScrollableYAncestor`,
     `normalizeWheelVal`, `panelWheelAccumRef`, `panelWheelResetTimerRef` e il listener
     `el.addEventListener("wheel", handleNativeWheel, { passive: false })`.
   - Rimosso l'attributo ormai inutilizzato `data-no-panel-swipe-y="true"` da `VolumeModuleCard`
     in `ModularUtilityCards.tsx`.
   - Restano invariate le rotelle locali non dedicate al cambio pannello: regolazione audio su
     `volume` / `VolumeModuleCard`, navigazione mese/settimana in `CalendarWidget`, ghiera `Pomodoro`,
     carosello `Launcher` e rotella sulla riga icone per chiudere in Ultra-compatta.

2. **Cambio pannello con cursore a manina e trascinamento orizzontale live (`LemboActiveWorkspace.tsx`):**
   - **Cursore `grab` (manina aperta):** passando su aree trascinabili del pannello aperto
     (esclusi controlli interattivi `button`, `input`, `textarea`, `select`, `a`, slider,
     `[data-no-panel-swipe='true']`, aree `overflow-x` scrollabili, modalita' *Modifica* e popover).
   - **Cursore `grabbing` (manina chiusa):** attivo durante la pressione su aree neutre e su tutto il
     documento durante il trascinamento orizzontale (`>= 6 px`), con `userSelect: "none"` e pulizia
     della selezione testuale accidentale (esclusi `INPUT`/`TEXTAREA`).
   - **Trascinamento fluido:** aggiunto un wrapper `<div ref={panelDragTrackRef} className="w-full">`
     dentro `expandedClipRef` (non interferisce con `motion.div` ne' con `measureExpanded`), cosi' il
     contenuto segue la manina orizzontalmente (`translateX` fino a `+-120 px`, lieve dissolvenza fino
     a `0.76`, oppure resistenza elastica fino a `+-36 px` al primo e all'ultimo pannello).
   - **Rilascio:** superata la soglia di `56 px` con un pannello adiacente disponibile, passa al
     pannello successivo (drag verso sinistra) o precedente (drag verso destra) con `playSnapTick()`.
     Sotto soglia, ai bordi o su `pointercancel`/`blur`, ritorna dolcemente in posizione (`180 ms`).
   - Soppressione del `click` spurio post-drag (`90 ms`) e cleanup completo su `blur`, `pointercancel`,
     collasso in Ultra-compatta e unmount.

File inclusi (2 sorgenti TSX + questa nota = 3 voci):
- [MOD] src/components/island/LemboActiveWorkspace.tsx
- [MOD] src/components/plugins/modular/ModularUtilityCards.tsx
- [NEW] patch-notes/README-LEMBO-1.23-FIX-GRAB-DRAG.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build

Metriche attese (invariate rispetto a 1.23):
- Comandi Rust univoci: 213
- Test Rust --lib: 234
- Chiavi i18n IT/EN: 1.869
- Widget modulari: 15
