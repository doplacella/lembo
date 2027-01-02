Fix Lembo 1.18 — Allineamento rustfmt (quickactions.rs)
========================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.18 (`lembo-patch-1.18.zip`).
Nessuna modifica logica: applica i 2 hunk segnalati da `cargo fmt --check`.

Modifiche incluse:
- [MOD] src-tauri/src/plugins/quickactions.rs (righe 459-460 e 576-577):
  spostato `run_on_mta_thread(` sulla stessa riga dell'assegnamento e aggiunto
  il ritorno a capo con virgola finale prima di `)??;` in `toggle_airplane_mode`.
- [NEW] patch-notes/README-LEMBO-1.18-FIX-RUSTFMT.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build

Metriche attese (invariate rispetto a 1.18):
- Comandi Rust univoci: 211
- Test Rust --lib: 230
- Chiavi i18n IT/EN: 1.835
