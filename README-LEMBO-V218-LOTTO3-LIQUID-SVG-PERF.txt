Lembo — Patch v218: Lotto 3 Patch 4 (Rimozione feTurbulence/feDisplacementMap + ultimo blur Vetro Liquido)
========================================================================================================
Estrai in C:\Dev (mantiene la radice interna win-dynamic-island\ -> C:\Dev\win-dynamic-island\).
Basata sul test A/B `Effetti vetro ON` (14:10:37) vs `OFF` (14:15:28) su PID 35504 (lembo.exe).

File modificati (3 + questa nota):
1. [MOD] src/components/island/NotchBackdropSvg.tsx
   - Rimosso `<filter id="wdi-liquid-caustic-disp">` (`feTurbulence` + `feDisplacementMap`),
     che restava montato permanentemente dentro `fxSvgRef` a pannello aperto e allocava un ampio
     buffer offscreen GPU/Skia (in Test FX OFF: WV2:GPU WS -104,1 MB, GPU 4,40% -> 1,67%,
     WV2:Renderer 21,69% -> 5,96%).
   - Il fascio luminoso `wdi-liquid-caustic-grad` resta visibile all'apertura (sweep fluido 2,4s)
     e ora si smonta automaticamente dal DOM al termine (`onAnimationEnd` + fallback `2600 ms`).
   - Reso condizionale `<filter id="wdi-liquid-goo">` al solo morph Ultra-compatta.
   - Mantenuti invariati bordo prismatico Fresnel, menisco, bottom-bounce, noise, spotlight e rim hover.
2. [MOD] src/index.css
   - Rimossi gli ultimi due `backdrop-filter: blur(6px)` da `.wdi-surface-liquid .wdi-accent-tile`
     e `.wdi-surface-liquid .wdi-accent-dashed` (mantenuti bordo e `box-shadow` speculari).
3. [MOD] HANDOFF.md
   - Aggiornato con questa Patch 4 e gli esiti del test `Effetti vetro OFF`.

Verifica su Windows (C:\Dev\win-dynamic-island):
  Expand-Archive -Path "$env:USERPROFILE\Downloads\lembo-patch-v218-lotto3-liquid-svg-perf.zip" -DestinationPath "C:\Dev" -Force
  npm run typecheck
  npm test
  npm run build
  # Riattiva "Effetti vetro" con "Vetro Liquido" + "Animazioni" ON, chiudi Impostazioni, apri Media:
  .\profile-idle.ps1 -Scenario media-playing -SampleSec 30
