Patch Lembo 1.07 — Fase 2: Moduli indipendenti Media Player e Web Radio (3 layout + Popover flottanti)
========================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.06 (`lembo-patch-1.06-clean-panels-dock-move.zip`).
Zero modifiche lato Rust (`hit_test.rs` e `lib.rs` invariati), `useWebRadio.ts`, `useLocalMedia.ts`,
`MediaWidget.tsx`, `useIslandActiveTelemetry.ts`, `FloatingWidgetPopover.tsx`, `Cargo.toml`, `package.json`.

Novita' principali:
1. Due nuovi moduli indipendenti `singleton: true` in `DEFAULT_MODULE_REGISTRY` (`panelLayoutCore.ts`):
   - **`media`** (*Media Player*, `1-7 x 1-4`, default `2x1`, `246x120 px`).
   - **`webradio`** (*Web Radio*, `1-7 x 1-4`, default `2x1`, `246x120 px`).
   - Totale moduli nel cassetto: **11** (tutti trascinabili, affiancabili es. *Meteo 1x1 + Media 2C x 1R + Web Radio 2C x 1R*,
     spostabili tra pannelli con `Su: <pannello> ↙` e unibili con `⤓ Focus`).

2. **`MediaModuleCard` + `MediaSettingsPopover`** (`src/components/plugins/media/`):
   - **`1x1` (`120x120 px`):** copertina full-bleed con scrim, badge sorgente (`LOC`/`SYS`),
     Play/Pause centrale (fisso in pausa, hover in riproduzione), titolo/artista, barra progresso sul bordo
     e icona **`⚙` hover-only**.
   - **`2C+ x 1R` (`246x120+`) / `1C x 2R+` (`120x246+`):** layout orizzontale e verticale compatti con
     copertina cliccabile, sorgente, barra seek interattiva con tempi e controlli Prev/Play-Pause/Next
     (piu' anteprima coda locale su `1C x 3R+`).
   - **`2x2+` (`246x246` / `372x246` / `498x246`):** console completa con tinta adattiva dalla copertina
     (`useCoverAccent` + `useIsDarkSurface`), controlli completi (`Shuffle / Prev / Play-Pause / Next / Repeat o Stop`)
     e pannello secondario **Testo sincronizzato** oppure **Coda locale** (2 colonne su `3C x 2R+`).
   - **Popover flottante `⚙`** (`wdi_media_popover_pos_v1`, prefs card in `wdi_media_card_prefs_v1`):
     sorgente (`Auto | SMTC | Locale`), azioni file locali (`Apri file…`, `Apri cartella…`, `Svuota coda`),
     toggle sfondo copertina e `Filamento bordo`, vista extra (`Auto | Testo | Coda`), controlli Karaoke
     (`Fill/Glow`, `S/M/L`, offset `±0.25s`) e link `Altro…` alle impostazioni complete.

3. **`WebRadioModuleCard` + `WebRadioSettingsPopover`** (`src/components/plugins/radio/`):
   - **`1x1` (`120x120 px`):** logo/monogramma stazione con tinta `accentHex`, pallino `LIVE`,
     Play/Pause in overlay, nome stazione + brano in onda e icona **`⚙` hover-only**.
   - **`2C+ x 1R` (`246x120+`) / `1C x 2R+` (`120x246+`):** barra orizzontale o card verticale con
     stato `In diretta`/`Buffer…`/`In pausa`, titolo/artista `nowPlaying`, seek se `isFiniteActive`,
     controlli Prev/Play-Pause/Next/Stop (e stazioni rapide su `1C x 2R+`).
   - **`2x2+` (`246x246` / `372x246` / `498x246`):** console con header stazione, controlli completi
     (`Shuffle / Prev / Play-Pause / Next / Stop`), riga testo live opzionale (`3C x 2R+`) e **griglia stazioni
     preferite** (`2/3/4` colonne) cliccabili al volo.
   - **Popover flottante `⚙`** (`wdi_webradio_popover_pos_v1`, prefs card in `wdi_webradio_card_prefs_v1`):
     ricerca catalogo **Radio-Browser** con aggiunta `+` al volo, aggiornamento flussi e sync icone **TVITALIA**,
     toggle `Tinta stazione` / `Griglia stazioni` / `Testo live`, elenco rapido stazioni (sintonizza o abilita/disabilita)
     e link `Altro…` alle impostazioni Radio.

4. **Sincronizzazione tick e metadati in `LemboActiveWorkspace.tsx`:**
   - `useSmtcMedia`, `webRadio.setMetadataPanelActive`, `webRadio.autoSyncIconsIfNeeded` e `localMedia.setTickActive`
     rimangono attivi anche quando i widget `media` o `webradio` sono aperti dentro `Focus` o un pannello custom
     (nessuna modifica a `useIslandActiveTelemetry.ts`, zero race condition tramite wrapper ref-safe).
   - Il vecchio pannello `MediaWidget.tsx` sulla barra resta pienamente funzionante durante la transizione.

5. `tests/panelLayoutCore.test.mjs` & `i18n IT/EN`:
   - Aggiunte verifiche singleton/span per `media` e `webradio` (numero test invariato: `8` / `176` FE).
   - Aggiunte `29` chiavi `mediaCard.*` / `mediaPopover.*` / `radioCard.*` / `radioPopover.*` -> **`1.722`** chiavi IT/EN.

File inclusi (12 sorgenti TS/TSX/MJS + questa nota in patch-notes/ = 13 voci):
- [MOD] src/utils/panelLayoutCore.ts
- [MOD] tests/panelLayoutCore.test.mjs
- [NEW] src/components/plugins/media/mediaCardTypes.ts
- [NEW] src/components/plugins/media/MediaModuleCard.tsx
- [NEW] src/components/plugins/media/MediaSettingsPopover.tsx
- [NEW] src/components/plugins/radio/webRadioCardTypes.ts
- [NEW] src/components/plugins/radio/WebRadioModuleCard.tsx
- [NEW] src/components/plugins/radio/WebRadioSettingsPopover.tsx
- [MOD] src/components/plugins/modular/ModularPanelGrid.tsx
- [MOD] src/components/island/LemboActiveWorkspace.tsx
- [MOD] src/i18n/messages/it.ts (1.722 chiavi, +29)
- [MOD] src/i18n/messages/en.ts (1.722 chiavi, +29)
- [NEW] patch-notes/README-LEMBO-1.07-MEDIA-WEBRADIO-MODULAR.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build

Metriche attese:
- Moduli widget nella barra: 18 built-in (`support` off per default) + pannelli custom opzionali
- Moduli nella griglia libera: 11 singleton (`notes`, `pomodoro`, `clock`, `weather`, `battery`, `sysmon`, `volume`, `quicktoggles`, `colorpicker`, `media`, `webradio`)
- Comandi Rust univoci: 207 (invariati)
- Test Rust --lib: 224 (invariati)
- Test frontend: 176 (invariati)
- Chiavi i18n IT/EN: 1.722 (1.693 + 29)
