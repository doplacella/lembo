Patch rilascio Lembo 0.78.0.0 — Bump versione, Privacy (Google Tasks) e docs
==============================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)

File aggiornati (12 — PRIVACY.md e docs/PRIVACY.md identici byte-per-byte):
- package.json                        (0.77.4 -> 0.78.0)
- package-lock.json                   (0.77.4 -> 0.78.0, 2 voci root)
- src-tauri/Cargo.toml                (0.77.4 -> 0.78.0; name = "lembo" invariato)
- src-tauri/tauri.conf.json           (0.77.4 -> 0.78.0)
- src-tauri/src/http_client.rs        (User-Agent Lembo/0.78.0)
- packaging/msix/AppxManifest.xml     (Version="0.78.0.0"; identita'/capability invariate)
- packaging/msix/build-msix.ps1       (messaggio esempio 0.78.0.0)
- src/components/AboutSection.tsx     (fallback useState "0.78.0")
- PRIVACY.md                          (Last Updated Dec 29 2026, scope tasks, nota Ricollega Google, store_reviews_cache.json, label IT/EN)
- docs/PRIVACY.md                     (copia identica byte-per-byte di PRIVACY.md)
- docs/index.html                     (rimossa nota "attualmente in italiano", aggiunto Auto | IT | EN + Google Tasks / promemoria / vista estesa)
- README.md                           (allineato a IT/EN lazy 1.439 chiavi, Google Tasks, C1-C4, fix Drag & Drop, 142 test FE / 197 Rust attesi / 182 comandi)

Invariati (non inclusi):
- src/components/SettingsWindow.tsx (nessun numero di versione hardcoded)
- src-tauri/Cargo.lock (si aggiorna automaticamente a lembo 0.78.0 con `cargo check`)
- Tutte le capability MSIX (solo internetClient + runFullTrust), identita' DomenicoPlacella.Lembo,
  cartella dati com.architect.dynamicisland, mutex e StartupTask ID LemboStartupTask.

Passaggi consigliati su Windows (in C:\Dev\win-dynamic-island):
  1. cargo check --manifest-path src-tauri/Cargo.toml
     (verifica che src-tauri/Cargo.lock passi a name = "lembo", version = "0.78.0")
  2. cargo fmt --manifest-path src-tauri/Cargo.toml --check
  3. cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  4. cargo test --manifest-path src-tauri/Cargo.toml --lib
  5. npm run typecheck
  6. npm test
  7. npm run build
  8. Commit e push su main (con src-tauri/Cargo.lock aggiornato; pubblica PRIVACY.md e docs/PRIVACY.md
     contestualmente all'invio su Partner Center) e verifica CI `Build Lembo` verde.
  9. Verifica online HTTP 200 su https://doplacella.github.io/lembo/ e https://doplacella.github.io/lembo/PRIVACY
 10. Genera packaging\msix\out\Lembo_0.78.0.0_x64.msix (senza -SelfSignTest) con build-msix.ps1
     oppure tramite workflow_dispatch di .github/workflows/build-msix.yml e carica su Partner Center.
