use crate::plugins::dropshelf::{
    open_drop_shelf_item, pick_files_with_dialog, pick_folder_with_dialog,
};
use rand::RngCore;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::{HashMap, HashSet};
use std::fmt::Write as _;
use std::fs::{self, File};
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, State};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::mpsc;

const PLAYLIST_FILE_NAME: &str = "local_media_playlist.json";
const MAX_PLAYLIST_ITEMS: usize = 250;
const MAX_SCAN_DEPTH: usize = 4;
const MAX_ID3_READ_BYTES: usize = 6 * 1024 * 1024;
const MAX_COVER_BYTES: usize = 5 * 1024 * 1024;
const STREAM_CHUNK_SIZE: usize = 64 * 1024;
const SUPPORTED_AUDIO_EXTS: &[&str] = &["mp3", "wav", "m4a", "aac", "ogg", "opus", "flac", "webm"];
const KNOWN_MEDIA_EXTS: &[&str] = &[
    "mp4", "mkv", "avi", "mov", "wmv", "wma", "aiff", "aif", "ape", "wv", "m4b", "mid", "midi",
    "flv", "ts", "m2ts",
];

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct LocalMediaTrack {
    pub id: String,
    pub file_path: String,
    pub file_name: String,
    pub ext: String,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub size_bytes: u64,
    #[serde(default)]
    pub has_cover: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalMediaStatePayload {
    #[serde(default)]
    pub items: Vec<LocalMediaTrack>,
    #[serde(default)]
    pub active_id: Option<String>,
    #[serde(default)]
    pub last_position_ms: u64,
    #[serde(default)]
    pub shuffle: bool,
    #[serde(default = "default_repeat_mode")]
    pub repeat_mode: String,
    #[serde(default = "default_volume_percent")]
    pub volume_percent: u8,
}

impl Default for LocalMediaStatePayload {
    fn default() -> Self {
        Self {
            items: Vec::new(),
            active_id: None,
            last_position_ms: 0,
            shuffle: false,
            repeat_mode: default_repeat_mode(),
            volume_percent: default_volume_percent(),
        }
    }
}

fn default_repeat_mode() -> String {
    "off".to_string()
}

fn default_volume_percent() -> u8 {
    100
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalMediaAddResult {
    pub state: LocalMediaStatePayload,
    pub added_ids: Vec<String>,
    pub skipped_count: usize,
    pub first_unsupported_path: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalMediaStreamInfo {
    pub base_url: String,
    pub token: String,
}

#[derive(Debug, Clone, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct LocalMediaPrefsPatch {
    pub active_id: Option<String>,
    pub last_position_ms: Option<u64>,
    pub shuffle: Option<bool>,
    pub repeat_mode: Option<String>,
    pub volume_percent: Option<u8>,
}

type AllowedFilesMap = Arc<Mutex<HashMap<String, PathBuf>>>;

pub struct LocalMediaState {
    data: Arc<Mutex<LocalMediaStatePayload>>,
    allowed_files: AllowedFilesMap,
    storage_path: PathBuf,
}

struct StreamServerState {
    port: u16,
    token: String,
    allowed_files: AllowedFilesMap,
}

static STREAM_SERVER: OnceLock<Result<StreamServerState, String>> = OnceLock::new();

#[derive(Debug, Default, PartialEq, Eq)]
struct Id3Metadata {
    title: Option<String>,
    artist: Option<String>,
    album: Option<String>,
    has_cover: bool,
}

struct ParsedHttpRequest {
    method: String,
    target: String,
    range_header: Option<String>,
}

fn normalize_repeat_mode(raw: &str) -> String {
    match raw.trim().to_ascii_lowercase().as_str() {
        "all" => "all".to_string(),
        "one" => "one".to_string(),
        _ => "off".to_string(),
    }
}

fn ext_lower(path: &Path) -> String {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|s| s.trim().to_ascii_lowercase())
        .unwrap_or_default()
}

fn is_supported_audio_ext(ext: &str) -> bool {
    SUPPORTED_AUDIO_EXTS.contains(&ext)
}

fn is_known_unsupported_media_ext(ext: &str) -> bool {
    KNOWN_MEDIA_EXTS.contains(&ext)
}

fn mime_for_audio_ext(ext: &str) -> &'static str {
    match ext {
        "mp3" => "audio/mpeg",
        "wav" => "audio/wav",
        "m4a" => "audio/mp4",
        "aac" => "audio/aac",
        "ogg" | "opus" => "audio/ogg",
        "flac" => "audio/flac",
        "webm" => "audio/webm",
        _ => "application/octet-stream",
    }
}

fn make_track_id(path: &Path) -> String {
    let norm = path.to_string_lossy().to_lowercase();
    let digest = Sha256::digest(norm.as_bytes());
    let mut out = String::with_capacity(16);
    for b in &digest[..8] {
        let _ = write!(out, "{b:02x}");
    }
    out
}

fn is_valid_track_id(id: &str) -> bool {
    id.len() == 16 && id.bytes().all(|b| b.is_ascii_hexdigit())
}

fn generate_stream_token() -> String {
    let mut bytes = [0u8; 16];
    rand::thread_rng().fill_bytes(&mut bytes);
    let mut out = String::with_capacity(32);
    for b in bytes {
        let _ = write!(out, "{b:02x}");
    }
    out
}

fn tokens_equal(a: &str, b: &str) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff = 0u8;
    for (x, y) in a.bytes().zip(b.bytes()) {
        diff |= x ^ y;
    }
    diff == 0
}

fn parse_filename_fallback(file_name: &str) -> (String, String) {
    let stem = Path::new(file_name)
        .file_stem()
        .and_then(|s| s.to_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(file_name);

    for sep in [" - ", " – ", " — "] {
        if let Some((left, right)) = stem.split_once(sep) {
            let artist = left.trim();
            let title = right.trim();
            if !artist.is_empty() && !title.is_empty() {
                return (title.to_string(), artist.to_string());
            }
        }
    }

    (stem.to_string(), String::new())
}

fn decode_synchsafe_u32(bytes: &[u8]) -> Option<usize> {
    if bytes.len() < 4 || bytes[..4].iter().any(|b| b & 0x80 != 0) {
        return None;
    }
    let val = ((bytes[0] as usize) << 21)
        | ((bytes[1] as usize) << 14)
        | ((bytes[2] as usize) << 7)
        | (bytes[3] as usize);
    Some(val)
}

fn decode_id3_frame_size(bytes: &[u8], version: u8) -> Option<usize> {
    if bytes.len() < 4 {
        return None;
    }
    if version == 4 {
        decode_synchsafe_u32(bytes)
    } else {
        Some(u32::from_be_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]) as usize)
    }
}

fn decode_utf16_bytes(bytes: &[u8], big_endian: bool) -> String {
    let (chunks, _) = bytes.as_chunks::<2>();
    let units: Vec<u16> = chunks
        .iter()
        .map(|&c| {
            if big_endian {
                u16::from_be_bytes(c)
            } else {
                u16::from_le_bytes(c)
            }
        })
        .collect();
    String::from_utf16_lossy(&units)
}

fn decode_id3_text(payload: &[u8]) -> Option<String> {
    let (&enc, rest) = payload.split_first()?;
    let decoded = match enc {
        0 => rest.iter().map(|&b| b as char).collect::<String>(),
        1 => {
            if rest.len() >= 2 && rest[0] == 0xFF && rest[1] == 0xFE {
                decode_utf16_bytes(&rest[2..], false)
            } else if rest.len() >= 2 && rest[0] == 0xFE && rest[1] == 0xFF {
                decode_utf16_bytes(&rest[2..], true)
            } else {
                decode_utf16_bytes(rest, false)
            }
        }
        2 => decode_utf16_bytes(rest, true),
        3 => String::from_utf8_lossy(rest).into_owned(),
        _ => return None,
    };
    let trimmed = decoded
        .split('\0')
        .map(str::trim)
        .find(|s| !s.is_empty())?
        .to_string();
    Some(trimmed)
}

fn parse_apic_frame(payload: &[u8]) -> Option<(String, Vec<u8>)> {
    let (&enc, mut rest) = payload.split_first()?;
    let mime_end = rest.iter().position(|&b| b == 0)?;
    let raw_mime = std::str::from_utf8(&rest[..mime_end])
        .unwrap_or("")
        .trim()
        .to_ascii_lowercase();
    rest = &rest[mime_end + 1..];
    if rest.is_empty() {
        return None;
    }
    rest = &rest[1..];
    let img_bytes = if enc == 1 || enc == 2 {
        let mut idx = 0usize;
        let mut found = None;
        while idx + 1 < rest.len() {
            if rest[idx] == 0 && rest[idx + 1] == 0 {
                found = Some(idx + 2);
                break;
            }
            idx += 2;
        }
        &rest[found?..]
    } else {
        let desc_end = rest.iter().position(|&b| b == 0)?;
        &rest[desc_end + 1..]
    };

    if img_bytes.is_empty() || img_bytes.len() > MAX_COVER_BYTES {
        return None;
    }

    let mime = match raw_mime.as_str() {
        "image/jpeg" | "image/jpg" | "jpg" => "image/jpeg",
        "image/png" | "png" => "image/png",
        "image/webp" | "webp" => "image/webp",
        "image/gif" | "gif" => "image/gif",
        _ => {
            if img_bytes.starts_with(&[0xFF, 0xD8, 0xFF]) {
                "image/jpeg"
            } else if img_bytes.starts_with(&[0x89, b'P', b'N', b'G']) {
                "image/png"
            } else if img_bytes.len() >= 12
                && &img_bytes[..4] == b"RIFF"
                && &img_bytes[8..12] == b"WEBP"
            {
                "image/webp"
            } else {
                return None;
            }
        }
    };

    Some((mime.to_string(), img_bytes.to_vec()))
}

fn read_id3_header_buffer(path: &Path) -> Option<(u8, Vec<u8>)> {
    let mut file = File::open(path).ok()?;
    let mut header = [0u8; 10];
    file.read_exact(&mut header).ok()?;
    if &header[..3] != b"ID3" {
        return None;
    }
    let version = header[3];
    if version != 3 && version != 4 {
        return None;
    }
    let tag_size = decode_synchsafe_u32(&header[6..10])?;
    let to_read = tag_size.min(MAX_ID3_READ_BYTES);
    if to_read == 0 {
        return None;
    }
    let mut body = vec![0u8; to_read];
    let mut filled = 0usize;
    while filled < to_read {
        let n = file.read(&mut body[filled..]).ok()?;
        if n == 0 {
            break;
        }
        filled += n;
    }
    body.truncate(filled);

    let flags = header[5];
    let start_offset = if flags & 0x40 != 0 && body.len() >= 4 {
        let ext_len = decode_id3_frame_size(&body[..4], version).unwrap_or(0);
        if version == 4 {
            ext_len.min(body.len())
        } else {
            ext_len.saturating_add(4).min(body.len())
        }
    } else {
        0
    };

    Some((version, body[start_offset..].to_vec()))
}

fn parse_id3v2_metadata_from_bytes(version: u8, tag_body: &[u8]) -> Id3Metadata {
    let mut meta = Id3Metadata::default();
    let mut pos = 0usize;
    while pos + 10 <= tag_body.len() {
        let frame_id = &tag_body[pos..pos + 4];
        if frame_id == [0, 0, 0, 0] {
            break;
        }
        if !frame_id
            .iter()
            .all(|b| b.is_ascii_uppercase() || b.is_ascii_digit())
        {
            break;
        }
        let Some(frame_size) = decode_id3_frame_size(&tag_body[pos + 4..pos + 8], version) else {
            break;
        };
        if frame_size == 0 {
            break;
        }
        let data_start = pos + 10;
        let Some(data_end) = data_start.checked_add(frame_size) else {
            break;
        };
        if data_end > tag_body.len() {
            break;
        }
        let payload = &tag_body[data_start..data_end];
        match frame_id {
            b"TIT2" if meta.title.is_none() => meta.title = decode_id3_text(payload),
            b"TPE1" if meta.artist.is_none() => meta.artist = decode_id3_text(payload),
            b"TALB" if meta.album.is_none() => meta.album = decode_id3_text(payload),
            b"APIC" if !meta.has_cover => meta.has_cover = parse_apic_frame(payload).is_some(),
            _ => {}
        }
        pos = data_end;
    }
    meta
}

fn extract_id3v2_cover_from_bytes(version: u8, tag_body: &[u8]) -> Option<(String, Vec<u8>)> {
    let mut pos = 0usize;
    while pos + 10 <= tag_body.len() {
        let frame_id = &tag_body[pos..pos + 4];
        if frame_id == [0, 0, 0, 0] {
            break;
        }
        let frame_size = decode_id3_frame_size(&tag_body[pos + 4..pos + 8], version)?;
        if frame_size == 0 {
            break;
        }
        let data_start = pos + 10;
        let data_end = data_start.checked_add(frame_size)?;
        if data_end > tag_body.len() {
            break;
        }
        if frame_id == b"APIC" {
            if let Some(cover) = parse_apic_frame(&tag_body[data_start..data_end]) {
                return Some(cover);
            }
        }
        pos = data_end;
    }
    None
}

fn read_track_id3_meta(path: &Path) -> Id3Metadata {
    let Some((version, body)) = read_id3_header_buffer(path) else {
        return Id3Metadata::default();
    };
    parse_id3v2_metadata_from_bytes(version, &body)
}

fn read_track_cover(path: &Path) -> Option<(String, Vec<u8>)> {
    let (version, body) = read_id3_header_buffer(path)?;
    extract_id3v2_cover_from_bytes(version, &body)
}

fn build_track_from_path(path: &Path) -> Option<LocalMediaTrack> {
    let meta = fs::metadata(path).ok()?;
    if !meta.is_file() {
        return None;
    }
    let ext = ext_lower(path);
    if !is_supported_audio_ext(&ext) {
        return None;
    }
    let file_name = path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .filter(|s| !s.is_empty())?;
    let (fallback_title, fallback_artist) = parse_filename_fallback(&file_name);
    let id3 = if ext == "mp3" {
        read_track_id3_meta(path)
    } else {
        Id3Metadata::default()
    };

    Some(LocalMediaTrack {
        id: make_track_id(path),
        file_path: path.to_string_lossy().to_string(),
        file_name,
        ext,
        title: id3.title.unwrap_or(fallback_title),
        artist: id3.artist.unwrap_or(fallback_artist),
        album: id3.album.unwrap_or_default(),
        size_bytes: meta.len(),
        has_cover: id3.has_cover,
    })
}

fn scan_dir_audio_files(dir: &Path, depth: usize, out: &mut Vec<PathBuf>) {
    if depth > MAX_SCAN_DEPTH || out.len() >= MAX_PLAYLIST_ITEMS * 2 {
        return;
    }
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    let mut paths: Vec<PathBuf> = entries.flatten().map(|e| e.path()).collect();
    paths.sort_by_key(|p| p.to_string_lossy().to_lowercase());
    for p in paths {
        if out.len() >= MAX_PLAYLIST_ITEMS * 2 {
            break;
        }
        if p.is_dir() {
            scan_dir_audio_files(&p, depth + 1, out);
        } else if p.is_file() && is_supported_audio_ext(&ext_lower(&p)) {
            out.push(p);
        }
    }
}

fn collect_audio_paths(raw_paths: &[PathBuf]) -> (Vec<PathBuf>, Option<PathBuf>, usize) {
    let mut accepted: Vec<PathBuf> = Vec::new();
    let mut first_unsupported: Option<PathBuf> = None;
    let mut skipped = 0usize;
    let mut seen: HashSet<String> = HashSet::new();

    for path in raw_paths {
        if !path.exists() {
            skipped += 1;
            continue;
        }
        if path.is_dir() {
            let before = accepted.len();
            let mut found = Vec::new();
            scan_dir_audio_files(path, 0, &mut found);
            for f in found {
                let key = f.to_string_lossy().to_lowercase();
                if seen.insert(key) {
                    accepted.push(f);
                }
            }
            if accepted.len() == before {
                skipped += 1;
            }
        } else if path.is_file() {
            let ext = ext_lower(path);
            if is_supported_audio_ext(&ext) {
                let key = path.to_string_lossy().to_lowercase();
                if seen.insert(key) {
                    accepted.push(path.clone());
                }
            } else {
                skipped += 1;
                if first_unsupported.is_none() && is_known_unsupported_media_ext(&ext) {
                    first_unsupported = Some(path.clone());
                }
            }
        }
    }

    (accepted, first_unsupported, skipped)
}

fn persist_state_atomic(path: &Path, payload: &LocalMediaStatePayload) {
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            let _ = fs::create_dir_all(parent);
        }
    }
    let Ok(json) = serde_json::to_string_pretty(payload) else {
        return;
    };
    let tmp_name = match path.file_name().and_then(|n| n.to_str()) {
        Some(name) => format!("{name}.tmp"),
        None => "local_media_playlist.tmp".to_string(),
    };
    let tmp_path = path.with_file_name(tmp_name);
    if fs::write(&tmp_path, json.as_bytes()).is_err() {
        let _ = fs::remove_file(&tmp_path);
        return;
    }
    if fs::rename(&tmp_path, path).is_err() {
        let _ = fs::remove_file(&tmp_path);
    }
}

fn sync_allowed_files(allowed: &AllowedFilesMap, items: &[LocalMediaTrack]) {
    if let Ok(mut guard) = allowed.lock() {
        guard.clear();
        for item in items {
            guard.insert(item.id.clone(), PathBuf::from(&item.file_path));
        }
    }
}

fn load_and_clean_state(storage_path: &Path) -> (LocalMediaStatePayload, bool) {
    let loaded = fs::read_to_string(storage_path)
        .ok()
        .and_then(|raw| serde_json::from_str::<LocalMediaStatePayload>(&raw).ok());
    let Some(mut state) = loaded else {
        return (LocalMediaStatePayload::default(), false);
    };

    let mut dirty = false;
    let orig_len = state.items.len();
    state.items.retain(|it| {
        let p = Path::new(&it.file_path);
        p.is_file() && is_supported_audio_ext(&ext_lower(p))
    });
    if state.items.len() != orig_len {
        dirty = true;
    }

    let norm_repeat = normalize_repeat_mode(&state.repeat_mode);
    if norm_repeat != state.repeat_mode {
        state.repeat_mode = norm_repeat;
        dirty = true;
    }

    let clamped_vol = state.volume_percent.min(100);
    if clamped_vol != state.volume_percent {
        state.volume_percent = clamped_vol;
        dirty = true;
    }

    let active_exists = state
        .active_id
        .as_deref()
        .is_some_and(|id| state.items.iter().any(|it| it.id == id));
    if !active_exists {
        let next_active = state.items.first().map(|it| it.id.clone());
        if state.active_id != next_active || state.last_position_ms != 0 {
            state.active_id = next_active;
            state.last_position_ms = 0;
            dirty = true;
        }
    }

    (state, dirty)
}

fn parse_http_range(header_val: &str, file_len: u64) -> Option<(u64, u64)> {
    if file_len == 0 {
        return None;
    }
    let spec = header_val.trim().strip_prefix("bytes=")?.trim();
    if spec.contains(',') {
        return None;
    }
    let (start_s, end_s) = spec.split_once('-')?;
    let start_s = start_s.trim();
    let end_s = end_s.trim();

    if start_s.is_empty() {
        let suffix: u64 = end_s.parse().ok()?;
        if suffix == 0 {
            return None;
        }
        let start = file_len.saturating_sub(suffix);
        return Some((start, file_len - 1));
    }

    let start: u64 = start_s.parse().ok()?;
    if start >= file_len {
        return None;
    }
    let end = if end_s.is_empty() {
        file_len - 1
    } else {
        end_s.parse::<u64>().ok()?.min(file_len - 1)
    };
    if end < start {
        return None;
    }
    Some((start, end))
}

fn extract_query_param(query: &str, key: &str) -> Option<String> {
    for pair in query.split('&') {
        if let Some((k, v)) = pair.split_once('=') {
            if k == key {
                return Some(v.to_string());
            }
        }
    }
    None
}

async fn write_simple_response(
    socket: &mut TcpStream,
    status: &str,
    content_type: &str,
    body: &[u8],
    extra_headers: &str,
) {
    let head = format!(
        "HTTP/1.1 {status}\r\n\
         Content-Type: {content_type}\r\n\
         Content-Length: {}\r\n\
         Access-Control-Allow-Origin: *\r\n\
         Access-Control-Allow-Headers: Range\r\n\
         Access-Control-Expose-Headers: Content-Length, Content-Range, Accept-Ranges\r\n\
         {extra_headers}\
         Connection: close\r\n\r\n",
        body.len()
    );
    let _ = socket.write_all(head.as_bytes()).await;
    if !body.is_empty() {
        let _ = socket.write_all(body).await;
    }
    let _ = socket.flush().await;
}

async fn read_http_request(socket: &mut TcpStream) -> Option<ParsedHttpRequest> {
    let mut buf = [0u8; 8192];
    let mut filled = 0usize;
    let res = tokio::time::timeout(Duration::from_secs(4), async {
        while filled < buf.len() {
            let n = socket.read(&mut buf[filled..]).await.ok()?;
            if n == 0 {
                break;
            }
            filled += n;
            if buf[..filled].windows(4).any(|w| w == b"\r\n\r\n") {
                break;
            }
        }
        Some(())
    })
    .await;
    res.ok()??;
    if filled == 0 {
        return None;
    }

    let raw = String::from_utf8_lossy(&buf[..filled]);
    let mut lines = raw.lines();
    let req_line = lines.next()?;
    let mut parts = req_line.split_whitespace();
    let method = parts.next()?.to_ascii_uppercase();
    let target = parts.next()?.to_string();
    let mut range_header = None;

    for line in lines {
        if line.is_empty() {
            break;
        }
        if let Some((k, v)) = line.split_once(':') {
            if k.trim().eq_ignore_ascii_case("range") {
                range_header = Some(v.trim().to_string());
            }
        }
    }

    Some(ParsedHttpRequest {
        method,
        target,
        range_header,
    })
}

async fn handle_stream_request(
    socket: &mut TcpStream,
    method: &str,
    path: &Path,
    range_header: Option<&str>,
) {
    let ext = ext_lower(path);
    if !is_supported_audio_ext(&ext) {
        write_simple_response(socket, "403 Forbidden", "text/plain", b"Unsupported", "").await;
        return;
    }

    let meta_path = path.to_path_buf();
    let file_len = match tokio::task::spawn_blocking(move || fs::metadata(meta_path)).await {
        Ok(Ok(m)) if m.is_file() => m.len(),
        _ => {
            write_simple_response(socket, "404 Not Found", "text/plain", b"Missing", "").await;
            return;
        }
    };

    let (status_line, start, end, content_range_hdr) = if let Some(rh) = range_header {
        if let Some((s, e)) = parse_http_range(rh, file_len) {
            (
                "206 Partial Content",
                s,
                e,
                format!("Content-Range: bytes {s}-{e}/{file_len}\r\n"),
            )
        } else {
            let hdr = format!("Content-Range: bytes */{file_len}\r\n");
            write_simple_response(
                socket,
                "416 Range Not Satisfiable",
                "text/plain",
                b"Invalid range",
                &hdr,
            )
            .await;
            return;
        }
    } else if file_len == 0 {
        let head = format!(
            "HTTP/1.1 200 OK\r\n\
             Content-Type: {}\r\n\
             Content-Length: 0\r\n\
             Accept-Ranges: bytes\r\n\
             Cache-Control: no-store\r\n\
             Access-Control-Allow-Origin: *\r\n\
             Connection: close\r\n\r\n",
            mime_for_audio_ext(&ext)
        );
        let _ = socket.write_all(head.as_bytes()).await;
        let _ = socket.flush().await;
        return;
    } else {
        ("200 OK", 0, file_len - 1, String::new())
    };

    let content_len = end - start + 1;
    let head = format!(
        "HTTP/1.1 {status_line}\r\n\
         Content-Type: {}\r\n\
         Content-Length: {content_len}\r\n\
         Accept-Ranges: bytes\r\n\
         {content_range_hdr}\
         Cache-Control: no-store\r\n\
         Access-Control-Allow-Origin: *\r\n\
         Access-Control-Allow-Headers: Range\r\n\
         Access-Control-Expose-Headers: Content-Length, Content-Range, Accept-Ranges\r\n\
         Connection: close\r\n\r\n",
        mime_for_audio_ext(&ext)
    );
    if socket.write_all(head.as_bytes()).await.is_err() {
        return;
    }
    if method == "HEAD" {
        let _ = socket.flush().await;
        return;
    }

    let (tx, mut rx) = mpsc::channel::<Vec<u8>>(4);
    let read_path = path.to_path_buf();
    tokio::task::spawn_blocking(move || {
        let Ok(mut file) = File::open(&read_path) else {
            return;
        };
        if file.seek(SeekFrom::Start(start)).is_err() {
            return;
        }
        let mut remaining = content_len;
        let mut buf = vec![0u8; STREAM_CHUNK_SIZE];
        while remaining > 0 {
            let want = (remaining as usize).min(STREAM_CHUNK_SIZE);
            match file.read(&mut buf[..want]) {
                Ok(0) => break,
                Ok(n) => {
                    remaining -= n as u64;
                    if tx.blocking_send(buf[..n].to_vec()).is_err() {
                        break;
                    }
                }
                Err(_) => break,
            }
        }
    });

    while let Some(chunk) = rx.recv().await {
        if socket.write_all(&chunk).await.is_err() {
            break;
        }
    }
    let _ = socket.flush().await;
}

async fn handle_cover_request(socket: &mut TcpStream, method: &str, path: &Path) {
    let cover_path = path.to_path_buf();
    let cover = tokio::task::spawn_blocking(move || read_track_cover(&cover_path))
        .await
        .ok()
        .flatten();
    let Some((mime, bytes)) = cover else {
        write_simple_response(socket, "404 Not Found", "text/plain", b"No cover", "").await;
        return;
    };
    let head = format!(
        "HTTP/1.1 200 OK\r\n\
         Content-Type: {mime}\r\n\
         Content-Length: {}\r\n\
         Cache-Control: max-age=3600\r\n\
         Access-Control-Allow-Origin: *\r\n\
         Connection: close\r\n\r\n",
        bytes.len()
    );
    if socket.write_all(head.as_bytes()).await.is_err() {
        return;
    }
    if method != "HEAD" {
        let _ = socket.write_all(&bytes).await;
    }
    let _ = socket.flush().await;
}

async fn handle_client(mut socket: TcpStream) {
    let Some(req) = read_http_request(&mut socket).await else {
        return;
    };
    if req.method == "OPTIONS" {
        write_simple_response(
            &mut socket,
            "204 No Content",
            "text/plain",
            b"",
            "Access-Control-Allow-Methods: GET, HEAD, OPTIONS\r\n",
        )
        .await;
        return;
    }
    if req.method != "GET" && req.method != "HEAD" {
        write_simple_response(&mut socket, "405 Method Not Allowed", "text/plain", b"", "").await;
        return;
    }

    let Some(Ok(srv)) = STREAM_SERVER.get() else {
        return;
    };
    let (route_path, query) = match req.target.split_once('?') {
        Some((p, q)) => (p, q),
        None => (req.target.as_str(), ""),
    };
    let provided_tok = extract_query_param(query, "tok").unwrap_or_default();
    if !tokens_equal(&provided_tok, &srv.token) {
        write_simple_response(&mut socket, "403 Forbidden", "text/plain", b"Bad token", "").await;
        return;
    }

    let (is_cover, id) = if let Some(id) = route_path.strip_prefix("/stream/") {
        (false, id)
    } else if let Some(id) = route_path.strip_prefix("/cover/") {
        (true, id)
    } else {
        write_simple_response(&mut socket, "404 Not Found", "text/plain", b"Not found", "").await;
        return;
    };

    if !is_valid_track_id(id) {
        write_simple_response(&mut socket, "400 Bad Request", "text/plain", b"Bad id", "").await;
        return;
    }

    let target_path = srv
        .allowed_files
        .lock()
        .ok()
        .and_then(|map| map.get(id).cloned());
    let Some(file_path) = target_path else {
        write_simple_response(
            &mut socket,
            "404 Not Found",
            "text/plain",
            b"Unknown id",
            "",
        )
        .await;
        return;
    };

    if is_cover {
        handle_cover_request(&mut socket, &req.method, &file_path).await;
    } else {
        handle_stream_request(
            &mut socket,
            &req.method,
            &file_path,
            req.range_header.as_deref(),
        )
        .await;
    }
}

async fn ensure_stream_server(allowed_files: AllowedFilesMap) -> Result<(u16, String), String> {
    if let Some(res) = STREAM_SERVER.get() {
        return res
            .as_ref()
            .map(|s| (s.port, s.token.clone()))
            .map_err(Clone::clone);
    }

    let listener = TcpListener::bind(("127.0.0.1", 0))
        .await
        .map_err(|e| format!("Errore avvio server audio locale: {e}"))?;
    let port = listener
        .local_addr()
        .map_err(|e| format!("Errore porta server audio locale: {e}"))?
        .port();
    let token = generate_stream_token();

    let res = STREAM_SERVER.get_or_init(|| {
        Ok(StreamServerState {
            port,
            token: token.clone(),
            allowed_files,
        })
    });

    if let Ok(st) = res {
        if st.port == port && st.token == token {
            tauri::async_runtime::spawn(async move {
                loop {
                    let Ok((socket, _)) = listener.accept().await else {
                        break;
                    };
                    let _ = socket.set_nodelay(true);
                    tokio::spawn(handle_client(socket));
                }
            });
        }
    }

    res.as_ref()
        .map(|s| (s.port, s.token.clone()))
        .map_err(Clone::clone)
}

pub fn init_local_media(app: &AppHandle) -> LocalMediaState {
    let data_dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| std::env::temp_dir());
    let _ = fs::create_dir_all(&data_dir);
    let storage_path = data_dir.join(PLAYLIST_FILE_NAME);
    let (loaded, dirty) = load_and_clean_state(&storage_path);
    if dirty {
        persist_state_atomic(&storage_path, &loaded);
    }

    let allowed_files = Arc::new(Mutex::new(HashMap::new()));
    sync_allowed_files(&allowed_files, &loaded.items);

    LocalMediaState {
        data: Arc::new(Mutex::new(loaded)),
        allowed_files,
        storage_path,
    }
}

pub fn add_paths_internal(app: &AppHandle, raw_paths: &[PathBuf]) -> LocalMediaAddResult {
    let (audio_paths, first_unsupported, skipped_count) = collect_audio_paths(raw_paths);
    let mut built_tracks = Vec::new();
    for p in audio_paths {
        if let Some(track) = build_track_from_path(&p) {
            built_tracks.push(track);
        }
    }

    let state = app.state::<LocalMediaState>();
    let mut added_ids = Vec::new();
    let snapshot = {
        let mut guard = state
            .data
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        guard
            .items
            .retain(|it| Path::new(&it.file_path).is_file() && is_supported_audio_ext(&it.ext));

        for track in built_tracks {
            if let Some(pos) = guard.items.iter().position(|ex| ex.id == track.id) {
                added_ids.push(guard.items[pos].id.clone());
                guard.items[pos] = track;
            } else if guard.items.len() < MAX_PLAYLIST_ITEMS {
                added_ids.push(track.id.clone());
                guard.items.push(track);
            }
        }

        if let Some(first_id) = added_ids.first() {
            if guard.active_id.is_none() {
                guard.active_id = Some(first_id.clone());
                guard.last_position_ms = 0;
            }
        }

        sync_allowed_files(&state.allowed_files, &guard.items);
        persist_state_atomic(&state.storage_path, &guard);
        guard.clone()
    };

    let _ = app.emit("localmedia:update", &snapshot);

    LocalMediaAddResult {
        state: snapshot,
        added_ids,
        skipped_count,
        first_unsupported_path: first_unsupported.map(|p| p.to_string_lossy().to_string()),
    }
}

#[tauri::command]
pub fn get_local_media_state(state: State<'_, LocalMediaState>) -> LocalMediaStatePayload {
    state
        .data
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
        .clone()
}

#[tauri::command]
pub async fn pick_local_media_files(app: AppHandle) -> Result<LocalMediaAddResult, String> {
    let selected = tokio::task::spawn_blocking(|| {
        let filter = concat!(
            "File audio (*.mp3;*.wav;*.m4a;*.aac;*.ogg;*.opus;*.flac;*.webm)|",
            "*.mp3;*.wav;*.m4a;*.aac;*.ogg;*.opus;*.flac;*.webm|",
            "Tutti i file (*.*)|*.*"
        );
        pick_files_with_dialog("Aggiungi file audio al Media Player", filter, true)
    })
    .await
    .map_err(|e| e.to_string())?;

    if selected.is_empty() {
        let state = app.state::<LocalMediaState>();
        let snapshot = state
            .data
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
            .clone();
        return Ok(LocalMediaAddResult {
            state: snapshot,
            added_ids: Vec::new(),
            skipped_count: 0,
            first_unsupported_path: None,
        });
    }

    let app_for_add = app.clone();
    tokio::task::spawn_blocking(move || add_paths_internal(&app_for_add, &selected))
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn pick_local_media_folder(app: AppHandle) -> Result<LocalMediaAddResult, String> {
    let picked = tokio::task::spawn_blocking(|| {
        pick_folder_with_dialog("Seleziona una cartella di file audio per Lembo", None)
    })
    .await
    .map_err(|e| e.to_string())?;

    let Some(folder) = picked else {
        let state = app.state::<LocalMediaState>();
        let snapshot = state
            .data
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
            .clone();
        return Ok(LocalMediaAddResult {
            state: snapshot,
            added_ids: Vec::new(),
            skipped_count: 0,
            first_unsupported_path: None,
        });
    };

    let app_for_add = app.clone();
    tokio::task::spawn_blocking(move || add_paths_internal(&app_for_add, &[folder]))
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn add_local_media_paths(
    paths: Vec<String>,
    app: AppHandle,
) -> Result<LocalMediaAddResult, String> {
    let path_bufs: Vec<PathBuf> = paths.into_iter().map(PathBuf::from).collect();
    let app_for_add = app.clone();
    tokio::task::spawn_blocking(move || add_paths_internal(&app_for_add, &path_bufs))
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn remove_local_media_item(
    id: String,
    app: AppHandle,
    state: State<'_, LocalMediaState>,
) -> LocalMediaStatePayload {
    let snapshot = {
        let mut guard = state
            .data
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        guard.items.retain(|it| it.id != id);
        if guard.active_id.as_deref() == Some(id.as_str()) {
            guard.active_id = guard.items.first().map(|it| it.id.clone());
            guard.last_position_ms = 0;
        }
        sync_allowed_files(&state.allowed_files, &guard.items);
        persist_state_atomic(&state.storage_path, &guard);
        guard.clone()
    };
    let _ = app.emit("localmedia:update", &snapshot);
    snapshot
}

#[tauri::command]
pub fn clear_local_media_playlist(
    app: AppHandle,
    state: State<'_, LocalMediaState>,
) -> LocalMediaStatePayload {
    let snapshot = {
        let mut guard = state
            .data
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        guard.items.clear();
        guard.active_id = None;
        guard.last_position_ms = 0;
        sync_allowed_files(&state.allowed_files, &guard.items);
        persist_state_atomic(&state.storage_path, &guard);
        guard.clone()
    };
    let _ = app.emit("localmedia:update", &snapshot);
    snapshot
}

#[tauri::command]
pub fn reorder_local_media_playlist(
    ordered_ids: Vec<String>,
    app: AppHandle,
    state: State<'_, LocalMediaState>,
) -> LocalMediaStatePayload {
    let snapshot = {
        let mut guard = state
            .data
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        let mut by_id: HashMap<String, LocalMediaTrack> = guard
            .items
            .drain(..)
            .map(|it| (it.id.clone(), it))
            .collect();
        let mut reordered = Vec::with_capacity(by_id.len());
        for id in ordered_ids {
            if let Some(item) = by_id.remove(&id) {
                reordered.push(item);
            }
        }
        reordered.extend(by_id.into_values());
        guard.items = reordered;
        sync_allowed_files(&state.allowed_files, &guard.items);
        persist_state_atomic(&state.storage_path, &guard);
        guard.clone()
    };
    let _ = app.emit("localmedia:update", &snapshot);
    snapshot
}

#[tauri::command]
pub fn set_local_media_prefs(
    patch: LocalMediaPrefsPatch,
    state: State<'_, LocalMediaState>,
) -> LocalMediaStatePayload {
    let mut guard = state
        .data
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    if let Some(raw_active) = patch.active_id {
        if raw_active.is_empty() {
            guard.active_id = None;
            guard.last_position_ms = 0;
        } else if guard.items.iter().any(|it| it.id == raw_active) {
            guard.active_id = Some(raw_active);
        }
    }
    if let Some(pos_ms) = patch.last_position_ms {
        guard.last_position_ms = pos_ms;
    }
    if let Some(shuffle) = patch.shuffle {
        guard.shuffle = shuffle;
    }
    if let Some(ref mode) = patch.repeat_mode {
        guard.repeat_mode = normalize_repeat_mode(mode);
    }
    if let Some(vol) = patch.volume_percent {
        guard.volume_percent = vol.min(100);
    }
    persist_state_atomic(&state.storage_path, &guard);
    guard.clone()
}

#[tauri::command]
pub async fn get_local_media_stream_info(
    state: State<'_, LocalMediaState>,
) -> Result<LocalMediaStreamInfo, String> {
    let (port, token) = ensure_stream_server(state.allowed_files.clone()).await?;
    Ok(LocalMediaStreamInfo {
        base_url: format!("http://127.0.0.1:{port}"),
        token,
    })
}

#[tauri::command]
pub fn open_local_media_external(file_path: String) {
    let p = Path::new(&file_path);
    if p.is_file() {
        open_drop_shelf_item(file_path);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn make_synchsafe(val: usize) -> [u8; 4] {
        [
            ((val >> 21) & 0x7F) as u8,
            ((val >> 14) & 0x7F) as u8,
            ((val >> 7) & 0x7F) as u8,
            (val & 0x7F) as u8,
        ]
    }

    fn make_id3_text_frame(id: &[u8; 4], text: &str) -> Vec<u8> {
        let mut payload = vec![3u8]; // UTF-8
        payload.extend_from_slice(text.as_bytes());
        let mut frame = Vec::with_capacity(10 + payload.len());
        frame.extend_from_slice(id);
        frame.extend_from_slice(&(payload.len() as u32).to_be_bytes());
        frame.extend_from_slice(&[0, 0]);
        frame.extend_from_slice(&payload);
        frame
    }

    fn make_id3_apic_frame(mime: &str, img: &[u8]) -> Vec<u8> {
        let mut payload = vec![0u8]; // ISO-8859-1
        payload.extend_from_slice(mime.as_bytes());
        payload.push(0);
        payload.push(3); // Front cover
        payload.extend_from_slice(b"cover");
        payload.push(0);
        payload.extend_from_slice(img);

        let mut frame = Vec::with_capacity(10 + payload.len());
        frame.extend_from_slice(b"APIC");
        frame.extend_from_slice(&(payload.len() as u32).to_be_bytes());
        frame.extend_from_slice(&[0, 0]);
        frame.extend_from_slice(&payload);
        frame
    }

    fn unique_tmp_dir(tag: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let dir = std::env::temp_dir().join(format!(
            "lembo_local_media_{tag}_{}_{nanos}",
            std::process::id()
        ));
        let _ = fs::create_dir_all(&dir);
        dir
    }

    #[test]
    fn parses_http_byte_ranges_accurately() {
        assert_eq!(parse_http_range("bytes=0-99", 1000), Some((0, 99)));
        assert_eq!(parse_http_range("bytes=500-", 1000), Some((500, 999)));
        assert_eq!(parse_http_range("bytes=-120", 1000), Some((880, 999)));
        assert_eq!(parse_http_range("bytes=900-5000", 1000), Some((900, 999)));
        assert_eq!(parse_http_range("bytes=1000-", 1000), None);
        assert_eq!(parse_http_range("bytes=500-400", 1000), None);
        assert_eq!(parse_http_range("bytes=0-1,2-3", 1000), None);
        assert_eq!(parse_http_range("bytes=-0", 1000), None);
        assert_eq!(parse_http_range("bytes=0-10", 0), None);
    }

    #[test]
    fn derives_artist_and_title_from_filename_patterns() {
        assert_eq!(
            parse_filename_fallback("Daft Punk - One More Time.mp3"),
            ("One More Time".to_string(), "Daft Punk".to_string())
        );
        assert_eq!(
            parse_filename_fallback("Lucio Battisti – Il mio canto libero.flac"),
            (
                "Il mio canto libero".to_string(),
                "Lucio Battisti".to_string()
            )
        );
        assert_eq!(
            parse_filename_fallback("Registrazione.wav"),
            ("Registrazione".to_string(), String::new())
        );
    }

    #[test]
    fn parses_id3v23_text_frames_and_extracts_apic_cover() {
        let mut tag_body = Vec::new();
        tag_body.extend(make_id3_text_frame(b"TIT2", "Notte Blu"));
        tag_body.extend(make_id3_text_frame(b"TPE1", "Studio Demo"));
        tag_body.extend(make_id3_text_frame(b"TALB", "Test Album"));
        let fake_jpeg = vec![0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10];
        tag_body.extend(make_id3_apic_frame("image/jpeg", &fake_jpeg));

        let meta = parse_id3v2_metadata_from_bytes(3, &tag_body);
        assert_eq!(meta.title.as_deref(), Some("Notte Blu"));
        assert_eq!(meta.artist.as_deref(), Some("Studio Demo"));
        assert_eq!(meta.album.as_deref(), Some("Test Album"));
        assert!(meta.has_cover);

        let extracted = extract_id3v2_cover_from_bytes(3, &tag_body).unwrap();
        assert_eq!(extracted.0, "image/jpeg");
        assert_eq!(extracted.1, fake_jpeg);

        assert_eq!(decode_synchsafe_u32(&make_synchsafe(12345)), Some(12345));
    }

    #[test]
    fn validates_track_ids_and_tokens_safely() {
        assert!(is_valid_track_id("0123456789abcdef"));
        assert!(!is_valid_track_id("../secret"));
        assert!(!is_valid_track_id("01234567"));
        assert!(tokens_equal("abcd1234", "abcd1234"));
        assert!(!tokens_equal("abcd1234", "abcd1235"));
        assert!(!tokens_equal("short", "longer"));
    }

    #[test]
    fn filters_missing_files_when_loading_persisted_playlist() {
        let dir = unique_tmp_dir("persist");
        let existing = dir.join("Artist - Track.wav");
        fs::write(&existing, b"RIFFdemo").unwrap();
        let storage = dir.join(PLAYLIST_FILE_NAME);

        let saved = LocalMediaStatePayload {
            items: vec![
                LocalMediaTrack {
                    id: "aaaaaaaaaaaaaaaa".to_string(),
                    file_path: dir.join("gone.mp3").to_string_lossy().to_string(),
                    file_name: "gone.mp3".to_string(),
                    ext: "mp3".to_string(),
                    title: "Gone".to_string(),
                    artist: String::new(),
                    album: String::new(),
                    size_bytes: 10,
                    has_cover: false,
                },
                LocalMediaTrack {
                    id: make_track_id(&existing),
                    file_path: existing.to_string_lossy().to_string(),
                    file_name: "Artist - Track.wav".to_string(),
                    ext: "wav".to_string(),
                    title: "Track".to_string(),
                    artist: "Artist".to_string(),
                    album: String::new(),
                    size_bytes: 8,
                    has_cover: false,
                },
            ],
            active_id: Some("aaaaaaaaaaaaaaaa".to_string()),
            last_position_ms: 42000,
            shuffle: true,
            repeat_mode: "INVALID".to_string(),
            volume_percent: 150,
        };
        persist_state_atomic(&storage, &saved);

        let (cleaned, dirty) = load_and_clean_state(&storage);
        assert!(dirty);
        assert_eq!(cleaned.items.len(), 1);
        assert_eq!(cleaned.active_id, Some(make_track_id(&existing)));
        assert_eq!(cleaned.last_position_ms, 0);
        assert_eq!(cleaned.repeat_mode, "off");
        assert_eq!(cleaned.volume_percent, 100);
        assert!(cleaned.shuffle);

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn collects_only_supported_audio_and_flags_unsupported_media() {
        let dir = unique_tmp_dir("scan");
        let ok_mp3 = dir.join("01.mp3");
        let bad_mkv = dir.join("movie.mkv");
        fs::write(&ok_mp3, b"demo").unwrap();
        fs::write(&bad_mkv, b"video").unwrap();

        let (accepted, first_bad, skipped) =
            collect_audio_paths(&[ok_mp3.clone(), bad_mkv.clone()]);
        assert_eq!(accepted, vec![ok_mp3]);
        assert_eq!(first_bad, Some(bad_mkv));
        assert_eq!(skipped, 1);

        let _ = fs::remove_dir_all(&dir);
    }
}
