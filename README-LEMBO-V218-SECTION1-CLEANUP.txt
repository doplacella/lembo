Lembo — Patch v218: Pulizia finale Sezione 1 (pre-build 0.77.3.0)
==================================================================
Estrai in C:\Dev (mantiene la cartella radice win-dynamic-island\ così i file
atterrano direttamente in C:\Dev\win-dynamic-island\).

File nuovi (1):
- [NEW] src/components/ui/PanelErrorBoundary.tsx

File modificati (19):
- src/components/island/IslandExpandedPanel.tsx (avvolti i widget in PanelErrorBoundary)
- src/components/island/constants.ts (rimosso showLyrics da Pick<MediaPreferences, ...>)
- src/components/DynamicIsland.tsx (getTabWidth pulito + rimosso "(trascina per riordinare)" dai tooltip barra)
- src/components/settings/MediaProductivitySettings.tsx (rimosso toggle morto showLyrics + "Pillole Ultra-compatta" -> "Pillole")
- src/components/settings/TelemetrySettingsSection.tsx (rimosso <h1>Sistema & Telemetria</h1>)
- src/components/settings/BarSettingsSection.tsx (rimosso elenco widget e pulsante "Attiva tutti" nella card Modifica ordine; lasciati titolo, descrizione aggiornata e pulsante "Ripristina ordine")
- src/components/settings/context.ts (rimossi enableAllPlugins, draggingTileId, tileRefs, tileDragSessionRef e import PluginId inutilizzato)
- src/components/SettingsWindow.tsx (rimossi import/chiamata useSettingsTileReorder, enableAllPlugins e chiavi morte in sectionsCtx)
- src/components/plugins/MeetingsWidget.tsx ("Riunioni & Privacy" -> "Riunioni")
- src/components/island/UltraCompactPills.tsx ("Riunioni & Privacy" -> "Riunioni")
- src/components/plugins/NewsWidget.tsx ("News & GR" -> "News", 3 occorrenze)
- src/components/plugins/DashboardWidget.tsx ("Meteo Locale" -> "Meteo", "Ricerca Spotlight" -> "Spotlight")
- src/components/plugins/DriveWidget.tsx (DR3: "Aggiungi in Appunti & Area di Appoggio" -> "Aggiungi in Clipboard")
- src/components/settings/AutomationSettingsSection.tsx ("Appunti & Area di Appoggio" -> "Clipboard")
- src/components/settings/utilities/SpotlightSettingsSection.tsx ("Automazioni & Scorciatoie" -> "Automazioni e Scorciatoie")
- src/components/settings/utilities/WeatherSettingsSection.tsx ("Meteo Locale" -> "Meteo")
- src/utils/newsCore.ts (commento "News & GR" -> "News")
- README.md (aggiornato integralmente a v218 / 0.77.3.0 / 18 moduli / 136 FE / 166 Rust / 179 cmd)
- HANDOFF.md (aggiornato da v139 a v218 / 0.77.3.0)

File opzionale da rimuovere nel repo (non più importato):
  git rm src/hooks/useSettingsTileReorder.ts

Invariati di proposito:
- src/types/plugins.ts e src/utils/preferencesCore.ts (campo legacy `showLyrics` mantenuto per compatibilità backup JSON)
- News = "News", Riunioni = "Riunioni", doppio gruppo "Sistema" in sidebar (scelte confermate).

Verifica in C:\Dev\win-dynamic-island:
  npm run typecheck
  npm test
  npm run build
