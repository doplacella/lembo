Lembo - Patch 0.78+ Blocco B4b (Chiusura totale i18n IT/EN: restanti 30 file UI)
======================================================================================
Estrai in C:\Dev (mantiene la radice interna win-dynamic-island\ -> C:\Dev\win-dynamic-island\).

Prerequisito: applicare DOPO B0 + B1 + B2 + B2.1 + B3 + B4a.

File inclusi (33 sorgenti/doc + questa nota):
1. Dizionari IT/EN
   - [MOD] src/i18n/messages/it.ts, src/i18n/messages/en.ts
           Estesi da 829 a 1402 chiavi tipizzate (+573 vs B4a), parita' e placeholder verificati.
2. Shell & Icone (3 file)
   - [MOD] src/components/Lembo.tsx (HUD Audio / Volume / Bloc Maiusc)
   - [MOD] src/components/island/LemboActiveWorkspace.tsx (HUD power/luminosita'/BT/LAN/OCR, tooltip icone, overflow, Gmail, Impostazioni)
   - [MOD] src/components/PluginIcon.tsx (tooltip LED privacy mic/camera)
3. Widget interni (27 file)
   - SystemTelemetryWidget, SysMonWidget, NetworkWidget, BatteryWidget, VolumeWidget
   - QuickActionsWidget, ScreenshotWidget, MeetingsWidget, DriveWidget
   - ClipboardWidget, DropShelfWidget
   - MediaWidget, MediaPlayerColumn (senza dipendenza formatRepeatModeLabel), LocalQueueColumn, WebRadioColumn
   - CalendarWidget (formattazione Intl.DateTimeFormat locale-aware), calendar/CalendarHeader, CalendarEventForm, CalendarSetupForm
   - DashboardWidget (data/ora locale-aware + tag note.*), PomodoroWidget
   - SpotlightWidget (categorie, comandi e stati vuoti; prefissi note:/appunti:/file:/cal:/calc: invariati)
   - WhatsAppWidget, TranslatorWidget, NewsWidget, WeatherWidget (fasi solari e 'Ora'/'Now')
   - FeedbackSupportWidget (collegato a getGuideChapters(locale))
4. [MOD] HANDOFF.md

File invariati (wrapper privi di testo visibile):
- src/components/plugins/FocusWidget.tsx
- src/components/plugins/ClipboardDropShelfWidget.tsx

Verifica su Windows (PowerShell da C:\Dev\win-dynamic-island):
  Expand-Archive -Path "$env:USERPROFILE\Downloads\lembo-patch-0.78-b4b-final-i18n.zip" -DestinationPath "C:\Dev" -Force
  npm run typecheck
  npm test
  npm run build
