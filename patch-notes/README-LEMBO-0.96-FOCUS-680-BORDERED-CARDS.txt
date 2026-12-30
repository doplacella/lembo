Patch Lembo 0.96 — Pannello Focus unificato (680 px · 50/50 · Card Sottili 16 px · Amber fisso)
================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 0.95 (se non hai ancora estratto
`lembo-patch-0.95-revert-bar-menu-dnd.zip`, estrailo prima di applicare questa patch).

File da rimuovere su disco (non piu' referenziato dopo la riunione in FocusSettingsSection.tsx):
  Remove-Item "C:\Dev\win-dynamic-island\src\components\settings\utilities\PomodoroSettingsSection.tsx" -Force -ErrorAction SilentlyContinue

Riepilogo scelte implementate:
1. Riunione di *Timer Pomodoro* dentro **Focus (Note e Timer)** (`19 -> 18` moduli):
   - Rimosso `"pomodoro"` da `PluginId` (`plugins.ts`, `preferencesCore.ts`, `i18n/index.ts`,
     `shared.tsx`, `PluginIcon.tsx`, `IslandExpandedPanel.tsx`, `LemboActiveWorkspace.tsx`,
     `useIslandLiveActivities.ts`, `useIslandBottomProgress.ts`, `UltraCompactPill.tsx`,
     `UtilitiesSystemSettings.tsx`, `useSettingsEvents.ts`).
   - Ripristinati `FOCUS_LEGACY_GROUP` e `mapLegacyPluginId("pomodoro") -> "notes"` con semantica
     OR e `tests/preferences.test.mjs` aggiornato a `18` moduli + verifica `dialClickEnabled`.
   - `usePomodoro.ts` (`POMODORO_MIN_MINUTES = 1`) e `useSettingsPrefsState.ts` (reload live
     `pomodoroPrefs`) restano gia' aggiornati da Patch 0.93 / 0.95 e non vengono toccati.

2. Layout **Focus `680 px` · 50/50 · Note | Timer · Card Sottili `16 px`**:
   - `FOCUS_PANEL_WIDTH = 680` in `constants.ts` (interna `652 px` con padding `px-3.5`).
   - `FocusWidget.tsx`: griglia `50 / 50` (`grid-cols-[minmax(0,1fr)_2px_minmax(0,1fr)] gap-3`
     => `Note 313 px` | `EtchedDivider 2 px` | `Timer 313 px`).
   - Sia **Note Rapide** sia **Timer Pomodoro** sono racchiusi in due contenitori **Card Sottile**
     identici (`rounded-2xl border border-black/10 bg-black/3 p-3.5 dark:border-white/10 dark:bg-white/4`,
     raggio angoli `16 px`, area utile card Timer `283 px`).
   - `PomodoroWidget.tsx`: mantiene la ghiera lineare `1–60 min` (rotella mouse `{ passive: false }`,
     drag orizzontale con inerzia/snap, frecce), i 3 preset `5 · 10 · 25`, click tattile Web Audio,
     badge *Target Focus* / *Eye Break* nascosti, e usa `h-full justify-between` per allinearsi
     verticalmente alla card delle Note.

3. Colori & Impostazioni:
   - Superficie (*Notch OLED*) e accento Note/Barra (*Sky `#0ea5e9`*) restano controllati dalle
     preferenze globali di Lembo.
   - Accento **Pomodoro Amber fisso** (`#f59e0b` / `#b45309`) su card, icona barra (`PluginIcon.tsx`),
     barra progresso bordo (`useIslandBottomProgress.ts` / `UltraCompactPill.tsx`) e pulsanti attivi
     in `FocusSettingsSection.tsx`.
   - `FocusSettingsSection.tsx` reintegra la sezione *Timer Pomodoro* con preset
     `5 · 10 · 15 · 25 · 45 · 60 min`, pause, toggle `soundEnabled` e toggle dedicato
     **Click tattile ghiera (Web Audio)** (`dialClickEnabled`, default `true`).

File inclusi (19 sorgenti TS/TSX/MJS + questa nota in patch-notes/ = 20 voci):
- [MOD] src/types/plugins.ts
- [MOD] src/utils/preferencesCore.ts
- [MOD] tests/preferences.test.mjs
- [MOD] src/components/island/constants.ts
- [MOD] src/components/plugins/FocusWidget.tsx
- [MOD] src/components/plugins/PomodoroWidget.tsx
- [MOD] src/components/island/IslandExpandedPanel.tsx
- [MOD] src/components/island/LemboActiveWorkspace.tsx
- [MOD] src/components/island/hooks/useIslandLiveActivities.ts
- [MOD] src/components/island/hooks/useIslandBottomProgress.ts
- [MOD] src/components/island/UltraCompactPill.tsx
- [MOD] src/components/PluginIcon.tsx
- [MOD] src/components/settings/shared.tsx
- [MOD] src/components/settings/utilities/FocusSettingsSection.tsx
- [MOD] src/components/settings/UtilitiesSystemSettings.tsx
- [MOD] src/components/settings/hooks/useSettingsEvents.ts
- [MOD] src/i18n/index.ts
- [MOD] src/i18n/messages/it.ts (1.545 chiavi)
- [MOD] src/i18n/messages/en.ts (1.545 chiavi)
- [NEW] patch-notes/README-LEMBO-0.96-FOCUS-680-BORDERED-CARDS.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  Remove-Item "src\components\settings\utilities\PomodoroSettingsSection.tsx" -Force -ErrorAction SilentlyContinue
  npm run typecheck
  npm test
  npm run build
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib

Metriche attese:
- Moduli widget: 18 (`support` off per default)
- Comandi Rust univoci: 206 (invariati)
- Test Rust --lib: 223 (invariati)
- Test frontend: 168 (invariati)
- Chiavi i18n IT/EN: 1.545 (1.546 - 1 `plugins.pomodoro`, +7 vs 0.92)
