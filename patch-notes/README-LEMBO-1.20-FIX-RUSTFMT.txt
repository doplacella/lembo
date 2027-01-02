Fix Lembo 1.20 — Allineamento rustfmt (whatsapp.rs)
====================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: sorgenti Lembo post-Patch 1.20 (`lembo-patch-1.20.zip`).
Nessuna modifica logica: applica l'unico hunk segnalato da `cargo fmt --check`.

Modifiche incluse:
- [MOD] src-tauri/src/plugins/whatsapp.rs (riga 1151):
  riunito su una sola riga l'assegnamento
  `let (ws, wg, wm, wts, wsrc) = parse_message_toast_xml(tg_web, 101).expect("telegram web");`
  nel test `parses_telegram_desktop_and_web_toast_xml` (98 caratteri, entro il limite rustfmt 100).
- [NEW] patch-notes/README-LEMBO-1.20-FIX-RUSTFMT.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build

Metriche attese (invariate rispetto a 1.20):
- Comandi Rust univoci: 213
- Test Rust --lib: 233
- Chiavi i18n IT/EN: 1.860
- Widget modulari: 15
