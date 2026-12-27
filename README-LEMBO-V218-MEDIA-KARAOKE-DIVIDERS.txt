Lembo — Patch v218: Media, Karaoke Stile B, Esclusività 3 vie, EtchedDivider ovunque e Impostazioni snellite
=============================================================================================================
Estrai in C:\Dev (mantiene il prefisso interno win-dynamic-island\ così i file atterrano in
C:\Dev\win-dynamic-island\ senza rinominare la cartella locale).

File inclusi (57 sorgenti + questa nota):
1. Nuovo componente & stili:
   - [NEW] src/components/ui/EtchedDivider.tsx (vertical / horizontal, aria-hidden)
   - [MOD] src/index.css (.wdi-etched-divider-v/h 2px 1px scuro + 1px luce sfumati 15% su --wdi-accent,
           override .wdi-weather-etched ad alto contrasto sui cieli meteo, @keyframes wdi-karaoke-wave)
2. Backend Rust (pausa SMTC non-toggle):
   - [MOD] src-tauri/src/plugins/smtc.rs (MediaCommand::Pause + comando media_pause)
   - [MOD] src-tauri/src/lib.rs (registrazione media_pause -> 176 comandi univoci)
3. Pannello Media, Karaoke Stile B, rimozione pallini interni, pulizia & esclusività 3 vie:
   - [MOD] src/components/DynamicIsland.tsx (coordinamento globale root smtc:update + media_pause,
           lastActiveSource, guard 1200ms, stop/pausa su Locale/Radio/GR/Skip/Shuffle/Menu)
   - [MOD] src/components/plugins/MediaWidget.tsx (griglia 232|2|40|2|316 con 2 EtchedDivider,
           zero pallini sulle 3 icone centrali, griglia radio persistente, rimossi MediaCompact /
           showLyrics / onToggleLyrics / hasLocalAlert)
   - [MOD] src/components/plugins/media/MediaPlayerColumn.tsx (zero pallini su badge radio e copertine,
           rimossi radioNowPlaying e MediaAmbientBackdrop duplicato)
   - [MOD] src/components/plugins/media/KaraokeStageColumn.tsx (Stile B Spotlight Focus: 3 versi centrati,
           hero 18.5/21/23px, aura radiale accento, barra avanzamento verso, controlli sincronia/cerca
           in hover/focus, onda strumentale al posto di "• • •")
   - [MOD] src/hooks/useLocalMedia.ts (rimossi moveTrack, openExternal, unsupportedPath e computeReorderIds)
4. Divisori incisi estesi a tutti gli altri pannelli (incluso WeatherWidget, FileToolsWidget e menu Pomodoro):
   - IslandExpandedPanel, IslandOverflowDrawer, SystemHudStrip
   - ClipboardDropShelfWidget, ClipboardWidget, DropShelfWidget
   - FocusWidget, NotesWidget, PomodoroWidget
   - DriveWidget, NewsWidget, ScreenshotWidget, VolumeWidget, WhatsAppWidget
   - NetworkWidget, BatteryWidget, SysMonWidget, TranslatorWidget, FileToolsWidget, DashboardWidget, WeatherWidget
5. Finestra Impostazioni — divisori incisi ovunque e testi asciugati/coerenti (27 file):
   - SettingsWindow (verticale aside|main + footer), AboutSection, GuideSection, WebRadioSettingsCard
   - AppearanceSettingsSection + 4 tab (aggiornata nota colore d'accento sui divisori Impostazioni)
   - AutomationSettingsSection, BarSettingsSection, GoogleAccountModal, PillsSettingsSection,
     RadioSettingsSection, SystemSettingsSection, TelemetrySettingsSection, MediaProductivitySettings
   - Tutte le sezioni in src/components/settings/utilities/ (ClipboardDropShelf, Contacts, Dashboard,
     Focus, News, QuickActions, Screenshot, Spotlight, Translator, Weather)

Non modificati volutamente: PluginIcon.tsx, UltraCompactPills.tsx, local_media.rs, localMediaCore.ts.

Verifica consigliata in C:\Dev\win-dynamic-island:
  cargo fmt --manifest-path src-tauri/Cargo.toml
  npm run typecheck
  npm test
  npm run build
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
