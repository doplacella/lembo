Fix Lembo 1.05 — Recupero automatico pannelli non-focus orfani (es. "Oggi" senza custom: true)
================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.05 + `lembo-fix-1.04-missing-files-for-1.05.zip`.

Problema risolto:
- Nelle versioni pre-`1.00`, `createDefaultPanelLayoutsState()` includeva il pannello `Oggi`
  (con `Orologio`, `Meteo`, `Batteria`) privo del flag `custom: true`.
- Durante la migrazione `v1 -> v2` (`migrateV1Panel`, riga 935) e la sanitizzazione `v2`
  (`sanitizePanelLayoutsState`, riga 1041), `const custom = rawPanel.custom === true;` lasciava
  `custom` spento per `Oggi`.
- Risultato:
  1. `ModularPanelGrid.tsx` (riga 1576) nascondeva il pulsante `+ Oggi` vedendo `title === "Oggi"`.
  2. `LemboActiveWorkspace.tsx` (riga 312) mostrava sulla barra solo `panels.filter((p) => p.custom)`,
     rendendo `Oggi` invisibile e inapribile.
  3. `getPlacedSingletonIds()` bloccava comunque `Meteo` (e gli altri moduli contenuti in `Oggi`)
     come `Attivo` nel cassetto.

Correzione applicata (2 righe in `src/utils/panelLayoutCore.ts`):
- Sia in `migrateV1Panel` sia in `sanitizePanelLayoutsState`:
    const custom = rawPanel.custom === true || panelId !== "focus";
- All'avvio successivo, qualunque pannello diverso da `focus` rimasto senza `custom: true`
  viene promosso automaticamente a pannello visibile sulla barra (icona orologio prima del
  separatore dell'icona Ultra-compatta), cosi' puoi aprirlo, spostare `Meteo` su `Focus` con `▸`
  o eliminare il pannello con `×` (facendo riapparire anche `+ Oggi`).

Test:
- Aggiunta verifica di regressione per un pannello `oggi` senza `custom: true` dentro il test
  esistente di sanitizzazione in `tests/panelLayoutCore.test.mjs` (numero test invariato: 8 / 176).

File inclusi (2 sorgenti TS/MJS + questa nota in patch-notes/ = 3 voci):
- [MOD] src/utils/panelLayoutCore.ts
- [MOD] tests/panelLayoutCore.test.mjs
- [NEW] patch-notes/README-LEMBO-1.05-FIX-ORPHAN-PANELS.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build

Metriche attese (invariate rispetto a 1.05):
- Comandi Rust univoci: 207
- Test Rust --lib: 224
- Test frontend: 176
- Chiavi i18n IT/EN: 1.686
