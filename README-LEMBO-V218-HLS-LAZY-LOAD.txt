Lembo — Patch v218: Lotto 3 Patch 5 (Lazy-load dinamico di hls.js in useWebRadio.ts)
======================================================================================
Estrai in C:\Dev (mantiene la radice interna win-dynamic-island\ -> C:\Dev\win-dynamic-island\).

Obiettivo:
Rimuovere `hls.js` (`vendor-hls`, ~598,94 kB raw / ~187,01 kB gzip) dal caricamento iniziale
di Lembo caricandolo su richiesta con `import("hls.js")` solo quando parte uno stream `.m3u8`
(o quando il proxy rileva un redirect `#EXTM3U` via evento `webradio:stream-hls`).

File inclusi (2 modificati + questa nota):
1. [MOD] src/hooks/useWebRadio.ts
   - `import Hls from "hls.js"` -> `import type Hls from "hls.js"` (zero import runtime statico).
   - Aggiunta `loadHlsConstructor()` con Promise memoizzata a livello modulo (reset automatico in
     `.catch(...)` per consentire retry in caso di errore transitorio nel caricamento del chunk).
   - Aggiunta `hlsLoadingRef` per evitare race condition mentre il chunk è in caricamento:
     * reset dentro `destroyHls()` (copre stop, pausa, cambio stazione e unmount);
     * guardia in `webradio:stream-hls` (evita doppio avvio HLS se arrivano 2 eventi ravvicinati);
     * guardia nel listener `<audio>` `error` e in `canPauseInPlace`;
     * guardia nel fallback `knownRedirect` dentro `onAttemptFailureRef`.
   - In `startHlsOnUrl()`, dopo `await` controlla `token`, `seq` e `audioRef.current === audio`
     prima di istanziare `HlsCtor` (stesse opzioni `enableWorker: false`, `lowLatencyMode: false`,
     `backBufferLength: 30` e stessi retry `NETWORK_ERROR`/`MEDIA_ERROR`).
   - Se `loadHlsConstructor()` fallisce, tenta comunque il fallback nativo
     `audio.canPlayType("application/vnd.apple.mpegurl")` prima di segnalare l'errore.
2. [MOD] HANDOFF.md
   - Aggiornato con Patch 4 verificata alle 14:45:11 e questa Patch 5.

File NON toccati:
- `vite.config.ts` mantiene `manualChunks` (`vendor-hls`), così Rollup/Vite continua a produrre
  il chunk asincrono separato con nome stabile `dist/assets/vendor-hls-*.js` (NON caricato da
  `dist/index.html` all'avvio; l'avviso informativo Vite > 500 kB potrebbe comparire ancora per
  il singolo chunk asincrono di terze parti).
- Nessun altro file sorgente o lockfile modificato.

Verifica su Windows (C:\Dev\win-dynamic-island):
  Expand-Archive -Path "$env:USERPROFILE\Downloads\lembo-patch-v218-hls-lazy-load.zip" -DestinationPath "C:\Dev" -Force
  npm run typecheck
  npm test
  npm run build
  # Controlla che index.html NON precarichi vendor-hls:
  Select-String -Path "dist\index.html" -Pattern "vendor-hls"
  # Test runtime: avvia una stazione HLS (.m3u8), ferma/cambia stazione rapidamente verso MP3/AAC
  # e verifica che non compaiano errori in Console.
