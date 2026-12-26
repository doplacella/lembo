use super::lyrics::{LyricsCoordinator, LyricsPayload};
use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use image::codecs::jpeg::JpegEncoder;
use image::imageops::FilterType;
use image::{
    DynamicImage, ExtendedColorType, GenericImageView, ImageReader, Rgb, RgbImage, Rgba, RgbaImage,
};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::ffi::OsStr;
use std::fs;
use std::io::Cursor;
use std::os::windows::ffi::OsStrExt;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{self, Sender};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager, State};
use windows::core::PCWSTR;
use windows::Media::Control::{
    GlobalSystemMediaTransportControlsSession, GlobalSystemMediaTransportControlsSessionManager,
    GlobalSystemMediaTransportControlsSessionMediaProperties,
    GlobalSystemMediaTransportControlsSessionPlaybackStatus,
};

static SMTC_LIVE_IN_ULTRA: AtomicBool = AtomicBool::new(true);
const MAX_THUMBNAIL_BYTES: u64 = 16 * 1024 * 1024;
const THUMBNAIL_READ_CHUNK_BYTES: u64 = 256 * 1024;
const MAX_THUMBNAIL_RETRIES: u8 = 8;
const THUMBNAIL_RETRY_INTERVAL: Duration = Duration::from_secs(2);
const RESTART_TRACK_THRESHOLD_MS: u64 = 3_000;
const SKIP_FALLBACK_STEP_MS: u64 = 10_000;
const PENDING_SEEK_TTL: Duration = Duration::from_millis(1_600);
const PENDING_SEEK_SETTLE_STRICT_MS: u64 = 800;
const PENDING_SEEK_SETTLE_LOOSE_MS: u64 = 2_000;
const PENDING_SEEK_MIN_AGE_MS: u64 = 200;

type PickedSession = (
    GlobalSystemMediaTransportControlsSession,
    String,
    String,
    Option<GlobalSystemMediaTransportControlsSessionMediaProperties>,
);

#[derive(Debug, Clone, PartialEq, Eq)]
struct PendingSeek {
    track_key: String,
    target_ms: u64,
    requested_at: Instant,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum PrevAction {
    RestartTrack,
    SkipPreviousOrRestart,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum NextAction {
    SkipNextOrSeekForward,
    SeekForward,
}

fn compute_timeline_ms(start_ticks: i64, pos_ticks: i64, end_ticks: i64) -> (i64, u64, u64) {
    let safe_start = start_ticks.max(0);
    let safe_end = end_ticks.max(0);
    let safe_pos = pos_ticks.max(0);
    let dur_ticks = safe_end.saturating_sub(safe_start);
    let rel_pos_ticks = safe_pos.saturating_sub(safe_start);
    let clamped_rel_ticks = if dur_ticks > 0 {
        rel_pos_ticks.min(dur_ticks)
    } else {
        rel_pos_ticks
    };
    let pos_ms = (clamped_rel_ticks / 10_000).max(0) as u64;
    let dur_ms = (dur_ticks / 10_000).max(0) as u64;
    (safe_start, pos_ms, dur_ms)
}

fn compute_seek_target_ticks(start_ticks: i64, dur_ms: u64, target_ms: u64) -> (i64, u64) {
    let clamped_ms = if dur_ms > 0 {
        target_ms.min(dur_ms)
    } else {
        target_ms
    };
    let target_ticks = start_ticks
        .max(0)
        .saturating_add((clamped_ms as i64).saturating_mul(10_000));
    (target_ticks, clamped_ms)
}

fn resolve_prev_action(pos_ms: u64, can_prev: bool) -> PrevAction {
    if pos_ms > RESTART_TRACK_THRESHOLD_MS || !can_prev {
        PrevAction::RestartTrack
    } else {
        PrevAction::SkipPreviousOrRestart
    }
}

fn resolve_next_action(can_next: bool) -> NextAction {
    if can_next {
        NextAction::SkipNextOrSeekForward
    } else {
        NextAction::SeekForward
    }
}

fn apply_pending_seek(
    pending_seek: &mut Option<PendingSeek>,
    track_key: &str,
    reported_pos_ms: u64,
    duration_ms: u64,
    is_playing: bool,
    now: Instant,
) -> u64 {
    let Some(ps) = pending_seek.as_ref() else {
        return reported_pos_ms;
    };
    if ps.track_key != track_key {
        *pending_seek = None;
        return reported_pos_ms;
    }
    let elapsed = now.duration_since(ps.requested_at);
    if elapsed >= PENDING_SEEK_TTL {
        *pending_seek = None;
        return reported_pos_ms;
    }
    let elapsed_ms = if is_playing {
        elapsed.as_millis() as u64
    } else {
        0
    };
    let expected_ms = if duration_ms > 0 {
        ps.target_ms.saturating_add(elapsed_ms).min(duration_ms)
    } else {
        ps.target_ms.saturating_add(elapsed_ms)
    };
    let diff = reported_pos_ms.abs_diff(expected_ms);
    let age_ms = elapsed.as_millis() as u64;
    if diff <= PENDING_SEEK_SETTLE_STRICT_MS
        || (age_ms >= PENDING_SEEK_MIN_AGE_MS && diff <= PENDING_SEEK_SETTLE_LOOSE_MS)
    {
        *pending_seek = None;
        reported_pos_ms
    } else {
        expected_ms
    }
}

fn drain_pending_commands(
    first: MediaCommand,
    cmd_rx: &mpsc::Receiver<MediaCommand>,
) -> Vec<MediaCommand> {
    let mut out = Vec::with_capacity(4);
    let mut push_coalesced = |cmd: MediaCommand| {
        if matches!(cmd, MediaCommand::SeekMs(_))
            && matches!(out.last(), Some(MediaCommand::SeekMs(_)))
        {
            if let Some(last) = out.last_mut() {
                *last = cmd;
            }
            return;
        }
        if matches!(cmd, MediaCommand::RescanApps)
            && out.iter().any(|c| matches!(c, MediaCommand::RescanApps))
        {
            return;
        }
        out.push(cmd);
    };
    push_coalesced(first);
    while let Ok(next) = cmd_rx.try_recv() {
        push_coalesced(next);
    }
    out
}

fn is_status_playing(status: GlobalSystemMediaTransportControlsSessionPlaybackStatus) -> bool {
    status == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing
}

fn read_session_timeline(session: &GlobalSystemMediaTransportControlsSession) -> (i64, u64, u64) {
    session
        .GetTimelineProperties()
        .ok()
        .map(|tl| {
            let start = tl.StartTime().map(|t| t.Duration).unwrap_or(0);
            let pos = tl.Position().map(|t| t.Duration).unwrap_or(0);
            let end = tl.EndTime().map(|t| t.Duration).unwrap_or(0);
            compute_timeline_ms(start, pos, end)
        })
        .unwrap_or((0, 0, 0))
}

fn session_track_key(
    app_id: &str,
    preloaded_props: Option<&GlobalSystemMediaTransportControlsSessionMediaProperties>,
    session: &GlobalSystemMediaTransportControlsSession,
) -> Option<String> {
    let owned;
    let props = match preloaded_props {
        Some(p) => p,
        None => {
            owned = session
                .TryGetMediaPropertiesAsync()
                .ok()
                .and_then(|op| op.get().ok())?;
            &owned
        }
    };
    let title = props.Title().map(|s| s.to_string()).unwrap_or_default();
    let artist = props.Artist().map(|s| s.to_string()).unwrap_or_default();
    let album = props
        .AlbumTitle()
        .map(|s| s.to_string())
        .unwrap_or_default();
    Some(format!("{}::{}::{}::{}", app_id, title, artist, album))
}

fn seek_session_ms(
    session: &GlobalSystemMediaTransportControlsSession,
    start_ticks: i64,
    dur_ms: u64,
    target_ms: u64,
) -> Option<u64> {
    let (target_ticks, clamped_ms) = compute_seek_target_ticks(start_ticks, dur_ms, target_ms);
    if matches!(
        session
            .TryChangePlaybackPositionAsync(target_ticks)
            .and_then(|op| op.get()),
        Ok(true)
    ) {
        Some(clamped_ms)
    } else {
        None
    }
}

#[derive(Default)]
struct ThumbnailCache {
    track_key: String,
    thumbnail: Option<String>,
    retries_used: u8,
    last_attempt: Option<Instant>,
}

impl ThumbnailCache {
    fn clear(&mut self) {
        self.track_key.clear();
        self.thumbnail = None;
        self.retries_used = 0;
        self.last_attempt = None;
    }

    fn should_fetch(&mut self, track_key: &str, now: Instant) -> bool {
        if self.track_key != track_key {
            self.track_key = track_key.to_string();
            self.thumbnail = None;
            self.retries_used = 0;
            self.last_attempt = None;
            return true;
        }
        if self.thumbnail.is_some() || self.retries_used >= MAX_THUMBNAIL_RETRIES {
            return false;
        }
        match self.last_attempt {
            Some(last) => now.duration_since(last) >= THUMBNAIL_RETRY_INTERVAL,
            None => true,
        }
    }

    fn record_attempt(&mut self, result: Option<String>, now: Instant) {
        self.last_attempt = Some(now);
        self.retries_used = self.retries_used.saturating_add(1);
        if result.is_some() {
            self.thumbnail = result;
        }
    }
}

pub fn set_smtc_live_in_ultra(enabled: bool) {
    SMTC_LIVE_IN_ULTRA.store(enabled, Ordering::SeqCst);
}

fn should_emit_media_update(
    prev: &Option<MediaPayload>,
    next: &Option<MediaPayload>,
    last_emit: Instant,
) -> bool {
    match (prev, next) {
        (None, None) => false,
        (Some(_), None) | (None, Some(_)) => true,
        (Some(a), Some(b)) => {
            if a.app_id != b.app_id
                || a.title != b.title
                || a.artist != b.artist
                || a.album != b.album
                || a.duration_ms != b.duration_ms
                || a.is_playing != b.is_playing
                || a.is_shuffle != b.is_shuffle
                || a.thumbnail != b.thumbnail
            {
                return true;
            }
            let elapsed_ms = last_emit.elapsed().as_millis() as u64;
            if b.is_playing {
                let expected_pos = a.position_ms.saturating_add(elapsed_ms);
                let drift = b.position_ms.abs_diff(expected_pos);
                drift > 2500 || elapsed_ms >= 10_000
            } else {
                b.position_ms.abs_diff(a.position_ms) > 1000
            }
        }
    }
}
use windows::Storage::Streams::DataReader;
use windows::Win32::System::Com::{CoInitializeEx, CoUninitialize, COINIT_MULTITHREADED};
use windows::Win32::System::Registry::{
    RegCloseKey, RegOpenKeyExW, HKEY, HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, KEY_READ,
};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct DetectedMediaApp {
    pub id: String,
    pub display_name: String,
    pub source_detail: String,
    pub enabled: bool,
    pub is_active_session: bool,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct MediaPayload {
    pub app_id: String,
    pub app_name: String,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub is_playing: bool,
    pub position_sec: u64,
    pub duration_sec: u64,
    pub position_ms: u64,
    pub duration_ms: u64,
    pub thumbnail: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_shuffle: Option<bool>,
}

pub enum MediaCommand {
    TogglePlayPause,
    Next,
    Previous,
    Stop,
    ToggleShuffle,
    SeekMs(u64),
    RescanApps,
}

pub struct SmtcState {
    pub current: Arc<Mutex<Option<MediaPayload>>>,
    pub detected_apps: Arc<Mutex<Vec<DetectedMediaApp>>>,
    pub allowed_map: Arc<Mutex<HashMap<String, bool>>>,
    pub lyrics: Arc<LyricsCoordinator>,
    pub config_path: PathBuf,
    pub cmd_tx: Sender<MediaCommand>,
}

fn to_wide_null(s: &str) -> Vec<u16> {
    OsStr::new(s)
        .encode_wide()
        .chain(std::iter::once(0))
        .collect()
}

fn registry_app_path_exists(exe_name: &str) -> bool {
    let subkey_str = format!(r"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\{exe_name}");
    let subkey = to_wide_null(&subkey_str);

    for root in [HKEY_LOCAL_MACHINE, HKEY_CURRENT_USER] {
        let mut hkey = HKEY::default();
        unsafe {
            if RegOpenKeyExW(root, PCWSTR(subkey.as_ptr()), 0, KEY_READ, &mut hkey).is_ok() {
                let _ = RegCloseKey(hkey);
                return true;
            }
        }
    }
    false
}

fn normalize_media_app(raw: &str) -> (String, String) {
    let lower = raw.trim().to_lowercase();
    if lower.contains("spotify") {
        ("spotify".to_string(), "Spotify".to_string())
    } else if lower.contains("vlc") {
        ("vlc".to_string(), "VLC Media Player".to_string())
    } else if lower.contains("chrome") {
        ("chrome".to_string(), "Google Chrome".to_string())
    } else if lower.contains("msedge") {
        ("msedge".to_string(), "Microsoft Edge".to_string())
    } else if lower.contains("firefox") {
        ("firefox".to_string(), "Mozilla Firefox".to_string())
    } else if lower.contains("brave") {
        ("brave".to_string(), "Brave Browser".to_string())
    } else if lower.contains("opera") {
        ("opera".to_string(), "Opera".to_string())
    } else if lower.contains("applemusic") || lower.contains("appleinc.applemusic") {
        ("applemusic".to_string(), "Apple Music".to_string())
    } else if lower.contains("itunes") {
        ("itunes".to_string(), "iTunes".to_string())
    } else if lower.contains("zunemusic") || lower.contains("wmplayer") {
        (
            "mediaplayer".to_string(),
            "Lettore multimediale Windows".to_string(),
        )
    } else if lower.contains("foobar2000") {
        ("foobar2000".to_string(), "foobar2000".to_string())
    } else if lower.contains("aimp") {
        ("aimp".to_string(), "AIMP".to_string())
    } else if lower.contains("tidal") {
        ("tidal".to_string(), "TIDAL".to_string())
    } else if lower.contains("deezer") {
        ("deezer".to_string(), "Deezer".to_string())
    } else if lower.contains("amazonmusic") {
        ("amazonmusic".to_string(), "Amazon Music".to_string())
    } else if lower.contains("potplayer") {
        ("potplayer".to_string(), "PotPlayer".to_string())
    } else if lower.contains("mpc-hc") || lower.contains("mpc-be") {
        ("mpc".to_string(), "Media Player Classic".to_string())
    } else {
        let base = raw
            .split('\\')
            .next_back()
            .unwrap_or(raw)
            .split('!')
            .next()
            .unwrap_or(raw)
            .trim_end_matches(".exe")
            .trim_end_matches(".EXE");
        let clean = if base.is_empty() {
            "Lettore multimediale".to_string()
        } else {
            base.to_string()
        };
        (lower, clean)
    }
}

fn current_exe_stem() -> &'static str {
    static STEM: OnceLock<String> = OnceLock::new();
    STEM.get_or_init(|| {
        std::env::current_exe()
            .ok()
            .and_then(|p| p.file_stem().map(|s| s.to_string_lossy().to_lowercase()))
            .unwrap_or_default()
    })
    .as_str()
}

/// Esclude la sessione SMTC generata da WebView2 della nostra stessa app (es. Web Radio)
fn is_self_aumid(raw_aumid: &str) -> bool {
    let lower = raw_aumid.trim().to_lowercase();
    if lower.contains("lembo")
        || lower.contains("dynamicisland")
        || lower.contains("win-dynamic-island")
        || lower.contains("win_dynamic_island")
        || lower.contains("com.architect.dynamicisland")
        || lower.contains("webview2")
    {
        return true;
    }
    let exe_stem = current_exe_stem();
    exe_stem.len() >= 5 && lower.contains(exe_stem)
}

fn is_self_media_props(app_id: &str, title: &str, artist: &str, album: &str) -> bool {
    let is_dedicated_player = matches!(
        app_id,
        "spotify"
            | "vlc"
            | "applemusic"
            | "itunes"
            | "mediaplayer"
            | "foobar2000"
            | "aimp"
            | "tidal"
            | "deezer"
            | "amazonmusic"
            | "potplayer"
            | "mpc"
    );
    if is_dedicated_player {
        return false;
    }

    let t = title.trim();
    let a = artist.trim();
    let alb = album.trim();

    if alb.eq_ignore_ascii_case("Lembo") || alb.eq_ignore_ascii_case("Win Dynamic Island") {
        return true;
    }

    if (t.eq_ignore_ascii_case("Lembo") || t.eq_ignore_ascii_case("Dynamic Island"))
        && (a.is_empty()
            || a.eq_ignore_ascii_case("Lembo")
            || a.to_lowercase().contains("win dynamic island")
            || a.eq_ignore_ascii_case("Web Radio"))
    {
        return true;
    }

    t.eq_ignore_ascii_case("Impostazioni · Lembo")
        || t.eq_ignore_ascii_case("Impostazioni · Dynamic Island")
}

fn detect_installed_players() -> Vec<(String, String, String)> {
    let mut found: Vec<(String, String, String)> = Vec::new();
    let mut seen_ids: HashSet<String> = HashSet::new();

    let local_app_data = std::env::var("LOCALAPPDATA").unwrap_or_default();
    let app_data = std::env::var("APPDATA").unwrap_or_default();
    let prog_files = std::env::var("ProgramFiles").unwrap_or_else(|_| r"C:\Program Files".into());
    let prog_files_x86 =
        std::env::var("ProgramFiles(x86)").unwrap_or_else(|_| r"C:\Program Files (x86)".into());

    let candidates: Vec<(&str, &str, &str, Vec<String>)> = vec![
        (
            "spotify",
            "Spotify",
            "spotify.exe",
            vec![
                format!(r"{app_data}\Spotify\Spotify.exe"),
                format!(r"{local_app_data}\Microsoft\WindowsApps\Spotify.exe"),
            ],
        ),
        (
            "vlc",
            "VLC Media Player",
            "vlc.exe",
            vec![
                format!(r"{prog_files}\VideoLAN\VLC\vlc.exe"),
                format!(r"{prog_files_x86}\VideoLAN\VLC\vlc.exe"),
            ],
        ),
        (
            "chrome",
            "Google Chrome",
            "chrome.exe",
            vec![
                format!(r"{prog_files}\Google\Chrome\Application\chrome.exe"),
                format!(r"{prog_files_x86}\Google\Chrome\Application\chrome.exe"),
                format!(r"{local_app_data}\Google\Chrome\Application\chrome.exe"),
            ],
        ),
        (
            "msedge",
            "Microsoft Edge",
            "msedge.exe",
            vec![
                format!(r"{prog_files_x86}\Microsoft\Edge\Application\msedge.exe"),
                format!(r"{prog_files}\Microsoft\Edge\Application\msedge.exe"),
            ],
        ),
        (
            "firefox",
            "Mozilla Firefox",
            "firefox.exe",
            vec![
                format!(r"{prog_files}\Mozilla Firefox\firefox.exe"),
                format!(r"{prog_files_x86}\Mozilla Firefox\firefox.exe"),
            ],
        ),
        (
            "brave",
            "Brave Browser",
            "brave.exe",
            vec![
                format!(r"{prog_files}\BraveSoftware\Brave-Browser\Application\brave.exe"),
                format!(r"{local_app_data}\BraveSoftware\Brave-Browser\Application\brave.exe"),
            ],
        ),
        (
            "opera",
            "Opera",
            "opera.exe",
            vec![
                format!(r"{local_app_data}\Programs\Opera\opera.exe"),
                format!(r"{local_app_data}\Programs\Opera GX\opera.exe"),
            ],
        ),
        (
            "itunes",
            "iTunes",
            "iTunes.exe",
            vec![
                format!(r"{prog_files}\iTunes\iTunes.exe"),
                format!(r"{prog_files_x86}\iTunes\iTunes.exe"),
            ],
        ),
        (
            "foobar2000",
            "foobar2000",
            "foobar2000.exe",
            vec![
                format!(r"{prog_files}\foobar2000\foobar2000.exe"),
                format!(r"{prog_files_x86}\foobar2000\foobar2000.exe"),
            ],
        ),
        (
            "aimp",
            "AIMP",
            "AIMP.exe",
            vec![
                format!(r"{prog_files}\AIMP\AIMP.exe"),
                format!(r"{prog_files_x86}\AIMP\AIMP.exe"),
            ],
        ),
        (
            "tidal",
            "TIDAL",
            "TIDAL.exe",
            vec![format!(r"{local_app_data}\TIDAL\TIDAL.exe")],
        ),
        (
            "deezer",
            "Deezer",
            "Deezer.exe",
            vec![format!(
                r"{local_app_data}\Programs\deezer-desktop\Deezer.exe"
            )],
        ),
        (
            "potplayer",
            "PotPlayer",
            "PotPlayerMini64.exe",
            vec![format!(r"{prog_files}\DAUM\PotPlayer\PotPlayerMini64.exe")],
        ),
        (
            "mpc",
            "Media Player Classic",
            "mpc-hc64.exe",
            vec![
                format!(r"{prog_files}\MPC-HC\mpc-hc64.exe"),
                format!(r"{prog_files}\K-Lite Codec Pack\MPC-HC64\mpc-hc64.exe"),
            ],
        ),
    ];

    for (id, name, reg_exe, paths) in candidates {
        let exists =
            paths.iter().any(|p| Path::new(p).exists()) || registry_app_path_exists(reg_exe);
        if exists && seen_ids.insert(id.to_string()) {
            found.push((
                id.to_string(),
                name.to_string(),
                "Installato sul PC".to_string(),
            ));
        }
    }

    if !local_app_data.is_empty() {
        let packages_dir = Path::new(&local_app_data).join("Packages");
        if let Ok(entries) = fs::read_dir(packages_dir) {
            for entry in entries.flatten() {
                let folder_name = entry.file_name().to_string_lossy().to_lowercase();
                let store_match = if folder_name.starts_with("microsoft.zunemusic") {
                    Some(("mediaplayer", "Lettore multimediale Windows"))
                } else if folder_name.starts_with("appleinc.applemusicwin") {
                    Some(("applemusic", "Apple Music"))
                } else if folder_name.starts_with("spotifyab.spotifymusic") {
                    Some(("spotify", "Spotify"))
                } else if folder_name.starts_with("amazonmobilellc.amazonmusic") {
                    Some(("amazonmusic", "Amazon Music"))
                } else {
                    None
                };

                if let Some((id, name)) = store_match {
                    if seen_ids.insert(id.to_string()) {
                        found.push((
                            id.to_string(),
                            name.to_string(),
                            "App Windows installata".to_string(),
                        ));
                    }
                }
            }
        }
    }

    found
}

fn rebuild_detected_apps(
    manager: Option<&GlobalSystemMediaTransportControlsSessionManager>,
    allowed_map: &mut HashMap<String, bool>,
) -> Vec<DetectedMediaApp> {
    let mut apps_by_id: HashMap<String, DetectedMediaApp> = HashMap::new();

    for (id, display_name, source_detail) in detect_installed_players() {
        let enabled = *allowed_map.entry(id.clone()).or_insert(true);
        apps_by_id.insert(
            id.clone(),
            DetectedMediaApp {
                id,
                display_name,
                source_detail,
                enabled,
                is_active_session: false,
            },
        );
    }

    if let Some(mgr) = manager {
        if let Ok(sessions) = mgr.GetSessions() {
            let count = sessions.Size().unwrap_or(0);
            for i in 0..count {
                if let Ok(sess) = sessions.GetAt(i) {
                    if let Ok(raw_aumid) = sess.SourceAppUserModelId() {
                        let raw_str = raw_aumid.to_string();
                        if is_self_aumid(&raw_str) {
                            continue;
                        }
                        let (id, display_name) = normalize_media_app(&raw_str);
                        let enabled = *allowed_map.entry(id.clone()).or_insert(true);
                        apps_by_id
                            .entry(id.clone())
                            .and_modify(|existing| {
                                existing.is_active_session = true;
                                existing.source_detail = "In esecuzione (SMTC)".to_string();
                            })
                            .or_insert(DetectedMediaApp {
                                id,
                                display_name,
                                source_detail: "In esecuzione (SMTC)".to_string(),
                                enabled,
                                is_active_session: true,
                            });
                    }
                }
            }
        }
    }

    let mut list: Vec<DetectedMediaApp> = apps_by_id.into_values().collect();
    list.sort_by(|a, b| {
        b.is_active_session.cmp(&a.is_active_session).then_with(|| {
            a.display_name
                .to_lowercase()
                .cmp(&b.display_name.to_lowercase())
        })
    });
    list
}

fn pick_allowed_session(
    manager: &GlobalSystemMediaTransportControlsSessionManager,
    allowed_map: &HashMap<String, bool>,
) -> Option<PickedSession> {
    let sessions = manager.GetSessions().ok()?;
    let count = sessions.Size().ok()?;
    if count == 0 {
        return None;
    }

    let mut fallback: Option<PickedSession> = None;

    for i in 0..count {
        let Ok(sess) = sessions.GetAt(i) else {
            continue;
        };
        let raw_aumid = sess
            .SourceAppUserModelId()
            .map(|s| s.to_string())
            .unwrap_or_default();
        if is_self_aumid(&raw_aumid) {
            continue;
        }
        let (app_id, app_name) = normalize_media_app(&raw_aumid);

        let is_allowed = allowed_map.get(&app_id).copied().unwrap_or(true);
        if !is_allowed {
            continue;
        }

        let Ok(info) = sess.GetPlaybackInfo() else {
            continue;
        };
        let Ok(status) = info.PlaybackStatus() else {
            continue;
        };
        if status == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Closed {
            continue;
        }

        // Per browser o AUMID generici controlla i metadati per escludere WebView2 della nostra app
        let maybe_props = if matches!(
            app_id.as_str(),
            "spotify"
                | "vlc"
                | "applemusic"
                | "itunes"
                | "mediaplayer"
                | "foobar2000"
                | "aimp"
                | "tidal"
                | "deezer"
                | "amazonmusic"
                | "potplayer"
                | "mpc"
        ) {
            None
        } else {
            let p = sess
                .TryGetMediaPropertiesAsync()
                .ok()
                .and_then(|op| op.get().ok());
            if let Some(ref mp) = p {
                let title = mp.Title().map(|s| s.to_string()).unwrap_or_default();
                let artist = mp.Artist().map(|s| s.to_string()).unwrap_or_default();
                let album = mp.AlbumTitle().map(|s| s.to_string()).unwrap_or_default();
                if is_self_media_props(&app_id, &title, &artist, &album) {
                    continue;
                }
            }
            p
        };

        if status == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing {
            return Some((sess, app_id, app_name, maybe_props));
        }

        if fallback.is_none() {
            fallback = Some((sess, app_id, app_name, maybe_props));
        }
    }

    fallback
}

pub fn init_smtc(app: &AppHandle) -> SmtcState {
    let data_dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| std::env::temp_dir());
    let _ = fs::create_dir_all(&data_dir);
    let config_path = data_dir.join("smtc_apps.json");

    let initial_allowed: HashMap<String, bool> = fs::read_to_string(&config_path)
        .ok()
        .and_then(|raw| serde_json::from_str(&raw).ok())
        .unwrap_or_default();

    let allowed_map = Arc::new(Mutex::new(initial_allowed));
    let initial_detected = {
        let mut map_guard = allowed_map.lock().unwrap();
        rebuild_detected_apps(None, &mut map_guard)
    };

    let current: Arc<Mutex<Option<MediaPayload>>> = Arc::new(Mutex::new(None));
    let detected_apps: Arc<Mutex<Vec<DetectedMediaApp>>> = Arc::new(Mutex::new(initial_detected));
    let lyrics = LyricsCoordinator::new(app.clone());

    let app_handle = app.clone();
    let current_clone = current.clone();
    let detected_clone = detected_apps.clone();
    let allowed_clone = allowed_map.clone();
    let lyrics_clone = lyrics.clone();
    let config_path_clone = config_path.clone();
    let (cmd_tx, cmd_rx) = mpsc::channel::<MediaCommand>();

    std::thread::spawn(move || unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);

        let manager = match GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
            .and_then(|op| op.get())
        {
            Ok(m) => m,
            Err(e) => {
                eprintln!("[SMTC] Impossibile ottenere SessionManager: {e:?}");
                CoUninitialize();
                return;
            }
        };

        {
            let mut map_guard = allowed_clone.lock().unwrap();
            let list = rebuild_detected_apps(Some(&manager), &mut map_guard);
            if let Ok(json) = serde_json::to_string_pretty(&*map_guard) {
                let _ = fs::write(&config_path_clone, json);
            }
            *detected_clone.lock().unwrap() = list.clone();
            let _ = app_handle.emit("smtc:apps", &list);
        }

        let mut thumb_cache = ThumbnailCache::default();
        let mut pending_seek: Option<PendingSeek> = None;
        let mut tick_counter: u32 = 0;
        let mut last_emit = Instant::now() - Duration::from_secs(30);
        let mut force_emit = false;
        let mut shuffle_fallback_by_app: HashMap<String, bool> = HashMap::new();

        loop {
            let paused = crate::is_widgets_paused();
            if paused && !SMTC_LIVE_IN_ULTRA.load(Ordering::SeqCst) {
                thumb_cache.clear();
                pending_seek = None;
                let mut did_clear = false;
                {
                    let mut guard = current_clone.lock().unwrap();
                    if guard.is_some() {
                        *guard = None;
                        did_clear = true;
                    }
                }
                if did_clear {
                    let _ = app_handle.emit("smtc:update", &None::<MediaPayload>);
                    last_emit = Instant::now();
                }
                lyrics_clone.request_track("", "", "", "", 0, &app_handle);
                std::thread::sleep(Duration::from_millis(600));
                continue;
            }

            let wait_ms = if paused {
                1500
            } else if pending_seek.is_some() {
                150
            } else {
                1000
            };
            let mut cached_pick: Option<PickedSession> = None;
            if let Ok(first_cmd) = cmd_rx.recv_timeout(Duration::from_millis(wait_ms)) {
                let cmds = drain_pending_commands(first_cmd, &cmd_rx);
                let allowed_snapshot = allowed_clone.lock().unwrap().clone();
                let mut active_pick: Option<PickedSession> = None;
                let mut picked_once = false;

                for cmd in cmds {
                    match cmd {
                        MediaCommand::RescanApps => {
                            let mut map_guard = allowed_clone.lock().unwrap();
                            let list = rebuild_detected_apps(Some(&manager), &mut map_guard);
                            if let Ok(json) = serde_json::to_string_pretty(&*map_guard) {
                                let _ = fs::write(&config_path_clone, json);
                            }
                            *detected_clone.lock().unwrap() = list.clone();
                            let _ = app_handle.emit("smtc:apps", &list);
                        }
                        other => {
                            if !picked_once {
                                active_pick = pick_allowed_session(&manager, &allowed_snapshot);
                                picked_once = true;
                            }
                            if let Some((ref session, ref sess_app_id, _, ref preloaded)) =
                                active_pick
                            {
                                let key_opt = || {
                                    session_track_key(sess_app_id, preloaded.as_ref(), session)
                                };
                                match other {
                                    MediaCommand::TogglePlayPause => {
                                        let _ = session
                                            .TryTogglePlayPauseAsync()
                                            .and_then(|op| op.get());
                                    }
                                    MediaCommand::Next => {
                                        let pb_info = session.GetPlaybackInfo().ok();
                                        let is_playing_now = pb_info
                                            .as_ref()
                                            .and_then(|i| i.PlaybackStatus().ok())
                                            .map(is_status_playing)
                                            .unwrap_or(false);
                                        let can_next = pb_info
                                            .as_ref()
                                            .and_then(|i| i.Controls().ok())
                                            .and_then(|c| c.IsNextEnabled().ok())
                                            .unwrap_or(true);
                                        let skipped = match resolve_next_action(can_next) {
                                            NextAction::SkipNextOrSeekForward => matches!(
                                                session.TrySkipNextAsync().and_then(|op| op.get()),
                                                Ok(true)
                                            ),
                                            NextAction::SeekForward => false,
                                        };
                                        if skipped {
                                            pending_seek = None;
                                        } else {
                                            let (start_ticks, raw_cur_ms, dur_ms) =
                                                read_session_timeline(session);
                                            let tk_now = key_opt();
                                            let cur_ms = match tk_now.as_deref() {
                                                Some(tk) => apply_pending_seek(
                                                    &mut pending_seek,
                                                    tk,
                                                    raw_cur_ms,
                                                    dur_ms,
                                                    is_playing_now,
                                                    Instant::now(),
                                                ),
                                                None => raw_cur_ms,
                                            };
                                            let target =
                                                cur_ms.saturating_add(SKIP_FALLBACK_STEP_MS);
                                            if let Some(clamped) = seek_session_ms(
                                                session,
                                                start_ticks,
                                                dur_ms,
                                                target,
                                            ) {
                                                if let Some(track_key) = tk_now {
                                                    pending_seek = Some(PendingSeek {
                                                        track_key,
                                                        target_ms: clamped,
                                                        requested_at: Instant::now(),
                                                    });
                                                }
                                            }
                                        }
                                    }
                                    MediaCommand::Previous => {
                                        let pb_info = session.GetPlaybackInfo().ok();
                                        let is_playing_now = pb_info
                                            .as_ref()
                                            .and_then(|i| i.PlaybackStatus().ok())
                                            .map(is_status_playing)
                                            .unwrap_or(false);
                                        let can_prev = pb_info
                                            .as_ref()
                                            .and_then(|i| i.Controls().ok())
                                            .and_then(|c| c.IsPreviousEnabled().ok())
                                            .unwrap_or(true);
                                        let (start_ticks, raw_cur_ms, dur_ms) =
                                            read_session_timeline(session);
                                        let tk_now = key_opt();
                                        let cur_ms = match tk_now.as_deref() {
                                            Some(tk) => apply_pending_seek(
                                                &mut pending_seek,
                                                tk,
                                                raw_cur_ms,
                                                dur_ms,
                                                is_playing_now,
                                                Instant::now(),
                                            ),
                                            None => raw_cur_ms,
                                        };
                                        let should_restart =
                                            match resolve_prev_action(cur_ms, can_prev) {
                                                PrevAction::RestartTrack => true,
                                                PrevAction::SkipPreviousOrRestart => {
                                                    let skipped = matches!(
                                                        session
                                                            .TrySkipPreviousAsync()
                                                            .and_then(|op| op.get()),
                                                        Ok(true)
                                                    );
                                                    if skipped {
                                                        pending_seek = None;
                                                        false
                                                    } else {
                                                        true
                                                    }
                                                }
                                            };
                                        if should_restart {
                                            if let Some(clamped) = seek_session_ms(
                                                session,
                                                start_ticks,
                                                dur_ms,
                                                0,
                                            ) {
                                                if let Some(track_key) = tk_now {
                                                    pending_seek = Some(PendingSeek {
                                                        track_key,
                                                        target_ms: clamped,
                                                        requested_at: Instant::now(),
                                                    });
                                                }
                                            } else if can_prev
                                                && cur_ms > RESTART_TRACK_THRESHOLD_MS
                                            {
                                                let _ = session
                                                    .TrySkipPreviousAsync()
                                                    .and_then(|op| op.get());
                                                pending_seek = None;
                                            }
                                        }
                                    }
                                    MediaCommand::Stop => {
                                        let _ = session.TryStopAsync().and_then(|op| op.get());
                                        pending_seek = None;
                                    }
                                    MediaCommand::ToggleShuffle => {
                                        let current_shuffle = session
                                            .GetPlaybackInfo()
                                            .ok()
                                            .and_then(|info| info.IsShuffleActive().ok())
                                            .and_then(|r| r.Value().ok());
                                        let target_shuffle = match current_shuffle {
                                            Some(cur) => !cur,
                                            None => {
                                                let prev = shuffle_fallback_by_app
                                                    .get(sess_app_id)
                                                    .copied()
                                                    .unwrap_or(false);
                                                !prev
                                            }
                                        };
                                        if matches!(
                                            session
                                                .TryChangeShuffleActiveAsync(target_shuffle)
                                                .and_then(|op| op.get()),
                                            Ok(true)
                                        ) {
                                            shuffle_fallback_by_app
                                                .insert(sess_app_id.clone(), target_shuffle);
                                        }
                                    }
                                    MediaCommand::SeekMs(pos_ms) => {
                                        let (start_ticks, _, dur_ms) =
                                            read_session_timeline(session);
                                        if let Some(clamped) = seek_session_ms(
                                            session,
                                            start_ticks,
                                            dur_ms,
                                            pos_ms,
                                        ) {
                                            if let Some(track_key) = key_opt() {
                                                pending_seek = Some(PendingSeek {
                                                    track_key,
                                                    target_ms: clamped,
                                                    requested_at: Instant::now(),
                                                });
                                            }
                                        }
                                    }
                                    MediaCommand::RescanApps => {}
                                }
                                force_emit = true;
                            }
                        }
                    }
                }
                cached_pick = active_pick;
            }

            if !paused {
                tick_counter = tick_counter.wrapping_add(1);
                if tick_counter.is_multiple_of(45) {
                    let mut map_guard = allowed_clone.lock().unwrap();
                    let list = rebuild_detected_apps(Some(&manager), &mut map_guard);
                    let mut det_guard = detected_clone.lock().unwrap();
                    if *det_guard != list {
                        *det_guard = list.clone();
                        let _ = app_handle.emit("smtc:apps", &list);
                    }
                }
            }

            let allowed_snapshot = allowed_clone.lock().unwrap().clone();
            let next_payload = read_filtered_session(
                &manager,
                &allowed_snapshot,
                cached_pick,
                &mut thumb_cache,
                &mut pending_seek,
            );

            let want_lyrics = !paused;
            if want_lyrics {
                match &next_payload {
                    Some(p) => {
                        let key = format!("{}::{}::{}", p.app_id, p.title, p.artist);
                        lyrics_clone.request_track(
                            &key,
                            &p.title,
                            &p.artist,
                            &p.album,
                            p.duration_sec,
                            &app_handle,
                        );
                    }
                    None => {
                        lyrics_clone.request_track("", "", "", "", 0, &app_handle);
                    }
                }
            } else {
                lyrics_clone.request_track("", "", "", "", 0, &app_handle);
            }

            let mut guard = current_clone.lock().unwrap();
            if force_emit || should_emit_media_update(&guard, &next_payload, last_emit) {
                force_emit = false;
                last_emit = Instant::now();
                *guard = next_payload.clone();
                let _ = app_handle.emit("smtc:update", &next_payload);
            }
        }
    });

    SmtcState {
        current,
        detected_apps,
        allowed_map,
        lyrics,
        config_path,
        cmd_tx,
    }
}

fn read_filtered_session(
    manager: &GlobalSystemMediaTransportControlsSessionManager,
    allowed_map: &HashMap<String, bool>,
    preselected: Option<PickedSession>,
    thumb_cache: &mut ThumbnailCache,
    pending_seek: &mut Option<PendingSeek>,
) -> Option<MediaPayload> {
    let (session, app_id, app_name, preloaded_props) = match preselected {
        Some(p) => p,
        None => pick_allowed_session(manager, allowed_map)?,
    };

    let playback_info = session.GetPlaybackInfo().ok()?;
    let status = playback_info.PlaybackStatus().ok()?;
    let is_playing = status == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing;
    let is_shuffle = playback_info
        .IsShuffleActive()
        .ok()
        .and_then(|r| r.Value().ok());

    let props = match preloaded_props {
        Some(p) => p,
        None => session
            .TryGetMediaPropertiesAsync()
            .ok()
            .and_then(|op| op.get().ok())?,
    };

    let title = props.Title().map(|s| s.to_string()).unwrap_or_default();
    let artist = props.Artist().map(|s| s.to_string()).unwrap_or_default();
    let album = props
        .AlbumTitle()
        .map(|s| s.to_string())
        .unwrap_or_default();

    if title.is_empty() && artist.is_empty() {
        return None;
    }
    if is_self_media_props(&app_id, &title, &artist, &album) {
        return None;
    }

    let track_key = format!("{}::{}::{}::{}", app_id, title, artist, album);
    let now = Instant::now();
    // Evita che il decoding di una copertina BMP pesante blocchi i comandi di seek/riproduzione
    if pending_seek.is_none() && thumb_cache.should_fetch(&track_key, now) {
        let fetched = extract_thumbnail_data_url(&props);
        thumb_cache.record_attempt(fetched, now);
    }

    let (_, reported_pos_ms, duration_ms) = read_session_timeline(&session);
    let position_ms = apply_pending_seek(
        pending_seek,
        &track_key,
        reported_pos_ms,
        duration_ms,
        is_playing,
        now,
    );
    let position_sec = position_ms / 1000;
    let duration_sec = duration_ms / 1000;

    Some(MediaPayload {
        app_id,
        app_name,
        title,
        artist,
        album,
        is_playing,
        position_sec,
        duration_sec,
        position_ms,
        duration_ms,
        thumbnail: thumb_cache.thumbnail.clone(),
        is_shuffle,
    })
}

fn read_u16_le(bytes: &[u8], offset: usize) -> Option<u16> {
    let slice: [u8; 2] = bytes.get(offset..offset + 2)?.try_into().ok()?;
    Some(u16::from_le_bytes(slice))
}

fn read_u32_le(bytes: &[u8], offset: usize) -> Option<u32> {
    let slice: [u8; 4] = bytes.get(offset..offset + 4)?.try_into().ok()?;
    Some(u32::from_le_bytes(slice))
}

fn read_i32_le(bytes: &[u8], offset: usize) -> Option<i32> {
    let slice: [u8; 4] = bytes.get(offset..offset + 4)?.try_into().ok()?;
    Some(i32::from_le_bytes(slice))
}

fn extract_masked_u8(pixel: u32, mask: u32) -> u8 {
    if mask == 0 {
        return 0;
    }
    let shift = mask.trailing_zeros();
    let max_val = mask >> shift;
    let raw = (pixel & mask) >> shift;
    if max_val == 255 {
        raw as u8
    } else {
        ((u64::from(raw) * 255 + u64::from(max_val) / 2) / u64::from(max_val)) as u8
    }
}

/// Fallback per BMP non compressi 24/32-bit (incluso BITMAPV4/V5HEADER con gap verso bfOffBits)
/// usati da app Windows come Microsoft.ZuneMusic.
fn decode_uncompressed_bmp_fallback(bytes: &[u8]) -> Option<DynamicImage> {
    if bytes.len() < 54 || &bytes[0..2] != b"BM" {
        return None;
    }
    let pixel_offset = read_u32_le(bytes, 10)? as usize;
    let dib_size = read_u32_le(bytes, 14)? as usize;
    if dib_size < 40 {
        return None;
    }

    let width_i32 = read_i32_le(bytes, 18)?;
    let height_i32 = read_i32_le(bytes, 22)?;
    let width_u32 = u32::try_from(width_i32).ok()?;
    let height_u32 = height_i32.unsigned_abs();
    if width_u32 == 0 || height_u32 == 0 || width_u32 > 8192 || height_u32 > 8192 {
        return None;
    }
    let total_pixels = u64::from(width_u32).checked_mul(u64::from(height_u32))?;
    if total_pixels > 64_000_000 {
        return None;
    }

    let planes = read_u16_le(bytes, 26)?;
    let bpp = read_u16_le(bytes, 28)?;
    let compression = read_u32_le(bytes, 30)?;
    if planes != 1 {
        return None;
    }

    let width = width_u32 as usize;
    let height = height_u32 as usize;
    let top_down = height_i32 < 0;

    match (bpp, compression) {
        (24, 0) => {
            let row_stride = width.checked_mul(3)?.checked_add(3)? & !3;
            let needed = pixel_offset.checked_add(row_stride.checked_mul(height)?)?;
            if needed > bytes.len() {
                return None;
            }
            let mut img = RgbImage::new(width_u32, height_u32);
            for y in 0..height {
                let src_y = if top_down { y } else { height - 1 - y };
                let row_start = pixel_offset + src_y * row_stride;
                for x in 0..width {
                    let i = row_start + x * 3;
                    img.put_pixel(
                        x as u32,
                        y as u32,
                        Rgb([bytes[i + 2], bytes[i + 1], bytes[i]]),
                    );
                }
            }
            Some(DynamicImage::ImageRgb8(img))
        }
        (32, 0) | (32, 3) => {
            let row_stride = width.checked_mul(4)?;
            let needed = pixel_offset.checked_add(row_stride.checked_mul(height)?)?;
            if needed > bytes.len() {
                return None;
            }
            let (r_mask, g_mask, b_mask, a_mask) = if compression == 3 && bytes.len() >= 66 {
                let r = read_u32_le(bytes, 54)?;
                let g = read_u32_le(bytes, 58)?;
                let b = read_u32_le(bytes, 62)?;
                let a = if dib_size >= 56 && bytes.len() >= 70 {
                    read_u32_le(bytes, 66).unwrap_or(0)
                } else {
                    0
                };
                if r == 0 || g == 0 || b == 0 {
                    (0x00FF_0000, 0x0000_FF00, 0x0000_00FF, 0xFF00_0000)
                } else {
                    (r, g, b, a)
                }
            } else {
                (0x00FF_0000, 0x0000_FF00, 0x0000_00FF, 0xFF00_0000)
            };

            let mut img = RgbaImage::new(width_u32, height_u32);
            let mut has_nonzero_alpha = false;
            for y in 0..height {
                let src_y = if top_down { y } else { height - 1 - y };
                let row_start = pixel_offset + src_y * row_stride;
                for x in 0..width {
                    let px = read_u32_le(bytes, row_start + x * 4)?;
                    let r = extract_masked_u8(px, r_mask);
                    let g = extract_masked_u8(px, g_mask);
                    let b = extract_masked_u8(px, b_mask);
                    let a = if a_mask != 0 {
                        let av = extract_masked_u8(px, a_mask);
                        if av != 0 {
                            has_nonzero_alpha = true;
                        }
                        av
                    } else {
                        255
                    };
                    img.put_pixel(x as u32, y as u32, Rgba([r, g, b, a]));
                }
            }

            if a_mask == 0 || !has_nonzero_alpha {
                let mut rgb = RgbImage::new(width_u32, height_u32);
                for (x, y, px) in img.enumerate_pixels() {
                    rgb.put_pixel(x, y, Rgb([px[0], px[1], px[2]]));
                }
                Some(DynamicImage::ImageRgb8(rgb))
            } else {
                Some(DynamicImage::ImageRgba8(img))
            }
        }
        _ => None,
    }
}

fn sniff_image_mime(bytes: &[u8]) -> Option<&'static str> {
    if bytes.starts_with(&[0xFF, 0xD8, 0xFF]) {
        Some("image/jpeg")
    } else if bytes.starts_with(&[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A]) {
        Some("image/png")
    } else if bytes.len() >= 12 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WEBP" {
        Some("image/webp")
    } else if bytes.starts_with(b"GIF8") {
        Some("image/gif")
    } else if bytes.starts_with(b"BM") {
        Some("image/bmp")
    } else {
        None
    }
}

fn compress_thumbnail_to_jpeg(bytes: &[u8]) -> Option<String> {
    let img = ImageReader::new(Cursor::new(bytes))
        .with_guessed_format()
        .ok()
        .and_then(|r| r.decode().ok())
        .or_else(|| decode_uncompressed_bmp_fallback(bytes))?;

    let (w, h) = img.dimensions();
    let resized = if w > 160 || h > 160 {
        img.resize(160, 160, FilterType::Triangle)
    } else {
        img
    };

    let rgb: RgbImage = if resized.color().has_alpha() {
        let rgba = resized.to_rgba8();
        // Alcune copertine BMP 32-bit hanno canale alpha=0 su tutti i pixel (formato BGRX).
        let all_zero_alpha = rgba.pixels().all(|px| px[3] == 0);
        if all_zero_alpha {
            let mut out = RgbImage::new(rgba.width(), rgba.height());
            for (x, y, px) in rgba.enumerate_pixels() {
                out.put_pixel(x, y, Rgb([px[0], px[1], px[2]]));
            }
            out
        } else {
            let mut out = RgbImage::new(rgba.width(), rgba.height());
            for (x, y, px) in rgba.enumerate_pixels() {
                let a = (px[3] as f32) / 255.0;
                let inv = 1.0 - a;
                let r = (px[0] as f32 * a + 24.0 * inv)
                    .round()
                    .clamp(0.0, 255.0) as u8;
                let g = (px[1] as f32 * a + 24.0 * inv)
                    .round()
                    .clamp(0.0, 255.0) as u8;
                let b = (px[2] as f32 * a + 27.0 * inv)
                    .round()
                    .clamp(0.0, 255.0) as u8;
                out.put_pixel(x, y, Rgb([r, g, b]));
            }
            out
        }
    } else {
        resized.to_rgb8()
    };

    let mut jpeg_buf: Vec<u8> = Vec::new();
    let mut encoder = JpegEncoder::new_with_quality(&mut jpeg_buf, 78);
    encoder
        .encode(
            rgb.as_raw(),
            rgb.width(),
            rgb.height(),
            ExtendedColorType::Rgb8,
        )
        .ok()?;

    let encoded = BASE64.encode(&jpeg_buf);
    Some(format!("data:image/jpeg;base64,{encoded}"))
}

fn extract_thumbnail_data_url(
    props: &GlobalSystemMediaTransportControlsSessionMediaProperties,
) -> Option<String> {
    let thumb_ref = props.Thumbnail().ok()?;
    let stream = thumb_ref.OpenReadAsync().ok()?.get().ok()?;

    let declared_size = stream.Size().ok()?;
    if declared_size == 0 || declared_size > MAX_THUMBNAIL_BYTES {
        return None;
    }

    let input_stream = stream.GetInputStreamAt(0).ok()?;
    let reader = DataReader::CreateDataReader(&input_stream).ok()?;
    let mut bytes = Vec::with_capacity(declared_size.min(4 * 1024 * 1024) as usize);
    let mut remaining = declared_size;
    while remaining > 0 {
        let chunk_len = remaining.min(THUMBNAIL_READ_CHUNK_BYTES) as u32;
        let loaded = reader.LoadAsync(chunk_len).ok()?.get().ok()?;
        if loaded == 0 {
            break;
        }
        let mut buf = vec![0u8; loaded as usize];
        reader.ReadBytes(&mut buf).ok()?;
        bytes.extend_from_slice(&buf);
        remaining = remaining.saturating_sub(u64::from(loaded));
        if bytes.len() as u64 > MAX_THUMBNAIL_BYTES {
            return None;
        }
    }
    if bytes.is_empty() {
        return None;
    }

    if let Some(compressed) = compress_thumbnail_to_jpeg(&bytes) {
        return Some(compressed);
    }

    // Fallback solo se lo stream è completo e già molto leggero (<= 64 KB)
    if bytes.len() as u64 == declared_size && bytes.len() <= 64 * 1024 {
        let mime = sniff_image_mime(&bytes)
            .map(str::to_string)
            .or_else(|| {
                stream.ContentType().ok().and_then(|ct| {
                    let s = ct.to_string().trim().to_ascii_lowercase();
                    if s.is_empty() {
                        None
                    } else if s == "image/jpg" {
                        Some("image/jpeg".to_string())
                    } else {
                        Some(s)
                    }
                })
            })
            .unwrap_or_else(|| "image/jpeg".to_string());
        let encoded = BASE64.encode(&bytes);
        return Some(format!("data:{};base64,{}", mime, encoded));
    }

    None
}

#[tauri::command]
pub fn get_media_state(state: State<'_, SmtcState>) -> Option<MediaPayload> {
    state.current.lock().ok().and_then(|g| g.clone())
}

#[tauri::command]
pub fn get_media_lyrics(state: State<'_, SmtcState>) -> LyricsPayload {
    state.lyrics.current.lock().unwrap().clone()
}

#[tauri::command]
pub fn retry_media_lyrics(
    custom_title: Option<String>,
    custom_artist: Option<String>,
    state: State<'_, SmtcState>,
) {
    let snapshot = state.current.lock().ok().and_then(|g| g.clone());
    if let Some(p) = snapshot {
        let track_key = format!("{}::{}::{}", p.app_id, p.title, p.artist);
        let title_q = custom_title
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(&p.title);
        let artist_q = custom_artist
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(&p.artist);

        state
            .lyrics
            .retry_track(&track_key, title_q, artist_q, &p.album, p.duration_sec);
    }
}

#[tauri::command]
pub fn get_detected_media_apps(state: State<'_, SmtcState>) -> Vec<DetectedMediaApp> {
    state.detected_apps.lock().unwrap().clone()
}

#[tauri::command]
pub fn scan_media_apps(state: State<'_, SmtcState>) -> Vec<DetectedMediaApp> {
    let _ = state.cmd_tx.send(MediaCommand::RescanApps);
    state.detected_apps.lock().unwrap().clone()
}

#[tauri::command]
pub fn set_media_app_enabled(
    app_id: String,
    enabled: bool,
    app: AppHandle,
    state: State<'_, SmtcState>,
) -> Vec<DetectedMediaApp> {
    {
        let mut map_guard = state.allowed_map.lock().unwrap();
        map_guard.insert(app_id.clone(), enabled);
        if let Ok(json) = serde_json::to_string_pretty(&*map_guard) {
            let _ = fs::write(&state.config_path, json);
        }
    }

    let updated = {
        let mut det_guard = state.detected_apps.lock().unwrap();
        for item in det_guard.iter_mut() {
            if item.id == app_id {
                item.enabled = enabled;
            }
        }
        det_guard.clone()
    };

    let _ = app.emit("smtc:apps", &updated);
    updated
}

#[tauri::command]
pub fn media_toggle_play_pause(state: State<'_, SmtcState>) {
    let _ = state.cmd_tx.send(MediaCommand::TogglePlayPause);
}

#[tauri::command]
pub fn media_next_track(state: State<'_, SmtcState>) {
    let _ = state.cmd_tx.send(MediaCommand::Next);
}

#[tauri::command]
pub fn media_prev_track(state: State<'_, SmtcState>) {
    let _ = state.cmd_tx.send(MediaCommand::Previous);
}

#[tauri::command]
pub fn media_stop(state: State<'_, SmtcState>) {
    let _ = state.cmd_tx.send(MediaCommand::Stop);
}

#[tauri::command]
pub fn media_toggle_shuffle(state: State<'_, SmtcState>) {
    let _ = state.cmd_tx.send(MediaCommand::ToggleShuffle);
}

#[tauri::command]
pub fn media_seek_ms(position_ms: u64, state: State<'_, SmtcState>) {
    let _ = state.cmd_tx.send(MediaCommand::SeekMs(position_ms));
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_media(title: &str, is_playing: bool, position_ms: u64) -> MediaPayload {
        MediaPayload {
            app_id: "spotify".to_string(),
            app_name: "Spotify".to_string(),
            title: title.to_string(),
            artist: "Artista".to_string(),
            album: "Album".to_string(),
            is_playing,
            position_sec: position_ms / 1000,
            duration_sec: 180,
            position_ms,
            duration_ms: 180_000,
            thumbnail: None,
            is_shuffle: None,
        }
    }

    #[test]
    fn normalizes_known_and_custom_media_app_ids() {
        assert_eq!(
            normalize_media_app("SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify"),
            ("spotify".to_string(), "Spotify".to_string())
        );
        assert_eq!(
            normalize_media_app("vlc.exe"),
            ("vlc".to_string(), "VLC Media Player".to_string())
        );
        assert_eq!(
            normalize_media_app("MSEdge"),
            ("msedge".to_string(), "Microsoft Edge".to_string())
        );
        assert_eq!(
            normalize_media_app("AppleInc.AppleMusicWin"),
            ("applemusic".to_string(), "Apple Music".to_string())
        );
        assert_eq!(
            normalize_media_app(r"C:\Tools\CustomPlayer.exe"),
            (
                r"c:\tools\customplayer.exe".to_string(),
                "CustomPlayer".to_string()
            )
        );
        assert_eq!(
            normalize_media_app(""),
            (String::new(), "Lettore multimediale".to_string())
        );
    }

    #[test]
    fn identifies_self_aumid_and_self_media_props_accurately() {
        assert!(is_self_aumid("com.architect.dynamicisland"));
        assert!(is_self_aumid("Lembo.exe"));
        assert!(is_self_aumid("Microsoft.Edge.WebView2"));
        assert!(!is_self_aumid(
            "SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify"
        ));

        assert!(!is_self_media_props(
            "spotify",
            "Dynamic Island",
            "Win Dynamic Island",
            "Win Dynamic Island"
        ));
        assert!(is_self_media_props(
            "chrome",
            "Dynamic Island",
            "Web Radio",
            ""
        ));
        assert!(is_self_media_props(
            "msedge",
            "Traccia",
            "Artista",
            "Win Dynamic Island"
        ));
        assert!(is_self_media_props("chrome", "Traccia", "Artista", "Lembo"));
        assert!(is_self_media_props("chrome", "Lembo", "Web Radio", ""));
        assert!(is_self_media_props(
            "chrome",
            "Impostazioni · Lembo",
            "",
            ""
        ));
        assert!(is_self_media_props(
            "chrome",
            "Impostazioni · Dynamic Island",
            "",
            ""
        ));
        assert!(!is_self_media_props(
            "chrome",
            "Tutorial Rust",
            "Canale",
            "Corso"
        ));
    }

    #[test]
    fn emits_media_update_on_metadata_and_playback_changes() {
        let now = Instant::now();
        assert!(!should_emit_media_update(&None, &None, now));
        let track = sample_media("Brano A", true, 10_000);
        assert!(should_emit_media_update(&None, &Some(track.clone()), now));
        assert!(should_emit_media_update(&Some(track.clone()), &None, now));
        assert!(should_emit_media_update(
            &Some(track.clone()),
            &Some(sample_media("Brano B", true, 10_000)),
            now
        ));
        assert!(should_emit_media_update(
            &Some(track),
            &Some(sample_media("Brano A", false, 10_000)),
            now
        ));
    }

    #[test]
    fn throttles_minor_position_drift_while_emitting_large_seeks() {
        let now = Instant::now();
        let paused = sample_media("Brano A", false, 10_000);
        assert!(!should_emit_media_update(
            &Some(paused.clone()),
            &Some(sample_media("Brano A", false, 10_500)),
            now
        ));
        assert!(should_emit_media_update(
            &Some(paused),
            &Some(sample_media("Brano A", false, 12_000)),
            now
        ));

        let playing = sample_media("Brano A", true, 10_000);
        assert!(!should_emit_media_update(
            &Some(playing.clone()),
            &Some(sample_media("Brano A", true, 10_500)),
            now
        ));
        assert!(should_emit_media_update(
            &Some(playing),
            &Some(sample_media("Brano A", true, 15_000)),
            now
        ));
    }

    #[test]
    fn retries_missing_thumbnail_and_resets_on_track_change() {
        let mut cache = ThumbnailCache::default();
        let t0 = Instant::now();
        assert!(cache.should_fetch("app::Brano A::Artista::Album 1", t0));
        cache.record_attempt(None, t0);
        // Rispetta il backoff minimo di 2s
        assert!(!cache.should_fetch(
            "app::Brano A::Artista::Album 1",
            t0 + Duration::from_secs(1)
        ));
        assert!(cache.should_fetch(
            "app::Brano A::Artista::Album 1",
            t0 + Duration::from_secs(2)
        ));
        cache.record_attempt(
            Some("data:image/jpeg;base64,AA==".to_string()),
            t0 + Duration::from_secs(2),
        );
        // Una volta trovata la copertina, non ricarica sullo stesso brano
        assert!(!cache.should_fetch(
            "app::Brano A::Artista::Album 1",
            t0 + Duration::from_secs(10)
        ));
        // Cambio album/brano forza una nuova lettura
        assert!(cache.should_fetch(
            "app::Brano A::Artista::Album 2",
            t0 + Duration::from_secs(10)
        ));
    }

    #[test]
    fn decodes_bitmap_v5_with_offset_gap_and_zero_alpha_as_rgb() {
        // Simula BITMAPV5HEADER (124 B) + 12 B gap fino a bfOffBits=150 (Microsoft.ZuneMusic)
        let w = 2u32;
        let h = 2u32;
        let pixel_off = 150u32;
        let file_size = pixel_off + w * h * 4;
        let mut bmp = vec![0u8; file_size as usize];
        bmp[0..2].copy_from_slice(b"BM");
        bmp[2..6].copy_from_slice(&file_size.to_le_bytes());
        bmp[10..14].copy_from_slice(&pixel_off.to_le_bytes());
        bmp[14..18].copy_from_slice(&124u32.to_le_bytes()); // BITMAPV5HEADER
        bmp[18..22].copy_from_slice(&(w as i32).to_le_bytes());
        bmp[22..26].copy_from_slice(&(h as i32).to_le_bytes()); // bottom-up
        bmp[26..28].copy_from_slice(&1u16.to_le_bytes()); // planes
        bmp[28..30].copy_from_slice(&32u16.to_le_bytes()); // 32 bpp
        bmp[30..34].copy_from_slice(&3u32.to_le_bytes()); // BI_BITFIELDS
        bmp[54..58].copy_from_slice(&0x00FF_0000u32.to_le_bytes());
        bmp[58..62].copy_from_slice(&0x0000_FF00u32.to_le_bytes());
        bmp[62..66].copy_from_slice(&0x0000_00FFu32.to_le_bytes());
        bmp[66..70].copy_from_slice(&0xFF00_0000u32.to_le_bytes());
        // Pixel bottom-left (y=1 in immagine finale) in BGR0 con alpha=0 (rossastro puro)
        let p = pixel_off as usize;
        bmp[p..p + 4].copy_from_slice(&[0x10, 0x20, 0xE0, 0x00]);

        let img = decode_uncompressed_bmp_fallback(&bmp).expect("BMP V5 deve decodificarsi");
        assert_eq!(img.dimensions(), (2, 2));
        let rgb = img.to_rgb8();
        assert_eq!(rgb.get_pixel(0, 1).0, [0xE0, 0x20, 0x10]);
        assert!(compress_thumbnail_to_jpeg(&bmp).is_some());
    }

    #[test]
    fn sniffs_common_image_mime_types() {
        assert_eq!(
            sniff_image_mime(&[0xFF, 0xD8, 0xFF, 0xE0]),
            Some("image/jpeg")
        );
        assert_eq!(
            sniff_image_mime(&[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A]),
            Some("image/png")
        );
        assert_eq!(sniff_image_mime(b"RIFF1234WEBP"), Some("image/webp"));
        assert_eq!(sniff_image_mime(b"BM\x00\x00"), Some("image/bmp"));
        assert_eq!(sniff_image_mime(b"unknown"), None);
    }

    #[test]
    fn computes_timeline_offsets_and_seek_ticks_with_nonzero_start() {
        let start = 10_000 * 10_000_i64;
        let pos = 25_000 * 10_000_i64;
        let end = 70_000 * 10_000_i64;
        let (safe_start, pos_ms, dur_ms) = compute_timeline_ms(start, pos, end);
        assert_eq!(safe_start, start);
        assert_eq!(pos_ms, 15_000);
        assert_eq!(dur_ms, 60_000);

        let (target_ticks, clamped_ms) = compute_seek_target_ticks(safe_start, dur_ms, 99_000);
        assert_eq!(clamped_ms, 60_000);
        assert_eq!(target_ticks, end);

        let (zero_ticks, zero_ms) = compute_seek_target_ticks(safe_start, dur_ms, 0);
        assert_eq!(zero_ms, 0);
        assert_eq!(zero_ticks, start);
    }

    #[test]
    fn resolves_prev_and_next_actions_for_local_tracks() {
        assert_eq!(resolve_prev_action(12_000, true), PrevAction::RestartTrack);
        assert_eq!(resolve_prev_action(1_500, false), PrevAction::RestartTrack);
        assert_eq!(
            resolve_prev_action(1_500, true),
            PrevAction::SkipPreviousOrRestart
        );
        assert_eq!(resolve_next_action(true), NextAction::SkipNextOrSeekForward);
        assert_eq!(resolve_next_action(false), NextAction::SeekForward);
    }

    #[test]
    fn masks_stale_position_during_pending_seek_until_settled_or_track_changes() {
        let t0 = Instant::now();
        let mut ps = Some(PendingSeek {
            track_key: "zune::So Fine::Guns::UYI".to_string(),
            target_ms: 0,
            requested_at: t0,
        });

        let p1 = apply_pending_seek(
            &mut ps,
            "zune::So Fine::Guns::UYI",
            90_000,
            240_000,
            true,
            t0 + Duration::from_millis(50),
        );
        assert_eq!(p1, 50);
        assert!(ps.is_some());

        let p2 = apply_pending_seek(
            &mut ps,
            "zune::So Fine::Guns::UYI",
            160,
            240_000,
            true,
            t0 + Duration::from_millis(160),
        );
        assert_eq!(p2, 160);
        assert!(ps.is_none());

        let mut ps2 = Some(PendingSeek {
            track_key: "zune::A".to_string(),
            target_ms: 45_000,
            requested_at: t0,
        });
        let p3 = apply_pending_seek(
            &mut ps2,
            "zune::B",
            2_000,
            200_000,
            true,
            t0 + Duration::from_millis(100),
        );
        assert_eq!(p3, 2_000);
        assert!(ps2.is_none());
    }

    #[test]
    fn drains_and_coalesces_consecutive_seek_commands_preserving_order() {
        let (tx, rx) = mpsc::channel();
        let _ = tx.send(MediaCommand::SeekMs(20_000));
        let _ = tx.send(MediaCommand::SeekMs(35_000));
        let _ = tx.send(MediaCommand::TogglePlayPause);
        let _ = tx.send(MediaCommand::SeekMs(80_000));
        let _ = tx.send(MediaCommand::RescanApps);
        let _ = tx.send(MediaCommand::RescanApps);

        let first = rx.recv().unwrap();
        let batch = drain_pending_commands(first, &rx);
        assert_eq!(batch.len(), 4);
        assert!(matches!(batch[0], MediaCommand::SeekMs(35_000)));
        assert!(matches!(batch[1], MediaCommand::TogglePlayPause));
        assert!(matches!(batch[2], MediaCommand::SeekMs(80_000)));
        assert!(matches!(batch[3], MediaCommand::RescanApps));
    }
}
