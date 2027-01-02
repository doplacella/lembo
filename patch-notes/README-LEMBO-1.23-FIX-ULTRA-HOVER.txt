Fix Lembo 1.23 — Apertura su hover in Ultra-compatta e rimozione pulsante Espandi
===================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.23 + fix autosize (`lembo-patch-1.23.zip` +
`lembo-fix-1.23-panel-autosize.zip`).
Zero modifiche al backend Rust (`src-tauri/`), a `ultraLayout.ts`, ai test esistenti o ai dizionari i18n.

Modifiche incluse (`src/components/island/UltraCompactPill.tsx`):
1. **Rimosso il pulsante Espandi (`• ⤢`) a destra della barra Ultra-compatta:**
   - Eliminato lo slot `ref={getSlotRef("expand")}` e il calcolo `expandEl` / `expandW` in `measureLayout`.
   - `resolveUltraSidePills(activeSideIds, false, ...)` e `useUltraPillDragReorder({ includeExpandOnRight: false, ... })`
     bilanciano ora simmetricamente le pillole attorno ai LED privacy senza riserva per l'icona di espansione.
   - Aggiunto un discreto pallino centrale solo quando nessuna pillola e' visibile (`!ultraLayout.hasVisiblePills`),
     cosi' la barra vuota resta riconoscibile e facile da puntare col mouse.

2. **Apertura automatica al passaggio del mouse (hover):**
   - `onPointerEnter` avvia un breve ritardo intenzionale (`ULTRA_HOVER_EXPAND_DELAY_MS = 220 ms`) prima di
     aprire la barra tramite `beginSmoothExpandToNormal()` (che dalla `1.23` apre direttamente Focus, e dalla
     `1.24` aprira' Dashboard).
   - Ignora gli eventi `touch` e applica un cooldown (`ULTRA_HOVER_SUPPRESS_AFTER_COLLAPSE_MS = 650 ms`)
     dopo il rientro dalla barra espansa (`morphFromBar`) o dopo il trascinamento di una pillola, evitando
     riaperture involontarie.
   - `onPointerLeave`, `onPointerDown` (clic su una pillola specifica o inizio drag), `onWheel`,
     `beginSmoothExpandToNormal` e l'unmount annullano sempre il timer pendente.
   - Clic diretto, rotella giu', tasto destro e `Alt+I` continuano a funzionare normalmente.

File inclusi (1 sorgente TSX + questa nota = 2 voci):
- [MOD] src/components/island/UltraCompactPill.tsx
- [NEW] patch-notes/README-LEMBO-1.23-FIX-ULTRA-HOVER.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build

Metriche attese (invariate rispetto a 1.23):
- Comandi Rust univoci: 213
- Test Rust --lib: 234
- Chiavi i18n IT/EN: 1.869
- Widget modulari: 15
