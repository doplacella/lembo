Patch Lembo 0.98 — Step 2 Architettura Modulare 2x2: Pilota su Focus + Orologio (1 / 2 / 4)
================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 0.97 (`lembo-patch-0.97-panel-layout-core.zip`, 174 test FE verdi).
Zero modifiche lato Rust, `Cargo.toml`, `tsconfig.test.json`, `IslandExpandedPanel.tsx`, `constants.ts`.

Funzionalita' introdotte:
1. Persistenza e suono calamita (`src/hooks/usePanelLayoutState.ts`, NEW):
   - Salvataggio sicuro in `localStorage` (`wdi_panel_layouts_v1`) tramite `panelLayoutCore.ts`.
   - `resetFocusPanelLayout()` ripristina solo il pannello `focus` preservando eventuali altri pannelli (`today`, ecc.).
   - Toggle audio calamita indipendente (`wdi_panel_snap_sound_v1`, Web Audio API, default ON).

2. Nuovo widget **Orologio** multi-taglia (`src/components/plugins/ClockModuleCard.tsx`, NEW):
   - Formati supportati: **`1x1`** (`140x88 px`: ora HH:MM, :SS, giorno/data, chip fuso),
     **`2x1`** (`286x88 px`: ora HH:MM:SS, data, fuso cliccabile, barra progresso giorno),
     **`2x2`** (`286x182 px`: orologio analogico SVG, digitale HH:MM:SS, data, settimana ISO e 2 fusi mondiali rapidi).
   - Multi-istanza (`singleton: false`): ogni orologio salva il proprio fuso orario in `localStorage`
     (`wdi_clock_tz_<instanceKey>_v1`); tick allineato al secondo e 0% CPU quando il pannello e' chiuso.

3. **Focus** modulare `2x2` pilota (`FocusWidget.tsx`, `NotesWidget.tsx`, `PomodoroWidget.tsx`, `LemboActiveWorkspace.tsx`):
   - Default invariato visivamente su 2 **Card Sottili (`16 px`)**: `Note 2x2` (`286x182`) | gap `6 px` | `Pomodoro 2x2` (`286x182`) = **`606 px`** totali (`1` slot = `168 px`, `1` blocco = `314 px`, `3` blocchi = `898 px <= 920 px`).
   - Pulsante discreto **Modifica** sul bordo superiore destro del pannello (il tasto destro sull'icona Focus continua ad avviare/mettere in pausa Pomodoro; `Esc` chiude la modalita' Modifica).
   - **Drag & Drop 100% Pointer Events** (zero HTML5 DnD -> zero conflitti OLE WebView2):
     celle `0..3` magnetiche con preview e angolari luminosi, ghost fluttuante con attrazione calamita,
     parcheggio nel cassetto inferiore lasciando il **placeholder vuoto**, resize inline (`1 / 2═ / 2║ / 4`)
     con rilocazione automatica dei vicini o blocco con shake se spazio insufficiente (zero cancellazioni).
   - Toolbar compatta in modalita' Modifica: `+ Slot` (max 3), `Dinamica | Fissa`, `Collassa | Mantieni`,
     slider `Gap` (`4-14 px`), suono calamita, larghezza a riposo live, `Ripristina`, `Fatto`.
   - Dock moduli pilota: `Note Rapide`, `Timer Pomodoro` (Amber fisso `#f59e0b` / `#b45309`), `Orologio`.
   - `NotesWidget.tsx`: nuova prop opzionale `compact` per adattare la colonna verticale `1x2` (`140x182`) e scroll interno `min-h-0 flex-1`.
   - `LemboActiveWorkspace.tsx`: larghezza dinamica di `Focus` calcolata da `computePanelGeometry` solo al commit (`pointerUp`/resize/toggle), proteggendo DWM Acrylic da ridimensionamenti continui; blocco chiusura hover/click esterno mentre si modifica il layout.

File inclusi (8 sorgenti TS/TSX + questa nota in patch-notes/ = 9 voci):
- [NEW] src/hooks/usePanelLayoutState.ts
- [NEW] src/components/plugins/ClockModuleCard.tsx
- [MOD] src/components/plugins/NotesWidget.tsx
- [MOD] src/components/plugins/PomodoroWidget.tsx
- [MOD] src/components/plugins/FocusWidget.tsx
- [MOD] src/components/island/LemboActiveWorkspace.tsx
- [MOD] src/i18n/messages/it.ts (+48 chiavi -> 1593)
- [MOD] src/i18n/messages/en.ts (+48 chiavi -> 1593)
- [NEW] patch-notes/README-LEMBO-0.98-FOCUS-MODULAR-2X2-PILOT.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib

Metriche attese:
- Moduli widget nella barra: 18 (`support` off per default)
- Comandi Rust univoci: 206 (invariati)
- Test Rust --lib: 223 (invariati)
- Test frontend: 174 (invariati)
- Chiavi i18n IT/EN: 1593 (1.545 + 48)
