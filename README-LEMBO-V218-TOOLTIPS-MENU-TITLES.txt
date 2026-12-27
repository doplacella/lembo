Lembo — Patch v218: Tooltip a tema Volume + 32 testi tooltip uniformati + Menu & Titoli
==========================================================================================
Estrai in C:\Dev (mantiene la cartella radice win-dynamic-island\ per sovrascrivere
direttamente C:\Dev\win-dynamic-island\).

Include anche i 3 file di lembo-patch-v218-themed-tooltips.zip (GlobalTooltip.tsx,
App.tsx, index.css), quindi l'estrazione è completamente autosufficiente sopra
lembo-src.zip + media-karaoke-dividers + network-ts2657-fix.

1. Tooltip grafici a tema HUD Volume (3 file):
   - [NEW] src/components/ui/GlobalTooltip.tsx
   - [MOD] src/App.tsx
   - [MOD] src/index.css

2. 32 modifiche tooltip da lembo-tooltip-editor-v218_2.xlsx (con uniformazioni):
   - DR3: "Aggiungi in Appunti & Area di Appoggio" (maiuscole uniformate)
   - BR3: "Modalità Ultra-compatta" (trattino uniformato)
   - UP1: "Modalità Ultra-compatta attiva" (trattino uniformato)
   - VL1: `Scorri per regolare il volume (±${wheelStep}%)` ("Scorri" al posto di "Scroll")
   - BT1: "Scorri per regolare la luminosità dello schermo" ("Scorri" al posto di "Scroll")
   - M1, M2, M4, M5, M6, DB1, DB7, DB9, DR4, NW1, CB1, DS6, DS7, SC1, SC2, SC4, SC6, SC8,
     TR2, MT1, WT1, QA1, SM2, WR3, WR4, ST3 (constants.ts), ST6: applicati esattamente.
   - Tutti gli aria-label originali sono stati preservati.

3. Menu Impostazioni, Gruppi, 17 Titoli Widget e Sezioni/Card da lembo-menu-e-titoli-v218_3.xlsx:
   - src/components/settings/shared.tsx: G3 "Multimedia", G4 "Produttività", G5 "Utilità", G6 "Sistema".
   - src/components/SettingsWindow.tsx: voci S1–S5 ("&" -> "e", "Pillole"), C3 ("Accesso "),
     C4 ("Chiudi"), guardia "Web Radio" aggiornata a `group.title === "Multimedia"`.
   - src/utils/preferencesCore.ts (DEFAULT_PLUGINS): aggiornati Spotlight, News, Volume,
     Riunioni, File Recenti e Google Drive, Clipboard, Focus (Note e Timer), Meteo,
     Azioni rapide, Sistema e Batteria.
   - SC10–SC12 in settings/appearance/constants.ts (corretto refuso "Trasparenz" -> "Trasparenza").
   - Applicati anche SC45 ("Launcher Rapido (...)"), SC63 ("Timer Pomodoro") e W7 ("File Recenti
     e Google Drive") dove il testo nuovo era stato scritto lasciando "Tieni".
   - Rimossi i titoli <h1>/<h2> richiesti (inclusa pulizia dei wrapper vuoti), lasciando invariate
     le funzionalità e il pulsante "Apri Guida →" in AboutSection.

Note da confermare se vuoi rifinire:
- `news`: impostato su "News" (WP4) anziché "Notizie" (W2), entrambi mappati su DEFAULT_PLUGINS.
- `meetings`: impostato su "Riunioni" (WP7) anziché "Riunioni e Privacy" (W5), stesso motivo.
- `G6`: impostato su "Sistema" come da foglio (ora ci sono due intestazioni "SISTEMA" in sidebar).
- `DR3`: impostato su "Aggiungi in Appunti & Area di Appoggio" (alternativa: "Aggiungi in Clipboard").

Verifica in C:\Dev\win-dynamic-island:
  npm run typecheck
  npm test
  npm run build
