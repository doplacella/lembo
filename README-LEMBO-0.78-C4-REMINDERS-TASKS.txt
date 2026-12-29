Lembo - Patch 0.78+ Lotto C4 (Promemoria per-evento Calendar + Google Tasks API v1)
====================================================================================
Estrai in C:\Dev (mantiene la radice interna win-dynamic-island\ -> C:\Dev\win-dynamic-island\).

Prerequisito: applicare DOPO C1 + C2 + C3.
Nota OAuth: dopo l'estrazione, gli utenti gia' autenticati devono cliccare **Ricollega Google**
per concedere il nuovo scope `https://www.googleapis.com/auth/tasks` (Google Tasks API abilitata
nel progetto Google Cloud Lembo).

File inclusi (16 sorgenti/doc + questa nota):
1. Backend Rust (`src-tauri/src/`)
   - [MOD] plugins/google/models.rs (CalendarReminderSetting, EventReminders, GoogleTask*, payload tasks)
   - [MOD] plugins/google/auth.rs (scope `auth/tasks`, token_grants_tasks_scope + test unitari)
   - [MOD] plugins/google/calendar.rs (extract_event_reminder, build_reminders_json, POST/PATCH + 2 test)
   - [NEW] plugins/google/tasks.rs (fetch/create/update/delete Tasks API v1 + 3 test)
   - [MOD] plugins/google/mod.rs (sync tasks in background quando non in pausa + 3 comandi Tauri)
   - [MOD] lib.rs (registrazione create_google_task / update_google_task / delete_google_task -> 181 comandi)
2. Frontend TypeScript / React (`src/`)
   - [MOD] types/plugins.ts (CalendarReminderSetting, GoogleTask*, campi opzionali su CalendarEventItem/payload)
   - [MOD] hooks/useGoogleWorkspace.ts (createGoogleTask, updateGoogleTask, deleteGoogleTask)
   - [MOD] components/island/LemboActiveWorkspace.tsx (alert Live Activity per-evento + prop tasks)
   - [MOD] components/plugins/calendar/CalendarEventForm.tsx (selettore promemoria con preservazione valori custom)
   - [NEW] components/plugins/calendar/CalendarTasksPane.tsx (liste, aggiunta con scadenza, check, elimina, link web, banner permesso)
   - [MOD] components/plugins/CalendarWidget.tsx (tab Agenda | Tasks, stato/badge promemoria per-evento)
3. i18n & Handoff
   - [MOD] i18n/messages/it.ts, i18n/messages/en.ts (1.439 chiavi, +28 vs C2; aggiornate note API Google Modal)
   - [MOD] HANDOFF.md

Verifica su Windows (PowerShell da C:\Dev\win-dynamic-island):
  Expand-Archive -Path "$env:USERPROFILE\Downloads\lembo-patch-0.78-c4-calendar-reminders-and-google-tasks.zip" -DestinationPath "C:\Dev" -Force
  npm run typecheck
  npm test
  npm run build
  cd src-tauri
  cargo fmt --all
  cargo fmt --check
  cargo clippy --all-targets -- -D warnings
  cargo test --lib
