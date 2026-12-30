Patch Lembo 0.94 — Step 2: Drag & Drop libero tra Barra principale e Menu elenco ⋯
======================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo 0.86.0.0 + Batch A3–A6b + Patch 0.92 + Patch 0.93 gia' applicati.
(Zero modifiche lato Rust, Cargo.toml, Lembo.tsx, PomodoroWidget.tsx, ScreenshotWidget.tsx,
ColorPickerPanel.tsx, constants.ts o NotesWidget.tsx.)

Funzionalita' introdotte:
1. Modello persistente per modulo (`placement: "bar" | "menu"`):
   - `PluginConfig` esteso con `placement?: PluginPlacement` (`plugins.ts`).
   - `DEFAULT_PLUGINS` (19 moduli) inizializzato con `placement: "bar"` (`preferencesCore.ts`).
   - Nuovi helper puri esportati da `preferencesCore.ts` e `preferences.ts`:
     `normalizePluginPlacement`, `getPluginPlacement`, `hasExplicitPluginPlacements`,
     `partitionPluginsByPlacement`, `applyQuickMaxVisibleLimit`, `movePluginToPlacement`,
     `insertPluginInZoneAtIndex`.
   - Migrazione automatica one-shot dal vecchio limite `maxVisibleBarIcons`: al primo avvio
     senza `placement` salvati in `wdi_plugins_config_v1`, i moduli oltre `maxVisibleBarIcons`
     vengono spostati automaticamente in `"menu"`; al primo salvataggio esplicito comanda il
     posizionamento scelto dall'utente. I backup JSON continuano a funzionare senza modifiche.

2. Drag & Drop diretto sulla notch (`useBarDragReorder.ts`, `IslandOverflowDrawer.tsx`, `LemboActiveWorkspace.tsx`):
   - Basato interamente su **Pointer Events** (nessun HTML5 Drag & Drop: zero conflitti con
     il drag-and-drop nativo OLE file di WebView2/Tauri).
   - Trascinamento **Barra -> Menu elenco ⋯**: trascina un'icona della barra sul pulsante `⋯`
     (che appare automaticamente durante il drag anche se il menu e' vuoto) e rilascia per
     parcheggiarla nell'elenco. Tenendola sopra `⋯` per 360 ms il cassetto si apre da solo per
     scegliere lo slot esatto dentro la griglia.
   - Trascinamento **Menu elenco ⋯ -> Barra**: apri `⋯` e trascina un riquadro verso l'alto
     sulla barra superiore; un indicatore verticale accento mostra il punto esatto di inserimento.
   - Riordino interno supportato sia sulla barra sia nella griglia `⋯`.
   - Etichetta fantasma fluttuante (`fixed`, fuori da `overflow-hidden`) durante gli spostamenti
     tra le due zone.

3. Organizzatore a doppia lista in **Impostazioni -> Barra & Monitor** (`BarSettingsSection.tsx`, `context.ts`, `SettingsWindow.tsx`):
   - Due colonne affiancate (`Barra principale` <-> `Menu elenco ⋯`, impilate su finestra stretta)
     con drag & drop via Pointer Events, linea di inserimento live, etichetta `off` sui moduli
     disattivati e pulsante rapido **1 clic** (`⋯ ->` / `<- ↑`) su ogni riga.
   - I pulsanti rapidi `Tutte | 6 | 7 | 8 | 10` applicano ora `applyQuickMaxVisibleLimit`
     ridistribuendo subito i moduli nelle due liste (e `Ripristina ordine` riporta ordine e
     `placement: "bar"` predefiniti preservando lo stato attivo/disattivo).

File inclusi (12 sorgenti TS/TSX/MJS + questa nota in patch-notes/ = 13 voci):
- [MOD] src/types/plugins.ts
- [MOD] src/utils/preferencesCore.ts
- [MOD] src/utils/preferences.ts
- [MOD] tests/preferences.test.mjs (+1 test su placement/migrazione/drag helpers)
- [MOD] src/hooks/useBarDragReorder.ts
- [MOD] src/components/island/IslandOverflowDrawer.tsx
- [MOD] src/components/island/LemboActiveWorkspace.tsx
- [MOD] src/components/settings/context.ts
- [MOD] src/components/SettingsWindow.tsx
- [MOD] src/components/settings/BarSettingsSection.tsx
- [MOD] src/i18n/messages/it.ts (1.556 chiavi, +10)
- [MOD] src/i18n/messages/en.ts (1.556 chiavi, +10)
- [NEW] patch-notes/README-LEMBO-0.94-BAR-MENU-DRAG-DROP.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib

Metriche attese:
- Moduli widget: 19 (`support` off per default)
- Comandi Rust univoci: 206 (invariati)
- Test Rust --lib: 223 (invariati)
- Test frontend: 169 (168 + 1)
- Chiavi i18n IT/EN: 1.556 (1.546 + 10)
