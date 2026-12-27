Patch v218 (r3) — Layout verticale Player Media + spaziatura simmetrica + rimozione badge menu
===================================================================================
Applicabile sopra C:\Dev\win-dynamic-island (con v218-queue-polish e v218-release-0.77.3.0).
Estrai in C:\Dev (sovrascrive i 5 file dentro C:\Dev\win-dynamic-island\src\components\).

Modifiche incluse (5 file):
1. src/components/plugins/media/MediaPlayerColumn.tsx
   - Layout verticale a tutta altezza (copre l'intero h-64 = 256px):
     * copertina / StationIcon / segnaposto centrati in alto (100x100px, rounded-2xl)
     * eventuali badge di stato radio (In pausa / Connessione... / GR / News) in overlay
       negli angoli superiori liberi ai lati della copertina (zero spostamenti verticali)
     * titolo e sottotitolo a tutta larghezza allineati a sinistra sotto la copertina
     * barra di avanzamento WavyProgressBar e tempi a tutta larghezza
     * 6 pulsanti di trasporto (Shuffle, Prev, Play/Pause, Next, Stop, Repeat) distribuiti
       uniformemente (justify-between + gap-1; 28/34/42/34/28/28px = 194px su 220px utili)
   - Padding: py-2.5 pl-2.5 pr-1.5 (10px esterni, 8px fino al pulsante della colonna centrale).
2. src/components/plugins/MediaWidget.tsx
   - Griglia principale: gap-0 con colonne [minmax(236px,0.78fr)_auto_minmax(0,1.22fr)]
     (Player 236px, colonna centrale 32px, colonna destra 324px — +12px per coda/radio).
   - Wrapper colonna destra per Coda / Web Radio: py-1.5 pl-0.5 pr-1.
3. src/components/plugins/media/LocalQueueColumn.tsx
   - Lista scrollabile: py-1 pl-1 pr-1.5 -> distanza dalla colonna centrale 8px esatti
     (2px rail + 2px wrapper + 4px lista), margine esterno destro 10px, anello selezione
     wdi-accent-ring intatto senza tagli.
   - Allineati anche stato vuoto, avviso drag-over e banner errori (mx-1).
4. src/components/plugins/media/WebRadioColumn.tsx
   - Griglia 4 colonne: py-1 pl-1 pr-1.5 -> stessa distanza di 8px dalla colonna centrale
     e 10px esterni; allineati anche stato vuoto e banner errori.
5. src/components/plugins/media/KaraokeStageColumn.tsx
   - Quando transparentSurface e' attivo (pannello Media): py-2.5 pl-1.5 pr-2.5
     -> stessa distanza di 8px dalla colonna centrale anche sulla vista Karaoke.

Zero modifiche Rust, zero nuove dipendenze, conteggi test invariati (129 FE / 158 Rust).

Verifica consigliata in C:\Dev\win-dynamic-island:
  npm run typecheck
  npm test
  npm run build

Fix r3:
- src/components/plugins/MediaWidget.tsx: rimosso completamente il pallino badge colorato
  (verde/rosso/azzurro in base ad activeSource) nell'angolo superiore destro della prima icona
  in alto nella colonna centrale (menu rapido aggiunta file/cartelle).
  (Gli altri 4 file sono identici a r2.)
