Patch Lembo 0.97 — Step 1 Architettura Modulare 2x2: Motore puro `panelLayoutCore.ts` + Test
================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 0.96 + `lembo-fix-0.96-residui-094.zip` (build verde).
Impatto visivo / runtime: ZERO (modulo puro + test unitari preparatori per lo Step 2 pilota su Focus).

Cosa aggiunge questa patch:
1. `src/utils/panelLayoutCore.ts` (zero import esterni, pronto per CommonJS `tsconfig.test.json`):
   - Costanti geometriche condivise per la sotto-griglia **2x2** dentro il canvas Win32 `960x560`:
     celle `140x88 px`, gap default `6 px` (range `4-14 px`), placeholder `286x182 px`
     (`1` placeholder = `314 px`, `2` = `606 px`, `3` = `898 px <= 920 px`).
   - Tipi completi: `ModuleShape` (`"1x1" | "2x1" | "1x2" | "2x2"`), `SlotCellIndex` (`0..3`),
     `WidthMode` (`"dynamic" | "fixed"`), `EmptyPolicy` (`"collapse" | "keep"`),
     `PlacedModule`, `PanelPlaceholder`, `PanelLayout`, `PanelLayoutsState`,
     `ModuleRegistryEntry` e `PanelGeometry`.
   - Registro predefinito `DEFAULT_MODULE_REGISTRY` (`9` moduli: `notes`, `pomodoro`, `clock`
     multi-istanza `1/2/4`, `weather`, `battery`, `sysmon`, `volume`, `quicktoggles`, `colorpicker`)
     e stato iniziale `createDefaultPanelLayoutsState()` (`Focus` con `Note 2x2` + `Pomodoro 2x2`,
     `Oggi` con `Orologio 1x1`, `Meteo 1x1`, `Batteria 1x1`).
   - Helper di posizionamento/collisione: `normalizeAnchorCell`, `getOccupiedCells`,
     `canPlaceShapeAt`, `findFirstFreeAnchor`, `findClosestValidAnchor`,
     `placeModuleInPlaceholder`, `resizeModuleWithRelocation` (backtracking dei vicini senza
     cancellazioni silenziose), `removeModuleFromPanel` (lascia intatto il placeholder vuoto) e
     `moveModuleAcrossPanels`.
   - Calcolo larghezza dinamica: `computePlaceholderWidthPx` e `computePanelGeometry`
     (in modalita' modifica i placeholder restano espansi a 2 colonne per mostrare gli slot calamita).
   - Ciclo di vita pannelli: `addPlaceholderToPanel` (max `3`), `removePlaceholderFromPanel`,
     `createCustomPanel` (max `6`), `deleteCustomPanel`, `renamePanel`.
   - Persistenza sicura `wdi_panel_layouts_v1`: `sanitizePanelLayoutsState`,
     `parsePanelLayoutsJson`, `serializePanelLayoutsState` (anti-corruzione, dedup singleton,
     check sovrapposizioni/forme/limiti).

2. `tests/panelLayoutCore.test.mjs`:
   - `6` test unitari completi su ancore 2x2, larghezza dinamica/fissa + collasso vuoti,
     posizionamento/calamita, resize con rilocazione vicini e blocco su collisione ortogonale/piena,
     spostamenti cross-pannello / pannelli custom e sanitizzazione JSON corrotto
     (`npm test`: `168 + 6 = 174` test FE attesi).

3. `tsconfig.test.json` (non sovrascritto nello zip per non perdere eventuali voci locali):
   - Aggiungi `"src/utils/panelLayoutCore.ts"` dentro `"include": [...]` con il comando PowerShell qui sotto.

File inclusi (2 sorgenti TS/MJS + questa nota in patch-notes/ = 3 voci):
- [NEW] src/utils/panelLayoutCore.ts
- [NEW] tests/panelLayoutCore.test.mjs
- [NEW] patch-notes/README-LEMBO-0.97-PANEL-LAYOUT-CORE.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  $cfg = Get-Content tsconfig.test.json -Raw | ConvertFrom-Json
  if ($cfg.include -notcontains "src/utils/panelLayoutCore.ts") {
    $cfg.include += "src/utils/panelLayoutCore.ts"
    $cfg | ConvertTo-Json -Depth 10 | Set-Content tsconfig.test.json -Encoding UTF8
  }
  npm run typecheck
  npm test
  npm run build

Metriche attese:
- Moduli widget nella barra: 18 (invariati finche' non attiviamo lo Step 2 pilota)
- Comandi Rust univoci: 206 (invariati)
- Test Rust --lib: 223 (invariati)
- Test frontend: 174 (168 + 6)
- Chiavi i18n IT/EN: 1.545 (invariate)
