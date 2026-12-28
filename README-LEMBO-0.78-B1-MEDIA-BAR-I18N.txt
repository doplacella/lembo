Lembo - Patch 0.78+ Blocco B1 (Toggle barra bordo media OFF default + i18n Lotto B1 + test)
================================================================================================
Estrai in C:\Dev (mantiene la radice interna win-dynamic-island\ -> C:\Dev\win-dynamic-island\).

Prerequisito: Patch A1 + Patch A2 + fix TS2304 + Patch B0 gia' applicate.

1) Disattivazione barra avanzamento media sul bordo (OFF per default)
   - [MOD] src/types/plugins.ts: aggiunto `showEdgeProgressBar?: boolean` a `MediaPreferences`
   - [MOD] src/utils/preferencesCore.ts: `showEdgeProgressBar: false` in `DEFAULT_MEDIA_PREFS`
   - [MOD] src/components/settings/MediaProductivitySettings.tsx: nuovo switch ON/OFF nella card
           Media Player (usa le chiavi `media.settings.edgeProgressBarTitle/Desc`)
   - [MOD] src/components/island/LemboActiveWorkspace.tsx: ferma barra e ticker `1000 ms` media
           quando OFF (Pomodoro resta invariato)
   - [MOD] src/components/Lembo.tsx + src/components/island/UltraCompactPill.tsx: stesso controllo
           anche sulla pillola Ultra-compatta (stop completo del ticker `1000 ms` media quando OFF)

2) Test unitari frontend i18n
   - [MOD] tsconfig.test.json: aggiunto `src/i18n/i18nCore.ts`
   - [NEW] tests/i18n.test.mjs: 6 test unitari (chiave/default, normalize, detect, resolve,
           interpolate, fallback dizionario) -> attesi 142 test frontend

3) Localizzazione IT/EN - Lotto B1 (188 chiavi con parita' esatta IT/EN, 119 chiamate t() statiche verificate)
   - [MOD] src/i18n/messages/it.ts, src/i18n/messages/en.ts
   - [MOD] IslandOverflowDrawer.tsx, IslandExpandedPanel.tsx, SystemHudStrip.tsx, UltraCompactPill.tsx
   - [MOD] BarSettingsSection.tsx, PillsSettingsSection.tsx, AppearanceSettingsSection.tsx (tablist),
           AutomationSettingsSection.tsx, SystemSettingsSection.tsx, RadioSettingsSection.tsx,
           MediaProductivitySettings.tsx (sezione Media Player), AboutSection.tsx
   - [MOD] HANDOFF.md

File rimanenti per Lotto B2 (se vuoi inviarli in uno zip):
- `src/components/settings/appearance/*` (4 tab + constants)
- `src/components/settings/utilities/*` (11 sotto-sezioni)
- `src/components/settings/TelemetrySettingsSection.tsx`, `GoogleAccountModal.tsx`, `WebRadioSettingsCard.tsx`
- restanti sezioni in `MediaProductivitySettings.tsx` (Volume, Meetings, Calendar, Drive, FileTools)
- `src/components/GuideSection.tsx`, `src/data/guideChapters.ts`, `src-tauri/src/tray.rs`

Verifica su Windows (PowerShell da C:\Dev\win-dynamic-island):
  Expand-Archive -Path "$env:USERPROFILE\Downloads\lembo-patch-0.78-b1-media-edge-bar-and-i18n.zip" -DestinationPath "C:\Dev" -Force
  npm run typecheck
  npm test
  npm run build
