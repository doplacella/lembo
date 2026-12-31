Fix Lembo 1.04 -> 1.05 — I 3 file di Patch 1.04 mancanti/non estratti
=======================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo dopo l'estrazione di `lembo-patch-1.05-square-grid-weather-popover.zip`.

Perche' sono comparsi i 4 errori TS:
- `lembo-patch-1.04-floating-widget-popover-core.zip` non era stato estratto prima di `1.05`.
- Di conseguenza mancava `src/components/ui/FloatingWidgetPopover.tsx` (TS2307),
  `src/components/plugins/FocusWidget.tsx` usava ancora `onClockSettingsOpenChange`
  (TS2353, TS7006, TS2322) e `src/components/plugins/clock/ClockSettingsOverlay.tsx`
  era fermo alla versione `1.03` (con `data-clock-settings-trigger`, disallineato rispetto
  a `data-widget-settings-trigger="true"` introdotto su `ClockModuleCard.tsx` in `1.04`/`1.05`).

Questo archivio contiene ESATTAMENTE e SOLO i 3 file di `1.04` che `1.05` non sovrascrive:
- [NEW] src/components/ui/FloatingWidgetPopover.tsx (identico a `1.04`)
- [MOD] src/components/plugins/FocusWidget.tsx (identico a `1.04`)
- [MOD] src/components/plugins/clock/ClockSettingsOverlay.tsx (identico a `1.04`)
- [NEW] patch-notes/README-LEMBO-1.04-MISSING-FILES.txt

Non sovrascrive nessuno dei file aggiornati da `1.05`.

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build

Metriche attese (invariate rispetto a 1.05):
- Comandi Rust univoci: 207
- Test Rust --lib: 224
- Test frontend: 176
- Chiavi i18n IT/EN: 1.686
