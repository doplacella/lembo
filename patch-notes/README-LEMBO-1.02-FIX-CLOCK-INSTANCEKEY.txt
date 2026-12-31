Fix Lembo 1.02 — Preservazione `instanceKey` di `clock` nella migrazione v1 -> v2
================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.02 (`lembo-patch-1.02-clock-floating-popover-singleton.zip`).

Causa del fallimento in `tests/panelLayoutCore.test.mjs:198`:
- In Patch 1.02 `clock` e' stato portato a `singleton: true`.
- In `src/utils/panelLayoutCore.ts` (`migrateV1Panel`, riga 966), l'espressione
  `reg.singleton ? undefined : `${phId}-${modId}`` ha quindi iniziato a scartare
  `instanceKey` per `clock` durante la migrazione di layout `v1 -> v2`, facendo
  fallire l'asserzione su `focus-ph-2-clock` (e rischiando di perdere le preferenze
  salvate in `wdi_clock_prefs_<phId>-clock_v1` / `wdi_clock_tz_<phId>-clock_v1`).

Correzione applicata (1 riga in `src/utils/panelLayoutCore.ts`):
  const instanceKey =
    !reg.singleton || modId === "clock" ? `${phId}-${modId}` : undefined;

Con questa modifica:
- `clock` resta `singleton: true` (nessuna duplicazione consentita nel Dock o in sanitizzazione);
- in migrazione `v1 -> v2`, solo la prima istanza di `clock` viene mantenuta e conserva
  il proprio `instanceKey` (`focus-ph-2-clock`) insieme alle preferenze salvate.

File inclusi (1 sorgente TS + questa nota in patch-notes/ = 2 voci):
- [MOD] src/utils/panelLayoutCore.ts
- [NEW] patch-notes/README-LEMBO-1.02-FIX-CLOCK-INSTANCEKEY.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build

Metriche attese (invariate rispetto a Patch 1.02):
- Comandi Rust univoci: 207
- Test Rust --lib: 224
- Test frontend: 176
- Chiavi i18n IT/EN: 1.674
