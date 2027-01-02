Fix Lembo 1.20 — Import mancante MODULAR_TO_CAPABILITY_IDS in panelLayoutCore.test.mjs
=========================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.20 (`lembo-patch-1.20.zip`).
Nessuna modifica al codice applicativo o al backend Rust: corregge il ReferenceError nel test
`computes deduplicated active capability IDs for Phase 4 on-demand sync`.

Modifiche incluse:
- [MOD] tests/panelLayoutCore.test.mjs: aggiunto `MODULAR_TO_CAPABILITY_IDS` al blocco di
  destructuring `const { ... } = core;` (riga 21).
- [NEW] patch-notes/README-LEMBO-1.20-FIX-TEST.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build

Metriche attese (invariate rispetto a 1.20):
- Comandi Rust univoci: 213
- Test Rust --lib: 233
- Chiavi i18n IT/EN: 1.860
- Widget modulari: 15
