Patch Lembo — Chiusura completa Drag & Drop (barra normale + Ultra-compatta)
=============================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)

Base richiesta (gia' applicata in precedenza):
- src-tauri/src/hit_test.rs da lembo-fix-drag-watchdog.zip (invariato)
- src/components/island/UltraCompactPill.tsx da lembo-fix-drag-bounds-and-ultra-drop-v2.zip (invariato)

Cause risolte:
1. Barra normale — pannello Clipboard/Area di Appoggio bloccato aperto all'uscita:
   `useDropShelf.ts` gestiva solo `over === true` su `dropshelf:drag-over` senza notificare
   `LemboActiveWorkspace.tsx` quando arrivava `false` (da Leave/Over o dal watchdog hit_test).
   Aggiunto `onDragLeaveBar` con chiusura pulita (delay 120ms anti-flicker su drop valido)
   che richiude `hoveredPlugin === "clipboard"` solo se aperto automaticamente dal drag
   (`dragOpenedClipboardRef`), lasciando intatto un pannello pinnato manualmente.

2. Ultra-compatta — non apriva il pannello e restava in barra normale dopo l'uscita:
   a) `Lembo.tsx` riceveva `system:ultra-compact: false` dal risveglio drag, lanciava
      l'animazione di uscita di `UltraCompactPill` e al termine chiamava
      `invoke("set_ultra_compact_mode", { enabled: false })`, che in `lib.rs` eseguiva
      `reset_drag_ultra_restore_state()` cancellando `woke_from_ultra` e il timer di ritorno.
      Ora `Lembo.tsx` distingue origine `"backend"` vs `"user"`, non rimanda indietro
      `set_ultra_compact_mode` sulle transizioni del backend e gestisce anche uscite/rientri
      rapidi durante l'animazione (`latestBackendUltraRef` + `useEffect` di riallineamento +
      key di reset solo nei casi di inversione in volo).
   b) `dropshelf:drag-over: true` veniva emesso mentre `LemboActiveWorkspace` non era ancora
      montato. Aggiunto il comando read-only `get_active_drag_state` in `lib.rs` (181 -> 182
      comandi Rust), letto da `useDropShelf.ts` subito dopo aver registrato i listener live
      (con guardia `receivedLiveDragEvent` anti-race) per aprire subito il pannello.

File inclusi (4):
- src-tauri/src/lib.rs (+1 comando get_active_drag_state, +1 #[test] Rust)
- src/components/Lembo.tsx
- src/hooks/useDropShelf.ts
- src/components/island/LemboActiveWorkspace.tsx

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build

Collaudo rapido:
  1. Ultra-compatta: porta un file sopra la pillola -> si espande e apre il pannello Area
     di Appoggio; esci senza rilasciare -> il pannello si chiude e la barra torna Ultra-compatta.
  2. Ultra-compatta (rapido): entra col file ed esci subito prima della fine animazione ->
     torna comunque Ultra-compatta.
  3. Ultra-compatta (drop valido): porta un file sopra la pillola e rilascia -> il file viene
     aggiunto e il pannello Area di Appoggio resta aperto e pinnato.
  4. Barra normale: porta un file sulla barra (si apre Area di Appoggio) ed esci senza
     rilasciare -> il pannello si chiude automaticamente.
  5. Barra normale: apri Clipboard cliccandoci sopra, trascina un file dentro ed esci senza
     rilasciare -> resta aperto perche' era fissato manualmente.
