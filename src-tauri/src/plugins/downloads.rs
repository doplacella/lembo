use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Component, Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, State};

static DOWNLOADS_LIVE_IN_ULTRA: AtomicBool = AtomicBool::new(true);

const MAX_COMPLETED_ITEMS: usize = 8;
const STALLED_AFTER_MS: u64 = 4_000;
const MIN_SPEED_WINDOW_MS: u64 = 200;
const COMPLETION_TIME_SLACK_SECS: i64 = 5;

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ActiveDownloadItem {
    pub id: String,
    pub file_name: String,
    pub display_name: String,
    pub temp_path: String,
    pub bytes_downloaded: u64,
    pub bytes_per_sec: u64,
    pub started_at_unix: i64,
    pub is_stalled: bool,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CompletedDownloadItem {
    pub id: String,
    pub name: String,
    pub file_path: String,
    pub size_bytes: u64,
    pub completed_at_unix: i64,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq, Default)]
#[serde(rename_all = "camelCase")]
pub struct DownloadsStatePayload {
    pub folder_path: String,
    pub active: Vec<ActiveDownloadItem>,
    pub recent_completed: Vec<CompletedDownloadItem>,
}

#[derive(Debug, Clone)]
struct ScannedFile {
    file_name: String,
    file_path: String,
    size_bytes: u64,
    modified_secs: i64,
}

#[derive(Debug, Clone)]
struct ActiveTrackEntry {
    file_name: String,
    display_name: String,
    temp_path: String,
    bytes: u64,
    last_sample_ms: u64,
    last_growth_ms: u64,
    bytes_per_sec: u64,
    started_at_unix: i64,
    is_stalled: bool,
}

#[derive(Debug, Default)]
struct DownloadTracker {
    initialized: bool,
    prev_active: HashMap<String, ActiveTrackEntry>,
    prev_final_files: HashMap<String, (u64, i64)>,
    recent_completed: Vec<CompletedDownloadItem>,
}

pub struct DownloadsState {
    pub payload: Arc<Mutex<DownloadsStatePayload>>,
    tracker: Arc<Mutex<DownloadTracker>>,
}

pub fn set_downloads_live_in_ultra(enabled: bool) {
    DOWNLOADS_LIVE_IN_ULTRA.store(enabled, Ordering::SeqCst);
}

fn is_downloads_live_in_ultra() -> bool {
    DOWNLOADS_LIVE_IN_ULTRA.load(Ordering::SeqCst)
}

fn stable_download_id(raw: &str) -> String {
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for byte in raw.to_ascii_lowercase().bytes() {
        hash ^= u64::from(byte);
        hash = hash.wrapping_mul(0x0100_0000_01b3);
    }
    format!("{hash:016x}")
}

fn is_temp_download_ext(ext_lower: &str) -> bool {
    matches!(ext_lower, "crdownload" | "part" | "opdownload" | "download")
}

fn is_ignored_system_file(file_name_lower: &str) -> bool {
    matches!(file_name_lower, "desktop.ini" | "thumbs.db" | ".ds_store")
        || file_name_lower.ends_with(".tmp")
}

fn is_temp_download_name(file_name: &str) -> bool {
    Path::new(file_name)
        .extension()
        .and_then(|e| e.to_str())
        .map(|ext| is_temp_download_ext(&ext.to_ascii_lowercase()))
        .unwrap_or(false)
}

fn clean_download_display_name(file_name: &str) -> String {
    if let Some((stem, ext)) = file_name.rsplit_once('.') {
        let trimmed_stem = stem.trim();
        if !trimmed_stem.is_empty() && is_temp_download_ext(&ext.to_ascii_lowercase()) {
            return trimmed_stem.to_string();
        }
    }
    file_name.to_string()
}

fn now_unix_secs() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| i64::try_from(d.as_secs()).unwrap_or(i64::MAX))
        .unwrap_or(0)
}

fn now_unix_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| u64::try_from(d.as_millis()).unwrap_or(u64::MAX))
        .unwrap_or(0)
}

fn normalize_lexical(path: &Path) -> PathBuf {
    let mut out = PathBuf::new();
    for comp in path.components() {
        match comp {
            Component::CurDir => {}
            Component::ParentDir => {
                out.pop();
            }
            other => out.push(other.as_os_str()),
        }
    }
    out
}

fn is_path_inside_dir(candidate: &Path, base_dir: &Path) -> bool {
    let cand_norm = fs::canonicalize(candidate).unwrap_or_else(|_| normalize_lexical(candidate));
    let base_norm = fs::canonicalize(base_dir).unwrap_or_else(|_| normalize_lexical(base_dir));
    cand_norm.starts_with(&base_norm)
}

fn scan_downloads_snapshot(dir: &Path) -> (Vec<ScannedFile>, Vec<ScannedFile>) {
    let mut temp_files = Vec::new();
    let mut final_files = Vec::new();

    let Ok(entries) = fs::read_dir(dir) else {
        return (temp_files, final_files);
    };

    for entry in entries.flatten() {
        let path = entry.path();
        let Ok(meta) = entry.metadata() else {
            continue;
        };
        if !meta.is_file() {
            continue;
        }
        let Some(name_os) = path.file_name() else {
            continue;
        };
        let file_name = name_os.to_string_lossy().to_string();
        let file_lower = file_name.to_ascii_lowercase();
        if is_ignored_system_file(&file_lower) {
            continue;
        }
        let modified_secs = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| i64::try_from(d.as_secs()).unwrap_or(i64::MAX))
            .unwrap_or(0);
        let item = ScannedFile {
            file_name,
            file_path: path.to_string_lossy().to_string(),
            size_bytes: meta.len(),
            modified_secs,
        };
        if is_temp_download_name(&item.file_name) {
            temp_files.push(item);
        } else {
            final_files.push(item);
        }
    }

    (temp_files, final_files)
}

impl DownloadTracker {
    fn update_from_snapshot(
        &mut self,
        folder_path: &str,
        temp_files: &[ScannedFile],
        final_files: &[ScannedFile],
        now_ms: u64,
        now_unix: i64,
        emit_completions: bool,
    ) -> (DownloadsStatePayload, Vec<CompletedDownloadItem>) {
        let mut next_active_map: HashMap<String, ActiveTrackEntry> = HashMap::new();
        let mut active_display_lowers: HashSet<String> = HashSet::new();

        for tf in temp_files {
            let key = tf.file_path.to_ascii_lowercase();
            let display_name = clean_download_display_name(&tf.file_name);
            active_display_lowers.insert(display_name.to_ascii_lowercase());

            let entry = if let Some(prev) = self.prev_active.get(&key) {
                let elapsed_ms = now_ms.saturating_sub(prev.last_sample_ms);
                let (bytes_per_sec, last_growth_ms, is_stalled) = if tf.size_bytes > prev.bytes {
                    let delta = tf.size_bytes - prev.bytes;
                    let bps = if elapsed_ms >= MIN_SPEED_WINDOW_MS {
                        delta.saturating_mul(1_000) / elapsed_ms
                    } else {
                        prev.bytes_per_sec
                    };
                    (bps, now_ms, false)
                } else if tf.size_bytes < prev.bytes {
                    (0, now_ms, false)
                } else {
                    let idle_ms = now_ms.saturating_sub(prev.last_growth_ms);
                    if idle_ms >= STALLED_AFTER_MS {
                        (0, prev.last_growth_ms, true)
                    } else {
                        (prev.bytes_per_sec, prev.last_growth_ms, false)
                    }
                };

                ActiveTrackEntry {
                    file_name: tf.file_name.clone(),
                    display_name,
                    temp_path: tf.file_path.clone(),
                    bytes: tf.size_bytes,
                    last_sample_ms: now_ms,
                    last_growth_ms,
                    bytes_per_sec,
                    started_at_unix: prev.started_at_unix,
                    is_stalled,
                }
            } else {
                ActiveTrackEntry {
                    file_name: tf.file_name.clone(),
                    display_name,
                    temp_path: tf.file_path.clone(),
                    bytes: tf.size_bytes,
                    last_sample_ms: now_ms,
                    last_growth_ms: now_ms,
                    bytes_per_sec: 0,
                    started_at_unix: now_unix,
                    is_stalled: false,
                }
            };

            next_active_map.insert(key, entry);
        }

        let mut finals_by_lower: HashMap<String, &ScannedFile> = HashMap::new();
        for ff in final_files {
            finals_by_lower.insert(ff.file_name.to_ascii_lowercase(), ff);
        }

        let mut newly_completed: Vec<CompletedDownloadItem> = Vec::new();
        if self.initialized && emit_completions {
            let mut claimed_finals: HashSet<String> = HashSet::new();
            let mut disappeared: Vec<&ActiveTrackEntry> = self
                .prev_active
                .iter()
                .filter(|(k, _)| !next_active_map.contains_key(*k))
                .map(|(_, v)| v)
                .collect();
            disappeared.sort_by(|a, b| a.display_name.cmp(&b.display_name));

            for old in disappeared {
                let target_lower = old.display_name.to_ascii_lowercase();
                let exact_match = finals_by_lower.get(&target_lower).copied().filter(|f| {
                    f.size_bytes > 0
                        && !active_display_lowers.contains(&target_lower)
                        && !claimed_finals.contains(&target_lower)
                });

                let matched = exact_match.or_else(|| {
                    let mut best: Option<(&ScannedFile, u64)> = None;
                    for (name_lower, f) in &finals_by_lower {
                        if f.size_bytes == 0
                            || active_display_lowers.contains(name_lower)
                            || claimed_finals.contains(name_lower)
                        {
                            continue;
                        }
                        let is_fresh = match self.prev_final_files.get(name_lower) {
                            None => true,
                            Some((prev_size, prev_mod)) => {
                                (f.modified_secs > *prev_mod || f.size_bytes != *prev_size)
                                    && f.modified_secs
                                        >= old
                                            .started_at_unix
                                            .saturating_sub(COMPLETION_TIME_SLACK_SECS)
                            }
                        };
                        if !is_fresh {
                            continue;
                        }
                        let size_diff = f.size_bytes.abs_diff(old.bytes);
                        if best.map(|(_, d)| size_diff < d).unwrap_or(true) {
                            best = Some((*f, size_diff));
                        }
                    }
                    best.map(|(f, _)| f)
                });

                if let Some(done) = matched {
                    let done_lower = done.file_name.to_ascii_lowercase();
                    claimed_finals.insert(done_lower);
                    let item = CompletedDownloadItem {
                        id: stable_download_id(&done.file_path),
                        name: done.file_name.clone(),
                        file_path: done.file_path.clone(),
                        size_bytes: done.size_bytes,
                        completed_at_unix: now_unix,
                    };
                    newly_completed.push(item);
                }
            }

            for item in &newly_completed {
                self.record_completed(item.clone());
            }
        }

        let mut next_finals_map: HashMap<String, (u64, i64)> = HashMap::new();
        for ff in final_files {
            next_finals_map.insert(
                ff.file_name.to_ascii_lowercase(),
                (ff.size_bytes, ff.modified_secs),
            );
        }

        self.prev_active = next_active_map;
        self.prev_final_files = next_finals_map;
        self.initialized = true;

        let mut active_items: Vec<ActiveDownloadItem> = self
            .prev_active
            .values()
            .map(|e| ActiveDownloadItem {
                id: stable_download_id(&e.temp_path),
                file_name: e.file_name.clone(),
                display_name: e.display_name.clone(),
                temp_path: e.temp_path.clone(),
                bytes_downloaded: e.bytes,
                bytes_per_sec: e.bytes_per_sec,
                started_at_unix: e.started_at_unix,
                is_stalled: e.is_stalled,
            })
            .collect();
        active_items.sort_by(|a, b| {
            b.started_at_unix
                .cmp(&a.started_at_unix)
                .then_with(|| a.display_name.cmp(&b.display_name))
        });

        let payload = DownloadsStatePayload {
            folder_path: folder_path.to_string(),
            active: active_items,
            recent_completed: self.recent_completed.clone(),
        };
        (payload, newly_completed)
    }

    fn record_completed(&mut self, item: CompletedDownloadItem) {
        let lower_path = item.file_path.to_ascii_lowercase();
        self.recent_completed
            .retain(|existing| existing.file_path.to_ascii_lowercase() != lower_path);
        self.recent_completed.insert(0, item);
        if self.recent_completed.len() > MAX_COMPLETED_ITEMS {
            self.recent_completed.truncate(MAX_COMPLETED_ITEMS);
        }
    }

    fn clear_completed(&mut self) {
        self.recent_completed.clear();
    }
}

fn rescan_downloads(
    dir: &Path,
    tracker_arc: &Arc<Mutex<DownloadTracker>>,
    payload_arc: &Arc<Mutex<DownloadsStatePayload>>,
    emit_completions: bool,
) -> (Option<DownloadsStatePayload>, Vec<CompletedDownloadItem>) {
    let dir_str = dir.to_string_lossy().to_string();
    let (temps, finals) = scan_downloads_snapshot(dir);
    let now_ms = now_unix_ms();
    let now_unix = now_unix_secs();

    let (next_payload, completed) = {
        let mut tracker = tracker_arc
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        tracker.update_from_snapshot(
            &dir_str,
            &temps,
            &finals,
            now_ms,
            now_unix,
            emit_completions,
        )
    };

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

#[cfg(windows)]
mod win {
    use super::{
        is_downloads_live_in_ultra, rescan_downloads, DownloadTracker, DownloadsStatePayload,
    };
    use std::ffi::c_void;
    use std::path::{Path, PathBuf};
    use std::ptr;
    use std::sync::{Arc, Mutex};
    use std::time::Duration;
    use tauri::{AppHandle, Emitter};
    use windows::core::{w, HSTRING, PCWSTR};
    use windows::Win32::Foundation::{CloseHandle, HANDLE, WAIT_OBJECT_0};
    use windows::Win32::Storage::FileSystem::{
        CreateFileW, ReadDirectoryChangesW, FILE_FLAG_BACKUP_SEMANTICS, FILE_FLAG_OVERLAPPED,
        FILE_NOTIFY_CHANGE_FILE_NAME, FILE_NOTIFY_CHANGE_LAST_WRITE, FILE_NOTIFY_CHANGE_SIZE,
        FILE_SHARE_DELETE, FILE_SHARE_READ, FILE_SHARE_WRITE, OPEN_EXISTING,
    };
    use windows::Win32::System::Threading::{CreateEventW, ResetEvent, WaitForSingleObject};
    use windows::Win32::System::IO::{CancelIo, GetOverlappedResult, OVERLAPPED};
    use windows::Win32::UI::Shell::ShellExecuteW;
    use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

    const FILE_LIST_DIRECTORY_ACCESS: u32 = 0x0001;
    const HRESULT_ERROR_IO_PENDING: i32 = 0x8007_03E5_u32 as i32;

    #[repr(C)]
    struct Guid {
        data1: u32,
        data2: u16,
        data3: u16,
        data4: [u8; 8],
    }

    const FOLDERID_DOWNLOADS: Guid = Guid {
        data1: 0x374D_E290,
        data2: 0x123F,
        data3: 0x4565,
        data4: [0x91, 0x64, 0x39, 0xC4, 0x92, 0x5E, 0x46, 0x7B],
    };

    #[link(name = "shell32")]
    extern "system" {
        fn SHGetKnownFolderPath(
            rfid: *const Guid,
            dw_flags: u32,
            h_token: *mut c_void,
            ppsz_path: *mut *mut u16,
        ) -> i32;
    }

    #[link(name = "ole32")]
    extern "system" {
        fn CoTaskMemFree(pv: *mut c_void);
    }

    pub fn resolve_downloads_folder() -> PathBuf {
        let mut raw_ptr: *mut u16 = ptr::null_mut();
        let hr =
            unsafe { SHGetKnownFolderPath(&FOLDERID_DOWNLOADS, 0, ptr::null_mut(), &mut raw_ptr) };
        if !raw_ptr.is_null() {
            let candidate = if hr == 0 {
                let mut len = 0usize;
                while len < 32_768 && unsafe { *raw_ptr.add(len) } != 0 {
                    len += 1;
                }
                let slice = unsafe { std::slice::from_raw_parts(raw_ptr, len) };
                Some(PathBuf::from(String::from_utf16_lossy(slice)))
            } else {
                None
            };
            unsafe {
                CoTaskMemFree(raw_ptr.cast::<c_void>());
            }
            if let Some(path) = candidate {
                if path.exists() && path.is_dir() {
                    return path;
                }
            }
        }

        if let Ok(userprofile) = std::env::var("USERPROFILE") {
            let fallback = Path::new(&userprofile).join("Downloads");
            if fallback.exists() && fallback.is_dir() {
                return fallback;
            }
        }

        std::env::temp_dir()
    }

    pub fn open_path(path: &str) {
        let wide = HSTRING::from(path);
        unsafe {
            ShellExecuteW(None, w!("open"), &wide, None, None, SW_SHOWNORMAL);
        }
    }

    pub fn reveal_file(path: &str) {
        let safe = path.replace('"', "");
        let params = HSTRING::from(format!("/select,\"{safe}\""));
        unsafe {
            ShellExecuteW(
                None,
                w!("open"),
                w!("explorer.exe"),
                &params,
                None,
                SW_SHOWNORMAL,
            );
        }
    }

    pub fn spawn_watcher(
        app: AppHandle,
        payload_arc: Arc<Mutex<DownloadsStatePayload>>,
        tracker_arc: Arc<Mutex<DownloadTracker>>,
    ) {
        std::thread::spawn(move || {
            let notify_filter = FILE_NOTIFY_CHANGE_FILE_NAME
                | FILE_NOTIFY_CHANGE_LAST_WRITE
                | FILE_NOTIFY_CHANGE_SIZE;

            let Ok(event) = (unsafe { CreateEventW(None, true, false, PCWSTR::null()) }) else {
                eprintln!("[Downloads] Impossibile creare evento Win32 per ReadDirectoryChangesW.");
                return;
            };

            let mut buffer = vec![0u8; 8192];
            let mut overlapped = OVERLAPPED::default();
            let mut watched_dir: Option<(String, HANDLE)> = None;
            let mut pending = false;
            let mut was_paused = false;

            let emit_rescan = |folder: &Path, emit_completions: bool| -> bool {
                let (updated, completed) =
                    rescan_downloads(folder, &tracker_arc, &payload_arc, emit_completions);
                if let Some(ref next) = updated {
                    let _ = app.emit("downloads:update", next);
                }
                for done in completed {
                    let _ = app.emit("downloads:completed", &done);
                }
                let guard = payload_arc
                    .lock()
                    .unwrap_or_else(|poisoned| poisoned.into_inner());
                !guard.active.is_empty()
            };

            let arm_watch = |hdir: HANDLE, buf: &mut [u8], ov: &mut OVERLAPPED| -> bool {
                unsafe {
                    let _ = ResetEvent(event);
                    *ov = OVERLAPPED::default();
                    ov.hEvent = event;
                    match ReadDirectoryChangesW(
                        hdir,
                        buf.as_mut_ptr().cast::<c_void>(),
                        buf.len() as u32,
                        false,
                        notify_filter,
                        None,
                        Some(ov),
                        None,
                    ) {
                        Ok(()) => true,
                        Err(err) => err.code().0 == HRESULT_ERROR_IO_PENDING,
                    }
                }
            };

            let release_watch = |watched: &mut Option<(String, HANDLE)>,
                                 is_pending: &mut bool,
                                 ov: &mut OVERLAPPED| {
                if let Some((_, hdir)) = watched.take() {
                    unsafe {
                        if *is_pending {
                            let _ = CancelIo(hdir);
                            let mut dummy = 0u32;
                            let _ = GetOverlappedResult(hdir, &*ov, &mut dummy, true);
                            *is_pending = false;
                        }
                        let _ = ResetEvent(event);
                        let _ = CloseHandle(hdir);
                    }
                }
            };

            loop {
                if crate::is_widgets_paused() && !is_downloads_live_in_ultra() {
                    was_paused = true;
                    std::thread::sleep(Duration::from_millis(800));
                    continue;
                }

                let folder = resolve_downloads_folder();
                let folder_str = folder.to_string_lossy().to_string();

                if was_paused {
                    was_paused = false;
                    let _ = emit_rescan(&folder, false);
                }

                let needs_reopen = watched_dir
                    .as_ref()
                    .map(|(p, _)| p != &folder_str)
                    .unwrap_or(true);

                if needs_reopen {
                    release_watch(&mut watched_dir, &mut pending, &mut overlapped);
                    let wide = HSTRING::from(folder_str.as_str());
                    let open_res = unsafe {
                        CreateFileW(
                            &wide,
                            FILE_LIST_DIRECTORY_ACCESS,
                            FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE,
                            None,
                            OPEN_EXISTING,
                            FILE_FLAG_BACKUP_SEMANTICS | FILE_FLAG_OVERLAPPED,
                            HANDLE(ptr::null_mut()),
                        )
                    };
                    match open_res {
                        Ok(hdir) if !hdir.is_invalid() => {
                            if arm_watch(hdir, &mut buffer, &mut overlapped) {
                                watched_dir = Some((folder_str, hdir));
                                pending = true;
                                let _ = emit_rescan(&folder, false);
                            } else {
                                unsafe {
                                    let _ = CloseHandle(hdir);
                                }
                                std::thread::sleep(Duration::from_secs(4));
                                continue;
                            }
                        }
                        _ => {
                            std::thread::sleep(Duration::from_secs(4));
                            continue;
                        }
                    }
                }

                let has_active = {
                    let guard = payload_arc
                        .lock()
                        .unwrap_or_else(|poisoned| poisoned.into_inner());
                    !guard.active.is_empty()
                };
                let wait_ms = if has_active { 1_000 } else { 2_000 };

                if let Some(hdir) = watched_dir.as_ref().map(|(_, h)| *h) {
                    let wait = unsafe { WaitForSingleObject(event, wait_ms) };
                    if wait == WAIT_OBJECT_0 {
                        let mut bytes_transferred = 0u32;
                        unsafe {
                            let _ = GetOverlappedResult(
                                hdir,
                                &overlapped,
                                &mut bytes_transferred,
                                false,
                            );
                            let _ = ResetEvent(event);
                        }
                        pending = false;
                        // Breve attesa per completare rename atomici del browser
                        std::thread::sleep(Duration::from_millis(160));
                        let _ = emit_rescan(&folder, true);

                        if arm_watch(hdir, &mut buffer, &mut overlapped) {
                            pending = true;
                        } else {
                            release_watch(&mut watched_dir, &mut pending, &mut overlapped);
                        }
                    } else if has_active {
                        // Polling leggero ogni 1s solo mentre ci sono download attivi
                        let _ = emit_rescan(&folder, true);
                    }
                }
            }
        });
    }
}

#[cfg(not(windows))]
mod win {
    use super::{DownloadTracker, DownloadsStatePayload};
    use std::path::PathBuf;
    use std::sync::{Arc, Mutex};
    use tauri::AppHandle;

    pub fn resolve_downloads_folder() -> PathBuf {
        std::env::temp_dir()
    }

    pub fn open_path(_path: &str) {}

    pub fn reveal_file(_path: &str) {}

    pub fn spawn_watcher(
        _app: AppHandle,
        _payload_arc: Arc<Mutex<DownloadsStatePayload>>,
        _tracker_arc: Arc<Mutex<DownloadTracker>>,
    ) {
    }
}

pub fn init_downloads(app: &AppHandle) -> DownloadsState {
    let dir = win::resolve_downloads_folder();
    let tracker = Arc::new(Mutex::new(DownloadTracker::default()));
    let payload = Arc::new(Mutex::new(DownloadsStatePayload::default()));
    let _ = rescan_downloads(&dir, &tracker, &payload, false);

    win::spawn_watcher(app.clone(), payload.clone(), tracker.clone());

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
    let dir = win::resolve_downloads_folder();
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
    let dir = win::resolve_downloads_folder();
    let p = Path::new(&file_path);
    if !p.exists() || !p.is_file() || !is_path_inside_dir(p, &dir) {
        return;
    }
    win::open_path(&file_path);
}

#[tauri::command]
pub fn reveal_downloaded_file(file_path: String) {
    if file_path.chars().any(char::is_control) {
        return;
    }
    let dir = win::resolve_downloads_folder();
    let p = Path::new(&file_path);
    if p.exists() && is_path_inside_dir(p, &dir) {
        win::reveal_file(&file_path);
    } else if dir.exists() {
        let dir_str = dir.to_string_lossy().to_string();
        win::open_path(&dir_str);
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

#[cfg(test)]
mod tests {
    use super::*;

    fn sf(name: &str, size_bytes: u64, modified_secs: i64) -> ScannedFile {
        ScannedFile {
            file_name: name.to_string(),
            file_path: format!(r"C:\Users\Demo\Downloads\{name}"),
            size_bytes,
            modified_secs,
        }
    }

    #[test]
    fn classifies_temp_download_extensions_and_cleans_names() {
        assert!(is_temp_download_name("setup.exe.crdownload"));
        assert!(is_temp_download_name("archive.zip.PART"));
        assert!(is_temp_download_name("video.mp4.opdownload"));
        assert!(is_temp_download_name("bundle.dmg.download"));
        assert!(!is_temp_download_name("report.pdf"));
        assert!(!is_temp_download_name("scratch.tmp"));
        assert!(is_ignored_system_file("desktop.ini"));
        assert!(is_ignored_system_file("notes.tmp"));

        assert_eq!(
            clean_download_display_name("setup.exe.crdownload"),
            "setup.exe"
        );
        assert_eq!(clean_download_display_name("arch.zip.PART"), "arch.zip");
        assert_eq!(clean_download_display_name("plain.pdf"), "plain.pdf");
    }

    #[test]
    fn ignores_initial_existing_files_and_tracks_speed_and_stall() {
        let mut tracker = DownloadTracker::default();
        let existing = vec![sf("old.pdf", 4_096, 100)];
        let (p0, c0) = tracker.update_from_snapshot("DL", &[], &existing, 1_000, 100, false);
        assert!(p0.active.is_empty());
        assert!(c0.is_empty());

        let t1 = vec![sf("iso.bin.crdownload", 1_000_000, 110)];
        let (p1, _) = tracker.update_from_snapshot("DL", &t1, &existing, 2_000, 110, true);
        assert_eq!(p1.active.len(), 1);
        assert_eq!(p1.active[0].bytes_per_sec, 0);
        assert!(!p1.active[0].is_stalled);

        let t2 = vec![sf("iso.bin.crdownload", 3_000_000, 111)];
        let (p2, _) = tracker.update_from_snapshot("DL", &t2, &existing, 3_000, 111, true);
        assert_eq!(p2.active[0].bytes_per_sec, 2_000_000);
        assert!(!p2.active[0].is_stalled);

        let (p3, _) = tracker.update_from_snapshot("DL", &t2, &existing, 7_500, 116, true);
        assert_eq!(p3.active[0].bytes_per_sec, 0);
        assert!(p3.active[0].is_stalled);
    }

    #[test]
    fn detects_exact_completion_and_ignores_zero_byte_placeholders() {
        let mut tracker = DownloadTracker::default();
        let _ = tracker.update_from_snapshot("DL", &[], &[], 1_000, 100, false);

        // Firefox placeholder da 0 byte accanto a .part
        let temps = vec![sf("guide.pdf.part", 512_000, 105)];
        let finals_zero = vec![sf("guide.pdf", 0, 105)];
        let (p1, c1) = tracker.update_from_snapshot("DL", &temps, &finals_zero, 2_000, 105, true);
        assert_eq!(p1.active.len(), 1);
        assert!(c1.is_empty());

        let finals_done = vec![sf("guide.pdf", 1_024_000, 107)];
        let (p2, c2) = tracker.update_from_snapshot("DL", &[], &finals_done, 3_000, 107, true);
        assert!(p2.active.is_empty());
        assert_eq!(c2.len(), 1);
        assert_eq!(c2[0].name, "guide.pdf");
        assert_eq!(c2[0].size_bytes, 1_024_000);
    }

    #[test]
    fn detects_unconfirmed_chrome_rename_completion() {
        let mut tracker = DownloadTracker::default();
        let old = vec![sf("existing.txt", 100, 90)];
        let _ = tracker.update_from_snapshot("DL", &[], &old, 1_000, 100, false);

        let temps = vec![sf("Unconfirmed 48219.crdownload", 2_500_000, 105)];
        let _ = tracker.update_from_snapshot("DL", &temps, &old, 2_000, 105, true);

        let finals = vec![
            sf("existing.txt", 100, 90),
            sf("installer.msi", 2_600_000, 108),
        ];
        let (p2, c2) = tracker.update_from_snapshot("DL", &[], &finals, 3_000, 108, true);
        assert!(p2.active.is_empty());
        assert_eq!(c2.len(), 1);
        assert_eq!(c2[0].name, "installer.msi");
    }

    #[test]
    fn ignores_cancelled_download_and_caps_completed_history() {
        let mut tracker = DownloadTracker::default();
        let _ = tracker.update_from_snapshot("DL", &[], &[], 1_000, 100, false);

        let temps = vec![sf("aborted.zip.crdownload", 500, 102)];
        let _ = tracker.update_from_snapshot("DL", &temps, &[], 2_000, 102, true);
        let (p_cancel, c_cancel) = tracker.update_from_snapshot("DL", &[], &[], 3_000, 103, true);
        assert!(p_cancel.active.is_empty());
        assert!(c_cancel.is_empty());

        for i in 0..10 {
            let item = CompletedDownloadItem {
                id: format!("id-{i}"),
                name: format!("file-{i}.zip"),
                file_path: format!(r"C:\Downloads\file-{i}.zip"),
                size_bytes: 1024,
                completed_at_unix: 200 + i,
            };
            tracker.record_completed(item);
        }
        assert_eq!(tracker.recent_completed.len(), MAX_COMPLETED_ITEMS);
        assert_eq!(tracker.recent_completed[0].name, "file-9.zip");
        tracker.clear_completed();
        assert!(tracker.recent_completed.is_empty());
    }

    #[test]
    fn validates_paths_stay_inside_downloads_dir() {
        let base = Path::new("dir/Downloads");
        assert!(is_path_inside_dir(Path::new("dir/Downloads/app.exe"), base));
        assert!(!is_path_inside_dir(
            Path::new("dir/Downloads/../Windows/cmd.exe"),
            base
        ));
        assert!(!is_path_inside_dir(Path::new("other/app.exe"), base));
    }
}
