Lembo - Patch 0.78+ Lotto C1 (Restyling barra avanzamento media + Vista estesa Calendario)
=============================================================================================
Estrai in C:\Dev (mantiene la radice interna win-dynamic-island\ -> C:\Dev\win-dynamic-island\).

Prerequisito: applicare DOPO B0–B4b + lembo-fix-b4b-ts2322.zip (stato verde in CI).

File inclusi (8 file sorgente/doc + questa nota):
1. Restyling barra avanzamento media sul bordo inferiore (sempre OFF di default)
   - [MOD] src/components/island/NotchBottomProgress.tsx
           Filamento luminoso moderno con traslazione GPU `translateX` (nessuna distorsione
           `scaleX` su gradiente e punta speculare), alone verticale morbido ottenuto tramite
           gradiente + maschera CSS (zero blur GPU aggiuntivo), traccia incassata e varianti
           `default` / `ultra`.
   - [MOD] src/components/island/LemboActiveWorkspace.tsx
           Parametri aggiornati (`heightPx=2.5`, `bottomOffsetPx=2`, `insetX` adattivo su `activeBotR`,
           `variant="default"`).
   - [MOD] src/components/island/UltraCompactPill.tsx
           Parametri aggiornati (`heightPx=2`, `bottomOffsetPx=1.5`, `insetX=10`, `variant="ultra"`).
2. Vista estesa Calendario (⤢ / ⤡)
   - [MOD] src/components/island/LemboActiveWorkspace.tsx
           Stato `calendarExpandedView` + override larghezza fino a `820px` (limitata a
           `viewportWidth - EAR_RADIUS*2 - 8`); all'espansione fissa aperto il pannello (`setPinnedPlugin`).
   - [MOD] src/components/plugins/calendar/CalendarHeader.tsx
           Pulsante toggle Espandi/Riduci (`⤢` / `⤡`) con `aria-pressed` e tooltip IT/EN.
   - [MOD] src/components/plugins/CalendarWidget.tsx
           Layout esteso `316px + agenda`, celle mensili piu' ampie (`h-9`/`h-8`), indicatori
           multi-pallino (fino a 3), legenda calendari attivi, intestazione agenda con data completa
           locale-aware e badge conteggio, `maxItems >= 20`, titoli su 2 righe (`line-clamp-2`),
           visualizzazione `ev.location`, pulsante rapido `Partecipa`/`Join` su eventi Meet,
           azioni modifica/elimina leggermente visibili, chiusura con `Esc`.
           Chiusi anche 2 residui i18n (`eventi` e `+ Nuovo evento`) + commento duplicato.
3. Dizionari & Handoff
   - [MOD] src/i18n/messages/it.ts, src/i18n/messages/en.ts (1.407 chiavi, +5 vs B4b; descrizione barra aggiornata).
   - [MOD] HANDOFF.md

Verifica su Windows (PowerShell da C:\Dev\win-dynamic-island):
  Expand-Archive -Path "$env:USERPROFILE\Downloads\lembo-patch-0.78-c1-media-edge-bar-calendar-expand.zip" -DestinationPath "C:\Dev" -Force
  npm run typecheck
  npm test
  npm run build
