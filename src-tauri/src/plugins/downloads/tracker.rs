use super::models::{
    is_chromium_progress_enabled, ActiveDownloadItem, ActiveTrackEntry, ChromiumCacheEntry,
    ChromiumDownloadRow, CompletedDownloadItem, DownloadTracker, DownloadsStatePayload,
    PendingTotalLookup, ScannedFile,
};
use std::collections::{HashMap, HashSet, VecDeque};
use std::fs;
use std::path::{Component, Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

const MAX_COMPLETED_ITEMS: usize = 8;
const STALLED_AFTER_MS: u64 = 10_000;
const MIN_SPEED_SAMPLE_GAP_MS: u64 = 450;
const SPEED_WINDOW_MS: u64 = 5_000;
const MAX_SPEED_SAMPLES: usize = 16;
const COMPLETION_TIME_SLACK_SECS: i64 = 5;
const CHROMIUM_REFRESH_MS: u64 = 2_000;
const CHROMIUM_MISS_BACKOFF_MS: u64 = 3_000;
const CHROMIUM_MISS_MAX_BACKOFF_MS: u64 = 10_000;

pub(super) fn is_chromium_temp_ext(file_name: &str) -> bool {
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

pub(super) fn normalize_match_path(raw: &str) -> String {
    let trimmed = raw.trim().replace('/', "\\");
    let stripped = trimmed.strip_prefix("\\\\?\\").unwrap_or(trimmed.as_str());
    stripped.trim_end_matches('\\').to_ascii_lowercase()
}

pub(super) fn is_unconfirmed_temp_name(display_name: &str) -> bool {
    let lower = display_name.to_ascii_lowercase();
    let is_prefix = lower.starts_with("unconfirmed ") || lower.starts_with("non confermato ");
    if !is_prefix {
        return false;
    }
    lower.ends_with(".crdownload") || !lower.contains('.')
}

pub(super) fn path_basename_lower(raw: &str) -> String {
    let norm = normalize_match_path(raw);
    norm.rsplit('\\').next().unwrap_or("").to_string()
}

pub(super) fn build_lookup_miss_label(diag: &str) -> String {
    if diag.is_empty() {
        "disk · no-match".to_string()
    } else {
        format!("disk · {diag}")
    }
}

pub(super) fn effective_total_bytes(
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

pub(super) fn resolve_effective_bytes(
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

pub(super) fn update_speed_samples(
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

pub(super) fn chromium_lookup_interval_ms(cache: &ChromiumCacheEntry) -> u64 {
    if cache.total_bytes.is_some() || cache.received_bytes.is_some() {
        return CHROMIUM_REFRESH_MS;
    }
    let shift = u32::from(cache.misses.min(2));
    CHROMIUM_MISS_BACKOFF_MS
        .saturating_mul(1u64 << shift)
        .min(CHROMIUM_MISS_MAX_BACKOFF_MS)
}

pub(super) fn match_chromium_row<'a>(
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

pub(super) fn stable_download_id(raw: &str) -> String {
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for byte in raw.to_ascii_lowercase().bytes() {
        hash ^= u64::from(byte);
        hash = hash.wrapping_mul(0x0100_0000_01b3);
    }
    format!("{hash:016x}")
}

pub(super) fn is_temp_download_ext(ext_lower: &str) -> bool {
    matches!(ext_lower, "crdownload" | "part" | "opdownload" | "download")
}

pub(super) fn is_ignored_system_file(file_name_lower: &str) -> bool {
    matches!(file_name_lower, "desktop.ini" | "thumbs.db" | ".ds_store")
        || file_name_lower.ends_with(".tmp")
}

pub(super) fn is_temp_download_name(file_name: &str) -> bool {
    Path::new(file_name)
        .extension()
        .and_then(|e| e.to_str())
        .map(|ext| is_temp_download_ext(&ext.to_ascii_lowercase()))
        .unwrap_or(false)
}

pub(super) fn clean_download_display_name(file_name: &str) -> String {
    if let Some((stem, ext)) = file_name.rsplit_once('.') {
        let trimmed_stem = stem.trim();
        if !trimmed_stem.is_empty() && is_temp_download_ext(&ext.to_ascii_lowercase()) {
            return trimmed_stem.to_string();
        }
    }
    file_name.to_string()
}

pub(super) fn now_unix_secs() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| i64::try_from(d.as_secs()).unwrap_or(i64::MAX))
        .unwrap_or(0)
}

pub(super) fn now_unix_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| u64::try_from(d.as_millis()).unwrap_or(u64::MAX))
        .unwrap_or(0)
}

pub(super) fn normalize_lexical(path: &Path) -> PathBuf {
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

pub(super) fn is_path_inside_dir(candidate: &Path, base_dir: &Path) -> bool {
    let cand_norm = fs::canonicalize(candidate).unwrap_or_else(|_| normalize_lexical(candidate));
    let base_norm = fs::canonicalize(base_dir).unwrap_or_else(|_| normalize_lexical(base_dir));
    cand_norm.starts_with(&base_norm)
}

pub(super) fn scan_downloads_snapshot(dir: &Path) -> Option<(Vec<ScannedFile>, Vec<ScannedFile>)> {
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
    pub(super) fn update_from_snapshot(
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

    pub(super) fn clear_completed(&mut self) {
        self.recent_completed.clear();
    }

    pub(super) fn clear_total_bytes_cache(&mut self) {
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

    pub(super) fn collect_pending_total_lookups(&self, now_ms: u64) -> Vec<PendingTotalLookup> {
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

    pub(super) fn apply_chromium_lookup_results(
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
