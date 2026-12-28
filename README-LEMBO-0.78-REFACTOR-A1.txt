Lembo - Patch 0.78+ Refactoring Blocco A1 (DynamicIsland.tsx -> Lembo.tsx + split widget)
========================================================================================
Estrai in C:\Dev (mantiene la radice interna win-dynamic-island\ -> C:\Dev\win-dynamic-island\).

ZERO modifiche funzionali: solo rinomina `DynamicIsland.tsx` -> `Lembo.tsx` e scomposizione modulare.

File inclusi (18 sorgenti/doc + script PowerShell + questa nota):
1. [NEW] src/components/Lembo.tsx (export const Lembo)
   [NEW] src/components/island/lemboTypes.ts (export interface ActiveWorkspaceProps)
   [NEW] src/components/island/LemboActiveWorkspace.tsx (export const LemboActiveWorkspace)
   [NEW] scripts/rename-dynamic-island-to-lembo.ps1 (aggiorna src/App.tsx e rimuove DynamicIsland.tsx)
2. [MOD] src/components/plugins/FileToolsWidget.tsx
   [NEW] src/components/plugins/filetools/fileToolsHelpers.ts
   [NEW] src/components/plugins/filetools/ToolGlyph.tsx
   [NEW] src/components/plugins/filetools/FileToolsHub.tsx
   [NEW] src/components/plugins/filetools/FileToolsPanels.tsx
3. [MOD] src/components/plugins/CalendarWidget.tsx
   [NEW] src/components/plugins/calendar/calendarHelpers.ts
   [NEW] src/components/plugins/calendar/CalendarHeader.tsx
   [NEW] src/components/plugins/calendar/CalendarEventForm.tsx
   [NEW] src/components/plugins/calendar/CalendarSetupForm.tsx
4. [MOD] src/hooks/useLocalMedia.ts
   [NEW] src/hooks/media/localMediaHelpers.ts
   [NEW] src/hooks/media/useLocalMediaLyrics.ts
5. [MOD] README.md, HANDOFF.md (allineati a Lembo.tsx)

NOTA: lasciati intenzionalmente invariati per retrocompatibilita':
- parsed.app === "WinDynamicIsland" in SettingsWindow.tsx (vecchi backup JSON)
- %USERPROFILE%\Downloads\DynamicIsland, com.architect.dynamicisland, win_dynamic_island_lib

Applicazione e verifica su Windows (PowerShell da C:\Dev\win-dynamic-island):
  Expand-Archive -Path "$env:USERPROFILE\Downloads\lembo-patch-0.78-refactor-a1-lembo-widgets.zip" -DestinationPath "C:\Dev" -Force
  powershell.exe -ExecutionPolicy Bypass -File .\scripts\rename-dynamic-island-to-lembo.ps1 -DryRun
  powershell.exe -ExecutionPolicy Bypass -File .\scripts\rename-dynamic-island-to-lembo.ps1
  npm run typecheck
  npm test
  npm run build
