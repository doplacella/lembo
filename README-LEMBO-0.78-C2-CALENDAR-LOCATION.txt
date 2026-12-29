Lembo - Patch 0.78+ Lotto C2 (ev.location editabile nel Calendario)
====================================================================
Estrai in C:\Dev (mantiene la radice interna win-dynamic-island\ -> C:\Dev\win-dynamic-island\).

Prerequisito: applicare DOPO C1 (`lembo-patch-0.78-c1-media-edge-bar-calendar-expand.zip`).

File inclusi (5 file sorgente/doc + questa nota):
1. [MOD] src/components/plugins/calendar/CalendarEventForm.tsx
         - Nuove prop `newLocation` e `setNewLocation`.
         - Campo luogo/sala con icona pin e pulsante rapido `×` per svuotarlo.
         - Localizzata la stringa residua `Calendario (sposta se cambiato)`.
2. [MOD] src/components/plugins/CalendarWidget.tsx
         - Stato `newLocation`, reset in apertura creazione e dopo salvataggio, precompilazione
           da `ev.location?.trim() ?? ""` in modifica.
         - Invio di `location` in `onUpdateEvent` (`cleanLocation`, consente anche di svuotare un
           luogo esistente se il backend PATCH gestisce `Some("")`) e in `onCreateEvent`
           (`cleanLocation || null`).
         - Rimosso commento duplicato sopra `<CalendarEventForm />`.
         - Icona metadati corretta: videocamera per `ev.meetLink`, pin per `ev.location`.
3. [MOD] src/i18n/messages/it.ts, src/i18n/messages/en.ts
         Estesi da 1.407 a 1.411 chiavi tipizzate (+4 chiavi `calendar.form.*`).
4. [MOD] HANDOFF.md

Nota backend (`useGoogleWorkspace.ts` / `src-tauri/src/plugins/google*`):
- `src/types/plugins.ts` dichiara gia' `location?: string | null` su `CalendarEventItem`,
  `CreateCalendarEventInput` e `UpdateCalendarEventInput`. Se dopo il test su Windows il luogo
  non risultasse salvato/cancellato su Google Calendar, verifica il backend con il comando sotto
  e allega il file Rust del calendario per il cablaggio lato Rust.

Verifica su Windows (PowerShell da C:\Dev\win-dynamic-island):
  Expand-Archive -Path "$env:USERPROFILE\Downloads\lembo-patch-0.78-c2-calendar-location-edit.zip" -DestinationPath "C:\Dev" -Force
  Select-String -Path "src-tauri\src\plugins\google*.rs","src-tauri\src\plugins\google\*.rs" -Pattern "location" -ErrorAction SilentlyContinue
  npm run typecheck
  npm test
  npm run build
