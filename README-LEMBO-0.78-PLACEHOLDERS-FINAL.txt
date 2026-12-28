Lembo - Patch 0.78+ (Allineamento esplicito ultimi 9 placeholder:opacity-80)
==============================================================================
Estrai in C:\Dev (mantiene la radice interna win-dynamic-island\ -> C:\Dev\win-dynamic-island\).

File modificati (2 + questa nota):
1. [MOD] src/components/plugins/FileToolsWidget.tsx (7 input)
   - L683: preset ("Nuovo preset...")
   - L887: prefisso ("Prefisso (es. Fattura_)")
   - L896: suffisso ("Suffisso (es. _final)")
   - L905: trova ("Trova testo...")
   - L914: sostituisci ("Sostituisci con...")
   - L1050: intervallo pagine PDF ("es. 1-3, 5, 7-9")
   - L1101: nome archivio ZIP ("Nome archivio (opzionale, es. backup)")
2. [MOD] src/components/plugins/media/KaraokeStageColumn.tsx (2 input)
   - L369: titolo brano ("Titolo brano...")
   - L376: artista ("Artista...")

Verifica su Windows (PowerShell da C:\Dev\win-dynamic-island):
  Expand-Archive -Path "$env:USERPROFILE\Downloads\lembo-patch-0.78-placeholders-final.zip" -DestinationPath "C:\Dev" -Force
  powershell.exe -ExecutionPolicy Bypass -File .\scripts\check-leftovers.ps1
  npm run typecheck
  npm test
  npm run build
