Patch Lembo 1.21 — Fase F: Profili Workspace (Lavoro / Personale) completi
==============================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.20 (`lembo-patch-1.20.zip` + `lembo-fix-1.20-rustfmt.zip`
+ `lembo-fix-1.20-panelLayoutCore-test.zip`).
Zero modifiche al backend Rust (`src-tauri/`): tutti i 213 comandi e i 233 test `--lib` restano invariati.

Novita' incluse:
1. **Core puro profili (`src/utils/workspaceProfilesCore.ts`, `[NEW]`):**
   - Chiave di persistenza: `wdi_workspace_profiles_v1` (schema versionato `v1`, zero import runtime).
   - Ogni profilo (`"work"` | `"personal"`) memorizza uno snapshot completo:
     - **`panelLayouts`**: tutti i pannelli (Focus + custom), widget, coordinate/span, `gapPx`,
       `widthMode`, `emptyPolicy`.
     - **`plugins`**: ordine esatto delle icone sulla dock e stato attivo/disattivo di ciascun plugin
       (preservando automaticamente eventuali plugin nuovi aggiunti in futuro).
     - **`compactIndicators`**: visibilita' e ordine personalizzato (`customPillLayout`) delle pillole
       Ultra-compatte.
   - Primo cambio verso un profilo mai salvato: clona automaticamente il setup corrente come base
     (`createdFresh: true`) cosi' nessuna icona o pannello scompare all'improvviso; ogni modifica
     successiva resta isolata nel proprio profilo.
   - Preset opzionali consigliati (`buildRecommendedProfilePreset`, solo su clic esplicito):
     - **Lavoro (`6x2`):** `notes` (`2x2`), `pomodoro` (`2x2`), `calendar` (`2x1`), `clock` (`1x1`),
       `quicktoggles` (`1x1`), dock orientata a produttivita', pillole Mail/Calendar/Pomodoro attive.
     - **Personale (`6x2`):** `media` (`2x1`), `weather` (`2x1`), `messages` (`2x2`),
       `webradio` (`2x1`), `launcher` (`2x1`), dock orientata a media/social (`meetings` disattivato),
       pillole Media/Meteo/WhatsApp/Batteria attive.

2. **Storage condiviso cross-vista (`src/utils/workspaceProfilesStorage.ts`, `[NEW]`):**
   - Centralizza lettura/scrittura `localStorage`, aggiornamento dello snapshot delle pillole quando
     modificate in modalita' Ultra-compatta ed evento locale `wdi:prefs-local-sync` per sincronizzare
     `Lembo.tsx` e `LemboActiveWorkspace.tsx` nella stessa WebView (senza attendere l'evento `storage`).

3. **Integrazione UI e sincronizzazione automatica (`Lembo.tsx`, `LemboActiveWorkspace.tsx`, `BarSettingsPopover.tsx`):**
   - **Dashboard:** il toggle `Lavoro / Personale` esistente ora commuta l'intero workspace (pannelli,
     widget, dock, pillole Ultra-compatte e sync automatico backend `active_modules.rs`).
   - **Impostazioni rapide (ingranaggio -> tab `Sistema`):** nuova card **Profilo Workspace** con
     selettore segmentato `Lavoro | Personale`, pulsante **`Applica preset`** (con doppia conferma) e
     pulsante **`Copia -> altro`**.
   - **Finestra Impostazioni completa (`DashboardSettingsSection.tsx`):** cambiando profilo anche li',
     `LemboActiveWorkspace` intercetta la variazione in `reloadAllPrefs()` e commuta l'intero snapshot.
   - **Salvataggio live trasparente:** drag icone dock, modifiche layout/widget, reset Focus e riordino
     pillole Ultra-compatte salvano automaticamente nello snapshot del profilo attivo.
   - Feedback visivo compatto (toast transitorio `2 s` sotto la dock) ad ogni cambio/copia/preset.

4. **Test unitari e traduzioni:**
   - `tests/workspaceProfilesCore.test.mjs` (`[NEW]`): verifica primo switch con clone sicuro,
     ripristino esatto andata/ritorno, persistenza JSON e recovery da JSON corrotto, merge plugin,
     copia profilo, sanitizzazione pillole e validita'/assenza di overlap di entrambi i preset `6x2`.
   - `tsconfig.test.json`: aggiunto `"src/utils/workspaceProfilesCore.ts"` (basato su snapshot Fase C).
   - `src/i18n/messages/it.ts` & `en.ts`: `+9` chiavi `profiles.*` -> **`1.869` chiavi** in parita' 1:1.

File inclusi (9 sorgenti TS/TSX/MJS/JSON + questa nota = 10 voci):
- [NEW] src/utils/workspaceProfilesCore.ts
- [NEW] src/utils/workspaceProfilesStorage.ts
- [MOD] src/components/Lembo.tsx
- [MOD] src/components/island/BarSettingsPopover.tsx
- [MOD] src/components/island/LemboActiveWorkspace.tsx
- [MOD] src/i18n/messages/it.ts (1.869 chiavi)
- [MOD] src/i18n/messages/en.ts (1.869 chiavi)
- [MOD] tsconfig.test.json
- [NEW] tests/workspaceProfilesCore.test.mjs
- [NEW] patch-notes/README-LEMBO-1.21.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  npm run typecheck
  npm test
  npm run build

Metriche attese:
- Comandi Rust univoci: 213 (invariati)
- Test Rust --lib: 233 (invariati)
- Chiavi i18n IT/EN: 1.869 (1.860 + 9)
- Widget modulari: 15 (invariati)
