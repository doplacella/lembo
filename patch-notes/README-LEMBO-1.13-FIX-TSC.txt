Fix Lembo 1.13 — TypeScript narrowing in panelLayoutCore.ts (TS2345)
===================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.13 (`lembo-patch-1.13.zip`).

Causa dei 2 errori TS2345 (righe 1440 e 1455):
- `colSpan` e `rowSpan` erano dichiarati come `let` inizializzati da `rawItem.colSpan` / `rawItem.rowSpan`
  (tipo inferito `unknown`). La riassegnazione condizionale nel ramo `if` del fallback faceva perdere
  il narrowing `typeof ... === "number"` al punto di ricongiungimento, riportando il tipo a `unknown`.

Modifiche incluse:
- [MOD] src/utils/panelLayoutCore.ts:
  - Rinomina i campi grezzi in `const rawColSpan = rawItem.colSpan` e `const rawRowSpan = rawItem.rowSpan`.
  - Calcola `const resolvedSpan` (tipo `{ colSpan: number; rowSpan: number } | null`) tramite ternario
    tra lo span valido e `resolveNearestAllowedSpan(...)`.
  - Estrae `const { colSpan, rowSpan } = resolvedSpan;` (entrambi `number` immutabili).
- [NEW] patch-notes/README-LEMBO-1.13-FIX-TSC.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build
