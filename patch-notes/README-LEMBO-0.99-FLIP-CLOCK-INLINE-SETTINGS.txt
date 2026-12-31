Patch Lembo 0.99 — Flip Clock 3D compatto (1x1 · 2x1 · 2x2) + Impostazioni inline (⚙)
===========================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 0.98 (`lembo-patch-0.98-focus-modular-2x2-pilot.zip`).
Zero modifiche lato Rust, `Cargo.toml`, `tsconfig.test.json`, `index.css`, `panelLayoutCore.ts`, `LemboActiveWorkspace.tsx`.

Novita' principali (`src/components/plugins/ClockModuleCard.tsx`):
1. Meccanismo **Flip Clock 3D** reale a 4 layer CSS `rotateX` (zero dipendenze esterne, zero `rAF` continui):
   - **`1x1` (`140x88 px`):** tile compatte `HH : MM` (aggiornamento allineato al minuto -> minimo consumo CPU),
     data compatta in basso (`GIO 31 DIC`), indicatore fuso e icona ingranaggio (`⚙`).
   - **`2x1` (`286x88 px`):** tile `HH : MM : SS` con secondi accentati, data estesa, fuso cliccabile,
     barra progresso giornata e icona `⚙`.
   - **`2x2` (`286x182 px`):** `HH : MM : SS` principali + **data completa in Flip Tiles**
     (`GIO` · `31` · `DIC` · `2026`), settimana ISO, `2` fusi mondiali rapidi e barra progresso giornata.
   - Rispetta `prefers-reduced-motion: reduce`; CSS `@keyframes` iniettato in modo idempotente
     (`#wdi-flip-clock-styles`) senza sovrascrivere `src/index.css`.

2. Tile compatte aderenti alle cifre (densita' predefinita **`Compatto`**):
   - Padding orizzontale ridotto (`5-6 px`) e bordo sottile (`1 px`) per evitare blocchi larghi attorno
     ai numeri; presenti anche **`Ultra`** (`0 px` bordo, ultra-compatto) e **`Classico`**.

3. Pannello impostazioni inline richiamabile dall'ingranaggio **`⚙`** direttamente sul widget:
   - `1x1`: overlay compatto a **3 mini-tab** (`Fuso` · `Stile` · `Altro`).
   - `2x1`: overlay compatto a **3 righe** (tutto accessibile senza scroll).
   - `2x2`: overlay completo sul card.
   - Opzioni salvate per singola istanza (`wdi_clock_prefs_<instanceKey>_v1`, con lettura fallback del
     vecchio `wdi_clock_tz_<instanceKey>_v1`): **Fuso orario** (`LOC/ROM/LON/NYC/TYO`), **Stile tile**
     (`OLED / Grafite / Vetro`), **Densita'** (`Ultra / Compatto / Classico`), **Accento**
     (`Tema barra`, `Sky`, `Amber`, `Emerald`, `Indigo`, `Rose`, `Grafite`), **24h/12h**, **Taglio/Cerniera**
     centrale e **Click meccanico** (Web Audio API, spento di default per evitare ticchettii continui).
   - `Esc` (in capture phase) chiude prima il pannello dell'orologio senza uscire dal pannello Focus;
     passando in modalita' *Modifica* (`FocusWidget.tsx`), l'eventuale pannello inline aperto si chiude.

4. `src/components/plugins/FocusWidget.tsx`:
   - Rimosso il padding esterno della card ospite solo per `clock` (`p-0`), cosi' l'overlay `⚙`
     copre perfettamente l'intero bordo arrotondato da `16 px` senza doppio padding.
   - Passato `editMode` a `ClockModuleCard`.

File inclusi (4 sorgenti TS/TSX + questa nota in patch-notes/ = 5 voci):
- [MOD] src/components/plugins/ClockModuleCard.tsx
- [MOD] src/components/plugins/FocusWidget.tsx
- [MOD] src/i18n/messages/it.ts (+28 chiavi -> 1621)
- [MOD] src/i18n/messages/en.ts (+28 chiavi -> 1621)
- [NEW] patch-notes/README-LEMBO-0.99-FLIP-CLOCK-INLINE-SETTINGS.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build

Metriche attese:
- Moduli widget nella barra: 18 (`support` off per default)
- Comandi Rust univoci: 206 (invariati)
- Test Rust --lib: 223 (invariati)
- Test frontend: 174 (invariati)
- Chiavi i18n IT/EN: 1621 (1.593 + 28)
