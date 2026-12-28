Lembo — Patch v218: Qualità, Code-Splitting SettingsWindow e Test Rust (Lotto 1 Roadmap)
======================================================================================
Estrai in C:\Dev (mantiene la cartella radice win-dynamic-island\ per sovrascrivere
direttamente C:\Dev\win-dynamic-island\).

Modifiche incluse (8 file del progetto + questa nota):
1. Code-splitting frontend:
   - [MOD] src/App.tsx (`SettingsWindow` caricato con `React.lazy` + `Suspense` + `PanelErrorBoundary`,
           così la finestra principale della barra non scarica né parsa il codice delle Impostazioni all'avvio).
2. Copertura test unitari Rust (+11 test -> 177 totali):
   - [MOD] src-tauri/src/plugins/filetools/images.rs (+4 test puri: `flatten_to_rgb8`, `encode_jpeg_bytes`,
           `parse_target_format`, `is_image_path`).
   - [MOD] src-tauri/src/plugins/recent_files.rs (+5 test puri: `read_u16_le`/`read_u32_le`,
           `read_null_terminated_utf16`/`ansi` incl. fallback non-UTF8, `normalize_path_lexical`,
           `classify_extension`, `format_relative_timestamp`).
   - [MOD] src-tauri/src/plugins/google/gmail.rs (estratti helper puri `classify_gmail_http_error` e
           `extract_gmail_unread_count` + 2 test unitari senza mock di rete).
3. Pulizia comandi Rust orfani (-2 comandi -> 177 univoci in `generate_handler!`):
   - [MOD] src-tauri/src/plugins/local_media.rs (rimossi `add_local_media_paths`, `open_local_media_external`
           e l'import `open_drop_shelf_item` ormai inutilizzato; `add_paths_internal` resta usato dal drop nativo).
   - [MOD] src-tauri/src/lib.rs (aggiornati import e `generate_handler!`).
4. Documentazione:
   - [MOD] README.md e HANDOFF.md (aggiornati conteggi 136 FE / 177 Rust / 177 cmd e stato code-splitting).

Nota: `tick_counter.is_multiple_of(45)` in `smtc.rs:1106` è lasciato invariato perché le toolchain
Rust recenti (1.87+) segnalano `% 45 == 0` con `clippy::manual_is_multiple_of`.

Verifica in C:\Dev\win-dynamic-island:
  cargo fmt --manifest-path src-tauri/Cargo.toml
  npm run typecheck
  npm test
  npm run build
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
