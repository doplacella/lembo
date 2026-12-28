Lembo - Patch 0.78+ Blocco B2 (i18n IT/EN: Appearance*, Telemetry, GoogleAccountModal)
========================================================================================
Estrai in C:\Dev (mantiene la radice interna win-dynamic-island\ -> C:\Dev\win-dynamic-island\).

Prerequisito: applicare DOPO `lembo-patch-0.78-b1-media-edge-bar-and-i18n.zip` (it.ts, en.ts e
HANDOFF.md partono gia' dallo stato post-Patch B1).

File inclusi (11 sorgenti/doc + questa nota):
1. [MOD] src/i18n/messages/it.ts, src/i18n/messages/en.ts
         Estesi da 188 a 340 chiavi tipizzate (parita' IT/EN e placeholder verificati).
2. [MOD] src/components/settings/AppearanceSettingsSection.tsx (label/title delle 4 subtab)
3. [MOD] src/components/settings/appearance/AppearanceLivePreview.tsx
4. [MOD] src/components/settings/appearance/AppearanceThemeTab.tsx
         (tema, 7 skin, 6 colori accento, tipografia compatta, nota finestra Impostazioni)
5. [MOD] src/components/settings/appearance/AppearanceSurfaceTab.tsx
         (trasparenza + 5 preset con lookup Record tipizzato, visibilita' icone, ombra + 4 preset
          + morbidezza, zoom + note Auto/HiDPI)
6. [MOD] src/components/settings/appearance/AppearanceEffectsTab.tsx
         (vetro, Acrylic DirectComposition + badge backend, fallback/opacita', effetti GPU e Liquid Morph)
7. [MOD] src/components/settings/appearance/AppearanceMotionTab.tsx
         (titolo, toggle aria-label, etichetta tipologia; preset.* di motionPresets.ts invariati finche'
          non viene allegato src/utils/motionPresets.ts)
8. [MOD] src/components/settings/TelemetrySettingsSection.tsx
         (CPU/RAM/Disk/Top 3, Rete/Ping/Traffico, Batteria/profili auto CA/batteria)
9. [MOD] src/components/settings/GoogleAccountModal.tsx
         (account, progetto/sorgente Client ID, bottoni sincronizza/ricollega/disconnetti, form OAuth2)
10. [MOD] HANDOFF.md

File rimanenti per Lotto B3 (gia' in sandbox!):
- src/components/settings/utilities/* (11 sotto-sezioni)
- src/components/WebRadioSettingsCard.tsx
- restanti 5 sezioni in MediaProductivitySettings.tsx (Volume, Meetings, Calendar, Drive, FileTools)
- src/components/GuideSection.tsx, src/data/guideChapters.ts, src-tauri/src/tray.rs

Verifica su Windows (PowerShell da C:\Dev\win-dynamic-island):
  Expand-Archive -Path "$env:USERPROFILE\Downloads\lembo-patch-0.78-b2-appearance-telemetry-google-i18n.zip" -DestinationPath "C:\Dev" -Force
  npm run typecheck
  npm test
  npm run build
