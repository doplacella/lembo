Fix Lembo 1.22 (r2) — Allineamento rustfmt import (hit_test.rs)
================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base: sorgenti Lembo post-Patch 1.22 + Fix 1.22 rustfmt (include entrambi gli hunk rustfmt su
`hit_test.rs`: sia gli import alle righe 15-16 sia la closure `sample` nel test alla riga 1183).
Nessuna modifica logica.

Modifiche incluse:
- [MOD] src-tauri/src/hit_test.rs (righe 15-16):
  spostato `WindowFromPoint` dopo `SetWindowPos` e prima di `GWL_EXSTYLE` secondo
  l'ordinamento rustfmt degli import di `windows::Win32::UI::WindowsAndMessaging`.
  Mantenuta la riformattazione della closure `sample` nel test
  `detects_outside_desktop_click_with_guards_and_cooldown`.
- [NEW] patch-notes/README-LEMBO-1.22-FIX-RUSTFMT-R2.txt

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
