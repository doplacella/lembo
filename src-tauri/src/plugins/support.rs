use chrono::Utc;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Manager, State};

const STORE_PRODUCT_ID: &str = "9PGLG0VFZ2R1";
const STORE_PAGE_URL: &str = "https://apps.microsoft.com/detail/9PGLG0VFZ2R1";
const SUPPORT_EMAIL: &str = "domenico.placella@outlook.com";
const GITHUB_ISSUES_PREFIX: &str = "https://github.com/doplacella/lembo/issues/new";
const CACHE_FILENAME: &str = "store_reviews_cache.json";
const CACHE_TTL_SECS: i64 = 86_400;
const FETCH_TIMEOUT_SECS: u64 = 10;
const MAX_STORE_BODY_BYTES: usize = 2 * 1024 * 1024;
const MAX_REVIEWS: usize = 10;
const MAX_URI_LEN: usize = 2048;
const STORE_USER_AGENT: &str =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct StoreReviewItem {
    pub id: String,
    pub author: String,
    pub rating: f64,
    #[serde(default)]
    pub title: Option<String>,
    pub body: String,
    #[serde(default)]
    pub date_published: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct StoreReviewsPayload {
    pub product_id: String,
    pub store_url: String,
    #[serde(default)]
    pub average_rating: Option<f64>,
    #[serde(default)]
    pub rating_count: Option<u64>,
    #[serde(default)]
    pub reviews: Vec<StoreReviewItem>,
    pub fetched_at_unix: i64,
    pub status: String,
    #[serde(default)]
    pub error: Option<String>,
    #[serde(default)]
    pub from_cache: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SupportDiagnostics {
    pub app_version: String,
    pub os_label: String,
    pub arch: String,
    pub monitor_count: usize,
}

pub struct SupportState {
    cache_path: PathBuf,
    cache: Mutex<Option<StoreReviewsPayload>>,
}

pub fn init_support(app: &AppHandle) -> SupportState {
    let data_dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| std::env::temp_dir());
    let cache_path = data_dir.join(CACHE_FILENAME);
    let initial = fs::read_to_string(&cache_path)
        .ok()
        .and_then(|raw| serde_json::from_str::<StoreReviewsPayload>(&raw).ok())
        .map(|mut p| {
            p.from_cache = true;
            p
        });
    SupportState {
        cache_path,
        cache: Mutex::new(initial),
    }
}

fn is_cache_fresh(payload: &StoreReviewsPayload, now_unix: i64) -> bool {
    payload.status != "unavailable"
        && payload.fetched_at_unix > 0
        && now_unix.saturating_sub(payload.fetched_at_unix) < CACHE_TTL_SECS
}

fn save_cache(path: &Path, payload: &StoreReviewsPayload) {
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    if let Ok(json) = serde_json::to_string_pretty(payload) {
        let _ = fs::write(path, json);
    }
}

fn is_allowed_support_uri(raw: &str) -> bool {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.len() > MAX_URI_LEN {
        return false;
    }
    if trimmed.chars().any(char::is_control) {
        return false;
    }

    let lower = trimmed.to_ascii_lowercase();
    let mailto_prefix = format!("mailto:{SUPPORT_EMAIL}");
    if let Some(rest) = lower.strip_prefix(&mailto_prefix) {
        return rest.is_empty() || rest.starts_with('?');
    }

    let review_prefix = format!(
        "ms-windows-store://review/?productid={}",
        STORE_PRODUCT_ID.to_ascii_lowercase()
    );
    if let Some(rest) = lower.strip_prefix(&review_prefix) {
        return rest.is_empty() || rest.starts_with('&');
    }

    let store_prefix = STORE_PAGE_URL.to_ascii_lowercase();
    if let Some(rest) = lower.strip_prefix(&store_prefix) {
        return rest.is_empty() || rest.starts_with('?') || rest.starts_with('/');
    }

    let gh_prefix = GITHUB_ISSUES_PREFIX.to_ascii_lowercase();
    if let Some(rest) = lower.strip_prefix(&gh_prefix) {
        return rest.is_empty() || rest.starts_with('?');
    }

    false
}

#[tauri::command]
pub fn open_support_uri(uri: String) -> Result<(), String> {
    let trimmed = uri.trim();
    if !is_allowed_support_uri(trimmed) {
        return Err("URI di supporto non consentito.".to_string());
    }

    #[cfg(windows)]
    {
        use windows::core::{w, HSTRING};
        use windows::Win32::UI::Shell::ShellExecuteW;
        use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

        let wide_uri = HSTRING::from(trimmed);
        let res = unsafe { ShellExecuteW(None, w!("open"), &wide_uri, None, None, SW_SHOWNORMAL) };
        if (res.0 as isize) <= 32 {
            return Err("Impossibile aprire il collegamento sul dispositivo.".to_string());
        }
        Ok(())
    }

    #[cfg(not(windows))]
    {
        Err("Apertura URI disponibile solo su Windows.".to_string())
    }
}

fn build_os_label(display_version: Option<&str>, build: Option<&str>, ubr: Option<u32>) -> String {
    let build_num: Option<u32> = build.and_then(|b| b.trim().parse::<u32>().ok());
    let family = match build_num {
        Some(n) if n >= 22_000 => "Windows 11",
        Some(_) => "Windows 10",
        None => "Windows",
    };

    let mut out = family.to_string();
    if let Some(dv) = display_version.map(str::trim).filter(|s| !s.is_empty()) {
        out.push(' ');
        out.push_str(dv);
    }
    if let Some(b) = build.map(str::trim).filter(|s| !s.is_empty()) {
        out.push_str(" (Build ");
        out.push_str(b);
        if let Some(u) = ubr {
            out.push('.');
            out.push_str(&u.to_string());
        }
        out.push(')');
    }
    out
}

#[cfg(windows)]
fn read_windows_os_label() -> String {
    use windows::core::{w, PCWSTR};
    use windows::Win32::System::Registry::{
        RegCloseKey, RegOpenKeyExW, RegQueryValueExW, HKEY, HKEY_LOCAL_MACHINE, KEY_READ,
        REG_DWORD, REG_SZ,
    };

    fn read_sz(hkey: HKEY, name: PCWSTR) -> Option<String> {
        unsafe {
            let mut reg_type = REG_SZ;
            let mut size: u32 = 0;
            if RegQueryValueExW(hkey, name, None, Some(&mut reg_type), None, Some(&mut size))
                .is_err()
                || size == 0
                || reg_type != REG_SZ
            {
                return None;
            }
            let mut buf = vec![0u16; (size as usize).div_ceil(2) + 1];
            let mut read_size = size;
            if RegQueryValueExW(
                hkey,
                name,
                None,
                Some(&mut reg_type),
                Some(buf.as_mut_ptr().cast::<u8>()),
                Some(&mut read_size),
            )
            .is_err()
            {
                return None;
            }
            let mut len = (read_size as usize) / 2;
            while len > 0 && buf[len - 1] == 0 {
                len -= 1;
            }
            Some(String::from_utf16_lossy(&buf[..len]).trim().to_string())
        }
    }

    fn read_dword(hkey: HKEY, name: PCWSTR) -> Option<u32> {
        unsafe {
            let mut reg_type = REG_DWORD;
            let mut val: u32 = 0;
            let mut size = std::mem::size_of::<u32>() as u32;
            if RegQueryValueExW(
                hkey,
                name,
                None,
                Some(&mut reg_type),
                Some((&mut val as *mut u32).cast::<u8>()),
                Some(&mut size),
            )
            .is_ok()
                && reg_type == REG_DWORD
                && size == 4
            {
                Some(val)
            } else {
                None
            }
        }
    }

    let mut hkey = HKEY::default();
    let opened = unsafe {
        RegOpenKeyExW(
            HKEY_LOCAL_MACHINE,
            w!("SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion"),
            0,
            KEY_READ,
            &mut hkey,
        )
    };
    if opened.is_err() {
        return "Windows".to_string();
    }

    let dv = read_sz(hkey, w!("DisplayVersion"));
    let build = read_sz(hkey, w!("CurrentBuild"));
    let ubr = read_dword(hkey, w!("UBR"));
    unsafe {
        let _ = RegCloseKey(hkey);
    }

    build_os_label(dv.as_deref(), build.as_deref(), ubr)
}

#[cfg(not(windows))]
fn read_windows_os_label() -> String {
    std::env::consts::OS.to_string()
}

#[tauri::command]
pub fn get_support_diagnostics(app: AppHandle) -> SupportDiagnostics {
    let app_version = app.package_info().version.to_string();
    let monitor_count = app.available_monitors().map(|v| v.len()).unwrap_or(0);
    SupportDiagnostics {
        app_version,
        os_label: read_windows_os_label(),
        arch: std::env::consts::ARCH.to_string(),
        monitor_count,
    }
}

fn decode_html_entities(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut rest = input;
    while let Some(amp) = rest.find('&') {
        out.push_str(&rest[..amp]);
        let after = &rest[amp + 1..];
        let Some(semi) = after.find(';').filter(|&i| i <= 10) else {
            out.push('&');
            rest = after;
            continue;
        };
        let entity = &after[..semi];
        let decoded = match entity {
            "amp" => Some('&'),
            "lt" => Some('<'),
            "gt" => Some('>'),
            "quot" => Some('"'),
            "apos" => Some('\''),
            "nbsp" => Some(' '),
            _ => entity
                .strip_prefix("#x")
                .or_else(|| entity.strip_prefix("#X"))
                .and_then(|hex| u32::from_str_radix(hex, 16).ok())
                .or_else(|| {
                    entity
                        .strip_prefix('#')
                        .and_then(|dec| dec.parse::<u32>().ok())
                })
                .and_then(char::from_u32),
        };
        if let Some(ch) = decoded {
            out.push(ch);
        } else {
            out.push('&');
            out.push_str(entity);
            out.push(';');
        }
        rest = &after[semi + 1..];
    }
    out.push_str(rest);
    out
}

fn strip_html_tags(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut in_tag = false;
    for ch in input.chars() {
        match ch {
            '<' => in_tag = true,
            '>' => {
                in_tag = false;
                out.push(' ');
            }
            _ if !in_tag => out.push(ch),
            _ => {}
        }
    }
    let decoded = decode_html_entities(&out);
    decoded.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn parse_rating_value(val: &Value) -> Option<f64> {
    let raw = match val {
        Value::Number(n) => n.as_f64(),
        Value::String(s) => s.trim().replace(',', ".").parse::<f64>().ok(),
        _ => None,
    }?;
    if raw.is_finite() && (1.0..=5.0).contains(&raw) {
        Some((raw * 10.0).round() / 10.0)
    } else {
        None
    }
}

fn parse_count_value(val: &Value) -> Option<u64> {
    let raw = match val {
        Value::Number(n) => n.as_u64(),
        Value::String(s) => s.trim().replace(['.', ',', ' '], "").parse::<u64>().ok(),
        _ => None,
    }?;
    if raw <= 10_000_000 {
        Some(raw)
    } else {
        None
    }
}

fn collect_ld_json_objects<'a>(val: &'a Value, out: &mut Vec<&'a Value>) {
    match val {
        Value::Object(map) => {
            out.push(val);
            if let Some(graph) = map.get("@graph") {
                collect_ld_json_objects(graph, out);
            }
        }
        Value::Array(items) => {
            for item in items {
                collect_ld_json_objects(item, out);
            }
        }
        _ => {}
    }
}

fn extract_review_item(val: &Value, idx: usize) -> Option<StoreReviewItem> {
    let obj = val.as_object()?;
    let raw_body = obj
        .get("reviewBody")
        .or_else(|| obj.get("description"))
        .and_then(Value::as_str)
        .unwrap_or("");
    let cleaned_body = strip_html_tags(raw_body);
    let raw_title = obj.get("name").and_then(Value::as_str).map(strip_html_tags);
    let title = raw_title.filter(|t| !t.is_empty() && *t != cleaned_body);

    if cleaned_body.is_empty() && title.is_none() {
        return None;
    }

    let author = obj
        .get("author")
        .and_then(|a| match a {
            Value::String(s) => Some(strip_html_tags(s)),
            Value::Object(am) => am.get("name").and_then(Value::as_str).map(strip_html_tags),
            _ => None,
        })
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "Utente Microsoft Store".to_string());

    let rating = obj
        .get("reviewRating")
        .and_then(|r| match r {
            Value::Object(rm) => rm.get("ratingValue").and_then(parse_rating_value),
            _ => parse_rating_value(r),
        })
        .unwrap_or(0.0);

    let date_published = obj
        .get("datePublished")
        .and_then(Value::as_str)
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    let body = if cleaned_body.chars().count() > 400 {
        let truncated: String = cleaned_body.chars().take(397).collect();
        format!("{truncated}...")
    } else {
        cleaned_body
    };

    Some(StoreReviewItem {
        id: format!("rev-{idx}"),
        author,
        rating,
        title,
        body,
        date_published,
    })
}

fn scan_embedded_number(html: &str, key: &str) -> Option<f64> {
    let pattern = format!("\"{key}\"");
    let mut search = html;
    while let Some(pos) = search.find(&pattern) {
        let after_key = &search[pos + pattern.len()..];
        let trimmed = after_key.trim_start();
        if let Some(after_colon) = trimmed.strip_prefix(':') {
            let val_start = after_colon.trim_start();
            let raw_num = if let Some(quoted) = val_start.strip_prefix('"') {
                quoted
                    .split_once('"')
                    .map(|(inner, _)| inner.trim().replace(',', "."))
                    .unwrap_or_default()
            } else {
                val_start
                    .chars()
                    .take_while(|c| c.is_ascii_digit() || *c == '.')
                    .collect()
            };
            if let Ok(parsed) = raw_num.parse::<f64>() {
                if parsed.is_finite() {
                    return Some(parsed);
                }
            }
        }
        search = after_key;
    }
    None
}

fn parse_store_reviews_html(html: &str, fetched_at_unix: i64) -> StoreReviewsPayload {
    let mut average_rating: Option<f64> = None;
    let mut rating_count: Option<u64> = None;
    let mut reviews: Vec<StoreReviewItem> = Vec::new();

    let mut rest = html;
    while let Some(open_pos) = rest.find("<script") {
        let from_open = &rest[open_pos..];
        let Some(tag_end) = from_open.find('>') else {
            break;
        };
        let open_tag = &from_open[..tag_end + 1];
        let body_start = &from_open[tag_end + 1..];
        let Some(close_pos) = body_start.find("</script>") else {
            break;
        };
        let body = body_start[..close_pos].trim();
        if open_tag.to_ascii_lowercase().contains("ld+json") && !body.is_empty() {
            if let Ok(json) = serde_json::from_str::<Value>(body) {
                let mut objs = Vec::new();
                collect_ld_json_objects(&json, &mut objs);
                for obj in objs {
                    if let Some(agg) = obj.get("aggregateRating").and_then(Value::as_object) {
                        if average_rating.is_none() {
                            average_rating = agg.get("ratingValue").and_then(parse_rating_value);
                        }
                        if rating_count.is_none() {
                            rating_count = agg
                                .get("ratingCount")
                                .or_else(|| agg.get("reviewCount"))
                                .and_then(parse_count_value);
                        }
                    }
                    if let Some(rev_val) = obj.get("review") {
                        match rev_val {
                            Value::Array(arr) => {
                                for item in arr {
                                    if reviews.len() >= MAX_REVIEWS {
                                        break;
                                    }
                                    if let Some(parsed) = extract_review_item(item, reviews.len()) {
                                        reviews.push(parsed);
                                    }
                                }
                            }
                            Value::Object(_) if reviews.len() < MAX_REVIEWS => {
                                if let Some(parsed) = extract_review_item(rev_val, reviews.len()) {
                                    reviews.push(parsed);
                                }
                            }
                            _ => {}
                        }
                    }
                }
            }
        }
        rest = &body_start[close_pos + 9..];
    }

    if average_rating.is_none() {
        for key in ["averageRating", "ratingValue"] {
            if let Some(v) = scan_embedded_number(html, key) {
                if (1.0..=5.0).contains(&v) {
                    average_rating = Some((v * 10.0).round() / 10.0);
                    break;
                }
            }
        }
    }

    if rating_count.is_none() {
        for key in ["totalRatingsCount", "ratingCount", "reviewCount"] {
            if let Some(v) = scan_embedded_number(html, key) {
                if (0.0..=10_000_000.0).contains(&v) {
                    rating_count = Some(v.round() as u64);
                    break;
                }
            }
        }
    }

    let status = if average_rating.is_some() || !reviews.is_empty() {
        "ok".to_string()
    } else {
        "empty".to_string()
    };

    StoreReviewsPayload {
        product_id: STORE_PRODUCT_ID.to_string(),
        store_url: STORE_PAGE_URL.to_string(),
        average_rating,
        rating_count,
        reviews,
        fetched_at_unix,
        status,
        error: None,
        from_cache: false,
    }
}

#[tauri::command]
pub async fn fetch_store_reviews(
    force: bool,
    state: State<'_, SupportState>,
) -> Result<StoreReviewsPayload, String> {
    let now_unix = Utc::now().timestamp();
    let stale_cached = {
        let guard = state
            .cache
            .lock()
            .map_err(|_| "Errore cache recensioni".to_string())?;
        if let Some(cached) = guard.as_ref() {
            if !force && is_cache_fresh(cached, now_unix) {
                let mut out = cached.clone();
                out.from_cache = true;
                return Ok(out);
            }
            Some(cached.clone())
        } else {
            None
        }
    };

    let client = crate::http_client::shared_http_client().clone();
    let fetch_res = tokio::time::timeout(
        Duration::from_secs(FETCH_TIMEOUT_SECS),
        client
            .get(STORE_PAGE_URL)
            .header("User-Agent", STORE_USER_AGENT)
            .header("Accept", "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8")
            .header("Accept-Language", "it-IT,it;q=0.9,en;q=0.8")
            .send(),
    )
    .await;

    let html_result: Result<String, String> = match fetch_res {
        Ok(Ok(resp)) if resp.status().is_success() => {
            match tokio::time::timeout(Duration::from_secs(FETCH_TIMEOUT_SECS), resp.bytes()).await
            {
                Ok(Ok(bytes)) => {
                    let slice = if bytes.len() > MAX_STORE_BODY_BYTES {
                        &bytes[..MAX_STORE_BODY_BYTES]
                    } else {
                        &bytes[..]
                    };
                    Ok(String::from_utf8_lossy(slice).into_owned())
                }
                Ok(Err(e)) => Err(format!("Errore lettura pagina Store: {e}")),
                Err(_) => Err("Timeout download pagina Microsoft Store.".to_string()),
            }
        }
        Ok(Ok(resp)) => Err(format!(
            "Microsoft Store ha risposto HTTP {}",
            resp.status().as_u16()
        )),
        Ok(Err(e)) => Err(format!("Errore rete: {e}")),
        Err(_) => Err("Timeout connessione Microsoft Store.".to_string()),
    };

    match html_result {
        Ok(html) => {
            let parsed = parse_store_reviews_html(&html, now_unix);
            if let Ok(mut guard) = state.cache.lock() {
                *guard = Some(parsed.clone());
            }
            save_cache(&state.cache_path, &parsed);
            Ok(parsed)
        }
        Err(err_msg) => {
            if let Some(mut stale) = stale_cached {
                stale.from_cache = true;
                stale.error = Some(err_msg);
                return Ok(stale);
            }
            Ok(StoreReviewsPayload {
                product_id: STORE_PRODUCT_ID.to_string(),
                store_url: STORE_PAGE_URL.to_string(),
                average_rating: None,
                rating_count: None,
                reviews: Vec::new(),
                fetched_at_unix: now_unix,
                status: "unavailable".to_string(),
                error: Some(err_msg),
                from_cache: false,
            })
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_allowed_support_uris_strictly() {
        assert!(is_allowed_support_uri(
            "mailto:domenico.placella@outlook.com?subject=Test&body=Ciao"
        ));
        assert!(is_allowed_support_uri(
            "ms-windows-store://review/?ProductId=9PGLG0VFZ2R1"
        ));
        assert!(is_allowed_support_uri(
            "https://apps.microsoft.com/detail/9PGLG0VFZ2R1"
        ));
        assert!(is_allowed_support_uri(
            "https://github.com/doplacella/lembo/issues/new?labels=bug&title=Err"
        ));

        assert!(!is_allowed_support_uri(
            "mailto:altro@example.com?subject=Test"
        ));
        assert!(!is_allowed_support_uri(
            "mailto:domenico.placella@outlook.com?subject=A\r\nBcc:evil@x.com"
        ));
        assert!(!is_allowed_support_uri("https://example.com/phishing"));
        assert!(!is_allowed_support_uri("javascript:alert(1)"));
        assert!(!is_allowed_support_uri(
            "ms-windows-store://review/?ProductId=WRONG"
        ));
        assert!(!is_allowed_support_uri(&"a".repeat(MAX_URI_LEN + 10)));
    }

    #[test]
    fn parses_json_ld_aggregate_rating_and_reviews() {
        let html = r#"<html><head>
        <script type="application/ld+json">
        {
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          "name": "Lembo",
          "aggregateRating": { "ratingValue": "4.8", "ratingCount": 14 },
          "review": [
            {
              "author": { "name": "Marco" },
              "reviewRating": { "ratingValue": 5 },
              "name": "Ottima",
              "reviewBody": "Molto leggera &amp; comoda!",
              "datePublished": "2026-12-18"
            }
          ]
        }
        </script></head></html>"#;

        let res = parse_store_reviews_html(html, 1_700_000_000);
        assert_eq!(res.status, "ok");
        assert_eq!(res.average_rating, Some(4.8));
        assert_eq!(res.rating_count, Some(14));
        assert_eq!(res.reviews.len(), 1);
        assert_eq!(res.reviews[0].author, "Marco");
        assert_eq!(res.reviews[0].rating, 5.0);
        assert_eq!(res.reviews[0].title.as_deref(), Some("Ottima"));
        assert_eq!(res.reviews[0].body, "Molto leggera & comoda!");
        assert_eq!(res.reviews[0].date_published.as_deref(), Some("2026-12-18"));
    }

    #[test]
    fn parses_json_ld_graph_and_single_review_object() {
        let html = r#"<script type="application/ld+json">
        {"@graph":[{"aggregateRating":{"ratingValue":4.5,"reviewCount":"3"},"review":{"author":"Anna","reviewRating":4,"reviewBody":"<b>Bella</b> barra"}}]}
        </script>"#;

        let res = parse_store_reviews_html(html, 100);
        assert_eq!(res.status, "ok");
        assert_eq!(res.average_rating, Some(4.5));
        assert_eq!(res.rating_count, Some(3));
        assert_eq!(res.reviews.len(), 1);
        assert_eq!(res.reviews[0].body, "Bella barra");
        assert_eq!(res.reviews[0].author, "Anna");
    }

    #[test]
    fn falls_back_to_embedded_store_rating_fields() {
        let html =
            r#"<script>window.__DATA__ = {"averageRating": 4.2, "totalRatingsCount": 9};</script>"#;
        let res = parse_store_reviews_html(html, 50);
        assert_eq!(res.status, "ok");
        assert_eq!(res.average_rating, Some(4.2));
        assert_eq!(res.rating_count, Some(9));
        assert!(res.reviews.is_empty());

        let quoted =
            r#"<script>{"totalRatingsCount": 12, "averageRating": "4,6", "other": true}</script>"#;
        let res2 = parse_store_reviews_html(quoted, 50);
        assert_eq!(res2.status, "ok");
        assert_eq!(res2.average_rating, Some(4.6));
        assert_eq!(res2.rating_count, Some(12));
    }

    #[test]
    fn returns_empty_status_when_store_html_has_no_ratings() {
        let res = parse_store_reviews_html("<html><body>Lembo</body></html>", 50);
        assert_eq!(res.status, "empty");
        assert_eq!(res.average_rating, None);
        assert_eq!(res.rating_count, None);
        assert!(res.reviews.is_empty());
    }

    #[test]
    fn strips_html_tags_and_decodes_entities_cleanly() {
        let cleaned = strip_html_tags("<p>Test&#39;s &quot;OK&quot; &amp; &#x2192; fin</p>");
        assert_eq!(cleaned, "Test's \"OK\" & → fin");
    }

    #[test]
    fn cache_freshness_respects_ttl() {
        let ok = StoreReviewsPayload {
            product_id: STORE_PRODUCT_ID.to_string(),
            store_url: STORE_PAGE_URL.to_string(),
            average_rating: Some(4.9),
            rating_count: Some(2),
            reviews: Vec::new(),
            fetched_at_unix: 10_000,
            status: "ok".to_string(),
            error: None,
            from_cache: false,
        };
        assert!(is_cache_fresh(&ok, 10_000 + CACHE_TTL_SECS - 1));
        assert!(!is_cache_fresh(&ok, 10_000 + CACHE_TTL_SECS));

        let mut bad = ok;
        bad.status = "unavailable".to_string();
        assert!(!is_cache_fresh(&bad, 10_001));
    }

    #[test]
    fn builds_os_label_from_parts() {
        assert_eq!(
            build_os_label(Some("24H2"), Some("26100"), Some(2894)),
            "Windows 11 24H2 (Build 26100.2894)"
        );
        assert_eq!(
            build_os_label(Some("22H2"), Some("19045"), None),
            "Windows 10 22H2 (Build 19045)"
        );
        assert_eq!(build_os_label(None, None, None), "Windows");
    }
}
