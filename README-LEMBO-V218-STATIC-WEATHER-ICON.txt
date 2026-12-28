Lembo — Patch v218: Icona Meteo statica nella barra principale
==============================================================
Estrai in C:\Dev (mantiene la cartella radice win-dynamic-island\ così i file
atterrano direttamente in C:\Dev\win-dynamic-island\).

File modificati (3 + questa nota):
- [MOD] src/components/PluginIcon.tsx
    Sostituita la grafica meteo dinamica (WeatherConditionGraphic) con la nuvola
    monocromatica duotone statica (stesso path di SidebarStaticPluginIcon in
    src/components/settings/shared.tsx, strokeWidth 1.75, fillOpacity 0.10 / 0.24).
    Mantenute opzionali/compatibili le prop `weather` e `weatherIconStyle` in
    `PluginIconProps` per piena retrocompatibilità con DynamicIsland.tsx e
    IslandOverflowDrawer.tsx; rimosso l'import inutilizzato `WeatherConditionGraphic`
    e le variabili destrutturate non usate.
- [MOD] src/components/settings/utilities/WeatherSettingsSection.tsx
    Aggiornata la descrizione di "Set Icone Condizioni Meteo" rimuovendo il
    riferimento alla barra principale ("pillola Ultra-compatta, Dashboard e
    pannello Meteo").
- [MOD] HANDOFF.md
    Registrata la modifica e corretti i riferimenti residui a
    `lembo-patch-v218-section1-cleanup-v2.zip` e `177` test Rust.

Invariati di proposito:
- src/components/island/UltraCompactPills.tsx (UltraWeatherPill continua a mostrare
  le condizioni meteo reali con `weatherIconStyle`).
- src/components/plugins/WeatherWidget.tsx e src/components/plugins/DashboardWidget.tsx
  (grafiche meteo reali interne ai pannelli).
- src/components/DynamicIsland.tsx e src/components/island/IslandOverflowDrawer.tsx.

Verifica in C:\Dev\win-dynamic-island:
  npm run typecheck
  npm test
  npm run build
