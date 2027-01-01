Patch Lembo 1.10 — Griglia fino a 12 colonne + Fase 4A (Lazy UI 11/11 + bridge on-demand)
===========================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.09 r2 (`lembo-patch-1.09-square-grid-96px-r2.zip`).
Zero modifiche lato Rust (`lib.rs` e `hit_test.rs` invariati), `Cargo.toml`, `package.json`,
`tsconfig.test.json`, `Lembo.tsx`.

Novita' principali:
1. **Supporto fino a `12` colonne (`96x96 px`, `gap 6 px`):**
   - `MAX_GRID_COLS = 12` (con `maxColSpan: 12` su `notes`, `clock`, `quicktoggles`, `media`, `webradio`).
   - Aggiunto `SOFT_MAX_GRID_COLS = 8`: le unioni automatiche (`⤓ Focus`) riempiono prima entro
     `8C` (`838 px <= 960 px`) e usano `9C..12C` solo se serve davvero.
   - `CANVAS_MAX_WIDTH_PX = 960` e `DEFAULT_MAX_INNER_WIDTH_PX = 920` restano allineati alla finestra
     Win32 attuale: su `9C..12C` si attiva lo scorrimento orizzontale (`overflow-x-auto`) e il badge
     dimensioni in `Modifica` passa ad ambra con icona `⇄` (`innerWidthPx⇄×heightPx`).
     *(Con Fase 4B, portando `CANVAS_WIDTH_LOGICAL` a `1280.0` / `1360.0` in `lib.rs`, 11C/12C si
     apriranno senza scorrimento sui monitor Full HD / 1440p.)*

2. **Fase 4A — Lazy-loading completo di tutte le card e popover modulari (`ModularPanelGrid.tsx`):**
   - Convertite a **`React.lazy()` + `<Suspense>`** tutte e **11 le card** modulari e tutti gli
     **11 popover flottanti** (22 import lazy totali): i chunk dei widget non posizionati e dei
     popover mai aperti non vengono scaricati ne' parsati all'avvio.

3. **Fase 4A — Registro capability & bridge `sync_active_modules` (`panelLayoutCore.ts` + `useActiveModulesSync.ts`):**
   - Helper puri testati in `panelLayoutCore.ts` (zero import esterni -> eseguiti direttamente
     da `npm test` senza modificare `tsconfig.test.json`): `MODULAR_TO_CAPABILITY_IDS`,
     `BAR_PLUGIN_TO_CAPABILITY_IDS`, `ALL_RUNTIME_CAPABILITY_IDS` (29 chiavi canoniche),
     `computeActiveCapabilityIds`, `serializeActiveModulesKey`, `isCapabilityActive`.
   - Nuovo hook `src/hooks/useActiveModulesSync.ts`: calcola le capability realmente richieste
     (pannelli modulari + icone barra attive + pannello aperto + riproduzione audio live) e invoca
     `sync_active_modules` solo quando la lista cambia. Finche' Fase 4B non registra il comando in
     Rust, intercetta l'errore una sola volta e si silenzia (zero spam console).
   - Indicatore live nella tab **Sistema** di `BarSettingsPopover.tsx`:
     `Moduli attivi: X/29` + badge `Lazy 4A` / `Sync attivo`.

4. **Hook pronti per spegnimento on-demand (`useLocalMedia.ts`, `useWebRadio.ts`):**
   - Aggiunto prop opzionale `enabled?: boolean` (default `true`, 100% retrocompatibile con `Lembo.tsx`):
     quando `false`, `useLocalMedia` non alloca `<audio>`, non interroga playlist/stream e non
     aggancia listener; `useWebRadio` non legge cache icone/catalogo, non avvia il prefetch 4s e
     non aggancia listener.

5. **`tests/panelLayoutCore.test.mjs` & `i18n IT/EN`:**
   - Test aggiornati a `12C` (`clampedToMax: true` a `920 px`, `false` a `1320 px`) + nuovo 9° test
     sulle capability Fase 4A -> **`177` test frontend** attesi (`176 + 1`).
   - Aggiornato `modGrid.addCol` (`max 12`) e aggiunte `4` chiavi -> **`1.779` chiavi IT/EN**.

File inclusi (10 sorgenti TS/TSX/MJS + questa nota in patch-notes/ = 11 voci):
- [MOD] src/utils/panelLayoutCore.ts
- [MOD] tests/panelLayoutCore.test.mjs
- [NEW] src/hooks/useActiveModulesSync.ts
- [MOD] src/hooks/useLocalMedia.ts
- [MOD] src/hooks/useWebRadio.ts
- [MOD] src/components/plugins/modular/ModularPanelGrid.tsx
- [MOD] src/components/island/BarSettingsPopover.tsx
- [MOD] src/components/island/LemboActiveWorkspace.tsx
- [MOD] src/i18n/messages/it.ts (1.779 chiavi, +4)
- [MOD] src/i18n/messages/en.ts (1.779 chiavi, +4)
- [NEW] patch-notes/README-LEMBO-1.10-12COLS-PHASE4A-ONDEMAND.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build

Metriche attese:
- Griglia modulare: 96x96 px (gap 6 px, max 12C x 4R; 8C entro 960 px, 9..12C con scroll orizz. pre-4B)
- Lazy chunk modulari: 11/11 card + 11/11 popover
- Comandi Rust univoci: 207 (invariati fino a Fase 4B)
- Test Rust --lib: 224 (invariati fino a Fase 4B)
- Test frontend: 177 (176 + 1)
- Chiavi i18n IT/EN: 1.779 (1.775 + 4)
