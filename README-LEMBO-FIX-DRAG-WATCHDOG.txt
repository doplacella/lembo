Patch Lembo — Watchdog drag-exit / drag-cancel in hit_test.rs + lib.rs
=========================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)

Base di partenza:
- hit_test.rs da lembo-fix-hit-test-fmt-r2.zip
- lib.rs da lembo-fix-ultra-drag-leave-restore-r2.zip
- UltraCompactPill.tsx resta invariato (da lembo-fix-drag-bounds-and-ultra-drop-v2.zip)

Problema corretto:
Quando il cursore esce dalla barra normale o dalla pillola Ultra-compatta durante un
drag-and-drop senza rilasciare i file, `hit_test.rs` riattiva subito `WS_EX_TRANSPARENT`
(`set_ignore_cursor_events(true)`). Su Windows/WebView2 questo puo' impedire la consegna
degli eventi OLE `DragDropEvent::Over` (fuori area) / `DragDropEvent::Leave`, lasciando:
  - in Ultra-compatta: `DRAG_SESSION.inside_bar = true` (nessun ritorno a Ultra-compatta);
  - in barra normale: `*:drag-over = true` bloccato (il pannello aperto non si richiude).

Modifiche (2 file):
1. src-tauri/src/lib.rs
   - Aggiunto `DRAG_SESSION_ACTIVE: AtomicBool` sincronizzato sotto lock `DRAG_SESSION`
     (costo O(1) senza mutex quando non c'e' nessun drag attivo sulla barra).
   - Unificata la chiusura in `finish_drag_ultra_restore_on_main(...)` con emissione
     idempotente di `emit_all_drag_over_false(app)` prima di `apply_widgets_paused_state(true)`.
   - Esposte `has_active_drag_session()`, `trigger_drag_exit_fallback(app)` e
     `trigger_drag_cancel_fallback(app)` per `hit_test.rs` (con `restore_gen` anti-race).
   - Ridotto `ULTRA_DRAG_LEAVE_RESTORE_DELAY_MS` da 220ms a 180ms.

2. src-tauri/src/hit_test.rs
   - Aggiunto polling leggero del fallback (solo quando `has_active_drag_session()` e' true):
     * Cursore fuori hit-box con tasto sinistro premuto per >= 80ms -> `Exit`
       (emette `*:drag-over = false` e avvia il timer di ritorno a Ultra-compatta).
     * Tasto sinistro rilasciato (o drag annullato con Esc) senza `Drop` per >= 180ms -> `Cancel`
       (emette `*:drag-over = false` e ripristina subito Ultra-compatta se era stata svegliata).
   - Mantenuta immediata `set_ignore_cursor_events(true)` per le icone del Desktop adiacenti.
   - Forza cadenza 16ms finche' `has_drag_session` e' true.
   - Aggiunto test unitario `triggers_drag_exit_or_cancel_fallback_after_grace_window`.

Nota: se in barra normale il pannello dovesse restare ancora aperto dopo questo fix
(es. perche' il listener frontend su `dropshelf:drag-over` imposta `pinnedPlugin` e non
lo azzera su `false`), inviare `src/components/island/LemboActiveWorkspace.tsx` (e
`src/components/Lembo.tsx` se Ultra-compatta ignorasse `system:ultra-compact`).

Verifica consigliata su Windows (in C:\Dev\win-dynamic-island):
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
