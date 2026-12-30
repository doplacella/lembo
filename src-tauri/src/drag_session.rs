use crate::hit_test::{is_point_in_drag_hit_box, SharedHitBox, SharedWindowTransform};
use crate::plugins::dropshelf::append_paths_internal;
use crate::plugins::local_media::add_paths_internal as add_local_media_paths_internal;
use crate::{apply_widgets_paused_state, is_widgets_paused};
use serde::Serialize;
use std::sync::atomic::{AtomicBool, AtomicU8, Ordering};
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, DragDropEvent, Emitter, PhysicalPosition};

const DROP_TARGET_DROPSHELF: u8 = 0;
const DROP_TARGET_FILETOOLS: u8 = 1;
const DROP_TARGET_MEDIA: u8 = 2;
static ACTIVE_DROP_TARGET: AtomicU8 = AtomicU8::new(DROP_TARGET_DROPSHELF);
#[derive(Debug, Clone, Copy)]
struct DragSessionState {
    inside_bar: bool,
    woke_from_ultra: bool,
    wake_ms: u64,
    restore_gen: u64,
    restore_pending: bool,
}

static DRAG_SESSION_ACTIVE: AtomicBool = AtomicBool::new(false);
static DRAG_SESSION: Mutex<DragSessionState> = Mutex::new(DragSessionState {
    inside_bar: false,
    woke_from_ultra: false,
    wake_ms: 0,
    restore_gen: 0,
    restore_pending: false,
});
const ULTRA_DROP_OPEN_DELAY_MS: u64 = 260;
const ULTRA_DRAG_LEAVE_RESTORE_DELAY_MS: u64 = 180;

fn lock_drag_session() -> std::sync::MutexGuard<'static, DragSessionState> {
    DRAG_SESSION
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

fn sync_drag_session_active(session: &DragSessionState) {
    let active = session.inside_bar || session.woke_from_ultra;
    DRAG_SESSION_ACTIVE.store(active, Ordering::SeqCst);
}

pub(crate) fn has_active_drag_session() -> bool {
    DRAG_SESSION_ACTIVE.load(Ordering::Acquire)
}

fn cancel_pending_restore(session: &mut DragSessionState) {
    if session.restore_pending {
        session.restore_pending = false;
        session.restore_gen = session.restore_gen.wrapping_add(1);
    }
}

fn begin_restore_schedule(session: &mut DragSessionState) -> Option<u64> {
    if session.inside_bar || !session.woke_from_ultra || session.restore_pending {
        return None;
    }
    session.restore_gen = session.restore_gen.wrapping_add(1);
    session.restore_pending = true;
    Some(session.restore_gen)
}

pub(crate) fn reset_drag_ultra_restore_state() {
    let mut session = lock_drag_session();
    cancel_pending_restore(&mut session);
    session.woke_from_ultra = false;
    session.wake_ms = 0;
    sync_drag_session_active(&session);
}

fn should_restore_ultra_after_drag_exit(
    inside_bar: bool,
    woke_from_ultra: bool,
    is_paused: bool,
) -> bool {
    !inside_bar && woke_from_ultra && !is_paused
}

fn should_restore_ultra_on_drop(
    inside_bar: bool,
    paths_empty: bool,
    woke_from_ultra: bool,
    is_paused: bool,
) -> bool {
    (!inside_bar || paths_empty) && woke_from_ultra && !is_paused
}

fn now_epoch_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| u64::try_from(d.as_millis()).unwrap_or(u64::MAX))
        .unwrap_or(0)
}

fn resolve_effective_drop_target(force_dropshelf: bool, is_paused: bool, active_target: u8) -> u8 {
    if force_dropshelf || is_paused {
        DROP_TARGET_DROPSHELF
    } else {
        active_target
    }
}

fn emit_all_drag_over_false(app: &AppHandle) {
    let _ = app.emit("filetools:drag-over", false);
    let _ = app.emit("dropshelf:drag-over", false);
    let _ = app.emit("localmedia:drag-over", false);
}

fn emit_drag_over_for_target(app: &AppHandle, target: u8) {
    match target {
        DROP_TARGET_FILETOOLS => {
            let _ = app.emit("filetools:drag-over", true);
        }
        DROP_TARGET_MEDIA => {
            let _ = app.emit("localmedia:drag-over", true);
        }
        _ => {
            let _ = app.emit("dropshelf:drag-over", true);
        }
    }
}

fn is_drag_position_inside(
    position: PhysicalPosition<f64>,
    hit_box: &SharedHitBox,
    transform: &SharedWindowTransform,
) -> bool {
    let rect = *hit_box.lock().unwrap();
    let tf = *transform.lock().unwrap();
    let scale = if tf.scale_factor.is_finite() && tf.scale_factor > 0.0 {
        tf.scale_factor
    } else {
        1.0
    };
    is_point_in_drag_hit_box(position.x / scale, position.y / scale, rect)
}

fn finish_drag_ultra_restore_on_main(app: &AppHandle, my_gen: u64) {
    let should_restore = {
        let mut session = lock_drag_session();
        if session.restore_pending && session.restore_gen == my_gen {
            session.restore_pending = false;
            let can_restore = should_restore_ultra_after_drag_exit(
                session.inside_bar,
                session.woke_from_ultra,
                is_widgets_paused(),
            );
            if !session.inside_bar {
                session.woke_from_ultra = false;
                session.wake_ms = 0;
            }
            sync_drag_session_active(&session);
            can_restore
        } else {
            false
        }
    };
    if should_restore {
        emit_all_drag_over_false(app);
        apply_widgets_paused_state(app, true);
    }
}

fn schedule_drag_ultra_restore(app: &AppHandle, my_gen: u64, delay_ms: u64) {
    if delay_ms == 0 {
        let app_for_main = app.clone();
        let _ = app.run_on_main_thread(move || {
            finish_drag_ultra_restore_on_main(&app_for_main, my_gen);
        });
        return;
    }
    let app_clone = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(delay_ms));
        let app_for_main = app_clone.clone();
        let _ = app_clone.run_on_main_thread(move || {
            finish_drag_ultra_restore_on_main(&app_for_main, my_gen);
        });
    });
}

/// Fallback richiamato dal polling `hit_test.rs` quando OLE/WebView2 non invia
/// `DragLeave` o `DragOver` fuori dalla barra (es. dopo `WS_EX_TRANSPARENT`).
pub(crate) fn trigger_drag_exit_fallback(app: &AppHandle) {
    let (was_inside, restore_gen) = {
        let mut session = lock_drag_session();
        let prev_inside = session.inside_bar;
        session.inside_bar = false;
        let next_gen = begin_restore_schedule(&mut session);
        sync_drag_session_active(&session);
        (prev_inside, next_gen)
    };
    if was_inside {
        emit_all_drag_over_false(app);
    }
    if let Some(my_gen) = restore_gen {
        schedule_drag_ultra_restore(app, my_gen, ULTRA_DRAG_LEAVE_RESTORE_DELAY_MS);
    }
}

/// Fallback richiamato dal polling `hit_test.rs` se il tasto sinistro viene rilasciato
/// (o il drag annullato con Esc) senza un successivo evento `Drop`/`Leave`.
pub(crate) fn trigger_drag_cancel_fallback(app: &AppHandle) {
    let (had_drag_state, restore_gen) = {
        let mut session = lock_drag_session();
        let had = session.inside_bar || session.woke_from_ultra;
        session.inside_bar = false;
        let next_gen = if session.woke_from_ultra {
            session.restore_gen = session.restore_gen.wrapping_add(1);
            session.restore_pending = true;
            Some(session.restore_gen)
        } else {
            cancel_pending_restore(&mut session);
            None
        };
        sync_drag_session_active(&session);
        (had, next_gen)
    };
    if had_drag_state {
        emit_all_drag_over_false(app);
    }
    if let Some(my_gen) = restore_gen {
        schedule_drag_ultra_restore(app, my_gen, 0);
    }
}

fn emit_dropshelf_open_respecting_wake(app: &AppHandle, woke_from_ultra: bool, woke_at: u64) {
    if woke_from_ultra {
        let elapsed = if woke_at > 0 {
            now_epoch_ms().saturating_sub(woke_at)
        } else {
            0
        };
        if elapsed < ULTRA_DROP_OPEN_DELAY_MS {
            let wait_ms = ULTRA_DROP_OPEN_DELAY_MS - elapsed;
            let app_clone = app.clone();
            std::thread::spawn(move || {
                std::thread::sleep(Duration::from_millis(wait_ms));
                let _ = app_clone.emit("dropshelf:open", ());
            });
            return;
        }
    }
    let _ = app.emit("dropshelf:open", ());
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ActiveDragStatePayload {
    active: bool,
    target: &'static str,
    woke_from_ultra: bool,
}

fn build_active_drag_state_payload(
    inside_bar: bool,
    woke_from_ultra: bool,
    is_paused: bool,
    active_target: u8,
) -> ActiveDragStatePayload {
    let effective_target = resolve_effective_drop_target(woke_from_ultra, is_paused, active_target);
    let target = match effective_target {
        DROP_TARGET_FILETOOLS => "filetools",
        DROP_TARGET_MEDIA => "media",
        _ => "dropshelf",
    };
    ActiveDragStatePayload {
        active: inside_bar,
        target,
        woke_from_ultra,
    }
}

pub(crate) fn get_active_drag_state_payload() -> ActiveDragStatePayload {
    let session = lock_drag_session();
    build_active_drag_state_payload(
        session.inside_bar,
        session.woke_from_ultra,
        is_widgets_paused(),
        ACTIVE_DROP_TARGET.load(Ordering::SeqCst),
    )
}

pub(crate) fn set_active_drop_target_by_name(target: &str) {
    let code = match target {
        "filetools" => DROP_TARGET_FILETOOLS,
        "media" => DROP_TARGET_MEDIA,
        _ => DROP_TARGET_DROPSHELF,
    };
    ACTIVE_DROP_TARGET.store(code, Ordering::SeqCst);
}

pub(crate) fn handle_main_drag_drop_event(
    app: &AppHandle,
    drag_event: &DragDropEvent,
    hit_box: &SharedHitBox,
    transform: &SharedWindowTransform,
) {
    match drag_event {
        DragDropEvent::Enter { position, .. } => {
            let inside = is_drag_position_inside(*position, hit_box, transform);
            if !inside {
                let restore_gen = {
                    let mut session = lock_drag_session();
                    session.inside_bar = false;
                    let next_gen = begin_restore_schedule(&mut session);
                    sync_drag_session_active(&session);
                    next_gen
                };
                emit_all_drag_over_false(app);
                if let Some(my_gen) = restore_gen {
                    schedule_drag_ultra_restore(
                        app,
                        my_gen,
                        ULTRA_DRAG_LEAVE_RESTORE_DELAY_MS,
                    );
                }
            } else {
                let was_paused = is_widgets_paused();
                let woke_from_ultra = {
                    let mut session = lock_drag_session();
                    let preserve_wake = session.restore_pending;
                    cancel_pending_restore(&mut session);
                    session.inside_bar = true;
                    if was_paused {
                        session.woke_from_ultra = true;
                        session.wake_ms = now_epoch_ms();
                    } else if !preserve_wake {
                        session.woke_from_ultra = false;
                        session.wake_ms = 0;
                    }
                    sync_drag_session_active(&session);
                    session.woke_from_ultra
                };
                if was_paused {
                    ACTIVE_DROP_TARGET.store(DROP_TARGET_DROPSHELF, Ordering::SeqCst);
                    apply_widgets_paused_state(app, false);
                }
                let drop_target = resolve_effective_drop_target(
                    woke_from_ultra,
                    false,
                    ACTIVE_DROP_TARGET.load(Ordering::SeqCst),
                );
                emit_drag_over_for_target(app, drop_target);
            }
        }
        DragDropEvent::Over { position } => {
            let inside = is_drag_position_inside(*position, hit_box, transform);
            let (was_inside, woke_from_ultra, restore_gen) = {
                let mut session = lock_drag_session();
                let prev_inside = session.inside_bar;
                session.inside_bar = inside;
                let next_gen = if inside {
                    cancel_pending_restore(&mut session);
                    None
                } else {
                    begin_restore_schedule(&mut session)
                };
                sync_drag_session_active(&session);
                (prev_inside, session.woke_from_ultra, next_gen)
            };
            if inside && !was_inside {
                let was_paused = is_widgets_paused();
                let effective_wake = if was_paused {
                    let mut session = lock_drag_session();
                    session.woke_from_ultra = true;
                    session.wake_ms = now_epoch_ms();
                    sync_drag_session_active(&session);
                    true
                } else {
                    woke_from_ultra
                };
                if was_paused {
                    ACTIVE_DROP_TARGET.store(DROP_TARGET_DROPSHELF, Ordering::SeqCst);
                    apply_widgets_paused_state(app, false);
                }
                let drop_target = resolve_effective_drop_target(
                    effective_wake,
                    false,
                    ACTIVE_DROP_TARGET.load(Ordering::SeqCst),
                );
                emit_drag_over_for_target(app, drop_target);
            } else if !inside {
                if was_inside {
                    emit_all_drag_over_false(app);
                }
                if let Some(my_gen) = restore_gen {
                    schedule_drag_ultra_restore(
                        app,
                        my_gen,
                        ULTRA_DRAG_LEAVE_RESTORE_DELAY_MS,
                    );
                }
            }
        }
        DragDropEvent::Drop { paths, position } => {
            let inside = is_drag_position_inside(*position, hit_box, transform);
            let was_paused = is_widgets_paused();
            let (prev_woke, prev_wake_ms) = {
                let mut session = lock_drag_session();
                let prev = (session.woke_from_ultra, session.wake_ms);
                cancel_pending_restore(&mut session);
                session.inside_bar = false;
                session.woke_from_ultra = false;
                session.wake_ms = 0;
                sync_drag_session_active(&session);
                prev
            };
            emit_all_drag_over_false(app);
            if !inside || paths.is_empty() {
                if should_restore_ultra_on_drop(
                    inside,
                    paths.is_empty(),
                    prev_woke,
                    was_paused,
                ) {
                    apply_widgets_paused_state(app, true);
                }
            } else {
                let woke_from_ultra = prev_woke || was_paused;
                let drop_target = resolve_effective_drop_target(
                    prev_woke,
                    was_paused,
                    ACTIVE_DROP_TARGET.load(Ordering::SeqCst),
                );
                let wake_ms = if was_paused {
                    let now = now_epoch_ms();
                    ACTIVE_DROP_TARGET.store(DROP_TARGET_DROPSHELF, Ordering::SeqCst);
                    apply_widgets_paused_state(app, false);
                    now
                } else {
                    prev_wake_ms
                };
                match drop_target {
                    DROP_TARGET_FILETOOLS => {
                        let str_paths: Vec<String> = paths
                            .iter()
                            .map(|p| p.to_string_lossy().to_string())
                            .collect();
                        let _ = app.emit("filetools:files-dropped", str_paths);
                    }
                    DROP_TARGET_MEDIA => {
                        let app_clone = app.clone();
                        let paths_owned = paths.clone();
                        tauri::async_runtime::spawn_blocking(move || {
                            let res = add_local_media_paths_internal(
                                &app_clone,
                                &paths_owned,
                            );
                            let _ = app_clone.emit("localmedia:dropped", res);
                        });
                    }
                    _ => {
                        let _ = append_paths_internal(app, paths);
                        emit_dropshelf_open_respecting_wake(
                            app,
                            woke_from_ultra,
                            wake_ms,
                        );
                    }
                }
            }
        }
        DragDropEvent::Leave => {
            let restore_gen = {
                let mut session = lock_drag_session();
                session.inside_bar = false;
                let next_gen = begin_restore_schedule(&mut session);
                sync_drag_session_active(&session);
                next_gen
            };
            emit_all_drag_over_false(app);
            if let Some(my_gen) = restore_gen {
                schedule_drag_ultra_restore(
                    app,
                    my_gen,
                    ULTRA_DRAG_LEAVE_RESTORE_DELAY_MS,
                );
            }
        }
        _ => {}
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn routes_ultra_compact_drops_to_dropshelf_even_with_stale_target() {
        use super::{
            resolve_effective_drop_target, DROP_TARGET_DROPSHELF, DROP_TARGET_FILETOOLS,
            DROP_TARGET_MEDIA,
        };

        assert_eq!(
            resolve_effective_drop_target(true, false, DROP_TARGET_FILETOOLS),
            DROP_TARGET_DROPSHELF
        );
        assert_eq!(
            resolve_effective_drop_target(false, true, DROP_TARGET_MEDIA),
            DROP_TARGET_DROPSHELF
        );
        assert_eq!(
            resolve_effective_drop_target(false, false, DROP_TARGET_FILETOOLS),
            DROP_TARGET_FILETOOLS
        );
        assert_eq!(
            resolve_effective_drop_target(false, false, DROP_TARGET_MEDIA),
            DROP_TARGET_MEDIA
        );
        assert_eq!(
            resolve_effective_drop_target(false, false, DROP_TARGET_DROPSHELF),
            DROP_TARGET_DROPSHELF
        );
    }

    #[test]
    fn restores_ultra_compact_after_drag_exit_or_cancelled_drop() {
        use super::{
            begin_restore_schedule, cancel_pending_restore, should_restore_ultra_after_drag_exit,
            should_restore_ultra_on_drop, DragSessionState,
        };

        assert!(should_restore_ultra_after_drag_exit(false, true, false));
        assert!(!should_restore_ultra_after_drag_exit(true, true, false));
        assert!(!should_restore_ultra_after_drag_exit(false, false, false));
        assert!(!should_restore_ultra_after_drag_exit(false, true, true));

        assert!(should_restore_ultra_on_drop(false, false, true, false));
        assert!(should_restore_ultra_on_drop(true, true, true, false));
        assert!(!should_restore_ultra_on_drop(true, false, true, false));
        assert!(!should_restore_ultra_on_drop(false, false, false, false));
        assert!(!should_restore_ultra_on_drop(false, false, true, true));

        let mut session = DragSessionState {
            inside_bar: false,
            woke_from_ultra: true,
            wake_ms: 100,
            restore_gen: 0,
            restore_pending: false,
        };
        let first_gen = begin_restore_schedule(&mut session);
        assert_eq!(first_gen, Some(1));
        assert_eq!(begin_restore_schedule(&mut session), None);
        cancel_pending_restore(&mut session);
        assert!(!session.restore_pending);
        assert_eq!(begin_restore_schedule(&mut session), Some(3));
    }

    #[test]
    fn builds_active_drag_state_payload_forcing_dropshelf_after_ultra_wake() {
        use super::{
            build_active_drag_state_payload, ActiveDragStatePayload, DROP_TARGET_DROPSHELF,
            DROP_TARGET_FILETOOLS, DROP_TARGET_MEDIA,
        };

        assert_eq!(
            build_active_drag_state_payload(true, true, false, DROP_TARGET_FILETOOLS),
            ActiveDragStatePayload {
                active: true,
                target: "dropshelf",
                woke_from_ultra: true,
            }
        );
        assert_eq!(
            build_active_drag_state_payload(true, false, false, DROP_TARGET_MEDIA),
            ActiveDragStatePayload {
                active: true,
                target: "media",
                woke_from_ultra: false,
            }
        );
        assert_eq!(
            build_active_drag_state_payload(false, false, false, DROP_TARGET_DROPSHELF),
            ActiveDragStatePayload {
                active: false,
                target: "dropshelf",
                woke_from_ultra: false,
            }
        );
    }
}
