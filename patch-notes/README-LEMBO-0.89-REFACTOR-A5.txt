Patch Lembo 0.89 — Batch A5 (Refactoring modulare LemboActiveWorkspace.tsx)
=============================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: patch 0.86.0.0 (con `LemboActiveWorkspace.tsx` di `lembo-patch-0.85-bt-quickactions-manager.zip`).

Obiettivo (refactoring puro, zero cambi funzionali):
- Riduce `src/components/island/LemboActiveWorkspace.tsx` da 3.197 righe (117.178 B) a
  2.544 righe (95.378 B) estraendo 5 hook tematici in `src/components/island/hooks/`.
- Mantiene invariati ordine di esecuzione di `useEffect`/`useLayoutEffect` (38), cleanup,
  dipendenze, chiamate `invoke(...)` (23), `useState` (37) e API di `Lembo.tsx` / `lemboTypes.ts`.
- Import di tipo React (`RefObject`, `Dispatch`, `SetStateAction`) dichiarati esplicitamente
  negli hook per compatibilita' con `strict` / `isolatedModules`.
- Nessuna nuova dipendenza npm/Rust, nessun vecchio file da rimuovere.

File inclusi (6 sorgenti TS/TSX + questa nota in patch-notes/ = 7 voci):
1. [NEW] src/components/island/hooks/useIslandSystemHuds.ts (112 L, 3.870 B)
   - Sync `handleLanFileReceivedRef`, reset flag soppressione HUD in unmount, HUD alimentazione /
     luminosita' e HUD batteria periferiche Bluetooth.
2. [NEW] src/components/island/hooks/useIslandLiveActivities.ts (188 L, 6.103 B)
   - I 6 trigger automatici: cambio brano Media, completamento Pomodoro, evento Google Calendar
     imminente (promemoria per-evento o soglia globale), nuovi messaggi WhatsApp, switch profilo
     energetico CA/Batteria e batteria scarica.
3. [NEW] src/components/island/hooks/useIslandActiveTelemetry.ts (126 L, 4.003 B)
   - Attivazione IPC on-demand solo a pannello aperto (spettro audio, target drag-drop, sysmon,
     batteria, screenshot, file recenti, whatsapp, meetings, rete) + sync Media/Radio.
4. [NEW] src/components/island/hooks/useIslandMorphEngine.ts (348 L, 10.760 B)
   - `lastSentBoundsRef`, `lastSentBackdropRef`, `nativeAcrylicVisible`, `currentFillOpacity`,
     `syncLiveFrameRef`, `useLayoutEffect` di ripristino path durante il morph e loop `rAF`/resize.
5. [NEW] src/components/island/hooks/useIslandBottomProgress.ts (162 L, 4.993 B)
   - Priorita' sorgente (`localMedia` -> `webRadio` finito -> `SMTC` -> `pomodoro`), ticker `1000 ms`
     e `useMemo` della barra inferiore `notchBottomProgress`.
6. [MOD] src/components/island/LemboActiveWorkspace.tsx (2.544 L, 95.378 B)
   - Chiama i 5 hook nella stessa posizione originale e rimuove gli import ora superflui
     (`useLayoutEffect`, `isNativeAcrylicOpacityActive`, destrutturazione `currentFillOpacity`).
7. [NEW] patch-notes/README-LEMBO-0.89-REFACTOR-A5.txt

Nota: `L757-929` (auto-rimozione voci sensibili Appunti, `triggerLiveActivity`, apertura da
pillola/hotkey e reload preferenze da Impostazioni) restano in `LemboActiveWorkspace.tsx`.

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib

Metriche attese (invariate):
- Comandi Rust univoci: 206
- Test Rust --lib: 223
- Test frontend: 167
- Chiavi i18n IT/EN: 1.534
