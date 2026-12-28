Lembo — Patch v218: Lotto 3 Patch 2 (Privacy avatar Google, fix troncamento monitor, DriveWidget placeholder)
=============================================================================================================
Estrai in C:\Dev (mantiene la radice interna win-dynamic-island\ -> C:\Dev\win-dynamic-island\).
Destinata alla prossima release (0.77.4.0 / 0.78.0.0); non altera la 0.77.3.0 inviata su Partner Center.

File modificati (4 + questa nota):
1. [MOD] src/components/SettingsWindow.tsx
   - Aggiunto toggle privacy persistente (`localStorage` chiave `wdi_hide_google_avatar_v1`, inclusa
     automaticamente nei backup JSON) con pulsante icona occhio/occhio-barrato accanto al pulsante
     *Accesso eseguito* (visibile solo quando è connesso un account Google con foto profilo).
   - Quando attivo, sostituisce la foto profilo personale con il badge iniziale sull'accento attivo
     senza montare l'elemento `<img>` (utile per privacy, screenshot e condivisione schermo).
   - Spaziatura del pulsante *Accesso eseguito* ottimizzata (`px-2.5 gap-1.5` + `w-7`) per evitare
     troncamenti alla larghezza minima finestra (660px).
2. [MOD] src/components/settings/BarSettingsSection.tsx
   - Griglia *Schermo di ancoraggio*: occupa la larghezza piena (`grid-cols-1`) quando è presente
     un solo monitor (risolve `Schermo 1 (3840×2160) · Princi...`) e passa a `md:grid-cols-2` solo
     con 2+ monitor; aggiunti `gap-2` e `title={mon.label}`.
3. [MOD] src/components/plugins/DriveWidget.tsx
   - Aggiunto `placeholder:opacity-80` esplicito sul campo di ricerca (allineato a Feedback,
     Clipboard, News e Translator).
4. [MOD] HANDOFF.md
   - Aggiornato con `lembo-docs-media-site-v2.zip`, questa patch e l'elenco dei file mancanti dal
     repo locale per chiudere `volume.rs` / `lembo.exe` e i restanti widget.

Verifica in C:\Dev\win-dynamic-island:
  npm run typecheck
  npm test
  npm run build
