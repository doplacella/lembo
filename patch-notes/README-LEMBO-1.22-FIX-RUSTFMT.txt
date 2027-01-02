Fix Lembo 1.22 — Allineamento rustfmt (hit_test.rs)
====================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.22 (`lembo-patch-1.22.zip`).
Nessuna modifica logica: applica l'unico hunk segnalato da `cargo fmt --check`.

Modifiche incluse:
- [MOD] src-tauri/src/hit_test.rs (riga 1185):
  riformattata la closure `sample` nel test
  `detects_outside_desktop_click_with_guards_and_cooldown` con firma su una riga
  e blocco `{ OutsideClickSample { ... } }` secondo le regole rustfmt.
- [NEW] patch-notes/README-LEMBO-1.22-FIX-RUSTFMT.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build

Metriche attese (invariate rispetto a 1.22):
- Comandi Rust univoci: 213
- Test Rust --lib: 234
- Chiavi i18n IT/EN: 1.869
- Widget modulari: 15
