Lembo — Patch v218: Fix falso errore "Formato audio non supportato" allo svuotamento coda
==========================================================================================
Estrai in C:\Dev (sovrascrive C:\Dev\win-dynamic-island\src\hooks\useLocalMedia.ts).

Causa radice:
- In Chromium / WebView2 assegnare `audio.src = ""` risolve la stringa vuota verso la URL
  del documento HTML (`tauri.localhost` / `localhost:1420`). Il player prova a decodificare
  la pagina HTML come audio, fallisce e lancia un evento `error` asincrono dopo
  `setErrorMsg(null)`. Il vecchio controllo `if (!audio.src) return;` risultava falso
  perché `audio.src` conteneva l'URL della pagina risolta.

Correzione (1 file: src/hooks/useLocalMedia.ts):
- Sostituiti tutti e 3 i reset `audio.src = ""` (smontaggio, rimozione traccia attiva in
  `localmedia:update`, `clearPlaylist`) con `audio.removeAttribute("src"); audio.load();`,
  lo stesso pattern già adottato in `useWebRadio.ts`.
- Azzera `loadedTrackIdRef.current = null` prima di `audio.pause()` per evitare persistenza
  spuria di `lastPositionMs` durante svuotamento/rimozione, azzera anche `pendingSeekMsRef`
  e pulisce `errorMsg` in `localmedia:update` quando viene rimossa la traccia caricata.
- Rafforzato `handleError` controllando `!loadedTrackIdRef.current || !audio.getAttribute("src")
  || !audio.error || audio.error.code === MediaError.MEDIA_ERR_ABORTED`.
- Aggiornato `togglePlayPause` per controllare `!audio.getAttribute("src")`.
- Ignorati nei 3 `.play().catch(...)` eventuali `AbortError` o rifiuti successivi allo
  svuotamento della coda.

Nota: il messaggio per file non compatibili aggiunti/trascinati in coda resta invariato
in `handleAddResult` (`noticeMsg`, banner ambra), e `errorMsg` compare solo quando una
traccia reale caricata fallisce in decodifica (`MEDIA_ERR_DECODE` / `MEDIA_ERR_SRC_NOT_SUPPORTED`).

Verifica in C:\Dev\win-dynamic-island:
  npm run typecheck
  npm test
  npm run build
