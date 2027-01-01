Fix Lembo 1.15 — Allineamento rustfmt (battery.rs)
====================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.15 (`lembo-patch-1.15.zip`).
Nessuna modifica logica: applica il diff esatto segnalato da `cargo fmt --check` in CI.

Modifiche incluse:
- [MOD] src-tauri/src/plugins/battery.rs (righe 386-390): espanso su multi-riga il blocco
  `if reading_mode { ... } else { ... }` dentro `build_gamma_ramp`.
- [NEW] patch-notes/README-LEMBO-1.15-FIX-RUSTFMT.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build

Metriche attese (invariate rispetto a 1.15):
- Comandi Rust univoci: 211
- Test Rust --lib: 228
- Chiavi i18n IT/EN: 1.833
