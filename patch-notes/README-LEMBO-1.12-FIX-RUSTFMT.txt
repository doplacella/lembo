Fix Lembo 1.12 — Allineamento rustfmt (active_modules.rs e lib.rs)
====================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.12 (`lembo-patch-1.12-phase4b-canvas1360-and-backend-sync.zip`).
Nessuna modifica logica: applica esattamente i 3 diff segnalati da `cargo fmt --check`.

Modifiche incluse:
- [MOD] src-tauri/src/active_modules.rs:
  - Righe 110-112: spezzata la catena `.map(...).unwrap_or(true)` su 3 righe.
  - Righe 154-157: spezzata la catena `ALL_CAPABILITY_IDS.iter().map(...).collect()` su 4 righe.
- [MOD] src-tauri/src/lib.rs:
  - Righe 31-32: spostato `SharedHitBox` sulla seconda riga di `use hit_test::{...}`.
- [NEW] patch-notes/README-LEMBO-1.12-FIX-RUSTFMT.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build

Metriche attese (invariate rispetto a 1.12):
- Comandi Rust univoci: 209
- Test Rust --lib: 227
- Test frontend: 178
- Chiavi i18n IT/EN: 1.805
