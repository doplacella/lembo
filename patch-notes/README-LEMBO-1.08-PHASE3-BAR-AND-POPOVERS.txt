Patch Lembo 1.08 — Fase 3: BarSettingsPopover + tutti gli 11 popover flottanti + Pomodoro 1x1
==================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.07 (`lembo-patch-1.07-media-webradio-modular.zip`).
Zero modifiche lato Rust (`hit_test.rs` e `lib.rs` invariati), `Cargo.toml`, `package.json`,
`tsconfig.test.json`, `Lembo.tsx`, `lemboTypes.ts`, `FloatingWidgetPopover.tsx`, `src/i18n/index.ts`.

Novita' principali:
1. **`BarSettingsPopover.tsx` (nuovo popover globale della barra su `FloatingWidgetPopover`):**
   - Trigger sull'icona `⚙` della barra (`data-bar-settings-trigger="true"`, `wdi_bar_popover_pos_v1`):
     clic sinistro apre/chiude il popover; **`Shift+clic`** apre la finestra Impostazioni legacy.
   - 3 tab compatte:
     - **Aspetto:** Tema (`Chiaro | Scuro | Segui`), **Lingua (`Auto | IT | EN`)** collegata a `useI18n()`,
       7 finiture barra, 6 colori accento, slider Trasparenza e toggle `Acrylic nativo`, `Effetti vetro`,
       `Animazioni` e `Rinforzo icone` (`APPEARANCE_PREFS_KEY`).
     - **Barra:** selettore Monitor (`set_target_monitor`), Zoom (`Auto` + preset via `set_bar_zoom`),
       `maxVisibleBarIcons` (`0 | 6 | 7 | 8 | 10`), `Nascondi a schermo intero`, `Auto-hide riunioni`,
       `Rotellina Ultra-compatta`.
     - **Sistema:** `Avvio automatico`, `Avvia in Ultra-compatta`, `Scorciatoie globali`,
       pulsanti rapidi `Riduci barra`, `Finestra impostazioni completa…` ed `Esci da Lembo`.

2. **Migrazione completa degli ultimi 7 moduli in griglia libera (11/11 moduli con popover `⚙` flottante!):**
   - Nuovi file `src/components/plugins/utility/utilityCardTypes.tsx` (chiavi/tipi/loader + `CardGearButton`
     riutilizzabile con `data-widget-settings-trigger="true"`) e `UtilitySettingsPopovers.tsx`.
   - **`BatteryModuleCard` + `BatterySettingsPopover`:** profilo energetico rapido, luminosita' monitor
     (se disponibile), soglia batteria bassa (`10 | 15 | 20 | 30%`), `autoSwitchProfiles`, toggle
     `Tempo residuo` / `Badge profilo` / `Periferiche BT` e `↻ Aggiorna BT`.
   - **`SysMonModuleCard` + `SysMonSettingsPopover`:** toggle `CPU` / `RAM` / `Disco` / `Processi principali`
     e soglia avviso (`70 | 80 | 85 | 90%`).
   - **`VolumeModuleCard` + `VolumeSettingsPopover`:** rotellina mouse sulla card usando `wheelStep`
     (`±2 / ±5 / ±10%`), mini-mixer app su `2x2+`, selettore dispositivo di uscita, toggle
     `Nome dispositivo` / `Mixer app` e Mute rapido.
   - **`QuickTogglesModuleCard` + `QuickTogglesSettingsPopover`:** tile dinamiche guidate da
     `quickActionsPrefs.enabledActions` (tutte le 10 `QuickActionTileId`), conferma a due clic su `Cestino`,
     toggle `Scorciatoia Terminale` e `Etichette compatte`, `Refresh`.
   - **`NotesExpandedCard` + `NotesSettingsPopover`:** modalita' predefinita `To-Do / Nota`, tag default,
     toggle `Mostra completati` / `Filtri tag` / `Orari`, svuota completati e form compattato per `1C x 2R`.
   - **`PomodoroExpandedCard` + `PomodoroSettingsPopover`:** nuova vista compatta **`1x1` (`120x120 px`)**,
     layout `2x2` rifinito per `246x246 px`, durate Focus / Pausa breve / Pausa lunga, toggle audio fine ciclo,
     click ghiera, `Pausa occhi (20-20-20)`, preset `5·10·25` e barra progresso `1x1`.
   - **`ColorPickerPanel` + `ColorPickerSettingsPopover`:** 100% retrocompatibile con `ScreenshotWidget.tsx`
     (tutte le nuove prop opzionali), formato copia default (`HEX | RGB | HSL`), toggle `Contrasto WCAG` e
     `Recenti`, e svuotamento cronologia.

3. **Coordinamento a slot singolo (`SharedPopoverHitBox`):**
   - `forceClosePopoverSeq` su `ModularPanelGrid.tsx` e `FocusWidget.tsx`: aprire `BarSettingsPopover`
     chiude automaticamente eventuali popover di widget e viceversa.
   - `widgetSettingsOpenRef || barSettingsOpenRef` impedisce la chiusura automatica della notch mentre
     qualsiasi popover e' aperto.
   - `cardPadding = "p-0"` uniforme su tutti gli 11 moduli (ciascuno gestisce il proprio padding interno).

4. **`panelLayoutCore.ts` & `tests/panelLayoutCore.test.mjs`:**
   - Abilitato `pomodoro` a `minColSpan: 1, minRowSpan: 1` (ora supportato dalla nuova vista `1x1`).
   - Test aggiornato (`8` test in `panelLayoutCore.test.mjs`, `176` test FE invariati).

5. **`i18n IT/EN`:**
   - Aggiunte `53` chiavi `barPopover.*` e `*Popover.*` -> **`1775`** chiavi IT/EN.

File inclusi (14 sorgenti TS/TSX/MJS + questa nota in patch-notes/ = 15 voci):
- [MOD] src/utils/panelLayoutCore.ts
- [MOD] tests/panelLayoutCore.test.mjs
- [NEW] src/components/island/BarSettingsPopover.tsx
- [NEW] src/components/plugins/utility/utilityCardTypes.tsx
- [NEW] src/components/plugins/utility/UtilitySettingsPopovers.tsx
- [MOD] src/components/plugins/modular/ModularUtilityCards.tsx
- [MOD] src/components/plugins/NotesWidget.tsx
- [MOD] src/components/plugins/PomodoroWidget.tsx
- [MOD] src/components/plugins/ColorPickerPanel.tsx
- [MOD] src/components/plugins/modular/ModularPanelGrid.tsx
- [MOD] src/components/plugins/FocusWidget.tsx
- [MOD] src/components/island/LemboActiveWorkspace.tsx
- [MOD] src/i18n/messages/it.ts (1775 chiavi)
- [MOD] src/i18n/messages/en.ts (1775 chiavi)
- [NEW] patch-notes/README-LEMBO-1.08-PHASE3-BAR-AND-POPOVERS.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build

Metriche attese:
- Moduli nella griglia libera con popover flottante: 11/11 (`singleton: true`)
- Comandi Rust univoci: 207 (invariati)
- Test Rust --lib: 224 (invariati)
- Test frontend: 176 (invariati)
- Chiavi i18n IT/EN: 1775 (1.722 + 53)
