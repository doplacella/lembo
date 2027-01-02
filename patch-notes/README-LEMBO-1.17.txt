Patch Lembo 1.17 — Fase B: Resize con push direzionale, auto-grow/shrink e cambio pannello swipe/rotella
========================================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.16 (`lembo-patch-1.16.zip`).
Zero modifiche al backend Rust (`src-tauri/`): tutti i 211 comandi e i 229 test `--lib` restano invariati.

Novita' incluse:
1. **Motore griglia intelligente (`src/utils/panelLayoutCore.ts`):**
   - Nuova funzione esportata **`compactPanelTracks(panel, options?)`**: elimina colonne e righe
     completamente vuote spostando gli item a sinistra/in alto senza alterare `colSpan`, `rowSpan`
     ne' l'ordine relativo (es. `A(0,0,1x1), B(2,0,2x1)` in `4x2` -> `A(0,0,1x1), B(1,0,2x1)` in `3x1`).
   - **`resizeModuleWithRelocation(..., options?)`** potenziato (tutti attivi di default, configurabili):
     - **`directionalPush: true`**: espandendo un widget (es. `1x1 -> 2x1` o `1x1 -> 3x1`), i vicini
       in collisione vengono spinti in catena (domino wave) lungo il lato di espansione preservando
       l'ordine originale; su espansione diagonale (`1x1 -> 2x2`) i vicini a destra slittano a destra
       e quelli sotto slittano verso il basso.
     - **`autoGrow: true`**: se i widget spinti escono dalla griglia corrente, `panel.cols` e `panel.rows`
       crescono automaticamente fino a **`12x4`** (`MAX_GRID_COLS x MAX_GRID_ROWS`).
     - **`autoCompact: true`**: dopo riduzione o ridimensionamento, rimuove automaticamente eventuali
       colonne/righe rimaste vuote per mantenere sempre la cornice piu' compatta possibile.
     - `PanelMutationResult` espone `expandedCols`, `expandedRows`, `compactedCols`, `compactedRows`.
     - Fallback a backtracking (prima locale, poi su griglia minima espansa) se il push lineare
       sbatte sul limite `12x4`.

2. **UI ridimensionamento e auto-compattazione (`src/components/plugins/modular/ModularPanelGrid.tsx`):**
   - I pulsanti `- W + x - H +` calcolano `stepModuleSpan` rispetto a `MAX_GRID_COLS` / `MAX_GRID_ROWS`
     invece della sola taglia corrente del pannello, sbloccando l'auto-espansione con un clic su `+`.
   - Toast dedicati per espansione automatica, compattazione automatica e adattamento combinato.
   - Auto-compattazione delle tracce vuote anche quando un modulo viene parcheggiato (`×` o drop sul
     cassetto inferiore), mantenendo al massimo `2x2` su pannello vuoto per facilitare il ri-drop.
   - Aggiunto `data-no-panel-swipe="true"` alle barre comandi in modalita' Modifica.

3. **Cambio pannello con drag orizzontale e rotella orizzontale (`src/components/island/LemboActiveWorkspace.tsx`):**
   - Attaccato su `expandedClipRef` (funziona sia sui pannelli modulari Focus/custom sia su tutti i
     pannelli built-in della barra in ordine sinistro->destro).
   - **Drag orizzontale:** soglia `>= 56 px` e dominanza `|dx| > |dy| * 1.45`; trascinare a sinistra
     avanza al pannello successivo, a destra torna al precedente.
   - **Rotella orizzontale (`deltaX`, o `Shift + deltaY`):** listener nativo `{ passive: false }` con
     accumulo `48`, reset inattivita' `180 ms` e cooldown anti-rimbalzo `280 ms` (+ click tattile).
   - **Protezioni esplicite:** sospeso in `focusEditMode`, con popover impostazioni aperti, su
     `button`/`input`/`textarea`/`select`/`[role='slider']`, su contenitori `overflow-x` scrollabili
     che hanno ancora margine, e dentro aree **`data-no-panel-swipe="true"`**.

4. **Marcatori `data-no-panel-swipe="true"` sui controlli orizzontali interattivi:**
   - `LauncherModuleCard.tsx` (mazzo icone)
   - `PomodoroWidget.tsx` (righello minuti)
   - `ColorPickerPanel.tsx` (campo SV e slider Hue `2x1`/`2x2`)
   - `ModularUtilityCards.tsx` (3 slider Volume)
   - `MediaModuleCard.tsx` (4 barre seek)
   - `WebRadioModuleCard.tsx` (barra seek finita)

5. **Test unitari e traduzioni:**
   - `tests/panelLayoutCore.test.mjs`: aggiornati e ampliati i test su push direzionale, riduzione
     con auto-compattazione, auto-grow `2x2 -> 3x2`, flag `autoGrow: false`, espansione diagonale
     `1x1 -> 2x2` e `compactPanelTracks`.
   - `src/i18n/messages/it.ts` & `en.ts`: `+4` chiavi (`modGrid.autoExpandedToast`,
     `autoCompactedToast`, `autoAdjustedToast`, `maxGridReached`) -> **`1.832` chiavi** in parita' 1:1.

File inclusi (12 sorgenti TS/TSX/MJS + questa nota = 13 voci):
- [MOD] src/utils/panelLayoutCore.ts
- [MOD] tests/panelLayoutCore.test.mjs
- [MOD] src/components/plugins/modular/ModularPanelGrid.tsx
- [MOD] src/components/island/LemboActiveWorkspace.tsx
- [MOD] src/components/plugins/launcher/LauncherModuleCard.tsx
- [MOD] src/components/plugins/PomodoroWidget.tsx
- [MOD] src/components/plugins/ColorPickerPanel.tsx
- [MOD] src/components/plugins/modular/ModularUtilityCards.tsx
- [MOD] src/components/plugins/media/MediaModuleCard.tsx
- [MOD] src/components/plugins/radio/WebRadioModuleCard.tsx
- [MOD] src/i18n/messages/it.ts (1.832 chiavi)
- [MOD] src/i18n/messages/en.ts (1.832 chiavi)
- [NEW] patch-notes/README-LEMBO-1.17.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build

Metriche attese:
- Comandi Rust univoci: 211 (invariati)
- Test Rust --lib: 229 (invariati)
- Chiavi i18n IT/EN: 1.832 (1.828 + 4)
