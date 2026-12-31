Patch Lembo 1.03 — Spostamento libero (drag) del Popover flottante Orologio
================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.02 + `lembo-fix-1.02-migrate-clock-instancekey.zip`.
Zero modifiche lato Rust, `Cargo.toml`, `package.json`, `tsconfig.test.json`, `ClockModuleCard.tsx`,
`ModularPanelGrid.tsx`, `LemboActiveWorkspace.tsx`.

Novita' principali (`src/components/plugins/clock/ClockSettingsOverlay.tsx`):
1. **Drag fluido 100% Pointer Events dall'header del popover:**
   - Nuova icona maniglia (6 punti) discreta accanto al titolo *Impostazioni*, cursore `grab`/`grabbing`,
     soglia di attivazione `3 px` (zero conflitti con click su `×` / `↺` o doppio clic).
   - Aggiornamento diretto DOM (`left`/`top`) via `requestAnimationFrame` durante il drag:
     zero re-render React di temi, anteprime e slider fino al rilascio (`pointerup`).
   - Vincoli automatici dentro il canvas logico (`960x560 px`, margine `10 px`): l'header
     resta sempre raggiungibile senza uscire dallo schermo.
   - Zero click-through durante trascinamenti rapidi: all'attivazione del drag il comando gia'
     presente `update_popover_interactive_bounds` espande temporaneamente il rettangolo del
     popover al canvas corrente; al rilascio (`pointerup` / `pointercancel` / `blur`) viene
     ripristinato subito il rettangolo stretto esatto del popover.
   - Cleanup sicuro allo smontaggio (es. `Esc` durante il drag).

2. **Posizione salvata e ripristino rapido:**
   - La posizione personalizzata `{ left, top }` viene salvata in `localStorage`
     (`wdi_clock_popover_pos_v1`) e ri-clampata automaticamente su cambi viewport o formato pannello.
   - Pulsante compatto **`↺`** nell'header (visibile solo dopo uno spostamento) e **doppio clic**
     sull'header per tornare alla posizione automatica di default.

3. **i18n IT/EN:**
   - Aggiunte `2` chiavi (`clock.dragPopoverTitle`, `clock.resetPopoverPosTitle`) in `it.ts` e `en.ts`
     (`1.674 -> 1.676` chiavi tipizzate allineate).

File inclusi (3 sorgenti TS/TSX + questa nota in patch-notes/ = 4 voci):
- [MOD] src/components/plugins/clock/ClockSettingsOverlay.tsx
- [MOD] src/i18n/messages/it.ts (1.676 chiavi, +2)
- [MOD] src/i18n/messages/en.ts (1.676 chiavi, +2)
- [NEW] patch-notes/README-LEMBO-1.03-CLOCK-POPOVER-DRAG.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build

Metriche attese:
- Moduli widget nella barra: 18 built-in (`support` off per default) + pannelli custom opzionali
- Comandi Rust univoci: 207 (invariati)
- Test Rust --lib: 224 (invariati)
- Test frontend: 176 (invariati)
- Chiavi i18n IT/EN: 1.676 (1.674 + 2)
