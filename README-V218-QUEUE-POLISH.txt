Patch v218 — Rifiniture Coda locale & colonna centrale Media (Lembo)
====================================================================
Applicabile sopra C:\Dev\win-dynamic-island (con v218-media-ui-topmost-r2).
Estrai in C:\Dev (sovrascrive i 5 file dentro C:\Dev\win-dynamic-island\).

Interventi inclusi (5 punti):
1. Padding anti-troncamento nella lista tracce (LocalQueueColumn.tsx)
   - Aggiunto `py-1 pl-1.5 pr-1.5` al contenitore `overflow-y-auto`: il bordo
     esterno `wdi-accent-ring` della traccia selezionata non viene piu' tagliato
     e resta distanziato di alcuni pixel dal bordo sinistro.
2. Drag-to-reorder funzionante tramite Pointer Events (LocalQueueColumn.tsx,
   useLocalMedia.ts, localMediaCore.ts)
   - La coda non aveva handler di riordino; usati Pointer Events (soglia 5px,
     sostituzione al midpoint verticale, auto-scroll ai bordi, click soppresso
     dopo il drag e aggiornamento ottimistico su rilascio via comando Rust
     esistente `reorder_local_media_playlist`) per evitare conflitti con
     `dragDropEnabled: true` di Tauri/WebView2.
   - Nuovo helper puro `computeDragReorderIds` + 1 test in tests/localMedia.test.mjs.
3. Icona cestino neutra (non rossa) per singola traccia (LocalQueueColumn.tsx)
   - Sostituito il pulsante "×" con icona cestino neutra (zinc) con
     `onPointerDown` bloccato per non interferire col drag.
4. Indicatore numero tracce spostato nella colonna centrale (MediaWidget.tsx)
   - Posizionato in basso, subito sopra l'icona cartella.
5. Icona cestino "Svuota la coda locale" spostata nella colonna centrale
   (MediaWidget.tsx)
   - Posizionata in basso, subito sopra l'indicatore numero tracce; rimossa
     l'intera barra superiore di LocalQueueColumn.tsx.

Zero modifiche Rust e zero nuove dipendenze.
Test frontend attesi: 129 (128 precedenti + 1 nuovo in tests/localMedia.test.mjs).
Test Rust attesi (--lib): 158 (invariato).

Verifica in C:\Dev\win-dynamic-island:
  npm run typecheck
  npm test
  npm run build
