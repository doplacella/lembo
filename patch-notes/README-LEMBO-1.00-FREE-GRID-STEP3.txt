Patch Lembo 1.00 — Step 3: Griglia Libera (senza limite 2x2) + 9 Moduli Live + Pannelli Custom (+)
====================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 0.99 (`lembo-patch-0.99-flip-clock-inline-settings.zip`, build verde).
Nota: la numerazione `1.00` identifica la patch incrementale; NON modifica `package.json`, `Cargo.toml`
ne' `AppxManifest.xml` (nessuna modifica lato Rust, zero nuove dipendenze npm/Cargo).

Novita' principali:
1. Rimozione completa del limite `2x2` (`src/utils/panelLayoutCore.ts`, `version: 2`):
   - I placeholder fissi `2x2` sono sostituiti da una **griglia libera unificata** `cols x rows`
     con coordinate `(col, row, colSpan, rowSpan)` libere dentro il canvas Win32 `960x560 px`:
     celle `140x88 px`, gap default `6 px` (`4-14 px`), fino a **`6` colonne (`898 px <= 920 px`)**
     e **`5` righe (`464 px`, totale `524 px <= 560 px`)**.
   - **Migrazione automatica `v1 -> v2`** in `sanitizePanelLayoutsState` / `parsePanelLayoutsJson`
     (stessa chiave `wdi_panel_layouts_v1`): eventuali layout `2x2` salvati con `0.98`/`0.99` vengono
     convertiti senza perdita di dati, preservando anche `instanceKey` dei Flip Clock (`wdi_clock_prefs_*`).
   - Ridimensionamento libero **`W- / W+` e `H- / H+`** entro i limiti di ciascun modulo (es.
     `Orologio 1-6 x 1-3`, `Note Rapide 1-6 x 2-5`, `Pomodoro 2-4 x 2-3`, `Color Picker 2-4 x 3-4`)
     con rilocazione automatica dei vicini via backtracking (`resizeModuleWithRelocation`) e
     controlli **`- C +` / `- R +`** sulla griglia.
   - `tests/panelLayoutCore.test.mjs`: `8` test unitari completi (`+2` rispetto a `0.97` -> `176` test FE attesi).

2. Tutti e `9` i moduli live integrati (`ModularUtilityCards.tsx`, `ModularPanelGrid.tsx`, `ClockModuleCard.tsx`):
   - **Note Rapide** (`NotesExpandedCard`, `compact` su 1 colonna)
   - **Timer Pomodoro** (`PomodoroExpandedCard`, Amber fisso `#f59e0b` / `#b45309`)
   - **Orologio Flip 3D** (`ClockModuleCard`, ora compatibile anche con `colSpan/rowSpan` liberi + ingranaggio inline)
   - **Meteo** (`WeatherModuleCard`, dati live `weather` + `WeatherConditionGraphic` + `Refresh` + fascia oraria `hourLabel` su `rowSpan >= 2`)
   - **Batteria** (`BatteryModuleCard`, stato carica/CA + autonomia + periferiche Bluetooth)
   - **CPU & RAM** (`SysMonModuleCard`, barre CPU/RAM + disco principale su `rowSpan >= 2`)
   - **Volume** (`VolumeModuleCard`, slider live orizzontale o verticale su `1x2+` + mute)
   - **Toggle Rapidi** (`QuickTogglesModuleCard`, Wi-Fi / Bluetooth / Aereo / Terminale)
   - **Color Picker Mini-Studio** (riusa direttamente `ColorPickerPanel.tsx` di `0.92`, default `2x3` = `286x276 px`)

3. Pannelli personalizzati (`+`) e trasferimento cross-pannello (`ModularPanelGrid.tsx`, `LemboActiveWorkspace.tsx`):
   - Toolbar di Modifica arricchita con **`+ Pannello`** (vuoto `2x2`, max `6` pannelli custom),
     preset **`+ Oggi`** (Orologio `2x1` + Meteo + Batteria + Toggle + CPU/RAM + Volume),
     rinomina inline, ciclo di `8` icone SVG ed eliminazione pannelli custom.
   - Icone dei pannelli custom visualizzate sulla barra accanto al separatore principale solo quando create.
   - **Trasferimento cross-pannello:** trascina qualsiasi card sopra l'icona di *Focus* o di un pannello custom
     nella barra (drop immediato o sosta `350 ms` *dwell-to-open*), oppure usa il menu rapido `▸` nella
     barra controlli inline della card.
   - `FocusWidget.tsx` semplificato a wrapper da `50 L` sopra `ModularPanelGrid.tsx`.
   - `useIslandMorphEngine` tratta i pannelli custom aperti come pannelli espansi (senza inviare side-effect a `useIslandActiveTelemetry`).

File inclusi (10 sorgenti TS/TSX/MJS + questa nota in patch-notes/ = 11 voci):
- [MOD] src/utils/panelLayoutCore.ts (v2 griglia libera + migrazione v1->v2)
- [MOD] tests/panelLayoutCore.test.mjs (8 test, +2)
- [MOD] src/hooks/usePanelLayoutState.ts
- [MOD] src/components/plugins/ClockModuleCard.tsx (supporto colSpan/rowSpan)
- [NEW] src/components/plugins/modular/ModularUtilityCards.tsx (5 moduli live)
- [NEW] src/components/plugins/modular/ModularPanelGrid.tsx (motore griglia libera + cross-pannello)
- [MOD] src/components/plugins/FocusWidget.tsx (wrapper 50 L)
- [MOD] src/components/island/LemboActiveWorkspace.tsx
- [MOD] src/i18n/messages/it.ts (1.648 chiavi, +27)
- [MOD] src/i18n/messages/en.ts (1.648 chiavi, +27)
- [NEW] patch-notes/README-LEMBO-1.00-FREE-GRID-STEP3.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib

Metriche attese:
- Moduli widget nella barra: 18 built-in (`support` off per default) + pannelli custom opzionali
- Comandi Rust univoci: 206 (invariati)
- Test Rust --lib: 223 (invariati)
- Test frontend: 176 (174 + 2)
- Chiavi i18n IT/EN: 1.648 (1.621 + 27)
