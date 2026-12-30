Patch Lembo 0.83 — Tooltip puliti pillole/barra, marquee Media/Radio e tooltip Download "di <totale>"
========================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)

Base richiesta: lembo-patch-0.82-pills-progress-and-battery.zip gia' applicata.
(Nessun file Rust modificato; `lib.rs` / `get_energy_saver_threshold` restano invariati per il
gradiente verde->rosso della pillola Batteria.)

Modifiche incluse:
1. Pillola Media / Web Radio (`UltraMediaPill` in `UltraCompactPills.tsx`):
   - Tooltip ripuliti: rimossi ` · In diretta · Clicca per aprire Media Player` e
     ` · Clicca per aprire Media Player` (e gli equivalenti EN).
   - Nuovo componente interno `PillMarqueeText`: se il nome della traccia locale, della Web Radio
     o del brano SMTC supera lo spazio della pillola, scorre orizzontalmente ad intervalli
     (pausa iniziale 2,4 s -> scorrimento lineare -> pausa finale 1,6 s -> rientro rapido a 0),
     con sfumatura leggera sul bordo destro e supporto a `animationsEnabled` / `prefers-reduced-motion`.
   - Timing estratto in `pillVisualsCore.ts` (`computeMarqueeTiming`, +1 test FE).

2. Pillola Meteo (`UltraWeatherPill`):
   - Rimosso ` · Clicca per aprire Meteo` (EN: ` · Click to open Weather`).

3. Icone di espansione e riduzione barra:
   - Modalita' Ultra-compatta (`island.ultra.activeTitle` + `title`/`aria-label` espliciti sullo
     slot `expand` in `UltraCompactPill.tsx`): `Espandi barra` (EN: `Expand bar`).
   - Modalita' barra standard (`bar.ultraCompact`, usato in `LemboActiveWorkspace.tsx`):
     `Riduci barra` (EN: `Collapse bar`).

4. Pillola Batteria (`UltraBatteryPill`):
   - Rimossi dal tooltip ` · Clicca per aprire Batteria` e ` · Risparmio energetico: ...`
     (rimosse anche le 2 chiavi obsolete `pills.battery.thresholdNever` e `thresholdSuffix`).
   - Il riempimento orizzontale verde -> rosso basato sulla soglia Windows resta attivo.

5. Pillola Download (`UltraDownloadsPill` + `downloadsCore.ts`):
   - `buildDownloadPillTooltipDetail(summary, ofLabel)` mostra ora `<scaricati> di <totale>`
     (EN: `<downloaded> of <total>`) subito prima della velocita' quando la dimensione totale e'
     nota (es. `43% · 1.2 GB di 2.8 GB · 12.4 MB/s`); se il totale non e' noto resta `<scaricati> · <velocita'>`.
   - Nuova chiave `downloads.ofWord` (`di` / `of`).

File inclusi (8 + questa nota = 9 voci):
- [MOD] src/utils/pillVisualsCore.ts + [MOD] tests/pillVisualsCore.test.mjs (+1 test FE)
- [MOD] src/utils/downloadsCore.ts + [MOD] tests/downloadsCore.test.mjs (formato `di` / `of`)
- [MOD] src/components/island/UltraCompactPills.tsx (`PillMarqueeText`, Batteria, Download)
- [MOD] src/components/island/UltraCompactPill.tsx (`title`/`aria-label` sullo slot `expand`)
- [MOD] src/i18n/messages/it.ts & en.ts (6 chiavi aggiornate, 2 rimosse, +1 `downloads.ofWord` -> 1.472)

Metriche attese dopo l'estrazione:
- Comandi Rust univoci: 191 (invariati)
- Test Rust --lib: 211 (invariati)
- Test frontend: 158 (157 + 1)
- Chiavi i18n IT/EN: 1.472 (1.473 - 2 + 1)

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build

Collaudo rapido consigliato:
  1. Ultra-compatta con traccia/Web Radio dal titolo lungo: verifica lo scorrimento a intervalli
     con pausa iniziale/finale e il tooltip pulito (senza `In diretta` ne' `Clicca per aprire...`).
  2. Verifica tooltip Meteo (solo `Città: Condizione`), Batteria (solo `Batteria X%` / `(In carica)`),
     icona espandi in Ultra-compatta (`Espandi barra`) e icona riduci in barra standard (`Riduci barra`).
  3. Con download attivo Chromium (opzione percentuale reale ON e server con `Content-Length`):
     verifica tooltip `<scaricati> di <totale> · <velocità>`.
