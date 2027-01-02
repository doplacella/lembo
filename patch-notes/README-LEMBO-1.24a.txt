Lembo — Patch 1.24a (Pass 1A: Cleanup + Code-Splitting ModularPanelGrid & Utility Cards)
Data: 2 gennaio 2027
Base: lembo-fix-1.23-panel-grab-drag.zip + lembo-fix-1.23-panel-autosize.zip

Obiettivi (profilo 1D + 2C/2D + 3B + 4C):
- [MOD] src/components/island/LemboActiveWorkspace.tsx
  * Rimosso wrapper morto `scheduleCloseExpanded()` (sostituito col diretto `clearCloseTimer()`).
  * `closeTimerRef` e `contentMinWidth` MANTENUTI: verificati attivamente usati (120 ms drag-leave
    di DropShelf e autosize pannello 1.23).
  * Estratto import statico di `ModularPanelIcon` da `./modular/ModularPanelIcon` e trasformato
    `ModularPanelGrid` in `React.lazy` (`LazyModularPanelGrid` + `<Suspense>`).
    `ModularWidgetsBundle` rimane solo `import type` (zero impatto sul chunk iniziale `index.js`).
- [NEW] src/components/plugins/modular/ModularPanelIcon.tsx
  * Sola funzione `ModularPanelIcon` estratta invariata da `ModularPanelGrid.tsx` (154 L).
- [MOD] src/components/plugins/modular/ModularPanelGrid.tsx
  * Importa `ModularPanelIcon` da `./ModularPanelIcon` invece di definirlo inline.
  * I 5 lazy import delle card utility puntano ora ai file singoli in `./cards/*ModuleCard`.
- [NEW] src/components/plugins/modular/cards/WeatherModuleCard.tsx
- [NEW] src/components/plugins/modular/cards/BatteryModuleCard.tsx
- [NEW] src/components/plugins/modular/cards/SysMonModuleCard.tsx
- [NEW] src/components/plugins/modular/cards/VolumeModuleCard.tsx
- [NEW] src/components/plugins/modular/cards/QuickTogglesModuleCard.tsx
  * Split 1:1 di `ModularUtilityCards.tsx` (1.325 L) in 5 moduli indipendenti così ogni
    `React.lazy` carica solo la card realmente posizionata sulla griglia.

Pulizia file obsoleto dopo l'estrazione:
  git rm src/components/plugins/modular/ModularUtilityCards.tsx

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build

Controllo impatto bundle (confrontare con baseline 1.23: index-B0OjWt_P.js = 542.938 B):
  Get-ChildItem dist\assets -File | Sort-Object Length -Descending |
    Select-Object -First 15 |
    ForEach-Object { "{0,8:N0} B  {1}" -f $_.Length, $_.Name }

Nessuna modifica Rust, zero nuove dipendenze, zero chiavi i18n toccate (invariate a 1.869 IT/EN).
