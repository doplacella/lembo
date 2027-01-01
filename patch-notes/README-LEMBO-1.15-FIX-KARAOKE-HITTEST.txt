Fix Lembo 1.15 — Popover Karaoke click-through (hit-test azzerato da onClose)
===============================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.15 (`lembo-patch-1.15.zip` + `lembo-fix-1.15-rustfmt.zip`).
Zero modifiche al backend Rust (`src-tauri/`): nessuna ricompilazione Cargo necessaria.

Causa radice individuata:
- `KaraokeModuleCard.tsx` passava una arrow function inline `onClose={() => setPopoverOpen(false)}`.
- `KaraokePopover.tsx` includeva `[onClose]` nelle dipendenze dell'`useEffect` di mount/cleanup che
  chiama `invoke("update_popover_interactive_bounds", { rect: null })`.
- Ad ogni re-render (gia' all'apertura, per via di `onPopoverOpenChange(true)`, e poi ad ogni tick
  di riproduzione), il cleanup azzerava `popover_hit_box` a `None` lato Rust senza che
  `useLayoutEffect([rect, reportBounds])` ri-eseguisse il ripristino. `hit_test.rs` attivava quindi
  `set_ignore_cursor_events(true)` sull'intero popover, rendendolo completamente click-through.

Modifiche incluse:
- [MOD] src/components/plugins/karaoke/KaraokePopover.tsx:
  - Memorizzato `onClose` in `onCloseRef` e rimosso `onClose` dalle dipendenze dell'`useEffect`
    di mount/cleanup (ora `[reportBounds]`, stabile con `useCallback(..., [])`).
  - Nel setup dell'`useEffect` di mount ri-afferma i bounds immediatamente e dopo 1 frame
    (`requestAnimationFrame`), gestendo correttamente anche React 18 StrictMode.
  - `reportBounds` legge il bounding rect reale del nodo DOM (`dialogRef.current`) con fallback
    allo stato `rect`.
  - Aggiunta prop `reassertBoundsKey` per ripristinare i bounds quando un popover impostazioni
    fratello viene chiuso, piu' classe esplicita `pointer-events-auto`.
- [MOD] src/components/plugins/karaoke/KaraokeModuleCard.tsx:
  - Stabilizzata `handleClosePopover` con `useCallback`.
  - Aggiunte prop `externalSettingsOpen` e `onCloseSettings` (chiude eventuali popover impostazioni
    aperti quando si apre il popover Karaoke e ripristina i bounds alla loro chiusura).
- [MOD] src/components/plugins/modular/ModularPanelGrid.tsx:
  - Passati `externalSettingsOpen={Boolean(openSettingsKey)}` e `onCloseSettings` a `KaraokeModuleCard`.
- [NEW] patch-notes/README-LEMBO-1.15-FIX-KARAOKE-HITTEST.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build
