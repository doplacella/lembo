Patch Lembo 1.01 — Flip Clock v3 minimal (senza badge LOC · ⚙ solo hover · vincoli 1x1/2x1/1x2/3x2)
========================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.00 (`lembo-patch-1.00-free-grid-step3.zip`).
Zero modifiche lato Rust, `Cargo.toml`, `package.json`, `tsconfig.test.json`, `panelLayoutCore.ts`.

Novita' principali:
1. Estetica minimal dark split-flap (`ClockModuleCard.tsx` + `clock/clockTypes.ts`):
   - **Rimosso il pulsante `LOC`** dal quadrante: il fuso orario si sceglie solo dal menu `⚙`.
   - **Icona ingranaggio `⚙` visibile solo in hover/focus** (`group-hover/clock:opacity-100`),
     cosi' le flip card occupano l'intero spazio del widget a riposo.
   - **Due card opache pulite senza due punti (`:`):** sfondo nero `#000000` e tile `#101010`
     (nel tema *Scuro* predefinito), data in alto a sinistra nelle Ore, giorno della settimana
     in alto a destra nei Minuti, secondi discreti in basso a destra nei Minuti (eccetto `3x2`).
   - Intagli cerniera laterali sui bordi del taglio orizzontale (stili *Standard* e *Professionale*).
   - `ResizeObserver` interno per scalare dinamicamente caratteri, spaziature e raggio angoli.
   - Animazione 3D CSS `rotateX` a 4 layer in 3 varianti (`Semplice` / `Standard` / `Professionale`),
     rispettando `prefers-reduced-motion: reduce`.
   - Sfondo card esterna reso trasparente per `clock` a riposo in `ModularPanelGrid.tsx`.

2. Vincoli di layout e secondi in `3x2` (`resolveClockLayoutRule` in `clock/clockTypes.ts`):
   - **`1x1` (`140x88 px`)**: solo **Orizzontale** (`HH | MM`).
   - **`2x1` (`286x88 px`)**: solo **Orizzontale** (`HH | MM`).
   - **`1x2` / `1x3` (`colSpan === 1`)**: solo **Verticale** (`HH` sopra `MM`).
   - **`3x2` / `4x2+` (`colSpan >= 3 && rowSpan >= 2`)**: solo **Orizzontale**, con i **secondi in una
     3a flip card leggermente piu' piccola** accanto ai minuti (scala `60% | 68% | 76%`, default `68%`).
   - **`2x2` (e altri formati sbloccati)**: **`Auto | Orizzontale | Verticale`** liberamente selezionabili.

3. Nuovo menu Impostazioni inline (`clock/ClockSettingsOverlay.tsx`):
   - Ispirato al mockup scuro (`#141416`, card raggruppate `#222224`, toggle pill iOS):
     *Selezione Tema* (`Scuro / Chiaro / Notte / Sabbia`), *Stile Flip* (`Semplice / Standard / Professionale`),
     *Fuso Orario* (`LOC / ROM / LON / NYC / TYO`), *Visualizzazione* (`Formato 24 ore`, `Mostra secondi`,
     `Mostra data e giorno`), *Stile Orologio* (`Layout` con blocco automatico, `Dimensione 50-100%`,
     `Raggio angoli 4-28px`, `Scala secondi` su `3x2`, `Click meccanico` Web Audio off di default).
   - **Nessun `createPortal` fuori dalla notch:** l'overlay viene montato dentro `ModularPanelGrid`
     (con altezza minima riservata e larghezza minima `326 px` in `LemboActiveWorkspace.tsx`) cosi'
     resta 100% dentro il rettangolo `hit_test.rs` di Win32 (zero click-through su Windows!).
   - Adattivo: **2 colonne** senza scroll su pannelli larghi (`>= 500 px`, es. *Focus*), **1 colonna**
     su pannelli stretti (`326 px`). `Esc` in capture phase chiude prima il menu dell'orologio.
   - Retrocompatibile con `wdi_clock_prefs_<instanceKey>_v1` (mantiene `tzId`, `use24h`, `soundEnabled`
     da `0.99` e migra `wdi_clock_tz_<instanceKey>_v1` da `0.98`).

File inclusi (8 sorgenti TS/TSX + questa nota in patch-notes/ = 9 voci):
- [NEW] src/components/plugins/clock/clockTypes.ts
- [NEW] src/components/plugins/clock/ClockSettingsOverlay.tsx
- [MOD] src/components/plugins/ClockModuleCard.tsx
- [MOD] src/components/plugins/modular/ModularPanelGrid.tsx
- [MOD] src/components/plugins/FocusWidget.tsx
- [MOD] src/components/island/LemboActiveWorkspace.tsx
- [MOD] src/i18n/messages/it.ts (1.674 chiavi, +26)
- [MOD] src/i18n/messages/en.ts (1.674 chiavi, +26)
- [NEW] patch-notes/README-LEMBO-1.01-FLIP-CLOCK-V3-MINIMAL.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build

Metriche attese:
- Moduli widget nella barra: 18 built-in (`support` off per default) + pannelli custom opzionali
- Comandi Rust univoci: 206 (invariati)
- Test Rust --lib: 223 (invariati)
- Test frontend: 176 (invariati)
- Chiavi i18n IT/EN: 1.674 (1.648 + 26)
