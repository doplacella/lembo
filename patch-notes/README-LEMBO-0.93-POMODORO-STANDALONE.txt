Patch Lembo 0.93 — Step 1: Timer Pomodoro autonomo (Solo Timer 344 px · Ghiera lineare 1–60 min)
====================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo 0.86.0.0 + Batch A3–A6b + Patch 0.92 gia' applicati.
(Zero modifiche lato Rust, Cargo.toml, Lembo.tsx, lemboTypes.ts, SettingsWindow.tsx, NotesWidget.tsx.)

Modifiche principali:
1. Scorporo modulo `pomodoro` da `notes` (`18 -> 19` moduli):
   - `PluginId` ora include `"pomodoro"` (`plugins.ts`, `preferencesCore.ts`, `i18n/index.ts`,
     `shared.tsx`, `PluginIcon.tsx`, `IslandExpandedPanel.tsx`, `LemboActiveWorkspace.tsx`,
     `useIslandLiveActivities.ts`, `useIslandBottomProgress.ts`, `UltraCompactPill.tsx`,
     `useSettingsEvents.ts`).
   - `notes` ("Note Rapide" / "Quick Notes") diventa un pannello autonomo da `420 px`
     (`NOTES_PANEL_WIDTH = 420`); `pomodoro` ("Timer Pomodoro") usa `344 px`
     (`POMODORO_PANEL_WIDTH = 344`). `screenshot` resta `700 px`, `drive` resta `820 px`.
   - `mapLegacyPluginId("pomodoro")` ora restituisce `"pomodoro"` (rimossa fusione
     `FOCUS_LEGACY_GROUP`). `tests/preferences.test.mjs` aggiornato a `19` moduli + `dialClickEnabled`.
   - `FocusWidget.tsx` resta sul disco come file non piu' referenziato (rimuovibile in seguito).

2. Redesign `PomodoroWidget.tsx` (Solo Timer `344 px`, accento Amber fisso `#f59e0b` / `#b45309`):
   - Top bar: pill **Focus** · **3 preset `5 · 10 · 25 min`** · pill **Break** (`shortBreak` /
     tooltip `longBreak` se attivo).
   - **Ghiera lineare `1–60 min`** (`POMODORO_MIN_MINUTES` portato da `5` a `1` in `usePomodoro.ts`):
     `10 px/min`, sfumatura CSS laterale, tacca centrale ad alto contrasto e puntatore ambra.
   - Controllabile con **rotella del mouse** (listener nativo `{ passive: false }` per non attivare
     il toggle Ultra-compatta), **trascinamento orizzontale** (pointer capture, inerzia `rAF` e
     snap magnetico al minuto intero) e **tastiera** (`Frecce`, `Maiusc+Frecce`, `Home`, `End`).
   - Bottom bar: 3 pulsanti circolari (`Play/Pausa`, `Audio` su `soundEnabled`, `Reset`) +
     countdown tabulare ambra (`28 px`).
   - Badge *Target Focus* e *Eye Break* nascosti dalla card (logica preservata in `usePomodoro.ts`
     e `pomodoroCore.ts`).

3. Toggle dedicato **Click tattile ghiera (Web Audio)**:
   - Nuovo campo `dialClickEnabled?: boolean` in `PomodoroPreferences` (default `true`).
   - Nuova sezione dedicata `PomodoroSettingsSection.tsx` (separata da `FocusSettingsSection.tsx`,
     che resta per le sole *Note Rapide*) con preset `5 · 10 · 15 · 25 · 45 · 60 min`, pause e
     toggle separati per `soundEnabled` e `dialClickEnabled`.
   - `useSettingsPrefsState.ts` ricarica ora anche `pomodoroPrefs` su `settings:prefs-updated`
     cosi' il toggle audio sulla card resta sincronizzato con la finestra Impostazioni aperta.

File inclusi (21 sorgenti TS/TSX/MJS + questa nota in patch-notes/ = 22 voci):
- [MOD] src/types/plugins.ts
- [MOD] src/utils/preferencesCore.ts
- [MOD] tests/preferences.test.mjs
- [MOD] src/hooks/usePomodoro.ts
- [MOD] src/components/plugins/PomodoroWidget.tsx
- [MOD] src/components/island/constants.ts
- [MOD] src/components/island/IslandExpandedPanel.tsx
- [MOD] src/components/island/LemboActiveWorkspace.tsx
- [MOD] src/components/island/hooks/useIslandLiveActivities.ts
- [MOD] src/components/island/hooks/useIslandBottomProgress.ts
- [MOD] src/components/island/UltraCompactPill.tsx
- [MOD] src/components/PluginIcon.tsx
- [MOD] src/components/settings/shared.tsx
- [MOD] src/components/settings/utilities/FocusSettingsSection.tsx
- [NEW] src/components/settings/utilities/PomodoroSettingsSection.tsx
- [MOD] src/components/settings/UtilitiesSystemSettings.tsx
- [MOD] src/components/settings/hooks/useSettingsEvents.ts
- [MOD] src/components/settings/hooks/useSettingsPrefsState.ts
- [MOD] src/i18n/index.ts
- [MOD] src/i18n/messages/it.ts (1.546 chiavi, +8)
- [MOD] src/i18n/messages/en.ts (1.546 chiavi, +8)
- [NEW] patch-notes/README-LEMBO-0.93-POMODORO-STANDALONE.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib

Metriche attese:
- Moduli widget: 19 (`support` off per default)
- Comandi Rust univoci: 206 (invariati)
- Test Rust --lib: 223 (invariati)
- Test frontend: 168 (invariati; `preferences.test.mjs` aggiornato a 19 moduli + `dialClickEnabled`)
- Chiavi i18n IT/EN: 1.546 (1.538 + 8)
