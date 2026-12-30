Patch Lembo 0.88 — Batch A4 (Refactoring modulare src-tauri/src/lib.rs)
=========================================================================

Radice interna: win-dynamic-island/ (estrai in C:\Dev per aggiornare C:\Dev\win-dynamic-island\)
Base richiesta: patch 0.86.0.0 + Batch A3 (lembo-patch-0.87-refactor-a3-rust-plugins.zip +
lembo-fix-a3-unused-fmt.zip) gia' applicati.

Obiettivo (refactoring puro, zero cambi funzionali):
- Riduce `src-tauri/src/lib.rs` da 2.413 righe (85.032 B) a 1.188 righe (41.214 B, -51%)
  estraendo 4 moduli focalizzati e mantenendo invariati Cargo.toml, Cargo.lock, plugins/,
  i 206 comandi Tauri univoci, i 223 test Rust (`--lib`) e le API interne usate da `hit_test.rs`.
- Nessun vecchio file `.rs` da rimuovere (non servono `Remove-Item` / `git rm`).

File inclusi (5 sorgenti Rust + questa nota in patch-notes/ = 6 voci):
1. [NEW] src-tauri/src/bar_zoom.rs (100 L, 3.514 B, 2 `#[test]`)
   - Costanti `BAR_ZOOM_*`, `default_bar_zoom`, `clamp_bar_zoom`, `compute_auto_bar_zoom`,
     `resolve_effective_bar_zoom`.
2. [NEW] src-tauri/src/energy_saver.rs (117 L, 3.217 B, 1 `#[test]`)
   - `EnergySaverThresholdPayload`, `clamp_energy_saver_threshold`,
     `read_windows_energy_saver_threshold` (`use std::ffi::c_void;` dentro `#[cfg(windows)]`),
     `read_energy_saver_threshold_payload`.
3. [NEW] src-tauri/src/drag_session.rs (584 L, 20.790 B, 3 `#[test]`)
   - Stato drag/drop (`DragSessionState`, `DROP_TARGET_*`), `has_active_drag_session`,
     `trigger_drag_exit_fallback`, `trigger_drag_cancel_fallback`,
     `reset_drag_ultra_restore_state`, `ActiveDragStatePayload`, `get_active_drag_state_payload`,
     `set_active_drop_target_by_name`, `handle_main_drag_drop_event` (parametrizzato su
     `hit_box` e `transform`).
4. [NEW] src-tauri/src/top_dock_win.rs (494 L, 16.280 B, 1 `#[test]`)
   - Statiche lock/frame, costanti `WM_*`/`DWMWA_*`, struct `#[repr(C)]`, dichiarazioni
     `extern "system"` (`dwmapi`, `user32`, `gdi32`), `top_dock_wndproc`, `install_top_dock_hook`,
     `enforce_frameless_and_clear`, `schedule_deferred_frame_clear`, `lock_window_position`,
     `unlock_window_position`.
5. [MOD] src-tauri/src/lib.rs (1.188 L. 41.214 B, 16 `#[tauri::command]`)
   - Dichiarazioni `mod`, wrapper sottili per `get_energy_saver_threshold`, `get_active_drag_state`
     e `set_active_drop_target`, `pub(crate) fn apply_widgets_paused_state`, re-export
     `pub(crate) use drag_session::{...};` per `hit_test.rs`, `PersistedSettings`, layout monitor,
     `show_settings_window`, `exit_application`, `SingleInstanceGuard`, `run()` e
     `generate_handler![]` (206 comandi univoci).
6. [NEW] patch-notes/README-LEMBO-0.88-REFACTOR-A4.txt

Verifica su Windows (in C:\Dev\win-dynamic-island):
  cargo check --manifest-path src-tauri/Cargo.toml --locked
  cargo fmt --manifest-path src-tauri/Cargo.toml --check
  cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
  cargo test --manifest-path src-tauri/Cargo.toml --lib
  npm run typecheck
  npm test
  npm run build

Metriche attese (invariate rispetto alla 0.86.0.0 / Batch A3):
- Comandi Rust univoci: 206
- Test Rust --lib: 223 (7 spostati da lib.rs: 2 bar_zoom + 1 energy_saver + 3 drag_session + 1 top_dock_win)
- Test frontend: 167
- Chiavi i18n IT/EN: 1.534
