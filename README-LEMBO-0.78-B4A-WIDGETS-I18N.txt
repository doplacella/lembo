Lembo - Patch 0.78+ Blocco B4a (i18n IT/EN: News fix, UltraCompactPills, Notes, Karaoke, FileTools)
====================================================================================================
Estrai in C:\Dev (mantiene la radice interna win-dynamic-island\ -> C:\Dev\win-dynamic-island\).

Prerequisito: applicare DOPO B0 + B1 + B2 + B2.1 + B3.

File inclusi (11 file + questa nota):
1. [MOD] src/components/settings/utilities/NewsSettingsSection.tsx
         Chiusi i 2 pulsanti residui "Ripristina predefiniti" (L198, L282) di B3.
2. [MOD] src/components/island/UltraCompactPills.tsx (tutte le 7 pillole e tooltip)
3. [MOD] src/components/plugins/NotesWidget.tsx (tag, filtri, placeholder, stati vuoti, azioni)
4. [MOD] src/components/plugins/media/KaraokeStageColumn.tsx (badge, sync, ricerca LRCLIB, stati radio)
5. [MOD] src/components/plugins/FileToolsWidget.tsx + filetools/fileToolsHelpers.ts +
         filetools/FileToolsHub.tsx + filetools/FileToolsPanels.tsx (6 tool + drag/drop/export)
6. [MOD] src/i18n/messages/it.ts, src/i18n/messages/en.ts
         Estesi da 689 a 829 chiavi tipizzate (parita' esatta e placeholder verificati).
7. [MOD] HANDOFF.md

Verifica su Windows (PowerShell da C:\Dev\win-dynamic-island):
  Expand-Archive -Path "$env:USERPROFILE\Downloads\lembo-patch-0.78-b4a-widgets-i18n.zip" -DestinationPath "C:\Dev" -Force
  npm run typecheck
  npm test
  npm run build
