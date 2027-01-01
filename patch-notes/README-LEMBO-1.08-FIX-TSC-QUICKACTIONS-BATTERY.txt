Fix Lembo 1.08 — Errori TypeScript TS18048 / TS2741 (QuickActionTileId "terminal") e TS2322 (autoSwitchProfiles)
=======================================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.08 (`lembo-patch-1.08-phase3-bar-and-all-popovers.zip`).

Cause dei 7 errori `tsc --noEmit`:
1. `QuickActionTileId` include il valore `"terminal"`, non coperto in:
   - `ModularUtilityCards.tsx` (`buildTile` mancava di `case "terminal":`, portando TypeScript
     a inferire `undefined` come possibile ritorno -> 5 errori `TS18048`).
   - `UtilitySettingsPopovers.tsx` (`QUICK_ACTION_LABELS` mancava della chiave `terminal` -> `TS2741`).
2. `BatteryPreferences.autoSwitchProfiles` e' opzionale (`boolean | undefined`), mentre
   `PopoverToggleSwitch` richiede `checked: boolean` -> `TS2322`.

Correzioni applicate (nessuna nuova chiave i18n, riusata `settings.quickactions.tile.terminal`):
- [MOD] `src/components/plugins/modular/ModularUtilityCards.tsx`:
  - Tipizzato esplicitamente il ritorno di `buildTile` (controllo esaustivita' garantito).
  - Aggiunto `case "terminal":` in `buildTile`.
  - Aggiunta guardia `!enabledIds.includes("terminal")` accanto a `cardPrefs.showTerminalShortcut`
    per evitare chip `terminal` duplicati e collisioni di `key` React.
- [MOD] `src/components/plugins/utility/UtilitySettingsPopovers.tsx`:
  - Aggiunto `terminal: "settings.quickactions.tile.terminal"` in `QUICK_ACTION_LABELS`.
  - Convertito `checked={prefs.autoSwitchProfiles}` in `checked={Boolean(prefs.autoSwitchProfiles)}`.

Nota su `ALL_QUICK_ACTION_IDS`:
- Lasciato volutamente a 10 voci in `utilityCardTypes.tsx` (griglia simmetrica 2x5 nel popover),
  mantenendo lo switch dedicato `Scorciatoia Terminale` senza controlli doppi.

File inclusi (2 sorgenti TSX + questa nota in patch-notes/ = 3 voci):
- [MOD] src/components/plugins/modular/ModularUtilityCards.tsx
- [MOD] src/components/plugins/utility/UtilitySettingsPopovers.tsx
- [NEW] patch-notes/README-LEMBO-1.08-FIX-TSC-QUICKACTIONS-BATTERY.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build

Metriche attese (invariate rispetto a 1.08):
- Moduli nella griglia libera con popover flottante: 11/11 (`singleton: true`)
- Comandi Rust univoci: 207
- Test Rust --lib: 224
- Test frontend: 176
- Chiavi i18n IT/EN: 1.775
