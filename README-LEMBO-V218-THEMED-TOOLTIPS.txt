Lembo — Patch v218: Tooltip globali in stile notifica Volume (coerenti col tema)
================================================================================
Estrai in C:\Dev (mantiene il prefisso interno win-dynamic-island\ così i file
atterrano in C:\Dev\win-dynamic-island\ senza rinominare la cartella locale).

File inclusi (3):
- [NEW] src/components/ui/GlobalTooltip.tsx
    * Intercetta tutti gli attributi `title` dell'app (barra, pannelli, Ultra-compatta
      e Impostazioni) senza modificare i 38 file esistenti.
    * Sostituisce i tooltip nativi di Windows/WebView2 parcheggiando `title` in
      `data-wdi-tooltip` durante l'hover (anche sugli antenati annidati) e
      ripristinandolo all'uscita; aggiorna il testo live con MutationObserver se React
      cambia `title` mentre il cursore è sopra l'elemento.
    * Tema relativo alla superficie reale (.wdi-surface-dark / .wdi-surface-light /
      .wdi-surface-liquid) e al colore `--wdi-accent` calcolato sull'elemento (incluso
      l'accento dinamico della copertina in Media Player). In Impostazioni segue il
      tema della finestra Impostazioni + accento impostato.
    * Posizionamento smart dentro la viewport (sotto per default, flip sopra se manca
      spazio, clamp laterale, centrato sul cursore su elementi larghi > 180px).
    * Ritardo 300ms a freddo, 0ms passando tra tooltip ravvicinati entro 450ms;
      chiusura immediata su clic/drag, wheel, scroll, Esc, blur e cambio scheda.
- [MOD] src/index.css
    * Classi .wdi-tooltip-pill (--dark, --light, --liquid, --ready), .wdi-tooltip-dot
      e @keyframes wdi-tooltip-in (rispetta html.no-animations e prefers-reduced-motion).
    * Preserva tutti i divisori incisi (.wdi-etched-divider-*) e .wdi-karaoke-wave.
- [MOD] src/App.tsx
    * Monta <GlobalTooltip /> su entrambe le route ("main" e "settings").

Compatibile con il file lembo-tooltip-editor-v218.xlsx: qualsiasi modifica o rimozione
fatta in seguito sugli attributi `title=` si rifletterà automaticamente nei tooltip.

Verifica in C:\Dev\win-dynamic-island:
  npm run typecheck
  npm test
  npm run build
