Patch Lembo 0.81b — Sincronizzazione velocita', received_bytes, stallo e layout Download
============================================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)

Base richiesta: lembo-patch-0.81-downloads-chromium-total-bytes.zip + lembo-fix-downloads-chromium-fmt.zip
(mantiene invariati lib.rs, i18n it/en, Lembo.tsx, AutomationSettingsSection.tsx, UltraCompactPill*.tsx).

Cause risolte (particolare impatto su download grandi da 2-4+ GB):
1. Velocita' (bytes_per_sec) ferma a 0 o sballata:
   - `ReadDirectoryChangesW` svegliava il rescan ogni ~160 ms (< MIN_SPEED_WINDOW_MS 200 ms)
     ma `last_sample_ms` veniva sovrascritto ad ogni tick: la velocita' non si aggiornava mai
     o mostrava picchi grezzi di un singolo flush disco.
   - Ora usa una finestra scorrevole `VecDeque<(ms, bytes)>` (5 s, campionamento >= 450 ms)
     e coalesce `ReadDirectoryChangesW` a 450 ms mentre ci sono download attivi.

2. Byte scaricati, preallocazione e stato pausa disallineati da Chromium:
   - Sostituito `entry.metadata()` (cache directory NTFS) con `fs::metadata(&path)` fresco.
   - Quando l'opzione *Percentuale reale download (browser Chromium)* e' ON, interroga
     `current_path`, `target_path`, `received_bytes`, `total_bytes` e `state` da `History`
     periodicamente ogni ~2 s (senza fermarsi per sempre dopo 8 tentativi: backoff 3 s -> 6 s -> 10 s).
   - Evita il falso 100% su file preallocati (`disk_bytes >= total && recv < total` -> usa `recv`).
   - Gestisce anche `-journal` oltre a `-wal` e rileva l'header SQLite WAL (byte 18-19 = 2, 2)
     evitando fallimenti silenziosi `SQLITE_CANTOPEN` quando `-wal` e' vuoto.
   - Rileva `state == 3` (INTERRUPTED) di Chromium e alza la soglia stallo a 10 s (evita falsi
     "In pausa / attesa" durante flush disco o scansioni Defender su file da 3 GB).
   - Espone `progressSource` (es. `chrome`, `edge`, `brave`, `vivaldi`, `opera`, `operagx`, `disk`)
     visibile nel tooltip della riga download per capire subito se il match SQLite e' attivo.

3. Layout e leggibilita' della barra in DriveWidget.tsx:
   - Riga 1: nome file + `%` (o byte se totale ignoto) sempre allineati agli estremi.
   - Riga 2: barra di avanzamento a tutta larghezza.
   - Riga 3: `scaricati / totali` a sinistra e `velocita' · ETA` (o `In pausa / attesa`) a destra.

Nota unita' (MB/GB vs MiB/GiB):
- `formatDownloadBytes` mantiene base binaria 1024 (coerente con Esplora Risorse e il resto di
  Lembo). Alcuni siti/UI che usano base decimale SI 1000 possono differire di ~5-7% sul valore
  stampato (es. 3.000.000.000 B = 3.0 GB in base 1000 vs 2.8 GB in base 1024).

File inclusi (7 + questa nota = 8 voci; PRIVACY.md e docs/PRIVACY.md identici):
- [MOD] src-tauri/src/plugins/downloads.rs (+rolling speed, received_bytes, state, -journal, ETA)
- [MOD] src/types/plugins.ts (`progressSource?`)
- [MOD] src/utils/downloadsCore.ts (`estimateDownloadEtaSeconds`, `formatDownloadEta`)
- [MOD] tests/downloadsCore.test.mjs (+1 test FE -> 7 in downloadsCore.test.mjs)
- [MOD] src/components/plugins/DriveWidget.tsx (layout 3 righe a tutta larghezza + ETA + tooltip source)
- [MOD] PRIVACY.md & docs/PRIVACY.md (aggiunti `received_bytes` e `state` in Sez. 2)

Metriche attese (nessun nuovo comando Rust, nessuna nuova chiave i18n):
- Comandi Rust univoci: 190 (invariati)
- Test Rust --lib: 210 (invariati)
- Test frontend: 153 (152 + 1)
- Chiavi i18n IT/EN: 1.471 (invariate)

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build
