Lembo — Patch v218: Lotto 3 Patch 3 (Rimozione doppio blur Vetro Liquido + Tick Media 250ms)
=============================================================================================
Estrai in C:\Dev (mantiene la radice interna win-dynamic-island\ -> C:\Dev\win-dynamic-island\).
Basata sui risultati reali di Test 1, Test 2 e Test 3 su lembo.exe (28 dicembre 2026).

File modificati (5 + questa nota):
1. [MOD] src/index.css
   Rimossi `backdrop-filter` / `-webkit-backdrop-filter` ridondanti da `.wdi-surface-liquid .wdi-accent-card`
   (scuro e chiaro) perché lo sfondo è già sfocato a livello OS da DirectComposition (`HostBackdropBrush`).
   Sostituiti con `background-image: linear-gradient(...)` leggero per preservare l'effetto speculare
   senza il costo del doppio blur (nel Test 1 la GPU è scesa da 7,00% a 0,00% e WV2:GPU WS da 286,3 MB a 146,6 MB).
   Lasciati intatti `.wdi-accent-tile`, `.wdi-accent-dashed`, `.wdi-glass-popover` e `.wdi-tooltip-pill`.
2. [MOD] src/components/DynamicIsland.tsx
   `positionTickMs: activePlugin === "media" ? 100 : 0` -> `250` (da 10 Hz a 4 Hz, -60% re-render
   dell'albero `DynamicIslandActiveWorkspace` a pannello Media aperto).
3. [MOD] src/hooks/useLocalMedia.ts
   Intervallo `setPositionMs` alzato da `120 ms` a `250 ms` (~8,3 Hz -> 4 Hz, -52% re-render root
   durante la riproduzione di file audio locali a pannello Media aperto).
4. [MOD] src/components/plugins/media/WavyProgressBar.tsx
   Aggiunti `contain: "layout style"` sul contenitore esterno (senza `paint`, così la pillola temporale
   in hover non viene ritagliata) e `transform: "translateZ(0)"` sull'elemento `<svg>` per isolarne
   il layer di compositing.
5. [MOD] HANDOFF.md
   Aggiornati stato rinomina `lembo.exe`, esito Test 1/2/3 e questa Patch 3.

Verifica su Windows (C:\Dev\win-dynamic-island):
  Expand-Archive -Path "$env:USERPROFILE\Downloads\lembo-patch-v218-lotto3-media-perf-v2.zip" -DestinationPath "C:\Dev" -Force
  npm run typecheck
  npm test
  npm run build
  # Rimetti tema "Vetro Liquido" + Animazioni ON, chiudi Impostazioni, apri Media e rilancia:
  .\profile-idle.ps1 -Scenario media-playing -SampleSec 30
