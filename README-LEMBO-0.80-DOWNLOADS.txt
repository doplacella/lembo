Patch Lembo 0.80 — Monitoraggio download (.crdownload / .part / .opdownload / .download)
========================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)

Obiettivo (Opzione A):
- Restano 18 widget (nessuna nuova dipendenza Rust/npm, nessuna modifica a Cargo.toml,
  package.json, PRIVACY.md o capability MSIX: restano internetClient + runFullTrust).
- Cartella monitorata: `Downloads` di sistema via `SHGetKnownFolderPath(FOLDERID_Downloads)`
  (fallback `%USERPROFILE%\Downloads`).
- Estensioni temporanee monitorate: `.crdownload`, `.part`, `.opdownload`, `.download`
  (escluso `.tmp` per evitare falsi positivi).
- Sezione compatta **Download** in cima a File Recenti e Google Drive (`DriveWidget.tsx`),
  pillola dinamica in Ultra-compatta (visibile solo con >= 1 download attivo, default ON,
  toggle in Impostazioni -> Pillole con conteggio `{count}/9`) e toast HUD al completamento
  (default ON, toggle in Impostazioni -> Automazioni e Scorciatoie).

File nuovi (4) e modificati (17) + questa nota (22 voci totali):
- [NEW] src-tauri/src/plugins/downloads.rs (watcher ReadDirectoryChangesW OVERLAPPED,
        polling ~1s solo con download attivi, velocita' stimata & stato stalled, detection
        sia su rename esatto sia su `Unconfirmed *.crdownload` di Chrome/Edge, ignore di
        placeholder 0 byte di Firefox, validazione path, 5 comandi Tauri + 6 #[test] Rust)
- [MOD] src-tauri/src/plugins/mod.rs (`pub mod downloads;`)
- [MOD] src-tauri/src/lib.rs (`UltraCompactLivePillsConfig.downloads`, `init_downloads`,
        5 nuovi comandi -> 189 comandi Rust univoci)
- [MOD] src/types/plugins.ts (`showDownloads?`, `downloadAlert?`, tipi Download)
- [MOD] src/utils/preferencesCore.ts (`showDownloads: true`, `downloadAlert: true`)
- [MOD] src/utils/ultraLayout.ts (`downloads` in `UltraSidePillId` / `ULTRA_EXTENDED_SIDE_ORDER`,
        mantenendo `ULTRA_SIDE_ORDER` storico a 7 voci per `tests/ultraLayout.test.mjs`)
- [NEW] src/utils/downloadsCore.ts + [NEW] tests/downloadsCore.test.mjs (+4 test FE)
- [MOD] tsconfig.test.json (include `src/utils/downloadsCore.ts`)
- [NEW] src/hooks/useDownloads.ts (listener live `downloads:update` e `downloads:completed`)
- [MOD] src/components/island/SystemHudStrip.tsx (`kind: "download"`)
- [MOD] src/components/island/UltraCompactPills.tsx (`UltraDownloadsPill`)
- [MOD] src/components/island/UltraCompactPill.tsx (render pillola + `ULTRA_EXTENDED_SIDE_ORDER`)
- [MOD] src/components/island/lemboTypes.ts (`downloadsState` in `ActiveWorkspaceProps`)
- [MOD] src/components/Lembo.tsx (`useDownloads` alla radice + HUD completamento + `liveActivityPrefs`)
- [MOD] src/components/island/LemboActiveWorkspace.tsx (forward props `downloads` a `DriveWidget`)
- [MOD] src/components/plugins/DriveWidget.tsx (strip compatta Download in cima, zero ingombro a riposo)
- [MOD] src/components/settings/PillsSettingsSection.tsx (toggle `showDownloads`, badge anteprima)
- [MOD] src/components/settings/AutomationSettingsSection.tsx (toggle `downloadAlert`)
- [MOD] src/i18n/messages/it.ts & en.ts (`{count}/9`, +12 chiavi -> 1.468 chiavi IT/EN)

Metriche attese dopo l'estrazione:
- Comandi Rust univoci: 189 (184 + 5)
- Test Rust --lib: 207 (201 + 6)
- Test frontend: 150 (146 + 4)
- Chiavi i18n IT/EN: 1.468 (1.456 + 12)

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build

Collaudo rapido consigliato:
  1. Avvia un download reale (Chrome/Edge/Firefox) in `Downloads`:
     - in barra normale -> apri File Recenti e Google Drive, verifica strip Download con nome,
       dimensione e velocita' (MB/s), poi scomparsa da attivi e comparsa nei completati con
       azioni Apri / Mostra in cartella / + Mensola e toast HUD "Scaricato: ...".
     - in Ultra-compatta -> verifica comparsa della pillola dinamica con velocita'/conteggio
       e click per aprire il pannello File; verifica toast al completamento.
  2. Verifica in Impostazioni -> Pillole il conteggio `X/9` e il toggle `Download attivi`.
  3. Verifica in Impostazioni -> Automazioni e Scorciatoie il toggle completamento download.
  4. Annulla un download a meta': verifica rimozione pulita senza falso toast di completamento.
