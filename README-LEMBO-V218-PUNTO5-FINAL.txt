Lembo — Patch v218: Punto 5 finale (vite manualChunks + profile-idle dettaglio + helper cache npm)
==================================================================================================
Estrai in C:\Dev (mantiene la radice interna win-dynamic-island\ -> C:\Dev\win-dynamic-island\).

File inclusi (3 + questa nota):
1. [MOD] vite.config.ts
   Aggiunge `build.rollupOptions.output.manualChunks` (normalizzando i path Windows `\` -> `/`)
   per separare dal bundle applicativo:
   - `vendor-hls`   (`hls.js`)
   - `vendor-motion` (`motion`, `framer-motion`, `motion-dom`, `motion-utils`)
   - `vendor-tauri` (`@tauri-apps/*`)
   - `vendor-react` (`react`, `react-dom`, `scheduler`)
   Riduce il peso del chunk principale e abbatte/elimina l'avviso Vite > 500 kB.

2. [MOD] profile-idle.ps1
   Mantiene invariato `Desktop\wdi-idle-profile.csv` e aggiunge il file companion
   `Desktop\wdi-idle-profile-details.csv` con i valori per ruolo processo (`RustHost`,
   `WV2:GPU`, `WV2:Renderer`, `WV2:Browser`, `WV2:Utility`), utile per capire quale
   processo genera il consumo in idle (20–29% di 1 core).

3. [NEW] scripts/enable-npm-cache.ps1
   Script PowerShell idempotente per inserire `cache: 'npm'` e
   `cache-dependency-path: '**/package-lock.json'` dentro lo step `Setup Node.js`
   di `.github/workflows/build-lembo.yml`, preservando il tag pinnato in `actions.lock`
   e tutte le altre righe personalizzate del workflow (non sovrascriviamo il YAML alla
   cieca perché il file corrente non era allegato).

Uso in PowerShell (da C:\Dev\win-dynamic-island):
  # 1) Applica cache: 'npm' in .github/workflows/build-lembo.yml
  powershell.exe -ExecutionPolicy Bypass -File .\scripts\enable-npm-cache.ps1
  git diff .github/workflows/build-lembo.yml

  # 2) Verifica bundle e tipi con manualChunks
  npm run typecheck
  npm test
  npm run build

  # 3) Prossima profilazione dettagliata per ruolo processo
  .\profile-idle.ps1 -Scenario idle -SampleSec 30
  .\profile-idle.ps1 -Scenario ultra -SampleSec 30
