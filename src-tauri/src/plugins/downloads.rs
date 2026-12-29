use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Component, Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, State};

static DOWNLOADS_LIVE_IN_ULTRA: AtomicBool = AtomicBool::new(true);
static CHROMIUM_PROGRESS_ENABLED: AtomicBool = AtomicBool::new(false);

const MAX_COMPLETED_ITEMS: usize = 8;
const STALLED_AFTER_MS: u64 = 4_000;
const MIN_SPEED_WINDOW_MS: u64 = 200;
const COMPLETION_TIME_SLACK_SECS: i64 = 5;
const CHROMIUM_LOOKUP_RETRY_MS: u64 = 2_500;
const CHROMIUM_MAX_LOOKUP_ATTEMPTS: u8 = 8;

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ActiveDownloadItem {
    pub id: String,
    pub file_name: String,
    pub display_name: String,
    pub temp_path: String,
    pub bytes_downloaded: u64,
    pub total_bytes: Option<u64>,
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
    pub chromium_progress_enabled: bool,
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
    total_bytes: Option<u64>,
    last_sample_ms: u64,
    last_growth_ms: u64,
    bytes_per_sec: u64,
    started_at_unix: i64,
    is_stalled: bool,
}

#[derive(Debug, Clone, Default)]
struct TotalBytesCacheEntry {
    total_bytes: Option<u64>,
    last_attempt_ms: u64,
    attempts: u8,
}

#[derive(Debug, Clone, PartialEq, Eq)]
struct ChromiumDownloadRow {
    current_path: String,
    target_path: String,
    total_bytes: u64,
}

#[derive(Debug, Clone)]
struct PendingTotalLookup {
    key: String,
    temp_path: String,
    display_name: String,
    bytes_downloaded: u64,
}

#[derive(Debug, Default)]
struct DownloadTracker {
    initialized: bool,
    prev_active: HashMap<String, ActiveTrackEntry>,
    prev_final_files: HashMap<String, (u64, i64)>,
    recent_completed: Vec<CompletedDownloadItem>,
    total_bytes_cache: HashMap<String, TotalBytesCacheEntry>,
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

fn is_chromium_progress_enabled() -> bool {
    CHROMIUM_PROGRESS_ENABLED.load(Ordering::SeqCst)
}

fn is_chromium_temp_ext(file_name: &str) -> bool {
    Path::new(file_name)
        .extension()
        .and_then(|e| e.to_str())
        .map(|ext| {
            matches!(
                ext.to_ascii_lowercase().as_str(),
                "crdownload" | "opdownload"
            )
        })
        .unwrap_or(false)
}

fn normalize_match_path(raw: &str) -> String {
    let trimmed = raw.trim().replace('/', "\\");
    let stripped = trimmed.strip_prefix("\\\\?\\").unwrap_or(trimmed.as_str());
    stripped.trim_end_matches('\\').to_ascii_lowercase()
}

fn is_unconfirmed_temp_name(display_name: &str) -> bool {
    let lower = display_name.to_ascii_lowercase();
    if !lower.starts_with("unconfirmed ") {
        return false;
    }
    lower.ends_with(".crdownload") || !lower.contains('.')
}

fn effective_total_bytes(
    enabled: bool,
    bytes_downloaded: u64,
    cached_total: Option<u64>,
) -> Option<u64> {
    if !enabled {
        return None;
    }
    let total = cached_total?;
    if total == 0 || bytes_downloaded > total {
        return None;
    }
    Some(total)
}

fn match_chromium_total_bytes(
    rows: &[ChromiumDownloadRow],
    downloads_dir: &str,
    temp_path: &str,
    display_name: &str,
    bytes_downloaded: u64,
) -> Option<u64> {
    let norm_temp = normalize_match_path(temp_path);
    for row in rows {
        if row.total_bytes == 0 || bytes_downloaded > row.total_bytes {
            continue;
        }
        if !row.current_path.is_empty() && normalize_match_path(&row.current_path) == norm_temp {
            return Some(row.total_bytes);
        }
    }

    if is_unconfirmed_temp_name(display_name) {
        return None;
    }
    let expected_target = Path::new(downloads_dir).join(display_name);
    let norm_target = normalize_match_path(&expected_target.to_string_lossy());
    for row in rows {
        if row.total_bytes == 0 || bytes_downloaded > row.total_bytes {
            continue;
        }
        if !row.target_path.is_empty() && normalize_match_path(&row.target_path) == norm_target {
            return Some(row.total_bytes);
        }
    }
    None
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
        let chromium_enabled = is_chromium_progress_enabled();
        let mut next_active_map: HashMap<String, ActiveTrackEntry> = HashMap::new();
        let mut active_display_lowers: HashSet<String> = HashSet::new();

        for tf in temp_files {
            let key = tf.file_path.to_ascii_lowercase();
            let display_name = clean_download_display_name(&tf.file_name);
            active_display_lowers.insert(display_name.to_ascii_lowercase());

            let cached_total = self.total_bytes_cache.get(&key).and_then(|c| c.total_bytes);
            let total_bytes = effective_total_bytes(chromium_enabled, tf.size_bytes, cached_total);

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
                    total_bytes,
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
                    total_bytes,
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
        self.total_bytes_cache
            .retain(|k, _| self.prev_active.contains_key(k));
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
                total_bytes: effective_total_bytes(chromium_enabled, e.bytes, e.total_bytes),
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
            chromium_progress_enabled: chromium_enabled,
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

    fn clear_total_bytes_cache(&mut self) {
        self.total_bytes_cache.clear();
        for entry in self.prev_active.values_mut() {
            entry.total_bytes = None;
        }
    }

    fn collect_pending_total_lookups(&self, now_ms: u64) -> Vec<PendingTotalLookup> {
        let mut pending = Vec::new();
        for (key, entry) in &self.prev_active {
            if !is_chromium_temp_ext(&entry.file_name) {
                continue;
            }
            if let Some(cache) = self.total_bytes_cache.get(key) {
                let valid = cache
                    .total_bytes
                    .map(|t| t > 0 && entry.bytes <= t)
                    .unwrap_or(false);
                if valid {
                    continue;
                }
                if cache.attempts >= CHROMIUM_MAX_LOOKUP_ATTEMPTS {
                    continue;
                }
                if now_ms.saturating_sub(cache.last_attempt_ms) < CHROMIUM_LOOKUP_RETRY_MS {
                    continue;
                }
            }
            pending.push(PendingTotalLookup {
                key: key.clone(),
                temp_path: entry.temp_path.clone(),
                display_name: entry.display_name.clone(),
                bytes_downloaded: entry.bytes,
            });
        }
        pending
    }

    fn apply_total_lookup_results(
        &mut self,
        pending: &[PendingTotalLookup],
        found: &HashMap<String, u64>,
        now_ms: u64,
    ) {
        for req in pending {
            let slot = self.total_bytes_cache.entry(req.key.clone()).or_default();
            slot.last_attempt_ms = now_ms;
            if let Some(&total) = found.get(&req.key) {
                if total > 0 && req.bytes_downloaded <= total {
                    slot.total_bytes = Some(total);
                    if let Some(entry) = self.prev_active.get_mut(&req.key) {
                        entry.total_bytes = Some(total);
                    }
                    continue;
                }
            }
            slot.attempts = slot.attempts.saturating_add(1);
        }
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
        let found = win::lookup_chromium_totals(&dir_str, &pending_lookups);
        let mut tracker = tracker_arc
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        tracker.apply_total_lookup_results(&pending_lookups, &found, now_ms);
        let chromium_enabled = is_chromium_progress_enabled();
        for item in &mut next_payload.active {
            let key = item.temp_path.to_ascii_lowercase();
            let cached = tracker
                .total_bytes_cache
                .get(&key)
                .and_then(|c| c.total_bytes);
            item.total_bytes =
                effective_total_bytes(chromium_enabled, item.bytes_downloaded, cached);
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

#[cfg(windows)]
mod win {
    use super::{
        is_downloads_live_in_ultra, match_chromium_total_bytes, rescan_downloads,
        ChromiumDownloadRow, DownloadTracker, DownloadsStatePayload, PendingTotalLookup,
    };
    use std::collections::HashMap;
    use std::ffi::{c_char, c_void, CStr, CString};
    use std::fs;
    use std::io::{self, Read};
    use std::path::{Path, PathBuf};
    use std::ptr;
    use std::sync::atomic::{AtomicU64, Ordering};
    use std::sync::{Arc, Mutex, OnceLock};
    use std::time::{Duration, SystemTime};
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

    const LOAD_LIBRARY_SEARCH_SYSTEM32: u32 = 0x0000_0800;
    const MAX_HISTORY_COPY_BYTES: u64 = 256 * 1024 * 1024;
    const MAX_WAL_COPY_BYTES: u64 = 64 * 1024 * 1024;
    const MAX_CHROMIUM_PROFILES: usize = 12;
    const SQLITE_OK: i32 = 0;
    const SQLITE_ROW: i32 = 100;
    const SQLITE_OPEN_READONLY: i32 = 0x0000_0001;
    const SQLITE_OPEN_READWRITE: i32 = 0x0000_0002;

    static TEMP_COPY_SEQ: AtomicU64 = AtomicU64::new(0);
    static SQLITE_API: OnceLock<Option<SqliteApi>> = OnceLock::new();

    type SqliteOpenV2 = unsafe extern "C" fn(
        filename: *const c_char,
        pp_db: *mut *mut c_void,
        flags: i32,
        z_vfs: *const c_char,
    ) -> i32;
    type SqliteClose = unsafe extern "C" fn(db: *mut c_void) -> i32;
    type SqlitePrepareV2 = unsafe extern "C" fn(
        db: *mut c_void,
        z_sql: *const c_char,
        n_byte: i32,
        pp_stmt: *mut *mut c_void,
        pz_tail: *mut *const c_char,
    ) -> i32;
    type SqliteStep = unsafe extern "C" fn(stmt: *mut c_void) -> i32;
    type SqliteColumnInt64 = unsafe extern "C" fn(stmt: *mut c_void, i_col: i32) -> i64;
    type SqliteColumnText = unsafe extern "C" fn(stmt: *mut c_void, i_col: i32) -> *const u8;
    type SqliteFinalize = unsafe extern "C" fn(stmt: *mut c_void) -> i32;

    struct SqliteApi {
        open_v2: SqliteOpenV2,
        close: SqliteClose,
        prepare_v2: SqlitePrepareV2,
        step: SqliteStep,
        column_int64: SqliteColumnInt64,
        column_text: SqliteColumnText,
        finalize: SqliteFinalize,
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn LoadLibraryExW(
            lp_lib_file_name: *const u16,
            h_file: *mut c_void,
            dw_flags: u32,
        ) -> *mut c_void;
        fn GetProcAddress(h_module: *mut c_void, lp_proc_name: *const u8) -> *const c_void;
    }

    unsafe fn load_sym(module: *mut c_void, name: &[u8]) -> Option<*const c_void> {
        let ptr = GetProcAddress(module, name.as_ptr());
        if ptr.is_null() {
            None
        } else {
            Some(ptr)
        }
    }

    fn sqlite_api() -> Option<&'static SqliteApi> {
        SQLITE_API
            .get_or_init(|| unsafe {
                let dll_name: Vec<u16> = "winsqlite3.dll"
                    .encode_utf16()
                    .chain(std::iter::once(0))
                    .collect();
                let module = LoadLibraryExW(
                    dll_name.as_ptr(),
                    ptr::null_mut(),
                    LOAD_LIBRARY_SEARCH_SYSTEM32,
                );
                if module.is_null() {
                    return None;
                }
                let open_p = load_sym(module, b"sqlite3_open_v2\0")?;
                let close_p = load_sym(module, b"sqlite3_close\0")?;
                let prep_p = load_sym(module, b"sqlite3_prepare_v2\0")?;
                let step_p = load_sym(module, b"sqlite3_step\0")?;
                let int_p = load_sym(module, b"sqlite3_column_int64\0")?;
                let txt_p = load_sym(module, b"sqlite3_column_text\0")?;
                let fin_p = load_sym(module, b"sqlite3_finalize\0")?;

                Some(SqliteApi {
                    open_v2: std::mem::transmute::<*const c_void, SqliteOpenV2>(open_p),
                    close: std::mem::transmute::<*const c_void, SqliteClose>(close_p),
                    prepare_v2: std::mem::transmute::<*const c_void, SqlitePrepareV2>(prep_p),
                    step: std::mem::transmute::<*const c_void, SqliteStep>(step_p),
                    column_int64: std::mem::transmute::<*const c_void, SqliteColumnInt64>(int_p),
                    column_text: std::mem::transmute::<*const c_void, SqliteColumnText>(txt_p),
                    finalize: std::mem::transmute::<*const c_void, SqliteFinalize>(fin_p),
                })
            })
            .as_ref()
    }

    struct TempHistoryGuard {
        db_path: PathBuf,
        wal_path: PathBuf,
        shm_path: PathBuf,
    }

    impl Drop for TempHistoryGuard {
        fn drop(&mut self) {
            let _ = fs::remove_file(&self.db_path);
            let _ = fs::remove_file(&self.wal_path);
            let _ = fs::remove_file(&self.shm_path);
        }
    }

    struct SqliteDbGuard {
        api: &'static SqliteApi,
        db: *mut c_void,
    }

    impl Drop for SqliteDbGuard {
        fn drop(&mut self) {
            if !self.db.is_null() {
                unsafe {
                    let _ = (self.api.close)(self.db);
                }
            }
        }
    }

    struct SqliteStmtGuard {
        api: &'static SqliteApi,
        stmt: *mut c_void,
    }

    impl Drop for SqliteStmtGuard {
        fn drop(&mut self) {
            if !self.stmt.is_null() {
                unsafe {
                    let _ = (self.api.finalize)(self.stmt);
                }
            }
        }
    }

    fn copy_file_bounded(src: &Path, dst: &Path, max_bytes: u64) -> Option<u64> {
        let meta = fs::metadata(src).ok()?;
        let len = meta.len();
        if !meta.is_file() || len == 0 || len > max_bytes {
            return None;
        }
        let reader = fs::File::open(src).ok()?;
        let mut bounded = reader.take(max_bytes.saturating_add(1));
        let mut writer = fs::File::create(dst).ok()?;
        let copied = io::copy(&mut bounded, &mut writer).ok()?;
        if copied > max_bytes {
            None
        } else {
            Some(copied)
        }
    }

    fn is_chromium_profile_dir_name(name_lower: &str) -> bool {
        name_lower == "default"
            || name_lower == "guest profile"
            || name_lower.starts_with("profile ")
    }

    fn discover_chromium_history_paths() -> Vec<PathBuf> {
        let mut candidates: Vec<(SystemTime, PathBuf)> = Vec::new();
        let mut push_if_history = |path: PathBuf| {
            let Ok(meta) = fs::metadata(&path) else {
                return;
            };
            if !meta.is_file() || meta.len() == 0 || meta.len() > MAX_HISTORY_COPY_BYTES {
                return;
            }
            let mut latest = meta.modified().unwrap_or(SystemTime::UNIX_EPOCH);
            let mut wal_os = path.as_os_str().to_os_string();
            wal_os.push("-wal");
            if let Ok(wal_meta) = fs::metadata(PathBuf::from(wal_os)) {
                if let Ok(wal_mod) = wal_meta.modified() {
                    if wal_mod > latest {
                        latest = wal_mod;
                    }
                }
            }
            candidates.push((latest, path));
        };

        if let Ok(local_app) = std::env::var("LOCALAPPDATA") {
            let base = Path::new(&local_app);
            let user_data_dirs = [
                base.join("Google").join("Chrome").join("User Data"),
                base.join("Microsoft").join("Edge").join("User Data"),
                base.join("BraveSoftware")
                    .join("Brave-Browser")
                    .join("User Data"),
                base.join("Vivaldi").join("User Data"),
            ];
            for ud in user_data_dirs {
                let Ok(entries) = fs::read_dir(&ud) else {
                    continue;
                };
                for entry in entries.flatten() {
                    let p = entry.path();
                    if !p.is_dir() {
                        continue;
                    }
                    let name = entry.file_name().to_string_lossy().to_ascii_lowercase();
                    if is_chromium_profile_dir_name(&name) {
                        push_if_history(p.join("History"));
                    }
                }
            }
        }

        if let Ok(roaming_app) = std::env::var("APPDATA") {
            let opera_base = Path::new(&roaming_app).join("Opera Software");
            for flavor in ["Opera Stable", "Opera GX Stable"] {
                let dir = opera_base.join(flavor);
                push_if_history(dir.join("History"));
                push_if_history(dir.join("Default").join("History"));
            }
        }

        candidates.sort_by_key(|a| std::cmp::Reverse(a.0));
        candidates.truncate(MAX_CHROMIUM_PROFILES);
        candidates.into_iter().map(|(_, p)| p).collect()
    }

    unsafe fn read_col_text(api: &'static SqliteApi, stmt: *mut c_void, col: i32) -> String {
        let ptr = (api.column_text)(stmt, col);
        if ptr.is_null() {
            String::new()
        } else {
            CStr::from_ptr(ptr.cast::<c_char>())
                .to_string_lossy()
                .into_owned()
        }
    }

    fn read_chromium_history_rows(history_path: &Path) -> Option<Vec<ChromiumDownloadRow>> {
        let api = sqlite_api()?;
        let seq = TEMP_COPY_SEQ.fetch_add(1, Ordering::Relaxed);
        let pid = std::process::id();
        let temp_dir = std::env::temp_dir();
        let db_path = temp_dir.join(format!("lembo-dl-hist-{pid}-{seq}.db"));
        let wal_path = temp_dir.join(format!("lembo-dl-hist-{pid}-{seq}.db-wal"));
        let shm_path = temp_dir.join(format!("lembo-dl-hist-{pid}-{seq}.db-shm"));
        let _temp_guard = TempHistoryGuard {
            db_path: db_path.clone(),
            wal_path: wal_path.clone(),
            shm_path,
        };

        copy_file_bounded(history_path, &db_path, MAX_HISTORY_COPY_BYTES)?;

        let mut src_wal_os = history_path.as_os_str().to_os_string();
        src_wal_os.push("-wal");
        let src_wal = PathBuf::from(src_wal_os);
        let has_wal = copy_file_bounded(&src_wal, &wal_path, MAX_WAL_COPY_BYTES).is_some();

        let db_cstr = CString::new(db_path.to_string_lossy().as_bytes()).ok()?;
        let flags = if has_wal {
            SQLITE_OPEN_READWRITE
        } else {
            SQLITE_OPEN_READONLY
        };
        let mut db_ptr: *mut c_void = ptr::null_mut();
        let open_rc = unsafe { (api.open_v2)(db_cstr.as_ptr(), &mut db_ptr, flags, ptr::null()) };
        if open_rc != SQLITE_OK || db_ptr.is_null() {
            if !db_ptr.is_null() {
                unsafe {
                    let _ = (api.close)(db_ptr);
                }
            }
            return None;
        }
        let db_guard = SqliteDbGuard { api, db: db_ptr };

        let sql = CString::new(
            "SELECT current_path, target_path, total_bytes FROM downloads \
             WHERE total_bytes > 0 AND state NOT IN (1, 2) ORDER BY id DESC LIMIT 40",
        )
        .ok()?;
        let mut stmt_ptr: *mut c_void = ptr::null_mut();
        let prep_rc = unsafe {
            (api.prepare_v2)(
                db_guard.db,
                sql.as_ptr(),
                -1,
                &mut stmt_ptr,
                ptr::null_mut(),
            )
        };
        if prep_rc != SQLITE_OK || stmt_ptr.is_null() {
            return None;
        }
        let stmt_guard = SqliteStmtGuard {
            api,
            stmt: stmt_ptr,
        };

        let mut rows = Vec::new();
        loop {
            let step_rc = unsafe { (api.step)(stmt_guard.stmt) };
            if step_rc != SQLITE_ROW {
                break;
            }
            let total_raw = unsafe { (api.column_int64)(stmt_guard.stmt, 2) };
            if total_raw <= 0 {
                continue;
            }
            let current_path = unsafe { read_col_text(api, stmt_guard.stmt, 0) };
            let target_path = unsafe { read_col_text(api, stmt_guard.stmt, 1) };
            rows.push(ChromiumDownloadRow {
                current_path,
                target_path,
                total_bytes: total_raw as u64,
            });
        }
        Some(rows)
    }

    pub fn lookup_chromium_totals(
        downloads_dir: &str,
        pending: &[PendingTotalLookup],
    ) -> HashMap<String, u64> {
        let mut found = HashMap::new();
        if pending.is_empty() {
            return found;
        }
        for history_path in discover_chromium_history_paths() {
            if found.len() >= pending.len() {
                break;
            }
            let Some(rows) = read_chromium_history_rows(&history_path) else {
                continue;
            };
            for req in pending {
                if found.contains_key(&req.key) {
                    continue;
                }
                if let Some(total) = match_chromium_total_bytes(
                    &rows,
                    downloads_dir,
                    &req.temp_path,
                    &req.display_name,
                    req.bytes_downloaded,
                ) {
                    found.insert(req.key.clone(), total);
                }
            }
        }
        found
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
    use super::{DownloadTracker, DownloadsStatePayload, PendingTotalLookup};
    use std::collections::HashMap;
    use std::path::PathBuf;
    use std::sync::{Arc, Mutex};
    use tauri::AppHandle;

    pub fn resolve_downloads_folder() -> PathBuf {
        std::env::temp_dir()
    }

    pub fn open_path(_path: &str) {}

    pub fn reveal_file(_path: &str) {}

    pub fn lookup_chromium_totals(
        _downloads_dir: &str,
        _pending: &[PendingTotalLookup],
    ) -> HashMap<String, u64> {
        HashMap::new()
    }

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

#[tauri::command]
pub fn set_downloads_chromium_progress(
    enabled: bool,
    app: AppHandle,
    state: State<'_, DownloadsState>,
) -> DownloadsStatePayload {
    CHROMIUM_PROGRESS_ENABLED.store(enabled, Ordering::SeqCst);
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
            }
            payload.clone()
        };
        let _ = app.emit("downloads:update", &snapshot);
        return snapshot;
    }

    let dir = win::resolve_downloads_folder();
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

    #[test]
    fn normalizes_windows_paths_for_chromium_matching() {
        let p1 = normalize_match_path(r"\\?\C:\Users\Demo/Downloads\a.crdownload");
        let p2 = normalize_match_path(r"c:\users\demo\downloads\a.crdownload");
        assert_eq!(p1, p2);
        assert!(is_unconfirmed_temp_name("Unconfirmed 48219"));
        assert!(!is_unconfirmed_temp_name("setup.exe"));
    }

    #[test]
    fn matches_chromium_row_by_current_then_target_path() {
        let dir = r"C:\Users\Demo\Downloads";
        let rows = vec![
            ChromiumDownloadRow {
                current_path: r"C:\Users\Demo\Downloads\Unconfirmed 123.crdownload".to_string(),
                target_path: r"C:\Users\Demo\Downloads\installer.msi".to_string(),
                total_bytes: 10_000,
            },
            ChromiumDownloadRow {
                current_path: String::new(),
                target_path: r"C:\Users\Demo\Downloads\small.zip".to_string(),
                total_bytes: 500,
            },
        ];
        let cur = r"c:/users/demo/downloads/unconfirmed 123.crdownload";
        let hit = match_chromium_total_bytes(&rows, dir, cur, "Unconfirmed 123", 4_000);
        assert_eq!(hit, Some(10_000));

        let inst_tmp = r"C:\Users\Demo\Downloads\installer.msi.crdownload";
        let hit_target = match_chromium_total_bytes(&rows, dir, inst_tmp, "installer.msi", 4_000);
        assert_eq!(hit_target, Some(10_000));

        let small_tmp = r"C:\Users\Demo\Downloads\small.zip.crdownload";
        let oversized = match_chromium_total_bytes(&rows, dir, small_tmp, "small.zip", 900);
        assert_eq!(oversized, None);
    }

    #[test]
    fn gates_total_bytes_behind_opt_in_and_bounds() {
        assert_eq!(effective_total_bytes(false, 500, Some(1_000)), None);
        assert_eq!(effective_total_bytes(true, 500, Some(1_000)), Some(1_000));
        assert_eq!(effective_total_bytes(true, 1_200, Some(1_000)), None);
        assert_eq!(effective_total_bytes(true, 0, Some(0)), None);
    }
}
