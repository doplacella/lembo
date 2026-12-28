Lembo - Patch 0.78+ Refactoring Blocco A2 (Split SettingsWindow + useWebRadio)
===============================================================================
Estrai in C:\Dev (mantiene la radice interna win-dynamic-island\ -> C:\Dev\win-dynamic-island\).

Prerequisito: applicare DOPO `lembo-patch-0.78-refactor-a1-lembo-widgets.zip` (README.md e HANDOFF.md
partono gia' dallo stato post-Patch A1).

ZERO modifiche funzionali: solo scomposizione modulare e pulizia import.

File inclusi (12 sorgenti/doc + questa nota):
1. [MOD] src/components/SettingsWindow.tsx (1.534 L -> ~1.100 L)
   [NEW] src/components/settings/settingsWindowHelpers.ts
         (resolveInitialSettingsSection, avatar privacy key/helpers, dump/validazione/export backup JSON)
   [NEW] src/components/settings/SettingsSidebar.tsx
         (sidebar categorie + pulsante Google OAuth + toggle privacy avatar + switch widget + footer Chiudi)
2. [MOD] src/hooks/useWebRadio.ts (3.073 L -> ~2.530 L)
   [NEW] src/hooks/radio/radioTypes.ts
         (interfacce proxy/HLS/ICY/probe, costanti watchdog/buffer, EMPTY_RADIO_LYRICS, helper codec/HTTP)
   [NEW] src/hooks/radio/hlsLoader.ts
         (HlsConstructor + loadHlsConstructor dinamico memoizzato con reset in .catch)
   [NEW] src/hooks/radio/hlsStreamRunner.ts
         (startHlsStream estratto da startHlsOnUrl con watchdog e recovery NETWORK/MEDIA)
   [NEW] src/hooks/radio/mp3WebAudioPipeline.ts
         (runWebAudioMp3Pipeline estratto da runWebAudioMp3Stream)
   [NEW] src/hooks/radio/mp3MsePipeline.ts
         (runMseMp3Pipeline estratto da runMseMp3Stream)
   [NEW] src/hooks/radio/useRadioMediaSession.ts
         (sincronizzazione metadata e action handler MediaSession)
3. [MOD] README.md, HANDOFF.md (allineati a Patch A1 verificata + Patch A2)

NOTA: lasciati intatti `obj.app === "WinDynamicIsland"` (vecchi backup JSON) e
`import("hls.js")` dinamico (ora isolato in `src/hooks/radio/hlsLoader.ts`).

Verifica su Windows (PowerShell da C:\Dev\win-dynamic-island):
  Expand-Archive -Path "$env:USERPROFILE\Downloads\lembo-patch-0.78-refactor-a2-settings-webradio.zip" -DestinationPath "C:\Dev" -Force
  powershell.exe -ExecutionPolicy Bypass -File .\scripts\check-leftovers.ps1
  npm run typecheck
  npm test
  npm run build
  Select-String -Path "dist\index.html" -Pattern "vendor-hls"   # atteso: nessuna riga
