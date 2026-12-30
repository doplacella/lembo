mod chromium_win;
mod models;
mod tracker;
mod watcher_win;

pub use models::{
    set_downloads_live_in_ultra, CompletedDownloadItem, DownloadsState, DownloadsStatePayload,
};

use models::{is_chromium_progress_enabled, set_chromium_progress_enabled, DownloadTracker};
use std::path::Path;
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter, State};
use tracker::{
    effective_total_bytes, is_path_inside_dir, now_unix_ms, now_unix_secs, scan_downloads_snapshot,
};

fn rescan_downloads(
    dir: &Path,
    tracker_arc: &Arc<Mutex<DownloadTracker>>,
    payload_arc: &Arc<Mutex<DownloadsStatePayload>>,
    emit_completions: bool,
) -> (Option<DownloadsStatePayload>, Vec<CompletedDownloadItem>) {
    let dir_str = dir.to_string_lossy().to_string();
    let Some((temps, finals)) = scan_downloads_snapshot(dir) else {
        return (None, Vec::new());
    };
    let now_ms = now_unix_ms();
    let now_unix = now_unix_secs();

    let (mut next_payload, completed, pending_lookups) = {
        let mut tracker = tracker_arc
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        let (payload, done) = tracker.update_from_snapshot(
            &dir_str,
            &temps,
            &finals,
            now_ms,
            now_unix,
            emit_completions,
        );
        let pending = if is_chromium_progress_enabled() {
            tracker.collect_pending_total_lookups(now_ms)
        } else {
            Vec::new()
        };
        (payload, done, pending)
    };

    if !pending_lookups.is_empty() {
        let (found, miss_diag) = chromium_win::lookup_chromium_totals(&dir_str, &pending_lookups);
        let mut tracker = tracker_arc
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        tracker.apply_chromium_lookup_results(&pending_lookups, &found, &miss_diag, now_ms);
        let chromium_enabled = is_chromium_progress_enabled();
        for item in &mut next_payload.active {
            let key = item.temp_path.to_ascii_lowercase();
            if let Some(entry) = tracker.prev_active.get(&key) {
                item.bytes_downloaded = entry.bytes;
                item.total_bytes =
                    effective_total_bytes(chromium_enabled, entry.bytes, entry.total_bytes);
                item.bytes_per_sec = entry.bytes_per_sec;
                item.is_stalled = entry.is_stalled;
                item.progress_source = if chromium_enabled {
                    entry.progress_source.clone()
                } else {
                    "disk · off".to_string()
                };
            }
        }
        next_payload.chromium_progress_enabled = chromium_enabled;
    }

    let changed = {
        let mut guard = payload_arc
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        if *guard != next_payload {
            *guard = next_payload.clone();
            true
        } else {
            false
        }
    };

    if changed {
        (Some(next_payload), completed)
    } else {
        (None, completed)
    }
}

pub fn init_downloads(app: &AppHandle) -> DownloadsState {
    let dir = watcher_win::resolve_downloads_folder();
    let tracker = Arc::new(Mutex::new(DownloadTracker::default()));
    let payload = Arc::new(Mutex::new(DownloadsStatePayload::default()));
    let _ = rescan_downloads(&dir, &tracker, &payload, false);

    watcher_win::spawn_watcher(app.clone(), payload.clone(), tracker.clone());

    DownloadsState { payload, tracker }
}

#[tauri::command]
pub fn get_downloads_state(state: State<'_, DownloadsState>) -> DownloadsStatePayload {
    state
        .payload
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
        .clone()
}

#[tauri::command]
pub fn refresh_downloads(
    app: AppHandle,
    state: State<'_, DownloadsState>,
) -> DownloadsStatePayload {
    let dir = watcher_win::resolve_downloads_folder();
    let (_, completed) = rescan_downloads(&dir, &state.tracker, &state.payload, true);
    let snapshot = state
        .payload
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
        .clone();
    let _ = app.emit("downloads:update", &snapshot);
    for done in completed {
        let _ = app.emit("downloads:completed", &done);
    }
    snapshot
}

#[tauri::command]
pub fn open_downloaded_file(file_path: String) {
    if file_path.chars().any(char::is_control) {
        return;
    }
    let dir = watcher_win::resolve_downloads_folder();
    let p = Path::new(&file_path);
    if !p.exists() || !p.is_file() || !is_path_inside_dir(p, &dir) {
        return;
    }
    watcher_win::open_path(&file_path);
}

#[tauri::command]
pub fn reveal_downloaded_file(file_path: String) {
    if file_path.chars().any(char::is_control) {
        return;
    }
    let dir = watcher_win::resolve_downloads_folder();
    let p = Path::new(&file_path);
    if p.exists() && is_path_inside_dir(p, &dir) {
        watcher_win::reveal_file(&file_path);
    } else if dir.exists() {
        let dir_str = dir.to_string_lossy().to_string();
        watcher_win::open_path(&dir_str);
    }
}

#[tauri::command]
pub fn clear_completed_downloads(
    app: AppHandle,
    state: State<'_, DownloadsState>,
) -> DownloadsStatePayload {
    {
        let mut tracker = state
            .tracker
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        tracker.clear_completed();
    }
    let snapshot = {
        let mut payload = state
            .payload
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        payload.recent_completed.clear();
        payload.clone()
    };
    let _ = app.emit("downloads:update", &snapshot);
    snapshot
}

#[tauri::command]
pub fn set_downloads_chromium_progress(
    enabled: bool,
    app: AppHandle,
    state: State<'_, DownloadsState>,
) -> DownloadsStatePayload {
    set_chromium_progress_enabled(enabled);
    {
        let mut tracker = state
            .tracker
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        tracker.clear_total_bytes_cache();
    }
    if !enabled {
        let snapshot = {
            let mut payload = state
                .payload
                .lock()
                .unwrap_or_else(|poisoned| poisoned.into_inner());
            payload.chromium_progress_enabled = false;
            for item in &mut payload.active {
                item.total_bytes = None;
                item.progress_source = "disk · off".to_string();
            }
            payload.clone()
        };
        let _ = app.emit("downloads:update", &snapshot);
        return snapshot;
    }

    let dir = watcher_win::resolve_downloads_folder();
    let (_, completed) = rescan_downloads(&dir, &state.tracker, &state.payload, false);
    let snapshot = state
        .payload
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
        .clone();
    let _ = app.emit("downloads:update", &snapshot);
    for done in completed {
        let _ = app.emit("downloads:completed", &done);
    }
    snapshot
}
