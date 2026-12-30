use serde::Serialize;
use std::collections::{HashMap, HashSet, VecDeque};
use std::fs;
use std::path::{Component, Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, State};

static DOWNLOADS_LIVE_IN_ULTRA: AtomicBool = AtomicBool::new(true);
static CHROMIUM_PROGRESS_ENABLED: AtomicBool = AtomicBool::new(false);

const MAX_COMPLETED_ITEMS: usize = 8;
const STALLED_AFTER_MS: u64 = 10_000;
const MIN_SPEED_SAMPLE_GAP_MS: u64 = 450;
const SPEED_WINDOW_MS: u64 = 5_000;
const MAX_SPEED_SAMPLES: usize = 16;
const COMPLETION_TIME_SLACK_SECS: i64 = 5;
const CHROMIUM_REFRESH_MS: u64 = 2_000;
const CHROMIUM_MISS_BACKOFF_MS: u64 = 3_000;
const CHROMIUM_MISS_MAX_BACKOFF_MS: u64 = 10_000;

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
    disk_bytes: u64,
    bytes: u64,
    total_bytes: Option<u64>,
    samples: VecDeque<(u64, u64)>,
    last_growth_ms: u64,
    bytes_per_sec: u64,
    started_at_unix: i64,
    is_stalled: bool,
    progress_source: String,
}

#[derive(Debug, Clone, Default)]
struct ChromiumCacheEntry {
    received_bytes: Option<u64>,
    total_bytes: Option<u64>,
    state: Option<i64>,
    browser_label: Option<String>,
    last_attempt_ms: u64,
    misses: u8,
}

#[derive(Debug, Clone, PartialEq, Eq)]
struct ChromiumDownloadRow {
    current_path: String,
    target_path: String,
    received_bytes: u64,
    total_bytes: u64,
    state: i64,
    browser_label: String,
}

#[derive(Debug, Clone)]
struct PendingTotalLookup {
    key: String,
    temp_path: String,
    display_name: String,
}

#[derive(Debug, Default)]
struct DownloadTracker {
    initialized: bool,
    prev_active: HashMap<String, ActiveTrackEntry>,
    prev_final_files: HashMap<String, (u64, i64)>,
    recent_completed: Vec<CompletedDownloadItem>,
    total_bytes_cache: HashMap<String, ChromiumCacheEntry>,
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
    let is_prefix = lower.starts_with("unconfirmed ") || lower.starts_with("non confermato ");
    if !is_prefix {
        return false;
    }
    lower.ends_with(".crdownload") || !lower.contains('.')
}

fn path_basename_lower(raw: &str) -> String {
    let norm = normalize_match_path(raw);
    norm.rsplit('\\').next().unwrap_or("").to_string()
}

fn build_lookup_miss_label(diag: &str) -> String {
    if diag.is_empty() {
        "disk · no-match".to_string()
    } else {
        format!("disk · {diag}")
    }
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

fn resolve_effective_bytes(
    disk_bytes: u64,
    chromium_received: Option<u64>,
    total_bytes: Option<u64>,
) -> u64 {
    let Some(recv) = chromium_received else {
        return disk_bytes;
    };
    if recv == 0 {
        return disk_bytes;
    }
    if let Some(tot) = total_bytes {
        // Evita il falso 100% quando il browser prealloca il file sul disco
        if disk_bytes >= tot && recv < tot {
            return recv;
        }
        if disk_bytes > tot {
            return recv.min(tot);
        }
        return disk_bytes.max(recv).min(tot);
    }
    disk_bytes.max(recv)
}

fn update_speed_samples(
    samples: &mut VecDeque<(u64, u64)>,
    now_ms: u64,
    current_bytes: u64,
) -> u64 {
    let should_push = match samples.back() {
        None => true,
        Some(&(last_ms, last_bytes)) => {
            if current_bytes < last_bytes {
                samples.clear();
                true
            } else {
                now_ms.saturating_sub(last_ms) >= MIN_SPEED_SAMPLE_GAP_MS
            }
        }
    };

    if should_push {
        samples.push_back((now_ms, current_bytes));
    }

    let cutoff = now_ms.saturating_sub(SPEED_WINDOW_MS);
    while samples.len() > 2 {
        let drop_oldest = samples.front().map(|&(t, _)| t < cutoff).unwrap_or(false);
        if drop_oldest {
            let _ = samples.pop_front();
        } else {
            break;
        }
    }
    while samples.len() > MAX_SPEED_SAMPLES {
        let _ = samples.pop_front();
    }

    let Some(&(first_ms, first_bytes)) = samples.front() else {
        return 0;
    };
    let span_ms = now_ms.saturating_sub(first_ms);
    if span_ms < MIN_SPEED_SAMPLE_GAP_MS || current_bytes <= first_bytes {
        return 0;
    }
    current_bytes
        .saturating_sub(first_bytes)
        .saturating_mul(1_000)
        / span_ms
}

fn chromium_lookup_interval_ms(cache: &ChromiumCacheEntry) -> u64 {
    if cache.total_bytes.is_some() || cache.received_bytes.is_some() {
        return CHROMIUM_REFRESH_MS;
    }
    let shift = u32::from(cache.misses.min(2));
    CHROMIUM_MISS_BACKOFF_MS
        .saturating_mul(1u64 << shift)
        .min(CHROMIUM_MISS_MAX_BACKOFF_MS)
}

fn match_chromium_row<'a>(
    rows: &'a [ChromiumDownloadRow],
    downloads_dir: &str,
    temp_path: &str,
    display_name: &str,
) -> Option<&'a ChromiumDownloadRow> {
    let norm_temp = normalize_match_path(temp_path);
    for row in rows {
        if !row.current_path.is_empty() && normalize_match_path(&row.current_path) == norm_temp {
            return Some(row);
        }
    }

    let unconfirmed = is_unconfirmed_temp_name(display_name);
    if !unconfirmed {
        let expected_target = Path::new(downloads_dir).join(display_name);
        let norm_target = normalize_match_path(&expected_target.to_string_lossy());
        for row in rows {
            if !row.target_path.is_empty() && normalize_match_path(&row.target_path) == norm_target
            {
                return Some(row);
            }
        }
    }

    // Fallback basename: gestisce alias percorso, junction o OneDrive su Windows
    let temp_base = path_basename_lower(temp_path);
    if !temp_base.is_empty() {
        for row in rows {
            if !row.current_path.is_empty() && path_basename_lower(&row.current_path) == temp_base {
                return Some(row);
            }
        }
    }

    if !unconfirmed {
        let disp_base = path_basename_lower(display_name);
        if !disp_base.is_empty() {
            return rows.iter().find(|row| {
                !row.target_path.is_empty() && path_basename_lower(&row.target_path) == disp_base
            });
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

fn scan_downloads_snapshot(dir: &Path) -> Option<(Vec<ScannedFile>, Vec<ScannedFile>)> {
    let mut temp_files = Vec::new();
    let mut final_files = Vec::new();

    let entries = fs::read_dir(dir).ok()?;

    for entry in entries.flatten() {
        let path = entry.path();
        let Ok(meta) = fs::metadata(&path).or_else(|_| entry.metadata()) else {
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

    Some((temp_files, final_files))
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

            let cache_opt = self.total_bytes_cache.get(&key);
            let cached_total = cache_opt.and_then(|c| c.total_bytes);
            let cached_recv = if chromium_enabled {
                cache_opt.and_then(|c| c.received_bytes)
            } else {
                None
            };
            let chromium_state = if chromium_enabled {
                cache_opt.and_then(|c| c.state)
            } else {
                None
            };
            let progress_source = if chromium_enabled {
                cache_opt
                    .and_then(|c| c.browser_label.clone())
                    .unwrap_or_else(|| "disk · pending".to_string())
            } else {
                "disk · off".to_string()
            };

            let raw_total = if chromium_enabled { cached_total } else { None };
            let effective_bytes = resolve_effective_bytes(tf.size_bytes, cached_recv, raw_total);
            let total_bytes =
                effective_total_bytes(chromium_enabled, effective_bytes, cached_total);
            let chromium_interrupted = chromium_state == Some(3);

            let entry = if let Some(prev) = self.prev_active.get(&key) {
                let mut samples = prev.samples.clone();
                let raw_bps = update_speed_samples(&mut samples, now_ms, effective_bytes);
                let (bytes_per_sec, last_growth_ms, is_stalled) = if chromium_interrupted {
                    (0, prev.last_growth_ms, true)
                } else if effective_bytes > prev.bytes {
                    let speed = if raw_bps > 0 {
                        raw_bps
                    } else {
                        prev.bytes_per_sec
                    };
                    (speed, now_ms, false)
                } else if effective_bytes < prev.bytes {
                    (0, now_ms, false)
                } else {
                    let idle_ms = now_ms.saturating_sub(prev.last_growth_ms);
                    if idle_ms >= STALLED_AFTER_MS {
                        (0, prev.last_growth_ms, true)
                    } else {
                        let speed = if raw_bps > 0 {
                            raw_bps
                        } else {
                            prev.bytes_per_sec
                        };
                        (speed, prev.last_growth_ms, false)
                    }
                };

                ActiveTrackEntry {
                    file_name: tf.file_name.clone(),
                    display_name,
                    temp_path: tf.file_path.clone(),
                    disk_bytes: tf.size_bytes,
                    bytes: effective_bytes,
                    total_bytes,
                    samples,
                    last_growth_ms,
                    bytes_per_sec,
                    started_at_unix: prev.started_at_unix,
                    is_stalled,
                    progress_source,
                }
            } else {
                let mut samples = VecDeque::new();
                samples.push_back((now_ms, effective_bytes));
                ActiveTrackEntry {
                    file_name: tf.file_name.clone(),
                    display_name,
                    temp_path: tf.file_path.clone(),
                    disk_bytes: tf.size_bytes,
                    bytes: effective_bytes,
                    total_bytes,
                    samples,
                    last_growth_ms: now_ms,
                    bytes_per_sec: 0,
                    started_at_unix: now_unix,
                    is_stalled: chromium_interrupted,
                    progress_source,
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
        self.recent_completed.retain(|item| {
            Path::new(&item.file_path)
                .file_name()
                .and_then(|n| n.to_str())
                .map(|n| finals_by_lower.contains_key(&n.to_ascii_lowercase()))
                .unwrap_or(false)
        });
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
                progress_source: e.progress_source.clone(),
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
            entry.bytes = entry.disk_bytes;
            entry.progress_source = if is_chromium_progress_enabled() {
                "disk · pending".to_string()
            } else {
                "disk · off".to_string()
            };
        }
    }

    fn collect_pending_total_lookups(&self, now_ms: u64) -> Vec<PendingTotalLookup> {
        let mut pending = Vec::new();
        for (key, entry) in &self.prev_active {
            if !is_chromium_temp_ext(&entry.file_name) {
                continue;
            }
            if let Some(cache) = self.total_bytes_cache.get(key) {
                let wait_ms = chromium_lookup_interval_ms(cache);
                if now_ms.saturating_sub(cache.last_attempt_ms) < wait_ms {
                    continue;
                }
            }
            pending.push(PendingTotalLookup {
                key: key.clone(),
                temp_path: entry.temp_path.clone(),
                display_name: entry.display_name.clone(),
            });
        }
        pending
    }

    fn apply_chromium_lookup_results(
        &mut self,
        pending: &[PendingTotalLookup],
        found: &HashMap<String, ChromiumDownloadRow>,
        miss_diag: &str,
        now_ms: u64,
    ) {
        for req in pending {
            let slot = self.total_bytes_cache.entry(req.key.clone()).or_default();
            slot.last_attempt_ms = now_ms;
            if let Some(row) = found.get(&req.key) {
                let total_opt = if row.total_bytes > 0 {
                    Some(row.total_bytes)
                } else {
                    None
                };
                let recv_opt = if row.received_bytes > 0 {
                    Some(row.received_bytes)
                } else {
                    None
                };
                let source_label = if total_opt.is_some() {
                    row.browser_label.clone()
                } else {
                    format!("{} · zero-total", row.browser_label)
                };
                slot.total_bytes = total_opt;
                slot.received_bytes = recv_opt;
                slot.state = Some(row.state);
                slot.browser_label = Some(source_label.clone());
                slot.misses = 0;

                if let Some(entry) = self.prev_active.get_mut(&req.key) {
                    let prev_bytes = entry.bytes;
                    let eff = resolve_effective_bytes(entry.disk_bytes, recv_opt, total_opt);
                    entry.bytes = eff;
                    entry.total_bytes = effective_total_bytes(true, eff, total_opt);
                    entry.progress_source = source_label;
                    if row.state == 3 {
                        entry.is_stalled = true;
                        entry.bytes_per_sec = 0;
                    } else if eff > prev_bytes {
                        entry.last_growth_ms = now_ms;
                        entry.is_stalled = false;
                        let bps = update_speed_samples(&mut entry.samples, now_ms, eff);
                        if bps > 0 {
                            entry.bytes_per_sec = bps;
                        }
                    }
                }
                continue;
            }
            let miss_label = build_lookup_miss_label(miss_diag);
            slot.browser_label = Some(miss_label.clone());
            slot.misses = slot.misses.saturating_add(1);
            if let Some(entry) = self.prev_active.get_mut(&req.key) {
                entry.progress_source = miss_label;
            }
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
        let (found, miss_diag) = win::lookup_chromium_totals(&dir_str, &pending_lookups);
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

#[cfg(windows)]
mod win {
    use super::{
        is_downloads_live_in_ultra, match_chromium_row, rescan_downloads, ChromiumDownloadRow,
        DownloadTracker, DownloadsStatePayload, PendingTotalLookup,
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
    const MAX_CHROMIUM_PROFILES: usize = 16;
    const COPY_RETRY_ATTEMPTS: usize = 3;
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
        journal_path: PathBuf,
    }

    impl Drop for TempHistoryGuard {
        fn drop(&mut self) {
            let _ = fs::remove_file(&self.db_path);
            let _ = fs::remove_file(&self.wal_path);
            let _ = fs::remove_file(&self.shm_path);
            let _ = fs::remove_file(&self.journal_path);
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

    fn copy_file_bounded_once(src: &Path, dst: &Path, max_bytes: u64) -> Option<u64> {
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

    fn copy_file_bounded(src: &Path, dst: &Path, max_bytes: u64) -> Option<u64> {
        for attempt in 0..COPY_RETRY_ATTEMPTS {
            if let Some(copied) = copy_file_bounded_once(src, dst, max_bytes) {
                return Some(copied);
            }
            if attempt + 1 < COPY_RETRY_ATTEMPTS {
                std::thread::sleep(Duration::from_millis(40));
            }
        }
        None
    }

    fn is_sqlite_wal_header(db_path: &Path) -> bool {
        let Ok(mut file) = fs::File::open(db_path) else {
            return false;
        };
        let mut hdr = [0u8; 20];
        if file.read_exact(&mut hdr).is_err() {
            return false;
        }
        hdr[18] == 2 && hdr[19] == 2
    }

    fn is_chromium_profile_dir_name(name_lower: &str) -> bool {
        name_lower == "default"
            || name_lower == "guest profile"
            || name_lower.starts_with("profile ")
    }

    fn discover_chromium_history_paths() -> Vec<(&'static str, PathBuf)> {
        let mut candidates: Vec<(SystemTime, &'static str, PathBuf)> = Vec::new();
        let mut push_if_history = |label: &'static str, path: PathBuf| {
            let Ok(meta) = fs::metadata(&path) else {
                return;
            };
            if !meta.is_file() || meta.len() == 0 || meta.len() > MAX_HISTORY_COPY_BYTES {
                return;
            }
            let mut latest = meta.modified().unwrap_or(SystemTime::UNIX_EPOCH);
            for suffix in ["-wal", "-journal"] {
                let mut side_os = path.as_os_str().to_os_string();
                side_os.push(suffix);
                if let Ok(side_meta) = fs::metadata(PathBuf::from(side_os)) {
                    if let Ok(side_mod) = side_meta.modified() {
                        if side_mod > latest {
                            latest = side_mod;
                        }
                    }
                }
            }
            candidates.push((latest, label, path));
        };

        if let Ok(local_app) = std::env::var("LOCALAPPDATA") {
            let base = Path::new(&local_app);
            let user_data_dirs = [
                (
                    "chrome",
                    base.join("Google").join("Chrome").join("User Data"),
                ),
                (
                    "chrome-beta",
                    base.join("Google").join("Chrome Beta").join("User Data"),
                ),
                (
                    "chrome-dev",
                    base.join("Google").join("Chrome Dev").join("User Data"),
                ),
                (
                    "chrome-canary",
                    base.join("Google").join("Chrome SxS").join("User Data"),
                ),
                (
                    "edge",
                    base.join("Microsoft").join("Edge").join("User Data"),
                ),
                (
                    "edge-beta",
                    base.join("Microsoft").join("Edge Beta").join("User Data"),
                ),
                (
                    "edge-dev",
                    base.join("Microsoft").join("Edge Dev").join("User Data"),
                ),
                (
                    "brave",
                    base.join("BraveSoftware")
                        .join("Brave-Browser")
                        .join("User Data"),
                ),
                ("vivaldi", base.join("Vivaldi").join("User Data")),
            ];
            for (label, ud) in user_data_dirs {
                push_if_history(label, ud.join("History"));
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
                        push_if_history(label, p.join("History"));
                    }
                }
            }
        }

        if let Ok(roaming_app) = std::env::var("APPDATA") {
            let opera_base = Path::new(&roaming_app).join("Opera Software");
            for (label, flavor) in [("opera", "Opera Stable"), ("operagx", "Opera GX Stable")] {
                let dir = opera_base.join(flavor);
                push_if_history(label, dir.join("History"));
                push_if_history(label, dir.join("Default").join("History"));
            }
        }

        candidates.sort_by_key(|a| std::cmp::Reverse(a.0));
        candidates.truncate(MAX_CHROMIUM_PROFILES);
        candidates.into_iter().map(|(_, lbl, p)| (lbl, p)).collect()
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

    fn read_chromium_history_rows(
        browser_label: &str,
        history_path: &Path,
    ) -> Result<Vec<ChromiumDownloadRow>, String> {
        let Some(api) = sqlite_api() else {
            return Err("no-dll".to_string());
        };
        let seq = TEMP_COPY_SEQ.fetch_add(1, Ordering::Relaxed);
        let pid = std::process::id();
        let temp_dir = std::env::temp_dir();
        let db_path = temp_dir.join(format!("lembo-dl-hist-{pid}-{seq}.db"));
        let wal_path = temp_dir.join(format!("lembo-dl-hist-{pid}-{seq}.db-wal"));
        let shm_path = temp_dir.join(format!("lembo-dl-hist-{pid}-{seq}.db-shm"));
        let journal_path = temp_dir.join(format!("lembo-dl-hist-{pid}-{seq}.db-journal"));
        let _temp_guard = TempHistoryGuard {
            db_path: db_path.clone(),
            wal_path: wal_path.clone(),
            shm_path,
            journal_path: journal_path.clone(),
        };

        if copy_file_bounded(history_path, &db_path, MAX_HISTORY_COPY_BYTES).is_none() {
            return Err("copy-err".to_string());
        }

        let mut src_wal_os = history_path.as_os_str().to_os_string();
        src_wal_os.push("-wal");
        let src_wal = PathBuf::from(src_wal_os);
        let has_wal = copy_file_bounded(&src_wal, &wal_path, MAX_WAL_COPY_BYTES).is_some();

        let mut src_jrn_os = history_path.as_os_str().to_os_string();
        src_jrn_os.push("-journal");
        let src_jrn = PathBuf::from(src_jrn_os);
        let has_jrn = copy_file_bounded(&src_jrn, &journal_path, MAX_WAL_COPY_BYTES).is_some();

        let needs_rw = has_wal || has_jrn || is_sqlite_wal_header(&db_path);
        let Ok(db_cstr) = CString::new(db_path.to_string_lossy().as_bytes()) else {
            return Err("path-err".to_string());
        };
        let mut db_ptr: *mut c_void = ptr::null_mut();
        let first_flags = if needs_rw {
            SQLITE_OPEN_READWRITE
        } else {
            SQLITE_OPEN_READONLY
        };
        let mut open_rc =
            unsafe { (api.open_v2)(db_cstr.as_ptr(), &mut db_ptr, first_flags, ptr::null()) };
        if (open_rc != SQLITE_OK || db_ptr.is_null()) && needs_rw {
            if !db_ptr.is_null() {
                unsafe {
                    let _ = (api.close)(db_ptr);
                }
                db_ptr = ptr::null_mut();
            }
            open_rc = unsafe {
                (api.open_v2)(
                    db_cstr.as_ptr(),
                    &mut db_ptr,
                    SQLITE_OPEN_READONLY,
                    ptr::null(),
                )
            };
        }
        if open_rc != SQLITE_OK || db_ptr.is_null() {
            if !db_ptr.is_null() {
                unsafe {
                    let _ = (api.close)(db_ptr);
                }
            }
            return Err(format!("open-err:{open_rc}"));
        }
        let db_guard = SqliteDbGuard { api, db: db_ptr };

        let Ok(sql) = CString::new(
            "SELECT current_path, target_path, received_bytes, total_bytes, state \
             FROM downloads WHERE state NOT IN (1, 2) ORDER BY id DESC LIMIT 80",
        ) else {
            return Err("sql-err:cstr".to_string());
        };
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
            return Err(format!("sql-err:{prep_rc}"));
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
            let recv_raw = unsafe { (api.column_int64)(stmt_guard.stmt, 2) };
            let total_raw = unsafe { (api.column_int64)(stmt_guard.stmt, 3) };
            let state = unsafe { (api.column_int64)(stmt_guard.stmt, 4) };
            if recv_raw <= 0 && total_raw <= 0 {
                continue;
            }
            let current_path = unsafe { read_col_text(api, stmt_guard.stmt, 0) };
            let target_path = unsafe { read_col_text(api, stmt_guard.stmt, 1) };
            rows.push(ChromiumDownloadRow {
                current_path,
                target_path,
                received_bytes: if recv_raw > 0 { recv_raw as u64 } else { 0 },
                total_bytes: if total_raw > 0 { total_raw as u64 } else { 0 },
                state,
                browser_label: browser_label.to_string(),
            });
        }
        Ok(rows)
    }

    pub fn lookup_chromium_totals(
        downloads_dir: &str,
        pending: &[PendingTotalLookup],
    ) -> (HashMap<String, ChromiumDownloadRow>, String) {
        let mut found = HashMap::new();
        if pending.is_empty() {
            return (found, String::new());
        }
        let profiles = discover_chromium_history_paths();
        if profiles.is_empty() {
            return (found, "no-db".to_string());
        }
        let mut last_err = String::new();
        let mut any_ok = false;
        for (browser_label, history_path) in profiles {
            if found.len() >= pending.len() {
                break;
            }
            let rows = match read_chromium_history_rows(browser_label, &history_path) {
                Ok(r) => {
                    any_ok = true;
                    r
                }
                Err(code) => {
                    if last_err.is_empty() {
                        last_err = code;
                    }
                    continue;
                }
            };
            for req in pending {
                if found.contains_key(&req.key) {
                    continue;
                }
                if let Some(row) =
                    match_chromium_row(&rows, downloads_dir, &req.temp_path, &req.display_name)
                {
                    found.insert(req.key.clone(), row.clone());
                }
            }
        }
        let diag = if !any_ok && !last_err.is_empty() {
            last_err
        } else {
            "no-match".to_string()
        };
        (found, diag)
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
                        let settle_ms = if has_active { 450 } else { 160 };
                        std::thread::sleep(Duration::from_millis(settle_ms));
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
    use super::{ChromiumDownloadRow, DownloadTracker, DownloadsStatePayload, PendingTotalLookup};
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
    ) -> (HashMap<String, ChromiumDownloadRow>, String) {
        (HashMap::new(), "unsupported".to_string())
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
                item.progress_source = "disk · off".to_string();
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

        // Tick rapidi (< 450 ms) non devono azzerare la finestra velocità
        let t1b = vec![sf("iso.bin.crdownload", 1_360_000, 110)];
        let _ = tracker.update_from_snapshot("DL", &t1b, &existing, 2_180, 110, true);
        let t2 = vec![sf("iso.bin.crdownload", 3_000_000, 111)];
        let (p2, _) = tracker.update_from_snapshot("DL", &t2, &existing, 3_000, 111, true);
        assert_eq!(p2.active[0].bytes_per_sec, 2_000_000);
        assert!(!p2.active[0].is_stalled);

        // Pausa breve (5 s < 10 s) non viene segnata come stallo
        let (p2_wait, _) = tracker.update_from_snapshot("DL", &t2, &existing, 8_000, 116, true);
        assert!(!p2_wait.active[0].is_stalled);

        let (p3, _) = tracker.update_from_snapshot("DL", &t2, &existing, 13_500, 122, true);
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
                received_bytes: 4_200,
                total_bytes: 10_000,
                state: 0,
                browser_label: "chrome".to_string(),
            },
            ChromiumDownloadRow {
                current_path: String::new(),
                target_path: r"C:\Users\Demo\Downloads\small.zip".to_string(),
                received_bytes: 300,
                total_bytes: 500,
                state: 0,
                browser_label: "edge".to_string(),
            },
        ];
        let cur = r"c:/users/demo/downloads/unconfirmed 123.crdownload";
        let hit = match_chromium_row(&rows, dir, cur, "Unconfirmed 123");
        assert_eq!(hit.map(|r| r.total_bytes), Some(10_000));

        let inst_tmp = r"C:\Users\Demo\Downloads\installer.msi.crdownload";
        let hit_target = match_chromium_row(&rows, dir, inst_tmp, "installer.msi");
        assert_eq!(hit_target.map(|r| r.received_bytes), Some(4_200));

        // Preallocazione disco == totalBytes mentre received_bytes < totalBytes
        assert_eq!(
            resolve_effective_bytes(10_000, Some(4_200), Some(10_000)),
            4_200
        );
        // Browser più aggiornato del buffer disco
        assert_eq!(
            resolve_effective_bytes(3_500, Some(4_200), Some(10_000)),
            4_200
        );
        // Disco leggermente più aggiornato del flush periodico di History
        assert_eq!(
            resolve_effective_bytes(4_800, Some(4_200), Some(10_000)),
            4_800
        );
    }

    #[test]
    fn gates_total_bytes_behind_opt_in_and_bounds() {
        assert_eq!(effective_total_bytes(false, 500, Some(1_000)), None);
        assert_eq!(effective_total_bytes(true, 500, Some(1_000)), Some(1_000));
        assert_eq!(effective_total_bytes(true, 1_200, Some(1_000)), None);
        assert_eq!(effective_total_bytes(true, 0, Some(0)), None);
    }

    #[test]
    fn removes_completed_download_when_deleted_from_disk() {
        let mut tracker = DownloadTracker::default();
        let _ = tracker.update_from_snapshot("DL", &[], &[], 1_000, 100, false);

        let temp = vec![sf("video.mp4.crdownload", 1_000, 105)];
        let _ = tracker.update_from_snapshot("DL", &temp, &[], 2_000, 105, true);

        let done_files = vec![sf("video.mp4", 2_000, 108)];
        let (p_done, c_done) =
            tracker.update_from_snapshot("DL", &[], &done_files, 3_000, 108, true);
        assert_eq!(c_done.len(), 1);
        assert_eq!(p_done.recent_completed.len(), 1);

        // Simulazione eliminazione/spostamento file da Downloads
        let (p_after, _) = tracker.update_from_snapshot("DL", &[], &[], 4_000, 110, true);
        assert!(p_after.recent_completed.is_empty());
    }

    #[test]
    fn recognizes_italian_unconfirmed_and_falls_back_to_basename() {
        assert!(is_unconfirmed_temp_name("Non confermato 98765"));
        assert!(is_unconfirmed_temp_name("Non confermato 98765.crdownload"));

        let rows = vec![ChromiumDownloadRow {
            current_path: r"D:\AliasDownloads\Non confermato 98765.crdownload".to_string(),
            target_path: r"D:\AliasDownloads\ubuntu.iso".to_string(),
            received_bytes: 500_000,
            total_bytes: 3_000_000_000,
            state: 0,
            browser_label: "chrome".to_string(),
        }];
        let hit = match_chromium_row(
            &rows,
            r"C:\Users\Demo\Downloads",
            r"C:\Users\Demo\Downloads\Non confermato 98765.crdownload",
            "Non confermato 98765",
        );
        assert_eq!(hit.map(|r| r.total_bytes), Some(3_000_000_000));
        assert_eq!(build_lookup_miss_label(""), "disk · no-match");
        assert_eq!(build_lookup_miss_label("no-db"), "disk · no-db");
    }
}
