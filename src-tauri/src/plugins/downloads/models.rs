use serde::Serialize;
use std::collections::{HashMap, VecDeque};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};

static DOWNLOADS_LIVE_IN_ULTRA: AtomicBool = AtomicBool::new(true);
static CHROMIUM_PROGRESS_ENABLED: AtomicBool = AtomicBool::new(false);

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
    pub progress_source: String,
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
pub(super) struct ScannedFile {
    pub(super) file_name: String,
    pub(super) file_path: String,
    pub(super) size_bytes: u64,
    pub(super) modified_secs: i64,
}

#[derive(Debug, Clone)]
pub(super) struct ActiveTrackEntry {
    pub(super) file_name: String,
    pub(super) display_name: String,
    pub(super) temp_path: String,
    pub(super) disk_bytes: u64,
    pub(super) bytes: u64,
    pub(super) total_bytes: Option<u64>,
    pub(super) samples: VecDeque<(u64, u64)>,
    pub(super) last_growth_ms: u64,
    pub(super) bytes_per_sec: u64,
    pub(super) started_at_unix: i64,
    pub(super) is_stalled: bool,
    pub(super) progress_source: String,
}

#[derive(Debug, Clone, Default)]
pub(super) struct ChromiumCacheEntry {
    pub(super) received_bytes: Option<u64>,
    pub(super) total_bytes: Option<u64>,
    pub(super) state: Option<i64>,
    pub(super) browser_label: Option<String>,
    pub(super) last_attempt_ms: u64,
    pub(super) misses: u8,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(super) struct ChromiumDownloadRow {
    pub(super) current_path: String,
    pub(super) target_path: String,
    pub(super) received_bytes: u64,
    pub(super) total_bytes: u64,
    pub(super) state: i64,
    pub(super) browser_label: String,
}

#[derive(Debug, Clone)]
pub(super) struct PendingTotalLookup {
    pub(super) key: String,
    pub(super) temp_path: String,
    pub(super) display_name: String,
}

#[derive(Debug, Default)]
pub(super) struct DownloadTracker {
    pub(super) initialized: bool,
    pub(super) prev_active: HashMap<String, ActiveTrackEntry>,
    pub(super) prev_final_files: HashMap<String, (u64, i64)>,
    pub(super) recent_completed: Vec<CompletedDownloadItem>,
    pub(super) total_bytes_cache: HashMap<String, ChromiumCacheEntry>,
}

pub struct DownloadsState {
    pub payload: Arc<Mutex<DownloadsStatePayload>>,
    pub(super) tracker: Arc<Mutex<DownloadTracker>>,
}

pub fn set_downloads_live_in_ultra(enabled: bool) {
    DOWNLOADS_LIVE_IN_ULTRA.store(enabled, Ordering::SeqCst);
}

pub(super) fn is_downloads_live_in_ultra() -> bool {
    DOWNLOADS_LIVE_IN_ULTRA.load(Ordering::SeqCst)
}

pub(super) fn is_chromium_progress_enabled() -> bool {
    CHROMIUM_PROGRESS_ENABLED.load(Ordering::SeqCst)
}

pub(super) fn set_chromium_progress_enabled(enabled: bool) {
    CHROMIUM_PROGRESS_ENABLED.store(enabled, Ordering::SeqCst);
}
