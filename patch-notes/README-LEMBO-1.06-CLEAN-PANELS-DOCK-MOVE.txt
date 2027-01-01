Patch Lembo 1.06 — Fase 1: Contenitori neutri + Sposta qui dal cassetto + Sciogli/Unisci pannelli
====================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.05 + `lembo-fix-1.04-missing-files-for-1.05.zip` +
`lembo-fix-1.05-recover-orphan-panels.zip`.
Zero modifiche lato Rust (`hit_test.rs` e `lib.rs` invariati), `Cargo.toml`, `package.json`,
`tsconfig.test.json`, `LemboActiveWorkspace.tsx`, `ClockModuleCard.tsx`, `ModularUtilityCards.tsx`.

Novita' principali:
1. Rimozione completa del preset **`+ Oggi`**:
   - Eliminati `createPresetTodayPanel` da `src/utils/panelLayoutCore.ts`, il pulsante `+ Oggi`
     da `ModularPanelGrid.tsx` e le 2 chiavi obsolete (`modGrid.presetTodayBtn` /
     `modGrid.presetTodayTitle`) da `it.ts` e `en.ts`.
   - **`+ Pannello`** crea solo pannelli neutri vuoti `2x2` (massima liberta' di composizione).
   - Mantenuto il recupero automatico `custom = rawPanel.custom === true || panelId !== "focus"`
     cosi' eventuali pannelli legacy gia' salvati in `wdi_panel_layouts_v1` restano visibili sulla
     barra e possono essere subito uniti o sciolti.

2. Cassetto intelligente con **`Su: <pannello> ↙` ("Sposta qui")**:
   - Nuovo helper `getPlacedSingletonLocations()` in `panelLayoutCore.ts` (mappa singleton ->
     `panelId`, `panelTitle`, `moduleKey`, `colSpan`, `rowSpan`). `getPlacedSingletonIds()` resta
     esportato delegando al nuovo helper.
   - Nel cassetto di `Modifica`:
     - Widget non posizionato: chip normale trascinabile/cliccabile (`W×H`).
     - Widget gia' nel pannello corrente: chip disabilitato con badge **`Qui`**.
     - Widget gia' in un altro pannello: chip **cliccabile** con bordo tratteggiato accento e
       badge **`Su: <pannello> ↙`**: un clic lo sposta subito nel pannello corrente preservando
       `instanceKey` e preferenze tramite `pullModuleIntoPanel()` (se manca spazio per la taglia
       attuale fa fallback alla taglia base del widget; se la griglia e' piena segnala `+C / +R`
       senza cancellare nulla).

3. **Unisci e sciogli pannelli extra** (`mergeAndDeleteCustomPanel`):
   - Nei pannelli personalizzati (`panel.custom === true`) in modalita' `Modifica`:
     - Nuovo pulsante **`⤓ <pannello principale>`** (es. `⤓ Focus`, visibile quando il pannello
       contiene widget): trasferisce tutti i widget preservando `instanceKey` (espandendo la
       griglia di destinazione al minimo necessario entro `7x4`, con eventuale fallback alla taglia
       base o rientro pulito nel cassetto se anche `7x4` e' satura) ed elimina il pannello extra.
     - Pulsante **`×`** chiarito con tooltip distinti (*"Sciogli pannello (rimetti N widget nel
       cassetto)"* se pieno, *"Elimina pannello vuoto"* se vuoto).
   - Aggiornato anche il commento `1..7` / `1..4` nella toolbar di `ModularPanelGrid.tsx`.

4. `tests/panelLayoutCore.test.mjs`:
   - Aggiornato il test pannelli custom rimuovendo `createPresetTodayPanel` e coprendo
     `getPlacedSingletonLocations`, `pullModuleIntoPanel` (taglia esatta, fallback base,
     `no-space`) e `mergeAndDeleteCustomPanel` (`protected`, espansione minima entro `7x4`,
     parcheggio eccedenze a griglia piena). Numero test invariato: `8` (`176` test FE totali).

5. `i18n IT/EN`:
   - Rimosse `2` chiavi obsolete (`modGrid.presetToday*`), aggiunte `9` chiavi `modGrid.*` ->
     **`1.693`** chiavi IT/EN allineate (`1.686 - 2 + 9`).

File inclusi (5 sorgenti TS/TSX/MJS + questa nota in patch-notes/ = 6 voci):
- [MOD] src/utils/panelLayoutCore.ts
- [MOD] tests/panelLayoutCore.test.mjs
- [MOD] src/components/plugins/modular/ModularPanelGrid.tsx
- [MOD] src/i18n/messages/it.ts (1.693 chiavi)
- [MOD] src/i18n/messages/en.ts (1.693 chiavi)
- [NEW] patch-notes/README-LEMBO-1.06-CLEAN-PANELS-DOCK-MOVE.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build

Metriche attese:
- Moduli widget nella barra: 18 built-in (`support` off per default) + pannelli custom opzionali
- Comandi Rust univoci: 207 (invariati)
- Test Rust --lib: 224 (invariati)
- Test frontend: 176 (invariati)
- Chiavi i18n IT/EN: 1.693 (1.686 - 2 + 9)
