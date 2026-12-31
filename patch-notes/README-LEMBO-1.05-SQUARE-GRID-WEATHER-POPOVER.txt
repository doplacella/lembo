Patch Lembo 1.05 — Griglia Quadrata 120x120 px (7x4) + Clock 1x1 calibrato + Meteo & Popover flottante
===========================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.04 (`lembo-patch-1.04-floating-widget-popover-core.zip`).
Zero modifiche lato Rust (`hit_test.rs` e `lib.rs` invariati), `Cargo.toml`, `package.json`,
`tsconfig.test.json`, `FocusWidget.tsx`, `FloatingWidgetPopover.tsx`.

Nota su `PomodoroWidget.tsx` e `NotesWidget.tsx`:
- Gli archivi pre-`0.99` non erano piu' presenti in sandbox al momento del packaging di `1.05`,
  quindi per evitare modifiche parziali o non verificate `PomodoroWidget.tsx` e `NotesWidget.tsx`
  NON sono stati toccati in questa patch e `pomodoro` resta temporaneamente a `minColSpan: 2,
  minRowSpan: 2` in `panelLayoutCore.ts` (cosi' il build resta 100% compatibile).
- L'adattamento compatto `pomodoro 1x1` e `notes 1C x 2R` verra' consegnato come `1.05b` appena
  fornisci i due file sorgenti (o nel prossimo giro di rifinitura su Pomodoro/Note).

Novita' principali incluse in `1.05`:
1. Griglia globale **quadrata `120x120 px`** (`gap 6 px`, `src/utils/panelLayoutCore.ts`):
   - `CELL_WIDTH_PX = 120`, `CELL_HEIGHT_PX = 120` per tutti i widget attuali e futuri:
     `1x1` = `120x120 px`, `2C x 1R` (orizz.) = `246x120 px`, `1C x 2R` (vert.) = `120x246 px`,
     `2x2` = `246x246 px`, `3x2` = `372x246 px`, `4x2` = `498x246 px`, `2x3` = `246x372 px`,
     `1C x 3R` = `120x372 px`.
   - Limiti aggiornati al canvas Win32 `960x560 px`: **`MAX_GRID_COLS = 7`** (`904 px <= 920 px`)
     e **`MAX_GRID_ROWS = 4`** (`498 px`, totale stimato `~558 px <= 560 px`).
   - Registro moduli: `notes` `1-7 x 2-4`, `pomodoro` `2-4 x 2-3` (in attesa di `1.05b`),
     `clock` `1-7 x 1-3` (`singleton: true`, fix `instanceKey` migrato preservato),
     `quicktoggles` `2-7 x 1-2`.
   - `tests/panelLayoutCore.test.mjs`: aggiornati gli assert alla griglia `120x120` / `7x4`
     (`Focus 4x2` = `526x246 px`, solo Pomodoro = `274 px`, `7x4` = `904x498 px`).

2. **ClockModuleCard `1x1` calibrato simmetricamente** (`120x120 px`):
   - Outer OLED trasparente/senza bordo sul tema `dark`, 2 flip card `54x81 px` centrate
     (`gap 3 px`, margini orizz. `4.5 px`, vert. `19.5 px`), cifre `36 px` a `sizePct = 88%`,
     `date_label` e `weekday_label` centrati in alto (`7.5 px`), `inline_sec` in basso a destra (`9 px`).

3. **WeatherModuleCard riprogettato (bounding box risolti)** + **`WeatherSettingsPopover`**:
   - Nuovi file `src/components/plugins/weather/weatherCardTypes.ts` e `WeatherSettingsPopover.tsx`
     costruito sopra `FloatingWidgetPopover` (`storageKey="wdi_weather_popover_pos_v1"`).
   - Impostazioni Meteo accessibili dall'ingranaggio **`⚙` hover-only** (accanto a **`↻` hover-only**):
     citta' attiva + form (`Salva` / `Auto (IP)`), fino a `3` citta' preferite rapide, unita' `°C / °F`,
     toggle `showMinMax` / `showHumidity` / `showWind`, set icone locale (`Barra` + 5 stili
     salvato in `wdi_weather_card_style_v1`), `Aggiorna ora` e link rapido alle Impostazioni.
   - Risolti automaticamente tutti i bounding box segnalati:
     - **`1x1` (`120x120`):** `city` centrata, griglia `46px` icona + temp (`22px`)/`apparent`,
       riga `condition` + `updated` in basso, **`↻` e `⚙` hover-only** (zero incrocio con `updated`).
     - **`2C x 1R` (`246x120`):** riga superiore 2 colonne (icona + citta'/temp/minmax sx | umidita'/condizione/vento dx)
       + fascia `hourly` (`4` ore) in basso senza incroci.
     - **`1C x 2R` / `1C x 3R` (`120x246` / `120x372`):** impilamento verticale pulito (+ 3 ore su `1C x 3R`).
     - **`2x2+` (`246x246` / `372x246` / `498x246`):** `city` (+ `updatedShort` con `group-hover/weather:pr-11`),
       riga hero icona+temp (`36px` su `2x2`, `40px` su `3x2+`)/perc, box metriche a 2 colonne
       (`minmax` sempre dentro il bordo destro!) e strip `hourly` (`4/5/6` ore con icona).

4. `ModularPanelGrid.tsx` e `LemboActiveWorkspace.tsx`:
   - Collegato `WeatherSettingsPopover` allo slot unico `FloatingWidgetPopover`.
   - Padding esterno `p-0` per `weather` (con bordo card preservato), scroll edit-mode a `360 px`
     e handler meteo in `modularWidgetsBundle` (`onUpdateWeatherPrefs`, `onSelectWeatherCity`,
     `onOpenWeatherSettings`).

5. `i18n IT/EN`:
   - Aggiornati tooltip `modGrid.addCol` (`max 7`) e `modGrid.addRow` (`max 4`).
   - Aggiunte `8` chiavi `weatherCard.*` / `weatherPopover.*` -> **`1.686`** chiavi IT/EN allineate.

File inclusi (10 sorgenti TS/TSX/MJS + questa nota in patch-notes/ = 11 voci):
- [MOD] src/utils/panelLayoutCore.ts
- [MOD] tests/panelLayoutCore.test.mjs
- [MOD] src/components/plugins/ClockModuleCard.tsx
- [NEW] src/components/plugins/weather/weatherCardTypes.ts
- [NEW] src/components/plugins/weather/WeatherSettingsPopover.tsx
- [MOD] src/components/plugins/modular/ModularUtilityCards.tsx
- [MOD] src/components/plugins/modular/ModularPanelGrid.tsx
- [MOD] src/components/island/LemboActiveWorkspace.tsx
- [MOD] src/i18n/messages/it.ts (1.686 chiavi, +8)
- [MOD] src/i18n/messages/en.ts (1.686 chiavi, +8)
- [NEW] patch-notes/README-LEMBO-1.05-SQUARE-GRID-WEATHER-POPOVER.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build

Metriche attese:
- Moduli widget nella barra: 18 built-in (`support` off per default) + pannelli custom opzionali
- Comandi Rust univoci: 207 (invariati)
- Test Rust --lib: 224 (invariati)
- Test frontend: 176 (invariati)
- Chiavi i18n IT/EN: 1.686 (1.678 + 8)
