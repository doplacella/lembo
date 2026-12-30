Patch Lembo 0.90 — Batch A6a (Refactoring modulare SettingsWindow.tsx)
=======================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: patch 0.86.0.0 + Batch A3/A4/A5 gia' applicati (`SettingsWindow.tsx` da 1.100 L / 35.923 B).

Obiettivo (refactoring puro, zero cambi funzionali):
- Riduce `src/components/SettingsWindow.tsx` da 1.100 righe (35.923 B) a
  722 righe (20.299 B)
  estraendo stato preferenze, listener/selezioni sezione, logica backup e helper puri/generici
  (`createPrefUpdater` elimina le 21 funzioni `update*Prefs` duplicate).
- Mantiene invariati tutti i 42 `useState`, i 3 `useEffect`, le chiamate `invoke`/`listen`,
  `sectionsCtx` byte-per-byte e l'intero JSX di rendering byte-per-byte.
- Zero nuove dipendenze, zero modifiche a `settingsWindowHelpers.ts` (file non presente in sandbox)
  e nessun vecchio file da rimuovere.
- Nota: `WeatherWidget.tsx` (Batch A6b) non era piu' disponibile negli zip della sandbox; allegare
  `src/components/plugins/WeatherWidget.tsx` per completare anche il suo split in modo sicuro.

File inclusi (5 sorgenti TS/TSX + questa nota in patch-notes/ = 6 voci):
1. [NEW] src/components/settings/settingsPrefHelpers.ts (80 L, 2.483 B)
   - `createPrefUpdater<T>`, `computeNextCalendarIds`, `computeNextSharedDriveIds`,
     `buildHotkeyComboFromEvent`.
2. [NEW] src/components/settings/hooks/useSettingsPrefsState.ts (364 L, 11.874 B)
   - I 24 `useState` di preferenze/plugins + 5 draft (`cityDraft`, `pingHostDraft`, `newNoteDraft`,
     `newNoteIsTodo`, `folderDraft`) + `reloadPartialOnPrefsUpdated` + `restoreAllFromBackup`.
3. [NEW] src/components/settings/hooks/useSettingsEvents.ts (102 L, 3.175 B)
   - Listener `settings:select-section` e `settings:prefs-updated`, query iniziale
     `get_translator_config_status` e `handleSelectSection`.
4. [NEW] src/components/settings/hooks/useSettingsBackup.ts (105 L, 3.443 B)
   - `backupStatus`, `handleExportBackup`, `handleImportBackup`.
5. [MOD] src/components/SettingsWindow.tsx (722 L, 20.299 B)
   - Orchestratore pulito con `createPrefUpdater` per tutti gli updater di preferenza.
6. [NEW] patch-notes/README-LEMBO-0.90-REFACTOR-A6.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib

Metriche attese (invariate):
- Comandi Rust univoci: 206
- Test Rust --lib: 223
- Test frontend: 167
- Chiavi i18n IT/EN: 1.534
