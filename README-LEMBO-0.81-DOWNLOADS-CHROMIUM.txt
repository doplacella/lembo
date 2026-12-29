Patch Lembo 0.81 — Lettura opzionale di total_bytes (percentuale reale browser Chromium)
=========================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)

Base richiesta: patch 0.80 gia' applicata (incl. lembo-fix-downloads-fmt.zip; questa patch
include gia' il fix della barra indeterminata da lembo-fix-downloads-indeterminate-bar.zip).

Obiettivo:
- Aggiunge un'opzione opt-in (**disattivata di default**: `chromiumDownloadProgress: false`)
  in *Impostazioni -> Automazioni e Scorciatoie -> Monitoraggio download* per leggere in sola
  lettura solo `total_bytes` (insieme a `current_path` e `target_path` per il matching dei file
  `.crdownload` / `.opdownload`) da una copia temporanea locale del database SQLite `History`
  dei browser Chromium (Chrome, Edge, Brave, Opera, Opera GX, Vivaldi).
- Zero nuove dipendenze Rust/npm e zero nuove capability MSIX: carica `winsqlite3.dll` (sistema,
  `LOAD_LIBRARY_SEARCH_SYSTEM32`) a runtime con `LoadLibraryExW` + `GetProcAddress` solo quando
  l'opzione e' attiva e compare un file temporaneo Chromium.
- La copia temporanea (`lembo-dl-hist-<pid>-<seq>.db` + eventuale `-wal`/`-shm`) viene eliminata
  subito dopo la lettura tramite `Drop` (dopo `sqlite3_finalize` e `sqlite3_close`).
- Nessun URL, cronologia di navigazione o cookie letto, salvato o inviato fuori dal PC.
- Fallback automatico alla barra indeterminata scorrevole su Firefox, quando l'opzione e' OFF,
  quando manca `Content-Length` (`total_bytes <= 0`) o se `bytesDownloaded > totalBytes`.

File inclusi (14 + questa nota = 15 voci; PRIVACY.md e docs/PRIVACY.md identici):
- [MOD] src-tauri/src/plugins/downloads.rs (loader winsqlite3.dll, discovery 6 browser Chromium,
        cache/retry throttled 2.5s max 8 tentativi, comando `set_downloads_chromium_progress`,
        +3 #[test] Rust -> 9 test in downloads.rs)
- [MOD] src-tauri/src/lib.rs (+1 comando -> 190 comandi Rust univoci)
- [MOD] src/types/plugins.ts (`chromiumDownloadProgress?`, `totalBytes?`, `chromiumProgressEnabled?`)
- [MOD] src/utils/preferencesCore.ts (`chromiumDownloadProgress: false`)
- [MOD] src/utils/downloadsCore.ts (`computeDownloadPercent`, `expectedTotalBytes`, `percent`)
- [MOD] tests/downloadsCore.test.mjs (+2 test FE -> 6 test in downloadsCore.test.mjs)
- [MOD] src/components/Lembo.tsx (sync `set_downloads_chromium_progress` da `liveActivityPrefs`)
- [MOD] src/components/plugins/DriveWidget.tsx (barra determinata % + byte/totale quando nota,
        barra indeterminata `motion.div` GPU altrimenti)
- [MOD] src/components/island/UltraCompactPills.tsx (pillola Ultra mostra `%` se tutti gli attivi
        hanno `totalBytes` valido)
- [MOD] src/components/settings/AutomationSettingsSection.tsx (nuova card `Monitoraggio download`
        con toggle opt-in indipendente da Live Activities)
- [MOD] src/i18n/messages/it.ts & en.ts (+3 chiavi -> 1.471 chiavi IT/EN)
- [MOD] PRIVACY.md & docs/PRIVACY.md (divulgazione trasparente Sez. 2 identica byte-per-byte)

Metriche attese dopo l'estrazione:
- Comandi Rust univoci: 190 (189 + 1)
- Test Rust --lib: 210 (207 + 3)
- Test frontend: 152 (150 + 2)
- Chiavi i18n IT/EN: 1.471 (1.468 + 3)

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build

Collaudo rapido consigliato:
  1. Con toggle OFF (default): avvia un download in Chrome/Edge -> barra indeterminata scorrevole,
     dimensione e velocita' (nessun accesso a `History`).
  2. Attiva il toggle in Impostazioni -> Automazioni e Scorciatoie -> Monitoraggio download:
     avvia un download con `Content-Length` noto su Chrome/Edge/Brave/Opera/Vivaldi ->
     verifica percentuale reale (`%`), barra determinata, `scaricati / totali · MB/s` e `%`
     nella pillola Ultra-compatta.
  3. Prova su Firefox o su un server senza `Content-Length` -> deve restare la barra indeterminata.
  4. Spegni il toggle durante il download -> deve tornare subito alla barra indeterminata.
