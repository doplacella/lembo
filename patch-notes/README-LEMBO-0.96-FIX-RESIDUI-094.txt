Patch Lembo 0.96 (fix) — Rimozione 6 file residui di Patch 0.94
================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti con Patch 0.96 (`lembo-patch-0.96-focus-680-bordered-cards.zip`) gia' estratta.

Causa dei 29 errori TypeScript:
- `lembo-patch-0.96-focus-680-bordered-cards.zip` e' stato estratto senza estrarre prima
  `lembo-patch-0.95-revert-bar-menu-dnd.zip`.
- I 4 file segnalati da `tsc` (`IslandOverflowDrawer.tsx`, `BarSettingsSection.tsx`,
  `useBarDragReorder.ts`, `preferences.ts`) piu' `context.ts` e `SettingsWindow.tsx`
  erano quindi rimasti alla versione 0.94 (con `PluginPlacement`, `updatePluginsList`,
  helper placement e chiavi i18n ormai rimossi da `plugins.ts`, `preferencesCore.ts`,
  `it.ts` ed `en.ts` in 0.96).

File inclusi (esatti byte-per-byte dalla 0.95 + questa nota in patch-notes/ = 7 voci):
1. [MOD] src/components/island/IslandOverflowDrawer.tsx (2.071 B)
2. [MOD] src/components/settings/BarSettingsSection.tsx (9.514 B)
3. [MOD] src/hooks/useBarDragReorder.ts (6.630 B)
4. [MOD] src/utils/preferences.ts (2.673 B)
5. [MOD] src/components/settings/context.ts (8.664 B)
6. [MOD] src/components/SettingsWindow.tsx (20.299 B)
7. [NEW] patch-notes/README-LEMBO-0.96-FIX-RESIDUI-094.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  Remove-Item "src\components\settings\utilities\PomodoroSettingsSection.tsx" -Force -ErrorAction SilentlyContinue
  npm run typecheck
  npm test
  npm run build
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
